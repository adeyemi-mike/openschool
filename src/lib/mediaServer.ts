// Server-side media helpers: DTO mapping, usage tracking, ownership checks.
// Every function receives schoolId from the authenticated session.

import { db } from "@/lib/db";
import { mediaUrl, MEDIA_VARIANTS, type MediaAssetDTO, type MediaRef, type MediaVariantInfo } from "@/lib/media";

type AssetRow = {
  id: string; schoolId: string; title: string; description: string | null; altText: string | null;
  category: string; status: string; originalName: string | null; mimeType: string; sizeBytes: number;
  width: number | null; height: number | null; variants: string | null; focalX: number; focalY: number;
  uploadedBy: string | null; uploadedAt: Date; updatedAt: Date;
};

export function parseVariants(json: string | null): Record<string, MediaVariantInfo> {
  if (!json) return {};
  try {
    const raw = JSON.parse(json);
    if (typeof raw !== "object" || raw === null) return {};
    const out: Record<string, MediaVariantInfo> = {};
    for (const [name, v] of Object.entries(raw as Record<string, unknown>)) {
      const info = v as { file?: unknown; width?: unknown; height?: unknown; mime?: unknown };
      if (typeof info.file === "string") {
        out[name] = {
          file: info.file,
          width: typeof info.width === "number" ? info.width : null,
          height: typeof info.height === "number" ? info.height : null,
          mime: typeof info.mime === "string" ? info.mime : "application/octet-stream",
        };
      }
    }
    return out;
  } catch {
    return {};
  }
}

function buildUrls(id: string, variants: Record<string, MediaVariantInfo>): Record<string, string> {
  const urls: Record<string, string> = {};
  for (const v of MEDIA_VARIANTS) {
    if (variants[v]) urls[v] = mediaUrl(id, v);
  }
  if (!urls.original) urls.original = mediaUrl(id, "original");
  return urls;
}

/** Where is this asset currently referenced? Used for delete-guards and admin hints. */
async function computeUsage(schoolId: string, assetId: string): Promise<string[]> {
  const uses: string[] = [];
  const profile = await db.websiteProfile.findUnique({ where: { schoolId } });
  if (profile) {
    if (profile.heroMediaId === assetId) uses.push("Homepage hero (desktop)");
    if (profile.heroMobileMediaId === assetId) uses.push("Homepage hero (mobile)");
    if (profile.logoMediaId === assetId) uses.push("Logo / favicon");
    if (profile.ogMediaId === assetId) uses.push("Social / Open Graph image");
  }
  const galleryCount = await db.galleryItem.count({ where: { schoolId, mediaId: assetId } });
  if (galleryCount > 0) uses.push(`Gallery ×${galleryCount}`);
  const newsCount = await db.newsItem.count({ where: { schoolId, mediaId: assetId } });
  if (newsCount > 0) uses.push(`News ×${newsCount}`);
  const sections = await db.websiteSection.findMany({ where: { schoolId }, select: { sectionKey: true, content: true } });
  for (const s of sections) {
    try {
      const content = JSON.parse(s.content) as { coverMediaId?: string; leadership?: { portraitMediaId?: string }[] };
      if (content.coverMediaId === assetId) uses.push(`Section cover: ${s.sectionKey}`);
      if (content.leadership?.some((l) => l.portraitMediaId === assetId)) uses.push(`Leadership portrait (${s.sectionKey})`);
    } catch { /* ignore malformed rows */ }
  }
  return [...new Set(uses)];
}

export async function toMediaDTO(row: AssetRow): Promise<MediaAssetDTO> {
  const variants = parseVariants(row.variants);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    altText: row.altText,
    category: row.category,
    status: row.status,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    width: row.width,
    height: row.height,
    focalX: row.focalX,
    focalY: row.focalY,
    uploadedBy: row.uploadedBy,
    uploadedAt: row.uploadedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    urls: buildUrls(row.id, variants),
    inUseBy: await computeUsage(row.schoolId, row.id),
  };
}

/** Resolve a MediaRef for the public site bundle. Returns null when the asset
 *  does not exist, belongs to another school, or is a draft in public mode. */
export async function resolveMediaRef(
  schoolId: string,
  mediaId: string | null | undefined,
  opts: { allowDraft: boolean }
): Promise<MediaRef | null> {
  if (!mediaId) return null;
  const row = await db.mediaAsset.findFirst({
    where: { id: mediaId, schoolId }, // tenant scope — another school's id never resolves
  });
  if (!row) return null;
  if (row.status !== "published" && !opts.allowDraft) return null;
  const variants = parseVariants(row.variants);
  return {
    id: row.id,
    url: variants.desktop ? mediaUrl(row.id, "desktop") : mediaUrl(row.id, "original"),
    mobileUrl: variants.mobile ? mediaUrl(row.id, "mobile") : null,
    thumbUrl: variants.thumb ? mediaUrl(row.id, "thumb") : mediaUrl(row.id, "original"),
    alt: row.altText,
    caption: row.description,
    focalX: row.focalX,
    focalY: row.focalY,
    width: row.width,
    height: row.height,
    status: row.status,
    category: row.category,
  };
}

/** Verify an asset belongs to the session's school (for profile/gallery/news slots). */
export async function assertOwnedMedia(schoolId: string, mediaId: string): Promise<boolean> {
  const count = await db.mediaAsset.count({ where: { id: mediaId, schoolId } });
  return count > 0;
}
