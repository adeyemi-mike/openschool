// CREXAM Edge Function — site-bundle
// ---------------------------------------------------------------------------
// The narrow public interface for school website data (the "server-side
// function returning only approved fields" required by the security spec):
//   * anonymous requests receive ONLY the published + enabled bundle
//   * draft content is served exclusively to an authenticated SCHOOL_ADMIN
//     of THAT exact school, or to the platform super admin (preview mode)
//   * row shapes are validated and trimmed before leaving the function
// Deploy: supabase functions deploy site-bundle --no-verify-jwt
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const URL_ = Deno.env.get("SUPABASE_URL")!;

const admin = createClient(URL_, SERVICE_ROLE, { auth: { persistSession: false } });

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

/** URL of one media variant through the media-serve gateway. */
function mediaUrl(id: string, variant: string): string {
  return `/functions/v1/media-serve?id=${id}&v=${variant}`;
}

/** Resolve a media reference for the bundle. Draft assets resolve ONLY in
 *  preview mode — a draft image never goes public (verified behaviour). */
function resolveMedia(
  id: string | null | undefined,
  allowDraft: boolean
): Record<string, unknown> | null {
  if (!id) return null;
  const m = (mediaRows.find((r: any) => r.id === id) as any) ?? null;
  if (!m) return null;
  if (m.status !== "published" && !allowDraft) return null;
  const variants = typeof m.variants === "string" ? JSON.parse(m.variants ?? "{}") : (m.variants ?? {});
  return {
    id: m.id,
    url: mediaUrl(m.id, variants.desktop ? "desktop" : "original"),
    mobileUrl: variants.mobile ? mediaUrl(m.id, "mobile") : null,
    thumbUrl: mediaUrl(m.id, variants.thumb ? "thumb" : "original"),
    alt: m.alt_text ?? null,
    caption: m.description ?? null,
    focalX: m.focal_x ?? 0.5,
    focalY: m.focal_y ?? 0.5,
    width: m.width ?? null,
    height: m.height ?? null,
    status: m.status,
    category: m.category,
  };
}

// media rows cache for this request (filled inside the handler)
const mediaRows: any[] = [];

const DEFAULT_LABELS: Record<string, string> = {
  about: "About", academics: "Academics", admissions: "Admissions",
  "student-life": "Student Life", parents: "Parents", news: "News",
  gallery: "Gallery", contact: "Contact",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "GET") return json({ error: "Method not allowed" }, 405);

  const url = new URL(req.url);
  const slug = (url.searchParams.get("slug") ?? "").trim().toLowerCase();
  const domain = (url.searchParams.get("domain") ?? "").trim().toLowerCase();
  const wantsPreview = url.searchParams.get("preview") === "1";
  if (!slug && !domain) return json({ error: "Missing school identifier" }, 400);

  // ---- resolve tenant server-side ---------------------------------------
  let school: { id: string; slug: string; name: string } | null = null;
  if (domain) {
    const { data: map } = await admin
      .from("school_domains")
      .select("school_id, schools(id, slug, name, is_active)")
      .eq("domain", domain).eq("is_verified", true).eq("is_active", true)
      .maybeSingle();
    const s = (map as any)?.schools;
    school = map && s && s.is_active ? { id: s.id, slug: s.slug, name: s.name } : null;
  } else {
    const { data: s } = await admin
      .from("schools")
      .select("id, slug, name, is_active")
      .eq("slug", slug).eq("is_active", true).maybeSingle();
    school = s && (s as any).is_active ? (s as any) : null;
  }
  if (!school) return json({ error: "School website not found", code: "not_found" }, 404);

  // ---- preview authorisation: session-derived, never browser-supplied -----
  let allowPreview = false;
  if (wantsPreview) {
    const authHeader = req.headers.get("authorization") ?? "";
    if (authHeader.startsWith("Bearer ")) {
      const asUser = createClient(URL_, ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      });
      const { data: { user } } = await asUser.auth.getUser();
      if (user) {
        const { data: profile } = await admin
          .from("profiles")
          .select("school_id, role")
          .eq("id", user.id).maybeSingle();
        const role = (profile as any)?.role;
        allowPreview = role === "SUPER_ADMIN" ||
          (role === "SCHOOL_ADMIN" && (profile as any)?.school_id === school.id);
      }
    }
  }

  // ---- assemble the bundle ------------------------------------------------
  const [{ data: schoolRow }, { data: profile }, { data: sections }, { data: news }, { data: gallery }, { data: mediaAll }] =
    await Promise.all([
      admin.from("schools").select("*").eq("id", school.id).maybeSingle(),
      admin.from("school_website_profiles").select("*").eq("school_id", school.id).maybeSingle(),
      admin.from("school_website_sections").select("*").eq("school_id", school.id).order("display_order"),
      admin.from("school_website_news").select("*").eq("school_id", school.id)
        .order("published_at", { ascending: false }).limit(allowPreview ? 50 : 20),
      admin.from("school_website_gallery").select("*").eq("school_id", school.id).order("display_order"),
      admin.from("school_media_assets").select("*").eq("school_id", school.id),
    ]);
  mediaRows.length = 0;
  (mediaAll ?? []).forEach((r: any) => mediaRows.push(r));

  const published = profile?.publication_status === "published";
  if (!allowPreview && !published) {
    return json({ error: "This website is not published yet.", code: "not_published" }, 404);
  }

  const trimSections = (sections ?? [])
    .filter((s: any) => allowPreview || s.is_enabled)
    .filter((s: any) => s.section_key !== "home-extras")
    .map((s: any) => {
      const content = typeof s.content === "string" ? JSON.parse(s.content) : (s.content ?? {});
      // resolve section cover + leadership portraits from the Media Library
      if (content && typeof content.cover_media_id === "string")
        content.coverMedia = resolveMedia(content.cover_media_id, allowPreview);
      if (Array.isArray(content?.leadership)) {
        content.leadership = content.leadership.map((l: any) => ({
          ...l,
          portraitMedia: resolveMedia(l.portrait_media_id, allowPreview),
        }));
      }
      return {
        sectionKey: s.section_key,
        navLabel: s.nav_label ?? DEFAULT_LABELS[s.section_key] ?? s.section_key,
        isEnabled: s.is_enabled,
        isMandatory: s.is_mandatory,
        displayOrder: s.display_order,
        content,
      };
    });

  const trimNews = (news ?? [])
    .filter((n: any) => allowPreview || n.is_published)
    .map((n: any) => ({
      id: n.id, title: n.title, body: n.body, category: n.category,
      publishedAt: n.published_at ?? null, createdAt: n.created_at,
      media: resolveMedia(n.media_id, allowPreview),
    }));

  const trimGallery = (gallery ?? [])
    .filter((g: any) => allowPreview || g.is_published)
    .map((g: any) => ({
      id: g.id, title: g.title, caption: g.caption, category: g.category,
      altText: g.alt_text ?? null,
      media: resolveMedia(g.media_id, allowPreview),
    }));

  return json({
    slug: (schoolRow as any)?.slug,
    name: (schoolRow as any)?.name,
    abbreviation: (schoolRow as any)?.abbreviation ?? null,
    motto: (schoolRow as any)?.motto ?? null,
    schoolType: (schoolRow as any)?.school_type ?? null,
    address: (schoolRow as any)?.address ?? null,
    city: (schoolRow as any)?.city ?? null,
    country: (schoolRow as any)?.country ?? null,
    contactEmail: (schoolRow as any)?.contact_email ?? null,
    contactPhone: (schoolRow as any)?.contact_phone ?? null,
    whatsapp: (schoolRow as any)?.whatsapp ?? null,
    profile: {
      siteTitle: profile?.site_title ?? null,
      tagline: profile?.tagline ?? null,
      heroHeading: profile?.hero_heading ?? null,
      heroDescription: profile?.hero_description ?? null,
      heroPrimaryCta: profile?.hero_primary_cta ?? null,
      heroSecondaryCta: profile?.hero_secondary_cta ?? null,
      headingFont: profile?.heading_font ?? "serif",
      primaryColor: profile?.primary_colour ?? "#2f7d5a",
      secondaryColor: profile?.secondary_colour ?? null,
      accentColor: profile?.accent_colour ?? null,
      logoMark: profile?.logo_mark ?? null,
      logoMediaId: profile?.logo_media_id ?? null,
      heroMediaId: profile?.hero_media_id ?? null,
      heroMobileMediaId: profile?.hero_mobile_media_id ?? null,
      ogMediaId: profile?.og_media_id ?? null,
      media: {
        logo: resolveMedia(profile?.logo_media_id, allowPreview),
        heroDesktop: resolveMedia(profile?.hero_media_id, allowPreview),
        heroMobile: resolveMedia(profile?.hero_mobile_media_id, allowPreview),
        og: resolveMedia(profile?.og_media_id, allowPreview),
      },
      seoTitle: profile?.seo_title ?? null,
      seoDescription: profile?.seo_description ?? null,
      publicationStatus: profile?.publication_status ?? "draft",
    },
    sections: trimSections,
    news: trimNews,
    gallery: trimGallery,
    preview: allowPreview,
  });
});
