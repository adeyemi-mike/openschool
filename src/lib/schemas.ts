// Shared types + zod schemas for the tenant website system.
// Typed, validated content structures — no giant unstructured blob, and
// never arbitrary user-supplied CSS/JS or unsafe HTML.

import { z } from "zod";

export const ROLES = ["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER", "PARENT", "STUDENT"] as const;
export type Role = (typeof ROLES)[number];

export const SECTION_KEYS = [
  "about",
  "academics",
  "admissions",
  "student-life",
  "parents",
  "news",
  "gallery",
  "contact",
] as const;
export type SectionKey = (typeof SECTION_KEYS)[number];

export const PUBLICATION_STATUSES = ["draft", "published", "suspended"] as const;
export type PublicationStatus = (typeof PUBLICATION_STATUSES)[number];

const shortText = z.string().trim().max(200);
const para = z.string().trim().max(5000);
// Media library reference: an id of a MediaAsset owned by the SAME school
// (ownership is enforced server-side on every write).
const mediaRef = z.string().trim().min(1).max(64).nullable();

// --- Section content schemas (one typed shape per section key) ---

export const AboutContentSchema = z.object({
  history: para.default(""),
  mission: para.default(""),
  vision: para.default(""),
  coreValues: z.array(z.object({ title: shortText, description: para })).default([]),
  leadership: z.array(z.object({
    name: shortText,
    role: shortText,
    bio: para,
    portraitMediaId: mediaRef.optional(), // portrait from the Media Library
  })).default([]),
  principalMessage: z.object({ title: shortText.default("Principal's Message"), body: para.default("") }).default({ title: "Principal's Message", body: "" }),
  facilities: z.array(z.object({ name: shortText, description: para })).default([]),
  coverMediaId: mediaRef.optional(), // campus image shown as the page banner
});
// The bundle flavour of the content: the stored fields plus the media refs
// resolved server-side (see getSiteBundle) for public and preview rendering.
export type AboutContent = {
  history?: string;
  mission?: string;
  vision?: string;
  coverMediaId?: string | null;
  coverMedia?: SiteMediaRef | null;
  coreValues?: { title: string; description: string }[];
  leadership?: { name: string; role: string; bio: string; portraitMediaId?: string | null; portraitMedia?: SiteMediaRef | null }[];
  principalMessage?: { title: string; body: string };
  facilities?: { name: string; description: string }[];
};

export const AcademicsContentSchema = z.object({
  intro: para.default(""),
  approach: para.default(""),
  coverMediaId: mediaRef.optional(),
  levels: z.array(z.object({
    name: shortText,
    description: para,
    subjects: z.array(shortText).default([]),
  })).default([]),
  departments: z.array(z.object({ name: shortText, description: para })).default([]),
});
export type AcademicsContent = z.infer<typeof AcademicsContentSchema> & { coverMedia?: SiteMediaRef | null };

export const AdmissionsContentSchema = z.object({
  session: shortText.default(""),
  coverMediaId: mediaRef.optional(), // admissions banner image
  classesAvailable: z.array(shortText).default([]),
  requirements: z.array(para).default([]),
  procedure: z.array(z.object({ step: shortText, detail: para })).default([]),
  requiredDocuments: z.array(shortText).default([]),
  entranceExamInfo: para.default(""),
  deadlines: para.default(""),
  feesNote: para.default(""),
  scholarships: para.default(""),
  faq: z.array(z.object({ q: shortText, a: para })).default([]),
  contactEmail: z.string().trim().email().or(z.literal("")).default(""),
  contactPhone: shortText.default(""),
});
export type AdmissionsContent = z.infer<typeof AdmissionsContentSchema> & { coverMedia?: SiteMediaRef | null };

export const StudentLifeContentSchema = z.object({
  intro: para.default(""),
  coverMediaId: mediaRef.optional(),
  clubs: z.array(z.object({ name: shortText, description: para })).default([]),
  activities: z.array(z.object({ name: shortText, description: para })).default([]),
  sports: para.default(""),
});
export type StudentLifeContent = z.infer<typeof StudentLifeContentSchema> & { coverMedia?: SiteMediaRef | null };

export const ParentsContentSchema = z.object({
  intro: para.default(""),
  communication: para.default(""),
  calendar: para.default(""),
});
export type ParentsContent = z.infer<typeof ParentsContentSchema>;

export const NewsContentSchema = z.object({
  intro: para.default(""),
});
export const GalleryContentSchema = z.object({
  intro: para.default(""),
});
export const ContactContentSchema = z.object({
  officeHours: para.default(""),
  note: para.default(""),
});

// Home page content lives on the profile (hero etc.) plus this extra block
export const HomeExtrasSchema = z.object({
  introduction: para.default(""),
  features: z.array(z.object({ title: shortText, description: para })).default([]),
  stats: z.array(z.object({ label: shortText, value: shortText })).default([]),
  testimonials: z.array(z.object({ name: shortText, role: shortText, quote: para })).default([]),
  admissionAnnouncement: para.default(""),
});
export type HomeExtras = z.infer<typeof HomeExtrasSchema>;

// The home extras are stored as a special WebsiteSection with key "home-extras"
export const SECTION_SCHEMAS: Record<string, z.ZodTypeAny> = {
  about: AboutContentSchema,
  academics: AcademicsContentSchema,
  admissions: AdmissionsContentSchema,
  "student-life": StudentLifeContentSchema,
  parents: ParentsContentSchema,
  news: NewsContentSchema,
  gallery: GalleryContentSchema,
  contact: ContactContentSchema,
  "home-extras": HomeExtrasSchema,
};

export const DEFAULT_SECTION_LABELS: Record<string, string> = {
  about: "About",
  academics: "Academics",
  admissions: "Admissions",
  "student-life": "Student Life",
  parents: "Parents",
  news: "News",
  gallery: "Gallery",
  contact: "Contact",
};

// --- Branding validation ---

export const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

export const ProfileConfigSchema = z.object({
  // Nullable fields round-trip: the admin UI sends the full profile draft,
  // and unset database columns serialise as null — so every nullable column
  // must validate as null here (zod's .optional() alone only allows undefined).
  siteTitle: shortText.nullable().optional(),
  tagline: para.nullable().optional(),
  heroHeading: shortText.nullable().optional(),
  heroDescription: para.nullable().optional(),
  heroPrimaryCta: shortText.nullable().optional(),
  heroSecondaryCta: shortText.nullable().optional(),
  headingFont: z.enum(["serif", "sans"]).optional(),
  primaryColor: z.string().regex(HEX_COLOR).optional(),
  secondaryColor: z.string().regex(HEX_COLOR).or(z.literal("")).nullable().optional(),
  accentColor: z.string().regex(HEX_COLOR).or(z.literal("")).nullable().optional(),
  logoMark: z.enum(["shield", "book", "star", "arch"]).nullable().optional(),
  heroImage: z.enum(["gradient-1", "gradient-2", "gradient-3"]).nullable().optional(),
  // Uploaded media slots (MediaAsset ids, ownership enforced server-side).
  // null or "" clears the slot.
  logoMediaId: z.string().trim().max(64).or(z.literal("")).nullable().optional(),
  heroMediaId: z.string().trim().max(64).or(z.literal("")).nullable().optional(),
  heroMobileMediaId: z.string().trim().max(64).or(z.literal("")).nullable().optional(),
  ogMediaId: z.string().trim().max(64).or(z.literal("")).nullable().optional(),
  seoTitle: shortText.nullable().optional(),
  seoDescription: para.nullable().optional(),
  publicationStatus: z.enum(PUBLICATION_STATUSES).optional(),
});
export type ProfileConfig = z.infer<typeof ProfileConfigSchema>;

// --- Admissions application (public form) ---

export const AdmissionsApplicationSchema = z.object({
  slug: shortText.min(1),
  student: z.object({
    firstName: shortText.min(1, "First name is required"),
    lastName: shortText.min(1, "Last name is required"),
    dob: z.string().trim().regex(/^\d{4}-\d{2}(-\d{2})?$/, "Use a valid date (YYYY-MM-DD)").optional().or(z.literal("")),
    gender: z.enum(["male", "female", "unspecified"]).default("unspecified"),
  }),
  guardian: z.object({
    name: shortText.min(1, "Guardian name is required"),
    email: z.string().trim().email("A valid email address is required"),
    phone: shortText.optional(),
    relationship: z.enum(["Parent", "Guardian", "Sponsor"]).default("Parent"),
  }),
  classApplied: shortText.min(1, "Select the class you are applying for"),
  previousSchool: shortText.optional(),
  address: shortText.optional(),
  notes: para.optional(),
});
export type AdmissionsApplication = z.infer<typeof AdmissionsApplicationSchema>;

// --- Login ---

export const LoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  schoolSlug: shortText.optional(), // tenant context when entering from a school site
});

export type SectionDTO = {
  sectionKey: string;
  navLabel: string;
  isEnabled: boolean;
  isMandatory: boolean;
  displayOrder: number;
  content: Record<string, unknown>;
};

// A resolved media reference on the public bundle (see lib/media.ts MediaRef).
// Draft media only appears when bundle.preview is set (admin preview).
export type SiteMediaRef = {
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

export type SiteBundle = {
  slug: string;
  name: string;
  abbreviation: string | null;
  motto: string | null;
  tagline: string | null;
  schoolType: string;
  address: string | null;
  city: string | null;
  country: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  whatsapp: string | null;
  profile: {
    siteTitle: string | null;
    tagline: string | null;
    heroHeading: string | null;
    heroDescription: string | null;
    heroPrimaryCta: string | null;
    heroSecondaryCta: string | null;
    headingFont: string;
    primaryColor: string;
    secondaryColor: string | null;
    accentColor: string | null;
    logoMark: string | null;
    heroImage: string | null;
    logoMediaId: string | null;
    heroMediaId: string | null;
    heroMobileMediaId: string | null;
    ogMediaId: string | null;
    media: {
      logo: SiteMediaRef | null;
      heroDesktop: SiteMediaRef | null;
      heroMobile: SiteMediaRef | null;
      og: SiteMediaRef | null;
    } | null;
    seoTitle: string | null;
    seoDescription: string | null;
    publicationStatus: string;
  };
  sections: SectionDTO[];
  news: { id: string; title: string; body: string; category: string; publishedAt: string | null; createdAt: string; media: SiteMediaRef | null }[];
  gallery: { id: string; title: string; caption: string | null; category: string; gradientFrom: string; gradientTo: string; media: SiteMediaRef | null; altText: string | null }[];
  preview?: boolean; // set when an authenticated admin previews a draft
};
