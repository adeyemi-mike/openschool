// CREXAM Edge Function — admissions-submit
// ---------------------------------------------------------------------------
// Public admissions application intake. Mirrors the verified reference
// behaviour exactly:
//   * strict server-side validation (zod) with per-field errors
//   * tenant resolved from the slug server-side — never a client school_id
//   * submissions accepted ONLY for published school websites, and only for
//     classes in the school's published admission list (when configured)
//   * per-IP rate limiting persisted in school_rate_limits (5 submissions /
//     hour — no external service introduced)
//   * a submission NEVER creates a student account or implies payment
//   * writes use the service role; the table itself has no anon insert policy
// Deploy: supabase functions deploy admissions-submit --no-verify-jwt
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3";

const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const URL_ = Deno.env.get("SUPABASE_URL")!;
const db = createClient(URL_, SERVICE_ROLE, { auth: { persistSession: false } });

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...cors },
  });
}

const APPLICATION = z.object({
  slug: z.string().trim().min(1),
  student: z.object({
    firstName: z.string().trim().min(1, "First name is required").max(200),
    lastName: z.string().trim().min(1, "Last name is required").max(200),
    dob: z.string().trim().regex(/^\d{4}-\d{2}(-\d{2})?$/, "Use a valid date (YYYY-MM-DD)")
      .optional().or(z.literal("")),
    gender: z.enum(["male", "female", "unspecified"]).default("unspecified"),
  }),
  guardian: z.object({
    name: z.string().trim().min(1, "Guardian name is required").max(200),
    email: z.string().trim().email("A valid email address is required"),
    phone: z.string().trim().max(40).optional(),
    relationship: z.enum(["Parent", "Guardian", "Sponsor"]).default("Parent"),
  }),
  classApplied: z.string().trim().min(1, "Select the class you are applying for").max(120),
  previousSchool: z.string().trim().max(200).optional(),
  address: z.string().trim().max(400).optional(),
  notes: z.string().trim().max(5000).optional(),
});

function refCode(abbrev: string | null | undefined): string {
  const prefix = (abbrev ?? "CA").replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "CA";
  const rand = [...crypto.getRandomValues(new Uint8Array(6))]
    .map((b) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"[b % 36]).join("");
  return `${prefix}-${new Date().getFullYear()}-${rand}`;
}

async function rateAllow(ip: string): Promise<boolean> {
  const windowMs = 60 * 60 * 1000; // 1 hour window, 5 submissions per IP
  const key = `admissions:${ip}`;
  const now = new Date();
  const { data } = await db
    .from("school_rate_limits")
    .select("bucket_key, hits, window_start")
    .eq("bucket_key", key).maybeSingle();

  if (!data || now.getTime() - new Date((data as any).window_start).getTime() >= windowMs) {
    await db.from("school_rate_limits").upsert(
      { bucket_key: key, hits: 1, window_start: now.toISOString() },
      { onConflict: "bucket_key" },
    );
    return true;
  }
  if ((data as any).hits >= 5) return false;
  await db.from("school_rate_limits")
    .update({ hits: (data as any).hits + 1 }).eq("bucket_key", key);
  return true;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const ip =
    (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() ||
    req.headers.get("x-real-ip") || "unknown";
  if (!(await rateAllow(ip))) {
    return json({
      error: "Too many submissions from this connection. Please try again later or contact the school directly.",
    }, 429);
  }

  const body = await req.json().catch(() => null);
  const parsed = APPLICATION.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return json({ error: first?.message ?? "Invalid submission.", field: first?.path.join(".") }, 400);
  }
  const app = parsed.data;

  // tenant + publication gate
  const { data: school } = await db
    .from("schools")
    .select("id, name, abbreviation, is_active")
    .eq("slug", app.slug).eq("is_active", true).maybeSingle();
  const { data: profile } = await db
    .from("school_website_profiles")
    .select("publication_status")
    .eq("school_id", (school as any)?.id).maybeSingle();
  if (!school || profile?.publication_status !== "published") {
    return json({ error: "This school is not accepting online applications yet." }, 404);
  }

  // class must be in the school's published admission list when configured
  const { data: admissionsSection } = await db
    .from("school_website_sections")
    .select("content")
    .eq("school_id", (school as any).id).eq("section_key", "admissions").maybeSingle();
  const classes: string[] = admissionsSection?.content?.classesAvailable ?? [];
  if (classes.length > 0 && !classes.includes(app.classApplied)) {
    return json({
      error: `Class "${app.classApplied}" is not in the current admission list.`,
      field: "classApplied",
    }, 400);
  }

  const referenceCode = refCode((school as any).abbreviation);

  const { error: insertError } = await db.from("school_admission_enquiries").insert({
    school_id: (school as any).id,
    reference_code: referenceCode,
    student_first_name: app.student.firstName,
    student_last_name: app.student.lastName,
    student_dob: app.student.dob || null,
    student_gender: app.student.gender,
    class_applied: app.classApplied,
    guardian_name: app.guardian.name,
    guardian_email: app.guardian.email,
    guardian_phone: app.guardian.phone || null,
    guardian_relationship: app.guardian.relationship,
    address: app.address || null,
    previous_school: app.previousSchool || null,
    notes: app.notes || null,
    status: "new",
  });
  if (insertError) return json({ error: "Could not submit the application. Please try again." }, 500);

  await db.from("school_website_audit").insert({
    school_id: (school as any).id,
    actor_email: "public",
    action: "admissions.received",
    detail: `${referenceCode} (${app.classApplied})`,
  });

  return json({
    ok: true,
    referenceCode,
    message: `Your application has been received by ${(school as any).name}. Keep your reference code ${referenceCode} for follow-up with the school.`,
  });
});
