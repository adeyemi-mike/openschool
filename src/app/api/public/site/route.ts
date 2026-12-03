// Public school website endpoint — the narrowly scoped public interface.
// Resolves the tenant server-side (slug fallback, or verified+active domain),
// and returns ONLY the published bundle. Draft content never leaves unless the
// requester is an authenticated admin of that exact school (preview=true).
import { NextResponse } from "next/server";
import { resolveTenant, getSiteBundle } from "@/lib/tenant";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const slug = searchParams.get("slug");
  const domain = searchParams.get("domain");
  const preview = searchParams.get("preview") === "1";

  if (!slug && !domain) {
    return NextResponse.json({ error: "Missing school identifier" }, { status: 400 });
  }

  const tenant = domain
    ? await resolveTenant(domain, "domain")
    : await resolveTenant(slug!, "slug");

  if (!tenant) {
    return NextResponse.json({ error: "School website not found", code: "not_found" }, { status: 404 });
  }

  const school = await db.school.findUnique({ where: { id: tenant.id }, select: { id: true, isActive: true } });
  if (!school?.isActive) {
    return NextResponse.json({ error: "School website not found", code: "not_found" }, { status: 404 });
  }

  // Preview requires an authenticated SCHOOL_ADMIN of this school or a super admin.
  let allowPreview = false;
  if (preview) {
    const user = await getSessionUser();
    allowPreview = !!user && (user.role === "SUPER_ADMIN" || (user.role === "SCHOOL_ADMIN" && user.schoolId === tenant.id));
  }

  const bundle = await getSiteBundle(tenant.id, { preview: allowPreview });
  if (!bundle) {
    return NextResponse.json({ error: "This website is not published yet.", code: "not_published" }, { status: 404 });
  }
  return NextResponse.json(bundle);
}
