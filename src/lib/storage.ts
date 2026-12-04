// Tenant-scoped file storage + image processing for the Media Library.
//
// Storage backend: the Postgres MediaBlob table (base64 rows scoped by
// schoolId) — Vercel's serverless filesystem is read-only/ephemeral, so the
// earlier local-disk folder db/media/<schoolId>/ is no longer usable. The
// school folder concept remains as a (schoolId, path) key inside the table,
// which also mirrors the production object-storage layout
// school-assets/<schoolId>/… in the Supabase reference package.
//
// All functions take the schoolId from the SERVER SESSION only — never from
// the request — so one school can never touch another school's files.

import { randomUUID } from "crypto";
import sharp from "sharp";
import { db } from "@/lib/db";
import {
  MAX_UPLOAD_BYTES, MAX_DIMENSION, ALLOWED_MIME, SVG_MIME, SVG_CATEGORIES,
  CATEGORY_DIMENSION_RULES, type MediaCategory, type MediaVariantInfo,
} from "@/lib/media";

// --- Validation ----------------------------------------------------------------

export type UploadValidation = {
  ok: true;
  buffer: Buffer;
  mimeType: string; // real detected mime, not the claimed one
  width: number | null;
  height: number | null;
  sizeBytes: number;
} | { ok: false; error: string };

/** Full upload validation: claimed mime, size, real-image sniff and dimension rules. */
export async function validateUpload(
  claimedMime: string,
  buffer: Buffer,
  fileName: string,
  category: string
): Promise<UploadValidation> {
  if (buffer.length === 0) return { ok: false, error: "The uploaded file is empty." };
  if (buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: `File is too large (${(buffer.length / 1048576).toFixed(1)} MB). The limit is ${MAX_UPLOAD_BYTES / 1048576} MB.` };
  }

  const looksSvg = claimedMime === SVG_MIME || fileName.toLowerCase().endsWith(".svg");
  if (looksSvg) {
    if (!SVG_CATEGORIES.includes(category as MediaCategory)) {
      return { ok: false, error: "SVG files are only accepted for the logo & favicon category." };
    }
    const text = buffer.toString("utf8").slice(0, 100_000);
    if (!text.includes("<svg")) return { ok: false, error: "The file is not a valid SVG document." };
    const dangerous = /<script|javascript:|onload\s*=|onerror\s*=|<foreignObject|xlink:href\s*=\s*["']\s*data:/i.test(text);
    if (dangerous) return { ok: false, error: "The SVG contains active content (scripts or event handlers) and was rejected." };
    return { ok: true, buffer, mimeType: SVG_MIME, width: null, height: null, sizeBytes: buffer.length };
  }

  if (!ALLOWED_MIME.includes(claimedMime as (typeof ALLOWED_MIME)[number])) {
    return { ok: false, error: `File type ${claimedMime || "(unknown)"} is not allowed. Use JPEG, PNG, WebP${category === "logo-favicon" ? " or SVG" : ""}.` };
  }

  // Sniff the real image format & dimensions — a renamed text file fails here.
  let meta;
  try {
    meta = await sharp(buffer).metadata();
  } catch {
    return { ok: false, error: "The file is not a valid image (could not be decoded)." };
  }
  if (!meta.format || !meta.width || !meta.height) {
    return { ok: false, error: "The file is not a valid image (could not be decoded)." };
  }
  const realMime = `image/${meta.format}`;
  if (!ALLOWED_MIME.includes(realMime as (typeof ALLOWED_MIME)[number])) {
    return { ok: false, error: `The file claims to be ${claimedMime} but is actually ${realMime}. Rejected.` };
  }
  if (meta.width > MAX_DIMENSION || meta.height > MAX_DIMENSION) {
    return { ok: false, error: `Image is ${meta.width}×${meta.height}px — the maximum is ${MAX_DIMENSION}px on either side.` };
  }

  const rule = CATEGORY_DIMENSION_RULES[category as MediaCategory];
  if (rule && (meta.width < rule.minW || meta.height < rule.minH)) {
    return { ok: false, error: `${rule.hint} Uploaded image is ${meta.width}×${meta.height}.` };
  }

  return { ok: true, buffer, mimeType: realMime, width: meta.width, height: meta.height, sizeBytes: buffer.length };
}

// --- Blob storage (Postgres MediaBlob rows) --------------------------------------

function checkKey(schoolId: string, relPath: string) {
  // schoolId comes from the validated session and paths are server-generated;
  // both are also enforced at the table level — this is defense in depth.
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(schoolId)) throw new Error("Invalid school id");
  if (!/^[a-zA-Z0-9._-]+$/.test(relPath)) throw new Error("Invalid media path");
}

/** Store one file into the school's virtual folder. */
async function writeMediaFile(schoolId: string, relPath: string, mime: string, data: Buffer) {
  checkKey(schoolId, relPath);
  await db.mediaBlob.create({
    data: { schoolId, path: relPath, mime, data: data.toString("base64"), sizeBytes: data.length },
  });
}

/** Read one stored file. Returns null when missing. */
async function readStoredFile(schoolId: string, relPath: string): Promise<{ buffer: Buffer; mime: string } | null> {
  checkKey(schoolId, relPath);
  const row = await db.mediaBlob.findUnique({
    where: { schoolId_path: { schoolId, path: relPath } },
    select: { data: true, mime: true },
  });
  if (!row) return null;
  return { buffer: Buffer.from(row.data, "base64"), mime: row.mime };
}

// --- Focal-aware crops -----------------------------------------------------------

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

/** Crop to an exact w×h window positioned by the focal point (cover + focus). */
async function focalCrop(input: Buffer, w: number, h: number, focalX: number, focalY: number) {
  const base = sharp(input);
  const meta = await base.metadata();
  const mw = meta.width ?? w;
  const mh = meta.height ?? h;
  const scale = Math.max(w / mw, h / mh);
  const rw = Math.max(w, Math.round(mw * scale));
  const rh = Math.max(h, Math.round(mh * scale));
  const left = clamp(Math.round((rw - w) * focalX), 0, rw - w);
  const top = clamp(Math.round((rh - h) * focalY), 0, rh - h);
  return base
    .resize(rw, rh, { fit: "cover" })
    .extract({ left, top, width: w, height: h });
}

/** Resize to at most `w` wide (never upscale). */
function fitWidth(input: sharp.Sharp, w: number) {
  return input.resize({ width: w, withoutEnlargement: true });
}

// --- Processing pipeline ---------------------------------------------------------

export type ProcessedAsset = {
  storagePath: string;      // relative path of the preserved original inside the school folder
  variants: Record<string, MediaVariantInfo>;
  mimeType: string;
  width: number | null;
  height: number | null;
  sizeBytes: number;
};

/**
 * Validate + process an uploaded image for a school:
 * - stores the original file,
 * - generates responsive variants (desktop 1600w / mobile 768w / thumb 400×400 focal),
 * - generates an Open Graph 1200×630 focal crop where the category needs it.
 * Returns the stored paths + dimensions.
 */
export async function processAndStoreUpload(
  schoolId: string,
  buffer: Buffer,
  claimedMime: string,
  fileName: string,
  category: string
): Promise<ProcessedAsset | { error: string }> {
  const v = await validateUpload(claimedMime, buffer, fileName, category);
  if (!v.ok) return { error: v.error };

  const key = randomUUID();
  const ext = EXT_BY_MIME[v.mimeType] ?? "bin";

  // 1) preserve the original
  const originalRel = `original-${key}.${ext}`;
  await writeMediaFile(schoolId, originalRel, v.mimeType, v.buffer);

  const variants: Record<string, MediaVariantInfo> = {
    original: { file: originalRel, width: v.width, height: v.height, mime: v.mimeType },
  };

  if (v.mimeType === SVG_MIME) {
    return { storagePath: originalRel, variants, mimeType: v.mimeType, width: null, height: null, sizeBytes: v.sizeBytes };
  }

  // 2) responsive raster variants (webp for fast loading)
  try {
    const desktop = fitWidth(sharp(v.buffer), 1600);
    const desktopBuf = await desktop.webp({ quality: 82 }).toBuffer({ resolveWithObject: true });
    const desktopRel = `desktop-${key}.webp`;
    await writeMediaFile(schoolId, desktopRel, "image/webp", desktopBuf.data);
    variants.desktop = { file: desktopRel, width: desktopBuf.info.width, height: desktopBuf.info.height, mime: "image/webp" };

    const mobile = fitWidth(sharp(v.buffer), 768);
    const mobileBuf = await mobile.webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
    const mobileRel = `mobile-${key}.webp`;
    await writeMediaFile(schoolId, mobileRel, "image/webp", mobileBuf.data);
    variants.mobile = { file: mobileRel, width: mobileBuf.info.width, height: mobileBuf.info.height, mime: "image/webp" };

    const thumb = await focalCrop(v.buffer, 400, 400, 0.5, 0.5);
    const thumbBuf = await thumb.webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
    const thumbRel = `thumb-${key}.webp`;
    await writeMediaFile(schoolId, thumbRel, "image/webp", thumbBuf.data);
    variants.thumb = { file: thumbRel, width: 400, height: 400, mime: "image/webp" };

    // 3) Open Graph crop for categories that feed social preview cards
    const needsOg = ["social-og", "hero-desktop", "hero-banner", "hero-mobile", "admissions-banner"].includes(category);
    if (needsOg) {
      const og = await focalCrop(v.buffer, 1200, 630, 0.5, 0.5);
      const ogBuf = await og.jpeg({ quality: 84 }).toBuffer({ resolveWithObject: true });
      const ogRel = `og-${key}.jpg`;
      await writeMediaFile(schoolId, ogRel, "image/jpeg", ogBuf.data);
      variants.og = { file: ogRel, width: 1200, height: 630, mime: "image/jpeg" };
    }
  } catch (e) {
    await cleanupFiles(schoolId, Object.values(variants).map((x) => x.file)).catch(() => undefined);
    return { error: "Image processing failed — the file may be corrupt or an unsupported variant." };
  }

  return { storagePath: originalRel, variants, mimeType: v.mimeType, width: v.width, height: v.height, sizeBytes: v.sizeBytes };
}

const EXT_BY_MIME: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/svg+xml": "svg",
};

/** Regenerate the focal-dependent variants (thumb + og) after a focal change. */
export async function regenerateFocalVariants(
  schoolId: string,
  originalRel: string,
  focalX: number,
  focalY: number,
  currentVariants: Record<string, MediaVariantInfo>
): Promise<Record<string, MediaVariantInfo>> {
  const stored = await readStoredFile(schoolId, originalRel);
  if (!stored) return currentVariants;
  if (stored.buffer.slice(0, 200).toString("utf8").includes("<svg")) return currentVariants; // svg: no crops
  const buffer = stored.buffer;

  const out = { ...currentVariants };
  const thumb = await focalCrop(buffer, 400, 400, focalX, focalY);
  const thumbBuf = await thumb.webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
  const thumbRel = `thumb-${randomUUID()}.webp`;
  await writeMediaFile(schoolId, thumbRel, "image/webp", thumbBuf.data);
  if (out.thumb) await cleanupFiles(schoolId, [out.thumb.file]).catch(() => undefined);
  out.thumb = { file: thumbRel, width: 400, height: 400, mime: "image/webp" };

  if (out.og) {
    const og = await focalCrop(buffer, 1200, 630, focalX, focalY);
    const ogBuf = await og.jpeg({ quality: 84 }).toBuffer({ resolveWithObject: true });
    const ogRel = `og-${randomUUID()}.jpg`;
    await writeMediaFile(schoolId, ogRel, "image/jpeg", ogBuf.data);
    await cleanupFiles(schoolId, [out.og.file]).catch(() => undefined);
    out.og = { file: ogRel, width: 1200, height: 630, mime: "image/jpeg" };
  }
  return out;
}

/** Read one stored file for serving. Returns null when missing. */
export async function readMediaFile(schoolId: string, relPath: string): Promise<{ buffer: Buffer; mime: string } | null> {
  try {
    return await readStoredFile(schoolId, relPath);
  } catch {
    return null;
  }
}

/** Delete every file of an asset (original + variants). */
export async function cleanupFiles(schoolId: string, relPaths: string[]) {
  const paths = relPaths.filter((p) => /^[a-zA-Z0-9._-]+$/.test(p));
  if (paths.length === 0) return;
  await db.mediaBlob.deleteMany({ where: { schoolId, path: { in: paths } } });
}
