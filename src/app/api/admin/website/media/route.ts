// Media Library admin API — list + upload.
// Session-gated to SCHOOL_ADMIN: the schoolId always comes from the session,
// never from the request, so one school can never see or upload into another
// school's storage folder (production: Supabase Storage RLS mirrors this).
import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { requireUser, rateLimit, clientIp } from "@/lib/auth";
import { writeAudit } from "@/lib/tenant";
import { processAndStoreUpload } from "@/lib/storage";
import { toMediaDTO } from "@/lib/mediaServer";
import { MEDIA_CATEGORIES } from "@/lib/media";

export async function GET(req: Request) {
  const user = await requireUser(["SCHOOL_ADMIN", "SUPER_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const schoolId = user.schoolId;

  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category");
  const status = searchParams.get("status");
  const q = (searchParams.get("q") ?? "").trim().toLowerCase();

  const rows = await db.mediaAsset.findMany({
    where: {
      schoolId,
      ...(category && MEDIA_CATEGORIES.includes(category as (typeof MEDIA_CATEGORIES)[number]) ? { category } : {}),
      ...(status === "draft" || status === "published" ? { status } : {}),
    },
    orderBy: { uploadedAt: "desc" },
  });

  const filtered = q
    ? rows.filter((r) =>
        r.title.toLowerCase().includes(q) ||
        (r.altText ?? "").toLowerCase().includes(q) ||
        (r.description ?? "").toLowerCase().includes(q))
    : rows;

  const media = await Promise.all(filtered.map(toMediaDTO));
  return NextResponse.json({ media, total: rows.length });
}

export async function POST(req: Request) {
  const user = await requireUser(["SCHOOL_ADMIN"]);
  if (!user?.schoolId) return NextResponse.json({ error: "School administrator access required" }, { status: 403 });
  const schoolId = user.schoolId;

  if (!rateLimit(`media-upload:${clientIp(req)}:${user.id}`, 30, 60 * 60 * 1000)) {
    return NextResponse.json({ error: "Too many uploads this hour. Please try again later." }, { status: 429 });
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "Expected a multipart form upload." }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file was uploaded." }, { status: 400 });

  const title = String(form.get("title") ?? "").trim().slice(0, 160) || file.name.replace(/\.[^.]+$/, "") || "Untitled image";
  const description = String(form.get("description") ?? "").trim().slice(0, 1000) || null;
  const altText = String(form.get("altText") ?? "").trim().slice(0, 300) || null;
  const categoryRaw = String(form.get("category") ?? "gallery");
  const category = (MEDIA_CATEGORIES as readonly string[]).includes(categoryRaw) ? categoryRaw : "gallery";
  const status = form.get("status") === "published" ? "published" : "draft";

  const buffer = Buffer.from(await file.arrayBuffer());
  const result = await processAndStoreUpload(schoolId, buffer, file.type || "", file.name, category);
  if ("error" in result) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const created = await db.mediaAsset.create({
    data: {
      schoolId,
      title,
      description,
      altText,
      category,
      status,
      originalName: file.name.slice(0, 200),
      mimeType: result.mimeType,
      sizeBytes: result.sizeBytes,
      width: result.width,
      height: result.height,
      storagePath: result.storagePath,
      variants: JSON.stringify(result.variants),
      uploadedBy: user.email,
    },
  });

  await writeAudit(schoolId, user.email, "media.upload", `${title} (${category}, ${status})`);
  const dto = await toMediaDTO(created);
  return NextResponse.json({ ok: true, media: dto }, { status: 201 });
}
