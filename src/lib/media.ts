// Media library domain rules shared by server and client code.
// The 12 required image categories cover logo/favicon, hero images (desktop
// and mobile), about/campus, academics, facilities, student life, admissions
// banners, leadership portraits, news, gallery and social/OG images.

export const MEDIA_CATEGORIES = [
  "logo-favicon",
  "hero-desktop",
  "hero-mobile",
  "hero-banner",
  "about-campus",
  "academics",
  "facilities",
  "student-life",
  "admissions-banner",
  "leadership",
  "news",
  "gallery",
  "social-og",
] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export const MEDIA_CATEGORY_LABELS: Record<MediaCategory, string> = {
  "logo-favicon": "Logo & favicon",
  "hero-desktop": "Hero — desktop",
  "hero-mobile": "Hero — mobile",
  "hero-banner": "Homepage banner",
  "about-campus": "About & campus",
  academics: "Academics, classrooms & labs",
  facilities: "Facilities, library & ICT",
  "student-life": "Student life & clubs",
  "admissions-banner": "Admissions banners",
  leadership: "Principal & leadership",
  news: "News & announcements",
  gallery: "School gallery",
  "social-og": "Social sharing & Open Graph",
};

export const MEDIA_STATUSES = ["draft", "published"] as const;
export type MediaStatus = (typeof MEDIA_STATUSES)[number];

// Variant names served by /api/media/[id]?v=<variant>
export const MEDIA_VARIANTS = ["original", "desktop", "mobile", "thumb", "og"] as const;
export type MediaVariant = (typeof MEDIA_VARIANTS)[number];

// --- Upload validation rules -------------------------------------------------

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024; // 8 MB
export const MAX_DIMENSION = 5000; // reject absurdly large images

export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;
export const SVG_MIME = "image/svg+xml";
// SVG is only accepted for the logo/favicon category and is content-screened.
export const SVG_CATEGORIES: MediaCategory[] = ["logo-favicon"];

export const CATEGORY_DIMENSION_RULES: Partial<Record<MediaCategory, { minW: number; minH: number; hint: string }>> = {
  "hero-desktop": { minW: 1200, minH: 600, hint: "Desktop hero images should be at least 1200×600 (1600×900 recommended)." },
  "hero-mobile": { minW: 800, minH: 600, hint: "Mobile hero images should be at least 800×600." },
  "hero-banner": { minW: 1200, minH: 500, hint: "Homepage banners should be at least 1200×500." },
  "admissions-banner": { minW: 1200, minH: 400, hint: "Admissions banners should be at least 1200×400." },
  "social-og": { minW: 1200, minH: 630, hint: "Open Graph images should be 1200×630 (larger is accepted and centre-cropped)." },
  "logo-favicon": { minW: 64, minH: 64, hint: "Logo images should be at least 64×64." },
};

// --- DTOs ---------------------------------------------------------------------

export type MediaVariantInfo = { file: string; width: number | null; height: number | null; mime: string };

export type MediaAssetDTO = {
  id: string;
  title: string;
  description: string | null;
  altText: string | null;
  category: string;
  status: string;
  originalName: string | null;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  focalX: number;
  focalY: number;
  uploadedBy: string | null;
  uploadedAt: string;
  updatedAt: string;
  urls: Record<string, string>; // variant name -> URL
  inUseBy: string[]; // human-readable usage list, e.g. ["Hero (desktop)", "Gallery ×2"]
};

// A resolved media reference inside the public site bundle. Draft assets only
// appear in bundle.preview mode so administrators can preview before publish.
export type MediaRef = {
  id: string;
  url: string;
  mobileUrl: string | null;
  thumbUrl: string;
  alt: string | null;
  caption: string | null;
  focalX: number;
  focalY: number;
  width: number | null;
  height: number | null;
  status: string;
  category: string;
};

export function mediaUrl(id: string, variant: MediaVariant = "desktop"): string {
  return `/api/media/${id}?v=${variant}`;
}
