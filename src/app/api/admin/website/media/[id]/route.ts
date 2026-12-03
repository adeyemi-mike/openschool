// Media Library admin API — single asset: detail, metadata update (including
// focal-point repositioning with variant regeneration), publish/unpublish,
// and delete guarded against assets that are still in use.
// Every lookup is scoped by { id, schoolId-from-session } — a foreign asset id
// simply resolves to 404, which is exactly the cross-tenant isolation test.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { writeAudit } from "@/lib/tenant";
import { cleanupFiles, regenerateFocalVariants } from "@/lib/storage";
import { toMediaDTO, parseVariants } from "@/lib/mediaServer";
import { MEDIA_CATEGORIES } from "@/lib/media";
import { z } from "zod";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: Ctx) {
  const user = await requireUser(["SCHOOL_ADMIN", "SUPER_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const { id } = await ctx.params;
  const row = await db.mediaAsset.findFirst({ where: { id, schoolId: user.schoolId } });
  if (!row) return NextResponse.json({ error: "Media asset not found for your school" }, { status: 404 });
  const dto = await toMediaDTO(row);
  return NextResponse.json({ media: dto });
}

export async function PATCH(req: Request, ctx: Ctx) {
  const user = await requireUser(["SCHOOL_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const schoolId = user.schoolId;
  const { id } = await ctx.params;
  const row = await db.mediaAsset.findFirst({ where: { id, schoolId } });
  if (!row) return NextResponse.json({ error: "Media asset not found for your school" }, { status: 404 });

  const body = await req.json().catch(() => null);
  const parsed = z.object({
    title: z.string().trim().min(2).max(160).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    altText: z.string().trim().max(300).nullable().optional(),
    category: z.enum(MEDIA_CATEGORIES).optional(),
    status: z.enum(["draft", "published"]).optional(),
    focalX: z.number().min(0).max(1).optional(),
    focalY: z.number().min(0).max(1).optional(),
  }).safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  const data = parsed.data;

  let variantsJson = row.variants;
  try {
    // Focal change: regenerate the cropped variants (thumb + og) server-side.
    if (data.focalX !== undefined || data.focalY !== undefined) {
      const fx = data.focalX ?? row.focalX;
      const fy = data.focalY ?? row.focalY;
      const current = parseVariants(row.variants);
      const regenerated = await regenerateFocalVariants(schoolId, row.storagePath, fx, fy, current);
      variantsJson = JSON.stringify(regenerated);
    }
  } catch {
    return NextResponse.json({ error: "Could not regenerate image crops for the new focal point." }, { status: 500 });
  }

  await db.mediaAsset.update({
    where: { id: row.id },
    data: {
      ...(data.title !== undefined ? { title: data.title } : {}),
      ...(data.description !== undefined ? { description: data.description || null } : {}),
      ...(data.altText !== undefined ? { altText: data.altText || null } : {}),
      ...(data.category !== undefined ? { category: data.category } : {}),
      ...(data.status !== undefined ? { status: data.status } : {}),
      ...(data.focalX !== undefined ? { focalX: data.focalX } : {}),
      ...(data.focalY !== undefined ? { focalY: data.focalY } : {}),
      ...(variantsJson !== row.variants ? { variants: variantsJson } : {}),
    },
  });

  const actions: string[] = [];
  if (data.status) actions.push(data.status === "published" ? "publish" : "unpublish");
  if (data.title !== undefined) actions.push("edit");
  if (data.focalX !== undefined || data.focalY !== undefined) actions.push("reposition");
  if (data.category) actions.push("recategorise");
  await writeAudit(schoolId, user.email, "media.update", `${row.title}: ${actions.join(", ") || "metadata"}`);

  const fresh = await db.mediaAsset.findUnique({ where: { id: row.id } });
  const dto = fresh ? await toMediaDTO(fresh) : null;
  return NextResponse.json({ ok: true, media: dto });
}

export async function DELETE(_req: Request, ctx: Ctx) {
  const user = await requireUser(["SCHOOL_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const schoolId = user.schoolId;
  const { id } = await ctx.params;
  const row = await db.mediaAsset.findFirst({ where: { id, schoolId } });
  if (!row) return NextResponse.json({ error: "Media asset not found for your school" }, { status: 404 });

  // Guard: refuse deletion while the asset is referenced by the website.
  const dto = await toMediaDTO(row);
  if (dto.inUseBy.length > 0) {
    return NextResponse.json(
      { error: `This image is still in use (${dto.inUseBy.join("; ")}). Remove it from those places first.` },
      { status: 409 }
    );
  }

  const variants = parseVariants(row.variants);
  await cleanupFiles(schoolId, [row.storagePath, ...Object.values(variants).map((v) => v.file).filter((f) => f !== row.storagePath)]);
  await db.mediaAsset.delete({ where: { id: row.id } });
  await writeAudit(schoolId, user.email, "media.delete", row.title);
  return NextResponse.json({ ok: true });
}
