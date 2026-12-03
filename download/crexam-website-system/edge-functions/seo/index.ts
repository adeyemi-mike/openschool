// CREXAM Edge Function — seo
// ---------------------------------------------------------------------------
// Per-tenant sitemap.xml and robots.txt with canonical URLs on the school's
// verified custom domain or the approved slug fallback. Draft/suspended sites
// get a noindex robots.txt and an empty sitemap — nothing unpublished is ever
// advertised to crawlers.
// Route it:  /sitemap.xml -> edge function?path=sitemap.xml&host=<host>
//            /robots.txt  -> edge function?path=robots.txt&host=<host>
// (via vercel.json rewrites or the platform's domain router)
// Deploy: supabase functions deploy seo --no-verify-jwt
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const URL_ = Deno.env.get("SUPABASE_URL")!;
const PLATFORM_DOMAIN = Deno.env.get("CREXAM_PLATFORM_DOMAIN") ?? "creexam.app";
const db = createClient(URL_, SERVICE_ROLE, { auth: { persistSession: false } });

function norm(host: string): string {
  return host.trim().toLowerCase().split(":")[0].replace(/\.$/, "");
}

function origin(host: string, slug: string | null, domain: string | null): string {
  if (domain) return `https://${domain}`;
  if (host.endsWith(`.${PLATFORM_DOMAIN}`)) return `https://${host}`;
  return `https://${PLATFORM_DOMAIN}/school/${slug ?? ""}`;
}

const SECTIONS = ["about", "academics", "admissions", "student-life", "parents", "news", "gallery", "contact"];

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const host = norm(url.searchParams.get("host") ?? req.headers.get("host") ?? "");
  const want = url.searchParams.get("path") ?? "sitemap.xml";
  if (!host) return new Response("missing host", { status: 400 });

  // resolve tenant for this host (custom domain -> subdomain -> none)
  let slug: string | null = null;
  let domain: string | null = null;
  let published = false;
  let siteTitle: string | null = null;

  const { data: byDomain } = await db
    .from("school_domains")
    .select("school_id, schools(slug)")
    .eq("domain", host).eq("is_verified", true).eq("is_active", true)
    .maybeSingle();
  if (byDomain) {
    domain = host;
    slug = (byDomain as any).schools?.slug ?? null;
  } else if (host.endsWith(`.${PLATFORM_DOMAIN}`)) {
    slug = host.slice(0, -(1 + PLATFORM_DOMAIN.length));
  }
  if (slug) {
    const { data: school } = await db
      .from("schools").select("id").eq("slug", slug).eq("is_active", true).maybeSingle();
    const { data: profile } = await db
      .from("school_website_profiles")
      .select("publication_status, site_title")
      .eq("school_id", (school as any)?.id).maybeSingle();
    published = profile?.publication_status === "published";
    siteTitle = profile?.site_title ?? null;
  }

  const base = origin(host, slug, domain);

  if (want === "robots.txt") {
    const body = published
      ? `User-agent: *\nAllow: /\nDisallow: /portal\nDisallow: /admin\nDisallow: /preview\n\nSitemap: ${base}/sitemap.xml\n`
      : `User-agent: *\nDisallow: /\n`;
    return new Response(body, {
      headers: { "content-type": "text/plain; charset=utf-8", "x-robots-tag": published ? "" : "noindex" },
    });
  }

  const urls = published
    ? [`<url><loc>${base}/</loc><changefreq>weekly</changefreq><priority>1.0</priority></url>`,
       ...SECTIONS.map((s) =>
         `<url><loc>${base}/#${s}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`)]
    : [];

  const xml =
    `<?xml version="1.0" encoding="UTF-8"?>\n` +
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n` +
    (siteTitle ? `<!-- ${siteTitle.replace(/--/g, "")} -->\n` : "") +
    urls.join("\n") +
    `\n</urlset>\n`;

  return new Response(xml, { headers: { "content-type": "application/xml; charset=utf-8" } });
});
