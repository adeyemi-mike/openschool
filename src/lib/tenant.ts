// Server-side tenant resolution + public site bundle assembly.
// Only published, enabled, tenant-scoped data ever leaves through the public
// interface — the "narrowly scoped public endpoint" from the architecture.

import { db } from "@/lib/db";
import {
  SECTION_SCHEMAS,
  DEFAULT_SECTION_LABELS,
  type SiteBundle,
} from "@/lib/schemas";
import { resolveMediaRef } from "@/lib/mediaServer";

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

  const sections = await Promise.all(
    school.sections
      .filter((s) => opts.preview || s.isEnabled) // hide disabled sections publicly
      // NOTE: "home-extras" is not a nav section (the site view filters it out of
      // the nav), but its configured content powers the public home page —
      // introduction, stats, features, testimonials and the admission banner —
      // so it must ship in the public bundle as well, not only in preview.
      .map(async (s) => {
        const content = parseSectionContent(s.sectionKey, s.content);
        // Resolve the section cover + leadership portraits from the Media
        // Library. Public mode resolves only published assets; preview mode
        // also resolves drafts so the admin can preview before publishing.
        const coverMedia = await resolveMediaRef(schoolId, (content.coverMediaId as string | undefined) ?? null, { allowDraft: !!opts.preview });
        const leadership = Array.isArray(content.leadership) ? await Promise.all(
          (content.leadership as { portraitMediaId?: string | null }[]).map(async (l) => ({
            ...l,
            portraitMedia: await resolveMediaRef(schoolId, l.portraitMediaId ?? null, { allowDraft: !!opts.preview }),
          }))
        ) : content.leadership;
        return {
          sectionKey: s.sectionKey,
          navLabel: s.navLabel ?? DEFAULT_SECTION_LABELS[s.sectionKey] ?? s.sectionKey,
          isEnabled: s.isEnabled,
          isMandatory: s.isMandatory,
          displayOrder: s.displayOrder,
          content: { ...content, coverMedia, leadership },
        };
      })
  );

  const news = await Promise.all(
    school.newsItems
      .filter((n) => opts.preview || n.isPublished)
      .slice(0, opts.preview ? 50 : 20)
      .map(async (n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        category: n.category,
        publishedAt: n.publishedAt?.toISOString() ?? null,
        createdAt: n.createdAt.toISOString(),
        media: await resolveMediaRef(schoolId, n.mediaId, { allowDraft: !!opts.preview }),
      }))
  );

  const gallery = await Promise.all(
    school.galleryItems
      .filter((g) => opts.preview || g.isPublished)
      .map(async (g) => ({
        id: g.id,
        title: g.title,
        caption: g.caption,
        category: g.category,
        gradientFrom: g.gradientFrom,
        gradientTo: g.gradientTo,
        altText: g.altText,
        media: await resolveMediaRef(schoolId, g.mediaId, { allowDraft: !!opts.preview }),
      }))
  );

  // Profile media slots (logo, hero desktop/mobile, social/OG). Draft media
  // resolves only in preview mode — a draft image never goes public.
  const media = {
    logo: await resolveMediaRef(schoolId, profile.logoMediaId, { allowDraft: !!opts.preview }),
    heroDesktop: await resolveMediaRef(schoolId, profile.heroMediaId, { allowDraft: !!opts.preview }),
    heroMobile: await resolveMediaRef(schoolId, profile.heroMobileMediaId, { allowDraft: !!opts.preview }),
    og: await resolveMediaRef(schoolId, profile.ogMediaId, { allowDraft: !!opts.preview }),
  };

  return {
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
      logoMediaId: profile.logoMediaId,
      heroMediaId: profile.heroMediaId,
      heroMobileMediaId: profile.heroMobileMediaId,
      ogMediaId: profile.ogMediaId,
      media,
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
