// CREXAM Edge Function — tenant-resolve
// ---------------------------------------------------------------------------
// Resolves the school tenant for an incoming host. Runs with the service
// role SERVER-SIDE ONLY (never bundled to the browser). Resolution order:
//   1. verified + active custom domain (school_domains)
//   2. subdomain of the CREXAM platform domain (label = slug) — only if the
//      slug matches a real school
//   3. explicit ?slug= fallback on the primary domain
// A slug/host supplied by the browser can identify a PUBLIC website but never
// grants access to anything protected — protected access always goes through
// Supabase auth + RLS elsewhere.
// Deploy: supabase functions deploy tenant-resolve --no-verify-jwt
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const URL_ = Deno.env.get("SUPABASE_URL")!;
const PLATFORM_DOMAIN = Deno.env.get("CREXAM_PLATFORM_DOMAIN") ?? "creexam.app";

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

function normalise(host: string): string {
  return host.trim().toLowerCase().split(":")[0].replace(/\.$/, "");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  const url = new URL(req.url);
  const host = normalise(url.searchParams.get("host") ?? req.headers.get("host") ?? "");
  const slug = (url.searchParams.get("slug") ?? "").trim().toLowerCase();

  // 1. custom domain — must be verified AND active
  if (host) {
    const { data: byDomain } = await db
      .from("school_domains")
      .select("school_id, is_verified, is_active, schools(id, slug, name, is_active)")
      .eq("domain", host)
      .eq("is_verified", true)
      .eq("is_active", true)
      .maybeSingle();

    const school = (byDomain as any)?.schools;
    if (byDomain && school && school.is_active) {
      return json({ resolvedBy: "custom-domain", school: { id: school.id, slug: school.slug, name: school.name } });
    }
    // 2. subdomain of the platform domain (label = slug)
    if (host.endsWith(`.${PLATFORM_DOMAIN}`)) {
      const label = host.slice(0, -(`.${PLATFORM_DOMAIN}`).length);
      if (label && !label.includes(".")) {
        const { data: bySlug } = await db
          .from("schools")
          .select("id, slug, name, is_active")
          .eq("slug", label)
          .eq("is_active", true)
          .maybeSingle();
        if (bySlug) return json({ resolvedBy: "subdomain", school: bySlug });
      }
    }
    // A host that exists in school_domains but is NOT verified/active must not
    // resolve — fall through to slug or 404.
  }

  // 3. slug fallback
  if (slug) {
    const { data: bySlug } = await db
      .from("schools")
      .select("id, slug, name, is_active")
      .eq("slug", slug)
      .eq("is_active", true)
      .maybeSingle();
    if (bySlug) return json({ resolvedBy: "slug-fallback", school: bySlug });
  }

  return json({ error: "School website not found", code: "not_found" }, 404);
});
