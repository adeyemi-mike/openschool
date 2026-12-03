// Super-admin website oversight — extends the platform console only.
// Aggregate website status, domain approval and publication suspension.
// No access to private student/parent records.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { writeAudit } from "@/lib/tenant";
import { z } from "zod";

export async function GET() {
  const user = await requireUser(["SUPER_ADMIN"]);
  if (!user) return NextResponse.json({ error: "Super administrator access required" }, { status: 403 });

  const schools = await db.school.findMany({
    where: { isActive: true },
    include: {
      website: { select: { publicationStatus: true, onboardingStep: true, primaryColor: true, siteTitle: true } },
      domains: true,
      _count: { select: { students: true, portalUsers: true, enquiries: true } },
    },
    orderBy: { name: "asc" },
  });

  const platformAudit = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 12 });

  return NextResponse.json({
    schools: schools.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      type: s.schoolType,
      siteTitle: s.website?.siteTitle ?? null,
      websiteStatus: s.website?.publicationStatus ?? "none",
      onboardingStep: s.website?.onboardingStep ?? 0,
      primaryColor: s.website?.primaryColor ?? "#666666",
      domains: s.domains.map((d) => ({
        id: d.id, domain: d.domain, isVerified: d.isVerified, isActive: d.isActive,
        verificationToken: d.verificationToken,
        requestedAt: d.requestedAt.toISOString(), verifiedAt: d.verifiedAt?.toISOString() ?? null,
      })),
      studentCount: s._count.students,
      userCount: s._count.portalUsers,
      enquiryCount: s._count.enquiries,
    })),
    audit: platformAudit.map((a) => ({
      id: a.id, action: a.action, detail: a.detail, actorEmail: a.actorEmail,
      schoolId: a.schoolId, createdAt: a.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: Request) {
  const user = await requireUser(["SUPER_ADMIN"]);
  if (!user) return NextResponse.json({ error: "Super administrator access required" }, { status: 403 });

  const body = await req.json().catch(() => null);
  const parsed = z.object({ action: z.string(), payload: z.record(z.string(), z.unknown()).optional() }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action, payload } = parsed.data;
  const p = payload ?? {};

  const schoolId = z.string().min(1).safeParse(p.schoolId);
  if (!schoolId.success) return NextResponse.json({ error: "Missing school" }, { status: 400 });
  const school = await db.school.findUnique({ where: { id: schoolId.data }, include: { website: true } });
  if (!school || !school.website) return NextResponse.json({ error: "School website not found" }, { status: 404 });

  switch (action) {
    case "suspendWebsite": {
      if (school.website.publicationStatus !== "suspended") {
        await db.websiteProfile.update({ where: { schoolId: school.id }, data: { publicationStatus: "suspended" } });
        await writeAudit(school.id, user.email, "super.suspendWebsite", `Website suspended by platform`);
      }
      return NextResponse.json({ ok: true });
    }
    case "restoreWebsite": {
      if (school.website.publicationStatus === "suspended") {
        await db.websiteProfile.update({ where: { schoolId: school.id }, data: { publicationStatus: "draft" } });
        await writeAudit(school.id, user.email, "super.restoreWebsite", `Publication suspension lifted — status returned to draft`);
      }
      return NextResponse.json({ ok: true });
    }
    case "approveDomain": {
      const domainId = z.string().min(1).safeParse(p.domainId);
      if (!domainId.success) return NextResponse.json({ error: "Missing domain" }, { status: 400 });
      const domain = await db.schoolDomain.findFirst({ where: { id: domainId.data, schoolId: school.id } });
      if (!domain) return NextResponse.json({ error: "Domain not found for this school" }, { status: 404 });
      if (!domain.isVerified) {
        await db.schoolDomain.update({ where: { id: domain.id }, data: { isVerified: true, verifiedAt: new Date() } });
        await writeAudit(school.id, user.email, "super.approveDomain", `${domain.domain} verified by platform`);
      }
      return NextResponse.json({ ok: true });
    }
    case "activateDomain": {
      const domainId = z.string().min(1).safeParse(p.domainId);
      if (!domainId.success) return NextResponse.json({ error: "Missing domain" }, { status: 400 });
      const domain = await db.schoolDomain.findFirst({ where: { id: domainId.data, schoolId: school.id } });
      if (!domain) return NextResponse.json({ error: "Domain not found for this school" }, { status: 404 });
      if (!domain.isVerified) return NextResponse.json({ error: "Domain must be verified before activation." }, { status: 400 });
      await db.schoolDomain.updateMany({ where: { schoolId: school.id, isActive: true }, data: { isActive: false } });
      await db.schoolDomain.update({ where: { id: domain.id }, data: { isActive: true, activatedAt: new Date() } });
      await writeAudit(school.id, user.email, "super.activateDomain", `${domain.domain} activated`);
      return NextResponse.json({ ok: true });
    }
    default:
      return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
  }
}
