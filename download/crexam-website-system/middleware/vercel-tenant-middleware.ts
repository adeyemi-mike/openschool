// CREXAM — Vercel middleware for custom school domains (Next.js deployments)
// ---------------------------------------------------------------------------
// The production CREXAM frontend serves every school from ONE deployment:
//   * a verified custom domain (added in Vercel per school, DNS CNAME to
//     cname.vercel-dns.com) — the middleware rewrites to the shared app and
//     tags the request with the resolved school slug;
//   * `<slug>.<platform-domain>` subdomains (requires a wildcard domain on the
//     Vercel project — verify this is enabled before relying on it);
//   * the primary domain with /school/<slug> fallback routes.
//
// The middleware ONLY identifies a tenant for rendering. It never authenticates
// anyone: portal access always goes through the existing CREXAM Supabase auth.
// The browser slug tag must never be trusted for protected data — protected
// queries are authorised by Supabase RLS from the session, not from this header.
// ---------------------------------------------------------------------------

import { NextResponse, type NextRequest } from "next/server";

const PLATFORM_DOMAIN = process.env.CREXAM_PLATFORM_DOMAIN ?? "creexam.app";
const SUPABASE_URL = process.env.SUPABASE_URL!;
const SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE_KEY!; // server-side only

async function resolveSchool(host: string): Promise<string | null> {
  // custom domain lookup — cached by Vercel edge between invocations
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/school_domains?select=schools(slug)&domain=eq.${host}&is_verified=eq.true&is_active=eq.true`,
    { headers: { apikey: SERVICE_ROLE, Authorization: `Bearer ${SERVICE_ROLE}` } },
  );
  if (!res.ok) return null;
  const rows = await res.json();
  return rows?.[0]?.schools?.slug ?? null;
}

export async function middleware(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").toLowerCase().split(":")[0];
  const isPlatform = host === PLATFORM_DOMAIN || host === `www.${PLATFORM_DOMAIN}`;

  let slug: string | null = null;
  if (!isPlatform) {
    if (host.endsWith(`.${PLATFORM_DOMAIN}`)) {
      slug = host.slice(0, -(1 + PLATFORM_DOMAIN.length)); // subdomain
    } else {
      slug = await resolveSchool(host); // verified custom domain
    }
  }

  if (slug) {
    const res = NextResponse.rewrite(new URL(`/?school=${encodeURIComponent(slug)}`, req.url));
    res.headers.set("x-creexam-school", slug);
    return res;
  }
  return NextResponse.next();
}

export const config = {
  // Run for every path except Vercel internals and the existing CREXAM portal
  // routes (those are already authenticated app routes on the primary host).
  matcher: ["/((?!_vercel|api|auth|portal).*)"],
};
