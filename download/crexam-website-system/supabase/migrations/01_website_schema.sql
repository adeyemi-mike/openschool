-- =============================================================================
-- CREXAM — Reusable tenant-configurable school website system
-- Migration 01: website schema (NEW tables only — nothing existing is altered)
-- =============================================================================
-- REVIEW BEFORE APPLYING. This migration is non-destructive and additive:
--   * no DROP, no RENAME, no modification of any existing column or table;
--   * every new table is created with `if not exists`;
--   * it does not touch the examination/CBT/results tables, the auth schema
--     or any existing RLS policy.
--
-- ADAPT (1 required): the tenant table in your CREXAM project is referenced as
--   public.schools (id uuid primary key). If your schools/tenants table is named
--   differently, replace `public.schools` in every FOREIGN KEY below.
--
-- ADAPT (2 required): the role/membership table is referenced as
--   public.profiles (id uuid = auth.users.id, school_id uuid, role text).
--   Update the two helper functions in migration 02 if your naming differs.
--
-- Apply with: Supabase SQL editor (review first) or `supabase db push`.
-- Never apply automatically to the shared production project.
-- =============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- school_website_profiles — one website configuration per school (1:1)
-- ---------------------------------------------------------------------------
create table if not exists public.school_website_profiles (
  id                 uuid primary key default gen_random_uuid(),
  school_id          uuid not null unique references public.schools(id) on delete cascade,
  template_key       text not null default 'classic'
                       check (template_key in ('classic', 'modern', 'compact')),
  -- Branding (validated ranges only — never arbitrary CSS/JS)
  site_title         text check (char_length(coalesce(site_title, '')) <= 200),
  tagline            text check (char_length(coalesce(tagline, '')) <= 200),
  hero_heading       text check (char_length(coalesce(hero_heading, '')) <= 200),
  hero_description   text check (char_length(coalesce(hero_description, '')) <= 5000),
  hero_primary_cta   text check (char_length(coalesce(hero_primary_cta, '')) <= 200),
  hero_secondary_cta text check (char_length(coalesce(hero_secondary_cta, '')) <= 200),
  heading_font       text not null default 'serif' check (heading_font in ('serif', 'sans')),
  primary_colour     text not null default '#2f7d5a' check (primary_colour ~ '^#[0-9a-fA-F]{6}$'),
  secondary_colour   text check (coalesce(secondary_colour, '') = '' or secondary_colour ~ '^#[0-9a-fA-F]{6}$'),
  accent_colour      text check (coalesce(accent_colour, '') = '' or accent_colour ~ '^#[0-9a-fA-F]{6}$'),
  logo_mark          text check (logo_mark in ('shield', 'book', 'star', 'arch')),
  -- Storage paths in the school-website-assets bucket (validated at upload)
  logo_path          text,
  favicon_path       text,
  hero_image_path    text,
  -- SEO
  seo_title          text check (char_length(coalesce(seo_title, '')) <= 200),
  seo_description    text check (char_length(coalesce(seo_description, '')) <= 5000),
  -- Publication control
  publication_status text not null default 'draft'
                       check (publication_status in ('draft', 'published', 'suspended')),
  is_enabled         boolean not null default true,
  onboarding_step    int  not null default 0 check (onboarding_step between 0 and 9),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- school_website_sections — configurable sections / navigation per school
-- content is typed JSON validated by the Edge Function layer (zod), never
-- free-form HTML. Section keys are the fixed approved set.
-- ---------------------------------------------------------------------------
create table if not exists public.school_website_sections (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  section_key   text not null check (section_key in (
                  'about', 'academics', 'admissions', 'student-life',
                  'parents', 'news', 'gallery', 'contact', 'home-extras')),
  nav_label     text check (char_length(coalesce(nav_label, '')) <= 40),
  is_enabled    boolean not null default true,
  is_mandatory  boolean not null default false,      -- admissions/contact cannot be disabled
  display_order int not null default 0 check (display_order between 0 and 99),
  content       jsonb not null default '{}'::jsonb, -- validated typed payload
  updated_at    timestamptz not null default now(),
  created_at    timestamptz not null default now(),
  unique (school_id, section_key)
);
create index if not exists school_website_sections_school_order_idx
  on public.school_website_sections (school_id, display_order);

-- ---------------------------------------------------------------------------
-- school_website_news — tenant-scoped announcements with draft capability
-- ---------------------------------------------------------------------------
create table if not exists public.school_website_news (
  id           uuid primary key default gen_random_uuid(),
  school_id    uuid not null references public.schools(id) on delete cascade,
  title        text not null check (char_length(title) between 3 and 160),
  body         text not null check (char_length(body) between 3 and 5000),
  category     text not null default 'Announcement' check (char_length(category) <= 60),
  image_path   text,                                -- optional, approved upload
  is_published boolean not null default false,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists school_website_news_school_idx
  on public.school_website_news (school_id, is_published, published_at desc);

-- ---------------------------------------------------------------------------
-- school_website_gallery — tenant-scoped media records
-- (binary assets live in the school-scoped storage bucket, paths here)
-- ---------------------------------------------------------------------------
create table if not exists public.school_website_gallery (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  title         text not null check (char_length(title) between 2 and 120),
  caption       text check (char_length(coalesce(caption, '')) <= 400),
  category      text not null default 'Campus Life' check (char_length(category) <= 60),
  storage_path  text,                               -- school-website-assets path
  is_published  boolean not null default true,
  display_order int not null default 0 check (display_order between 0 and 99),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists school_website_gallery_school_idx
  on public.school_website_gallery (school_id, display_order);

-- ---------------------------------------------------------------------------
-- school_admission_enquiries — public admissions submissions.
-- Deliberately separate from any PillarsConnect/CREXAM sales-lead entity and
-- from student records: an enquiry NEVER becomes an authorised student.
-- Inserts happen ONLY through the admissions-submit Edge Function
-- (service role, validated, rate-limited) — there is no anon insert policy.
-- ---------------------------------------------------------------------------
create table if not exists public.school_admission_enquiries (
  id                  uuid primary key default gen_random_uuid(),
  school_id           uuid not null references public.schools(id) on delete cascade,
  reference_code      text not null unique,
  student_first_name  text not null check (char_length(student_first_name) between 1 and 200),
  student_last_name   text not null check (char_length(student_last_name) between 1 and 200),
  student_dob         text check (coalesce(student_dob, '') ~ '^(\d{4}-\d{2}(-\d{2})?)?$'),
  student_gender      text not null default 'unspecified'
                        check (student_gender in ('male', 'female', 'unspecified')),
  class_applied       text not null,
  guardian_name       text not null,
  guardian_email      text not null,
  guardian_phone      text,
  guardian_relationship text not null default 'Parent'
                        check (guardian_relationship in ('Parent', 'Guardian', 'Sponsor')),
  address             text,
  previous_school     text,
  notes               text,
  status              text not null default 'new'
                        check (status in ('new', 'reviewed', 'accepted', 'rejected')),
  submitted_at        timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index if not exists school_admission_enquiries_school_idx
  on public.school_admission_enquiries (school_id, status, submitted_at desc);

-- ---------------------------------------------------------------------------
-- school_domains — verified custom domains, one per school, platform-approved
-- ---------------------------------------------------------------------------
create table if not exists public.school_domains (
  id                 uuid primary key default gen_random_uuid(),
  school_id          uuid not null references public.schools(id) on delete cascade,
  domain             text not null unique
                       check (domain ~ '^[a-z0-9-]+(\.[a-z0-9-]+)+$' and char_length(domain) <= 253),
  is_verified        boolean not null default false,
  verification_token text not null default ('creexam-verify-' || encode(gen_random_bytes(6), 'hex')),
  is_active          boolean not null default false,  -- only verified domains may activate
  requested_at       timestamptz not null default now(),
  verified_at        timestamptz,
  activated_at       timestamptz
);
create index if not exists school_domains_school_idx on public.school_domains (school_id);

-- ---------------------------------------------------------------------------
-- school_website_audit — audit trail for website management actions
-- (writes happen through the admin Edge Functions / triggers with service role;
--  school admins read their own school's trail)
-- ---------------------------------------------------------------------------
create table if not exists public.school_website_audit (
  id          uuid primary key default gen_random_uuid(),
  school_id   uuid references public.schools(id) on delete cascade,  -- null = platform event
  actor_email text,
  action      text not null,   -- update.profile | publish.website | domain.verify | ...
  detail      text,
  created_at  timestamptz not null default now()
);
create index if not exists school_website_audit_school_idx
  on public.school_website_audit (school_id, created_at desc);

-- ---------------------------------------------------------------------------
-- school_rate_limits — database-backed limiter for public submissions
-- (no external service introduced; window reset by the admissions function)
-- ---------------------------------------------------------------------------
create table if not exists public.school_rate_limits (
  bucket_key   text primary key,
  hits         int not null default 0,
  window_start timestamptz not null default now()
);
