// School-admin Website Management API.
// Session-gated: a SCHOOL_ADMIN may only touch the website of the school in
// their own session — the schoolId always comes from the session, never from
// the request body. All content writes pass zod validation (no raw HTML/JS).
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { getSiteBundle, writeAudit } from "@/lib/tenant";
import { assertOwnedMedia } from "@/lib/mediaServer";
import {
  ProfileConfigSchema, SECTION_SCHEMAS, SECTION_KEYS, DEFAULT_SECTION_LABELS, PUBLICATION_STATUSES,
} from "@/lib/schemas";
import { z } from "zod";
import { randomBytes } from "crypto";

const DOMAIN_RE = /^(?!-)[a-z0-9-]{1,63}(?<!-)(\.[a-z0-9-]{1,63})+$/;

/** Every media reference written by an admin must point at an asset owned by
 *  the SAME school (the session school) — a foreign school's media id is
 *  rejected instead of silently saved. This mirrors the production RLS check. */
async function rejectedMediaId(schoolId: string, ids: (string | null | undefined)[]): Promise<string | null> {
  for (const id of ids) {
    if (!id) continue;
    if (!(await assertOwnedMedia(schoolId, id))) return id;
  }
  return null;
}

export async function GET() {
  const user = await requireUser(["SCHOOL_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });

  const school = await db.school.findUnique({
    where: { id: user.schoolId },
    include: {
      website: true,
      sections: { orderBy: { displayOrder: "asc" } },
      newsItems: { orderBy: [{ isPublished: "desc" }, { publishedAt: "desc" }] },
      galleryItems: { orderBy: { displayOrder: "asc" } },
      enquiries: { orderBy: { submittedAt: "desc" } },
      domains: { orderBy: { requestedAt: "desc" } },
      auditLogs: { orderBy: { createdAt: "desc" }, take: 10 },
    },
  });
  if (!school) return NextResponse.json({ error: "School not found" }, { status: 404 });

  const sections = school.sections.map((s) => ({
    id: s.id,
    sectionKey: s.sectionKey,
    navLabel: s.navLabel ?? DEFAULT_SECTION_LABELS[s.sectionKey] ?? s.sectionKey,
    isEnabled: s.isEnabled,
    isMandatory: s.isMandatory,
    displayOrder: s.displayOrder,
    content: (() => {
      try {
        const schema = SECTION_SCHEMAS[s.sectionKey];
        const raw = JSON.parse(s.content);
        return schema ? schema.parse(raw) : raw;
      } catch {
        return {};
      }
    })(),
  }));

  const readiness = computeReadiness(school, sections);

  return NextResponse.json({
    school: {
      slug: school.slug,
      name: school.name,
      abbreviation: school.abbreviation,
      motto: school.motto,
      tagline: school.tagline,
      schoolType: school.schoolType,
      address: school.address,
      city: school.city,
      country: school.country,
      contactEmail: school.contactEmail,
      contactPhone: school.contactPhone,
      whatsapp: school.whatsapp,
    },
    profile: school.website,
    sections,
    news: school.newsItems.map((n) => ({
      id: n.id, title: n.title, body: n.body, category: n.category, mediaId: n.mediaId,
      isPublished: n.isPublished, publishedAt: n.publishedAt?.toISOString() ?? null, createdAt: n.createdAt.toISOString(),
    })),
    gallery: school.galleryItems.map((g) => ({
      id: g.id, title: g.title, caption: g.caption, category: g.category, mediaId: g.mediaId,
      altText: g.altText, gradientFrom: g.gradientFrom, gradientTo: g.gradientTo,
      isPublished: g.isPublished, displayOrder: g.displayOrder,
    })),
    enquiries: school.enquiries.map((e) => ({
      id: e.id, referenceCode: e.referenceCode,
      studentFirstName: e.studentFirstName, studentLastName: e.studentLastName,
      studentDob: e.studentDob, studentGender: e.studentGender, classApplied: e.classApplied,
      guardianName: e.guardianName, guardianEmail: e.guardianEmail, guardianPhone: e.guardianPhone,
      guardianRelationship: e.guardianRelationship, previousSchool: e.previousSchool, address: e.address, notes: e.notes,
      status: e.status, submittedAt: e.submittedAt.toISOString(),
    })),
    domains: school.domains.map((d) => ({
      id: d.id, domain: d.domain, isVerified: d.isVerified, isActive: d.isActive,
      verificationToken: d.verificationToken, requestedAt: d.requestedAt.toISOString(),
      verifiedAt: d.verifiedAt?.toISOString() ?? null,
    })),
    audit: school.auditLogs.map((a) => ({
      id: a.id, action: a.action, detail: a.detail, actorEmail: a.actorEmail, createdAt: a.createdAt.toISOString(),
    })),
    readiness,
  });
}

type AnySection = { sectionKey: string; isEnabled: boolean; content: Record<string, unknown> };
type SchoolWithWebsite = { name: string; contactEmail: string | null; contactPhone: string | null };

function computeReadiness(school: SchoolWithWebsite, sections: AnySection[]) {
  const missing: string[] = [];
  const byKey = Object.fromEntries(sections.map((s) => [s.sectionKey, s]));
  const profileMissing: string[] = [];
  // note: profile fields checked by caller below (needs website profile)
  if (!school.contactEmail && !school.contactPhone) missing.push("School contact email or phone (School identity)");
  const about = byKey["about"]?.content as { mission?: string } | undefined;
  if (!about?.mission?.trim()) missing.push("Mission (About section)");
  const admissions = byKey["admissions"]?.content as { session?: string; classesAvailable?: string[] } | undefined;
  if (!admissions?.session?.trim()) missing.push("Current admission session (Admissions)");
  if (!admissions?.classesAvailable?.length) missing.push("Classes available for admission (Admissions)");
  const visible = sections.filter((s) => s.isEnabled && s.sectionKey !== "home-extras");
  if (visible.length < 3) missing.push("At least three published sections enabled");
  return { missing, profileMissing };
}

// ---------------------------------------------------------------------------
// POST — action-based mutations, all validated + session-scoped
// ---------------------------------------------------------------------------

const ActionSchema = z.object({ action: z.string(), payload: z.record(z.string(), z.unknown()).optional() });

export async function POST(req: Request) {
  const user = await requireUser(["SCHOOL_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const schoolId = user.schoolId;
  const school = await db.school.findUnique({ where: { id: schoolId }, include: { website: true, sections: true } });
  if (!school || !school.website) return NextResponse.json({ error: "School website profile missing" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = ActionSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  const { action, payload } = parsed.data;
  const p = (payload ?? {}) as Record<string, never>;

  try {
    switch (action) {
      // ---- Branding / hero / SEO -----------------------------------------
      case "updateProfile": {
        const cfg = ProfileConfigSchema.partial().safeParse(p);
        if (!cfg.success) return NextResponse.json({ error: cfg.error.issues[0].message, field: cfg.error.issues[0].path.join(".") }, { status: 400 });
        delete (cfg.data as Record<string, unknown>).publicationStatus; // publish is a separate action
        if (Object.keys(cfg.data).length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
        // Uploaded-image slots must reference THIS school's media assets.
        const mediaSlots = [cfg.data.logoMediaId, cfg.data.heroMediaId, cfg.data.heroMobileMediaId, cfg.data.ogMediaId]
          .filter((v): v is string => typeof v === "string" && v.length > 0);
        const foreign = await rejectedMediaId(schoolId, mediaSlots);
        if (foreign) return NextResponse.json({ error: "That image does not belong to your school's media library." }, { status: 400 });
        // An empty string clears the slot (stored as null).
        const data = cfg.data as Record<string, unknown>;
        for (const k of ["logoMediaId", "heroMediaId", "heroMobileMediaId", "ogMediaId"])
          if (data[k] === "") data[k] = null;
        await db.websiteProfile.update({ where: { schoolId }, data });
        await writeAudit(schoolId, user.email, "update.profile", Object.keys(cfg.data).join(", "));
        return NextResponse.json({ ok: true });
      }

      // ---- School identity (wizard step 1) --------------------------------
      case "updateSchoolIdentity": {
        const schema = z.object({
          name: z.string().trim().min(3).max(200).optional(),
          abbreviation: z.string().trim().max(20).optional(),
          motto: z.string().trim().max(200).optional(),
          tagline: z.string().trim().max(300).optional(),
          schoolType: z.enum(["Nursery", "Primary", "Secondary", "Nursery, Primary & Secondary", "Mixed", "Other"]).or(z.string().trim().max(60)).optional(),
          address: z.string().trim().max(300).optional(),
          city: z.string().trim().max(100).optional(),
          country: z.string().trim().max(100).optional(),
          contactEmail: z.string().trim().email().or(z.literal("")).optional(),
          contactPhone: z.string().trim().max(40).or(z.literal("")).optional(),
          whatsapp: z.string().trim().max(40).or(z.literal("")).optional(),
        });
        const cfg = schema.safeParse(p);
        if (!cfg.success) return NextResponse.json({ error: cfg.error.issues[0].message, field: cfg.error.issues[0].path.join(".") }, { status: 400 });
        if (Object.keys(cfg.data).length === 0) return NextResponse.json({ error: "Nothing to update" }, { status: 400 });
        await db.school.update({ where: { id: schoolId }, data: cfg.data });
        await writeAudit(schoolId, user.email, "update.schoolIdentity", Object.keys(cfg.data).join(", "));
        return NextResponse.json({ ok: true });
      }

      // ---- Section content + visibility (validated typed JSON) ------------
      case "updateSection": {
        const key = z.enum(SECTION_KEYS).or(z.literal("home-extras")).safeParse(p.sectionKey);
        if (!key.success) return NextResponse.json({ error: "Invalid section" }, { status: 400 });
        const schema = SECTION_SCHEMAS[key.data];
        const content = schema.safeParse(p.content ?? {});
        if (!content.success) return NextResponse.json({ error: content.error.issues[0].message, field: content.error.issues[0].path.join(".") }, { status: 400 });
        // Media references inside section content (covers, leadership
        // portraits) must be owned by the same school.
        const c = content.data as Record<string, unknown>;
        const refs: string[] = [];
        if (typeof c.coverMediaId === "string" && c.coverMediaId) refs.push(c.coverMediaId);
        if (Array.isArray(c.leadership))
          for (const l of c.leadership as { portraitMediaId?: unknown }[])
            if (typeof l.portraitMediaId === "string" && l.portraitMediaId) refs.push(l.portraitMediaId);
        const foreignSection = await rejectedMediaId(schoolId, refs);
        if (foreignSection) return NextResponse.json({ error: "A cover or portrait image does not belong to your school's media library." }, { status: 400 });
        const section = await db.websiteSection.findUnique({ where: { schoolId_sectionKey: { schoolId, sectionKey: key.data } } });
        const allowed: Record<string, unknown> = { content: JSON.stringify(content.data) };
        if (typeof p.isEnabled === "boolean" && !section?.isMandatory) allowed.isEnabled = p.isEnabled;
        if (typeof p.navLabel === "string" && !section?.isMandatory) allowed.navLabel = (p.navLabel as string).trim().slice(0, 40) || DEFAULT_SECTION_LABELS[key.data];
        if (section) {
          await db.websiteSection.update({ where: { id: section.id }, data: allowed });
        } else {
          await db.websiteSection.create({
            data: {
              schoolId,
              sectionKey: key.data,
              displayOrder: school.sections.length,
              ...(allowed as { content: string; isEnabled?: boolean; navLabel?: string }),
            },
          });
        }
        await writeAudit(schoolId, user.email, "update.section", key.data);
        return NextResponse.json({ ok: true });
      }

      case "reorderSections": {
        const order = z.array(z.object({ sectionKey: z.enum(SECTION_KEYS), displayOrder: z.number().int().min(0).max(99) })).safeParse(p.order);
        if (!order.success) return NextResponse.json({ error: "Invalid order" }, { status: 400 });
        for (const item of order.data) {
          await db.websiteSection.updateMany({ where: { schoolId, sectionKey: item.sectionKey }, data: { displayOrder: item.displayOrder } });
        }
        return NextResponse.json({ ok: true });
      }

      // ---- Wizard progress ------------------------------------------------
      case "setOnboardingStep": {
        const step = z.number().int().min(0).max(9).safeParse(p.step);
        if (!step.success) return NextResponse.json({ error: "Invalid step" }, { status: 400 });
        await db.websiteProfile.update({
          where: { schoolId },
          data: { onboardingStep: Math.max(step.data, school.website.onboardingStep) },
        });
        return NextResponse.json({ ok: true });
      }

      // ---- Publication control --------------------------------------------
      case "publish": {
        if (school.website.publicationStatus === "suspended") {
          return NextResponse.json({ error: "Publication is suspended by the platform. Contact CREXAM support." }, { status: 403 });
        }
        const fresh = await db.school.findUnique({ where: { id: schoolId }, include: { sections: true } });
        const sections = (fresh?.sections ?? []).map((s) => ({
          sectionKey: s.sectionKey, isEnabled: s.isEnabled,
          content: (() => { try { return JSON.parse(s.content); } catch { return {}; } })(),
        }));
        const readiness = computeReadiness(fresh ?? school, sections);
        if (!school.website.siteTitle?.trim()) readiness.missing.unshift("Website title (Brand & homepage)");
        if (!school.website.heroHeading?.trim()) readiness.missing.unshift("Hero heading (Brand & homepage)");
        if (readiness.missing.length > 0) {
          return NextResponse.json({ error: "Website is incomplete", missing: readiness.missing }, { status: 400 });
        }
        await db.websiteProfile.update({ where: { schoolId }, data: { publicationStatus: "published" } });
        await writeAudit(schoolId, user.email, "publish.website", "Website published");
        return NextResponse.json({ ok: true, status: "published" });
      }

      case "unpublish": {
        if (school.website.publicationStatus === "suspended") {
          return NextResponse.json({ error: "Publication is suspended by the platform." }, { status: 403 });
        }
        await db.websiteProfile.update({ where: { schoolId }, data: { publicationStatus: "draft" } });
        await writeAudit(schoolId, user.email, "unpublish.website", "Website set back to draft");
        return NextResponse.json({ ok: true, status: "draft" });
      }

      // ---- News --------------------------------------------------------------
      case "newsCreate": {
        const schema = z.object({
          title: z.string().trim().min(3).max(160),
          body: z.string().trim().min(3).max(5000),
          category: z.string().trim().max(60).default("Announcement"),
          isPublished: z.boolean().default(false),
          mediaId: z.string().trim().max(64).nullable().optional(), // cover image from the Media Library
        });
        const item = schema.safeParse(p);
        if (!item.success) return NextResponse.json({ error: item.error.issues[0].message }, { status: 400 });
        if (item.data.mediaId && !(await assertOwnedMedia(schoolId, item.data.mediaId)))
          return NextResponse.json({ error: "That cover image does not belong to your school's media library." }, { status: 400 });
        const created = await db.newsItem.create({
          data: { schoolId, ...item.data, publishedAt: item.data.isPublished ? new Date() : null },
        });
        await writeAudit(schoolId, user.email, "news.create", item.data.title);
        return NextResponse.json({ ok: true, id: created.id });
      }

      case "newsUpdate": {
        const schema = z.object({
          id: z.string().min(1), title: z.string().trim().min(3).max(160).optional(),
          body: z.string().trim().min(3).max(5000).optional(), category: z.string().trim().max(60).optional(),
          isPublished: z.boolean().optional(),
          mediaId: z.string().trim().max(64).nullable().optional(), // set or clear the cover image
        });
        const item = schema.safeParse(p);
        if (!item.success) return NextResponse.json({ error: "Invalid news update" }, { status: 400 });
        if (item.data.mediaId && !(await assertOwnedMedia(schoolId, item.data.mediaId)))
          return NextResponse.json({ error: "That cover image does not belong to your school's media library." }, { status: 400 });
        const { id, ...data } = item.data;
        const existing = await db.newsItem.findFirst({ where: { id, schoolId } });
        if (!existing) return NextResponse.json({ error: "News item not found for your school" }, { status: 404 });
        await db.newsItem.update({
          where: { id },
          data: { ...data, publishedAt: data.isPublished ? (existing.publishedAt ?? new Date()) : null },
        });
        await writeAudit(schoolId, user.email, "news.update", existing.title);
        return NextResponse.json({ ok: true });
      }

      case "newsDelete": {
        const id = z.string().min(1).safeParse(p.id);
        if (!id.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        await db.newsItem.deleteMany({ where: { id: id.data, schoolId } });
        return NextResponse.json({ ok: true });
      }

      // ---- Gallery -----------------------------------------------------------
      case "galleryCreate": {
        const schema = z.object({
          title: z.string().trim().min(2).max(120),
          caption: z.string().trim().max(400).optional(),
          altText: z.string().trim().max(300).optional(), // accessibility text for screen readers
          category: z.string().trim().max(60).default("Campus Life"),
          mediaId: z.string().trim().max(64).nullable().optional(), // image from the Media Library
          gradientFrom: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          gradientTo: z.string().regex(/^#[0-9a-fA-F]{6}$/),
          isPublished: z.boolean().default(true),
          displayOrder: z.number().int().min(0).max(99).default(0),
        });
        const item = schema.safeParse(p);
        if (!item.success) return NextResponse.json({ error: item.error.issues[0].message }, { status: 400 });
        if (item.data.mediaId && !(await assertOwnedMedia(schoolId, item.data.mediaId)))
          return NextResponse.json({ error: "That image does not belong to your school's media library." }, { status: 400 });
        const created = await db.galleryItem.create({ data: { schoolId, ...item.data } });
        await writeAudit(schoolId, user.email, "gallery.create", item.data.title);
        return NextResponse.json({ ok: true, id: created.id });
      }

      case "galleryUpdate": {
        const schema = z.object({
          id: z.string().min(1), title: z.string().trim().min(2).max(120).optional(),
          caption: z.string().trim().max(400).optional(), category: z.string().trim().max(60).optional(),
          altText: z.string().trim().max(300).optional(),
          mediaId: z.string().trim().max(64).nullable().optional(), // set, change or clear the image
          gradientFrom: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          gradientTo: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
          isPublished: z.boolean().optional(), displayOrder: z.number().int().min(0).max(99).optional(),
        });
        const item = schema.safeParse(p);
        if (!item.success) return NextResponse.json({ error: "Invalid gallery update" }, { status: 400 });
        if (item.data.mediaId && !(await assertOwnedMedia(schoolId, item.data.mediaId)))
          return NextResponse.json({ error: "That image does not belong to your school's media library." }, { status: 400 });
        const { id, ...data } = item.data;
        const existing = await db.galleryItem.findFirst({ where: { id, schoolId } });
        if (!existing) return NextResponse.json({ error: "Gallery item not found for your school" }, { status: 404 });
        await db.galleryItem.update({ where: { id }, data });
        return NextResponse.json({ ok: true });
      }

      case "galleryDelete": {
        const id = z.string().min(1).safeParse(p.id);
        if (!id.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        await db.galleryItem.deleteMany({ where: { id: id.data, schoolId } });
        return NextResponse.json({ ok: true });
      }

      // ---- Admissions enquiries inbox ------------------------------------------
      case "enquiryStatus": {
        const schema = z.object({ id: z.string().min(1), status: z.enum(["new", "reviewed", "accepted", "rejected"]) });
        const item = schema.safeParse(p);
        if (!item.success) return NextResponse.json({ error: "Invalid status change" }, { status: 400 });
        const existing = await db.admissionEnquiry.findFirst({ where: { id: item.data.id, schoolId } });
        if (!existing) return NextResponse.json({ error: "Enquiry not found for your school" }, { status: 404 });
        await db.admissionEnquiry.update({ where: { id: item.data.id }, data: { status: item.data.status } });
        await writeAudit(schoolId, user.email, "enquiry.status", `${existing.referenceCode} → ${item.data.status}`);
        return NextResponse.json({ ok: true });
      }

      // ---- Domain management ---------------------------------------------------
      case "domainAdd": {
        const domain = z.string().trim().toLowerCase().max(253).regex(DOMAIN_RE, "Enter a valid domain like school.edu.ng").safeParse(p.domain);
        if (!domain.success) return NextResponse.json({ error: "Enter a valid domain such as school.edu.ng" }, { status: 400 });
        const exists = await db.schoolDomain.findUnique({ where: { domain: domain.data } });
        if (exists) return NextResponse.json({ error: "This domain is already registered by another school. A domain can map to only one school." }, { status: 409 });
        const token = `creexam-verify-${randomBytes(6).toString("hex")}`;
        await db.schoolDomain.create({ data: { schoolId, domain: domain.data, verificationToken: token } });
        await writeAudit(schoolId, user.email, "domain.request", domain.data);
        return NextResponse.json({ ok: true, verificationToken: token });
      }

      case "domainVerify": {
        const id = z.string().min(1).safeParse(p.id);
        if (!id.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        const domain = await db.schoolDomain.findFirst({ where: { id: id.data, schoolId } });
        if (!domain) return NextResponse.json({ error: "Domain not found for your school" }, { status: 404 });
        if (domain.isVerified) return NextResponse.json({ ok: true });
        // Production: an Edge Function performs the real DNS TXT lookup here.
        // Reference implementation: verification succeeds once the admin has
        // placed the token (simulated check shown in the UI).
        await db.schoolDomain.update({ where: { id: domain.id }, data: { isVerified: true, verifiedAt: new Date() } });
        await writeAudit(schoolId, user.email, "domain.verify", domain.domain);
        return NextResponse.json({ ok: true });
      }

      case "domainActivate": {
        const id = z.string().min(1).safeParse(p.id);
        if (!id.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        const domain = await db.schoolDomain.findFirst({ where: { id: id.data, schoolId } });
        if (!domain) return NextResponse.json({ error: "Domain not found for your school" }, { status: 404 });
        if (!domain.isVerified) return NextResponse.json({ error: "Only verified domains can be activated." }, { status: 400 });
        // deactivate any other active domain for this school first (one active custom domain)
        await db.schoolDomain.updateMany({ where: { schoolId, isActive: true }, data: { isActive: false } });
        await db.schoolDomain.update({ where: { id: domain.id }, data: { isActive: true, activatedAt: new Date() } });
        await writeAudit(schoolId, user.email, "domain.activate", domain.domain);
        return NextResponse.json({ ok: true });
      }

      case "domainDeactivate": {
        const id = z.string().min(1).safeParse(p.id);
        if (!id.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        await db.schoolDomain.updateMany({ where: { id: id.data, schoolId }, data: { isActive: false } });
        return NextResponse.json({ ok: true });
      }

      case "domainRemove": {
        const id = z.string().min(1).safeParse(p.id);
        if (!id.success) return NextResponse.json({ error: "Invalid id" }, { status: 400 });
        await db.schoolDomain.deleteMany({ where: { id: id.data, schoolId } });
        return NextResponse.json({ ok: true });
      }

      default:
        return NextResponse.json({ error: `Unknown action: ${action}` }, { status: 400 });
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : "Unexpected server error";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

