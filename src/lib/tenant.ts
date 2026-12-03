// Server-side tenant resolution + public site bundle assembly.
// Only published, enabled, tenant-scoped data ever leaves through the public
// interface — the "narrowly scoped public endpoint" from the architecture.

import { db } from "@/lib/db";
import {
  SECTION_SCHEMAS,
  DEFAULT_SECTION_LABELS,
  type SiteBundle,
} from "@/lib/schemas";

function parseSectionContent(sectionKey: string, raw: string): Record<string, unknown> {
  const schema = SECTION_SCHEMAS[sectionKey];
  try {
    const parsed = JSON.parse(raw);
    if (schema) return schema.parse(parsed) as Record<string, unknown>;
    return parsed;
  } catch {
    return schema ? (schema.parse({}) as Record<string, unknown>) : {};
  }
}

// Resolve a tenant from a slug or a verified, active custom domain.
// Resolution is server-side only; the browser hint never grants anything.
export async function resolveTenant(
  identifier: string,
  mode: "slug" | "domain" = "slug"
): Promise<{ id: string; slug: string; name: string } | null> {
  const value = identifier.trim().toLowerCase();
  if (!value) return null;
  if (mode === "domain") {
    const mapping = await db.schoolDomain.findFirst({
      where: { domain: value, isVerified: true, isActive: true },
      include: { school: { select: { id: true, slug: true, name: true } } },
    });
    return mapping?.school ?? null;
  }
  return db.school.findUnique({
    where: { slug: value },
    select: { id: true, slug: true, name: true },
  });
}

export async function getSiteBundle(
  schoolId: string,
  opts: { preview?: boolean } = {}
): Promise<SiteBundle | null> {
  const school = await db.school.findUnique({
    where: { id: schoolId },
    include: {
      website: true,
      sections: { orderBy: { displayOrder: "asc" } },
      newsItems: { orderBy: [{ isPublished: "desc" }, { publishedAt: "desc" }] },
      galleryItems: { orderBy: { displayOrder: "asc" } },
    },
  });
  if (!school || !school.website) return null;

  const profile = school.website;
  const published = profile.publicationStatus === "published";

  // Public endpoint: refuse non-published sites unless this is an
  // authenticated admin preview.
  if (!opts.preview && !published) return null;

  const sections = school.sections
    .filter((s) => opts.preview || s.isEnabled) // hide disabled sections publicly
    .filter((s) => s.sectionKey !== "home-extras" || opts.preview)
    .map((s) => ({
      sectionKey: s.sectionKey,
      navLabel: s.navLabel ?? DEFAULT_SECTION_LABELS[s.sectionKey] ?? s.sectionKey,
      isEnabled: s.isEnabled,
      isMandatory: s.isMandatory,
      displayOrder: s.displayOrder,
      content: parseSectionContent(s.sectionKey, s.content),
    }))
    .filter((s) => s.sectionKey !== "home-extras");

  const news = school.newsItems
    .filter((n) => opts.preview || n.isPublished)
    .slice(0, opts.preview ? 50 : 20)
    .map((n) => ({
      id: n.id,
      title: n.title,
      body: n.body,
      category: n.category,
      publishedAt: n.publishedAt?.toISOString() ?? null,
      createdAt: n.createdAt.toISOString(),
    }));

  const gallery = school.galleryItems
    .filter((g) => opts.preview || g.isPublished)
    .map((g) => ({
      id: g.id,
      title: g.title,
      caption: g.caption,
      category: g.category,
      gradientFrom: g.gradientFrom,
      gradientTo: g.gradientTo,
    }));

  return {
    slug: school.slug,
    name: school.name,
    abbreviation: school.abbreviation,
    motto: school.motto,
    schoolType: school.schoolType,
    address: school.address,
    city: school.city,
    country: school.country,
    contactEmail: school.contactEmail,
    contactPhone: school.contactPhone,
    whatsapp: school.whatsapp,
    profile: {
      siteTitle: profile.siteTitle,
      tagline: profile.tagline,
      heroHeading: profile.heroHeading,
      heroDescription: profile.heroDescription,
      heroPrimaryCta: profile.heroPrimaryCta,
      heroSecondaryCta: profile.heroSecondaryCta,
      headingFont: profile.headingFont,
      primaryColor: profile.primaryColor,
      secondaryColor: profile.secondaryColor,
      accentColor: profile.accentColor,
      logoMark: profile.logoMark,
      heroImage: profile.heroImage,
      seoTitle: profile.seoTitle,
      seoDescription: profile.seoDescription,
      publicationStatus: profile.publicationStatus,
    },
    sections,
    news,
    gallery,
    preview: opts.preview,
  };
}

export async function writeAudit(
  schoolId: string | null,
  actorEmail: string | null,
  action: string,
  detail?: string
) {
  await db.auditLog
    .create({
      data: { schoolId, actorEmail, action, detail: detail?.slice(0, 400) },
    })
    .catch(() => undefined);
}
