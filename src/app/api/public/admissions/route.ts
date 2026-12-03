// Public admissions application submission.
// - zod-validated payload
// - server-side tenant resolution from the slug (never a client school_id)
// - published-site gate: applications only accepted for published websites
// - rate limited per IP; generates an application reference
// - a submission NEVER creates an authorised student account
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/auth";
import { AdmissionsApplicationSchema } from "@/lib/schemas";
import { writeAudit } from "@/lib/tenant";
import { randomBytes } from "crypto";

function makeReference(abbrev: string | null): string {
  const prefix = (abbrev ?? "CA").replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || "CA";
  const rand = randomBytes(4).toString("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 6).toUpperCase();
  return `${prefix}-${new Date().getFullYear()}-${rand}`;
}

export async function POST(req: Request) {
  const ip = clientIp(req);
  if (!rateLimit(`admissions:${ip}`, 5, 60_000 * 60)) {
    return NextResponse.json(
      { error: "Too many submissions from this connection. Please try again later or contact the school directly." },
      { status: 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = AdmissionsApplicationSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return NextResponse.json(
      { error: first ? `${first.message}` : "Invalid submission.", field: first?.path.join(".") },
      { status: 400 }
    );
  }
  const app = parsed.data;

  const school = await db.school.findUnique({
    where: { slug: app.slug },
    include: { website: { select: { publicationStatus: true } } },
  });
  if (!school || !school.website || school.website.publicationStatus !== "published") {
    return NextResponse.json({ error: "This school is not accepting online applications yet." }, { status: 404 });
  }

  // class applied must be one of the school's published classes when configured
  const admissionsSection = await db.websiteSection.findUnique({
    where: { schoolId_sectionKey: { schoolId: school.id, sectionKey: "admissions" } },
  });
  if (admissionsSection) {
    try {
      const content = JSON.parse(admissionsSection.content) as { classesAvailable?: string[] };
      const classes = content.classesAvailable ?? [];
      if (classes.length > 0 && !classes.includes(app.classApplied)) {
        return NextResponse.json({ error: `Class "${app.classApplied}" is not in the current admission list.`, field: "classApplied" }, { status: 400 });
      }
    } catch {
      // ignore unparseable content — server-side validation continues
    }
  }

  const referenceCode = makeReference(school.abbreviation);

  await db.admissionEnquiry.create({
    data: {
      schoolId: school.id,
      referenceCode,
      studentFirstName: app.student.firstName,
      studentLastName: app.student.lastName,
      studentDob: app.student.dob || null,
      studentGender: app.student.gender,
      classApplied: app.classApplied,
      guardianName: app.guardian.name,
      guardianEmail: app.guardian.email,
      guardianPhone: app.guardian.phone || null,
      guardianRelationship: app.guardian.relationship,
      address: app.address || null,
      previousSchool: app.previousSchool || null,
      notes: app.notes || null,
      status: "new",
    },
  });

  await writeAudit(school.id, "public", "admissions.received", `${referenceCode} (${app.classApplied})`);

  return NextResponse.json({
    ok: true,
    referenceCode,
    message: `Your application has been received by ${school.name}. Keep your reference code ${referenceCode} for follow-up with the school.`,
  });
}
