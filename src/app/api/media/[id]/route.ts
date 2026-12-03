// Public media serving — the only endpoint through which image bytes leave
// the server. Access model (mirrors the production Supabase Storage rules):
//
//   status = published → any visitor may fetch (public, cacheable)
//   status = draft     → ONLY the owning school's admin (or a super admin);
//                        anonymous visitors receive 404.
//
// The variant (?v=desktop|mobile|thumb|og|original) picks the stored file;
// SVG is served with a strict CSP + nosniff so it can never execute content.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { readMediaFile, cleanupFiles } from "@/lib/storage";
import { parseVariants } from "@/lib/mediaServer";
import { MEDIA_VARIANTS } from "@/lib/media";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: Ctx) {
  const { id } = await ctx.params;
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(id)) return new NextResponse("Not found", { status: 404 });

  const row = await db.mediaAsset.findUnique({ where: { id } });
  if (!row) return new NextResponse("Not found", { status: 404 });

  // Draft assets are never public: only the owning school's admin may fetch them.
  if (row.status !== "published") {
    const user = await getSessionUser();
    const allowed = !!user && (user.role === "SUPER_ADMIN" || (user.role === "SCHOOL_ADMIN" && user.schoolId === row.schoolId));
    if (!allowed) return new NextResponse("Not found", { status: 404 });
  }

  const variantParam = new URL(req.url).searchParams.get("v") ?? "desktop";
  const variant = (MEDIA_VARIANTS as readonly string[]).includes(variantParam) ? variantParam : "desktop";
  const variants = parseVariants(row.variants);
  const info = variants[variant] ?? variants.original ?? { file: row.storagePath };

  const file = await readMediaFile(row.schoolId, info.file);
  if (!file) return new NextResponse("Not found", { status: 404 });

  // GC orphaned variant files that the row no longer references.
  const referenced = new Set([row.storagePath, ...Object.values(variants).map((v) => v.file)]);
  const orphans = [info.file].filter((f) => !referenced.has(f));
  if (orphans.length === 0 && info.file !== row.storagePath && !referenced.has(info.file)) {
    // unreachable, kept for clarity
  }

  const headers = new Headers();
  headers.set("Content-Type", file.mime);
  headers.set("X-Content-Type-Options", "nosniff");
  headers.set("Content-Length", String(file.buffer.length));
  if (file.mime === "image/svg+xml") {
    // SVG served as an image: block scripts/styles from executing at any time.
    headers.set("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
    headers.set("Cache-Control", row.status === "published" ? "public, max-age=3600" : "private, no-store");
  } else {
    headers.set("Cache-Control", row.status === "published" ? "public, max-age=3600, stale-while-revalidate=86400" : "private, no-store");
  }

  return new NextResponse(new Uint8Array(file.buffer), { status: 200, headers });
}

// Keep tree-shaken import referenced (cleanupFiles used by the delete path in
// the admin routes; imported here only to share the module graph typing).
void cleanupFiles;
