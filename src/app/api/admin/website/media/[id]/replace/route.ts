// Media Library admin API — replace an asset's binary content while keeping
// its id, metadata, focal point and every place it is used. Old files are
// cleaned up. Scoped by the session schoolId; another school's asset id is 404.
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { writeAudit } from "@/lib/tenant";
import { processAndStoreUpload, cleanupFiles } from "@/lib/storage";
import { toMediaDTO, parseVariants } from "@/lib/mediaServer";

type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: Ctx) {
  const user = await requireUser(["SCHOOL_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const schoolId = user.schoolId;
  const { id } = await ctx.params;
  const row = await db.mediaAsset.findFirst({ where: { id, schoolId } });
  if (!row) return NextResponse.json({ error: "Media asset not found for your school" }, { status: 404 });

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart form upload." }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No replacement file was uploaded." }, { status: 400 });

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await processAndStoreUpload(schoolId, buffer, file.type || "", file.name, row.category);
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });

  // Remove the previous files only after the new ones are safely stored.
  const oldVariants = parseVariants(row.variants);
  await cleanupFiles(schoolId, [row.storagePath, ...Object.values(oldVariants).map((v) => v.file).filter((f) => f !== row.storagePath)]);

  const updated = await db.mediaAsset.update({
    where: { id: row.id },
    data: {
      originalName: file.name.slice(0, 200),
      mimeType: result.mimeType,
      sizeBytes: result.sizeBytes,
      width: result.width,
      height: result.height,
      storagePath: result.storagePath,
      variants: JSON.stringify(result.variants),
    },
  });

  await writeAudit(schoolId, user.email, "media.replace", row.title);
  const dto = await toMediaDTO(updated);
  return NextResponse.json({ ok: true, media: dto });
}
