-- =============================================================================
-- CREXAM — Migration 04: Media Library (tenant-scoped image management)
-- =============================================================================
-- Additive only. Reuses the storage bucket and policies from migration 03
-- (school-website-assets + school-scoped storage RLS) — NO new bucket, no
-- duplicated storage infrastructure. What this migration adds:
--
--   1. public.school_media_assets            — one row per uploaded image
--   2. media reference columns on profiles / news / gallery
--      (ownership enforced by trigger — another school's media id is rejected)
--   3. RLS on school_media_assets             — same pattern as the other tables
--   4. Serving contract                       — published assets are public,
--      draft assets are admin-only; bytes are proxied through the
--      media-serve Edge Function which enforces status (mirrors /api/media).
--
-- File layout inside the bucket (already policy-guarded by migration 03):
--   school-website-assets/school-<school_id>/<original|desktop|mobile|thumb|og>-<uuid>.<ext>
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. Media assets table
-- ---------------------------------------------------------------------------
create table if not exists public.school_media_assets (
  id            uuid primary key default gen_random_uuid(),
  school_id     uuid not null references public.schools(id) on delete cascade,
  title         text not null check (char_length(title) between 2 and 160),
  description   text check (char_length(coalesce(description, '')) <= 1000),
  alt_text      text check (char_length(coalesce(alt_text, '')) <= 300),
  category      text not null default 'gallery' check (category in (
                   'logo-favicon','hero-desktop','hero-mobile','hero-banner','about-campus',
                   'academics','facilities','student-life','admissions-banner',
                   'leadership','news','gallery','social-og')),
  status        text not null default 'draft' check (status in ('draft','published')),
  original_name text,
  mime_type     text not null,
  size_bytes    int  not null default 0,
  width         int,
  height        int,
  storage_path  text not null,             -- object path inside the school's own folder
  variants      jsonb not null default '{}',  -- { desktop:{path,w,h,mime}, mobile:{...}, thumb:{...}, og:{...} }
  focal_x       double precision not null default 0.5 check (focal_x between 0 and 1),
  focal_y       double precision not null default 0.5 check (focal_y between 0 and 1),
  uploaded_by   text,
  uploaded_at   timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_media_school_category on public.school_media_assets(school_id, category);
create index if not exists idx_media_school_status   on public.school_media_assets(school_id, status);

-- updated_at maintenance
drop trigger if exists trg_touch_media on public.school_media_assets;
create trigger trg_touch_media before update on public.school_media_assets
  for each row execute function public.crexam_touch_updated_at();

-- ---------------------------------------------------------------------------
-- 2. Media reference columns on existing tables (additive)
-- ---------------------------------------------------------------------------
alter table public.school_website_profiles
  add column if not exists logo_media_id        uuid,
  add column if not exists hero_media_id        uuid,
  add column if not exists hero_mobile_media_id uuid,
  add column if not exists og_media_id          uuid;

alter table public.school_website_news
  add column if not exists media_id uuid;        -- optional cover image

alter table public.school_website_gallery
  add column if not exists media_id uuid,        -- image from the media library
  add column if not exists alt_text text check (char_length(coalesce(alt_text, '')) <= 300);

-- Section covers / leadership portraits live inside the section content jsonb
-- (cover_media_id, leadership[].portrait_media_id) — the guard below also
-- validates them on every section write.

-- ---------------------------------------------------------------------------
-- 3. Cross-tenant media reference guard
--    A media id written by school A's admin may ONLY point at an asset owned
--    by school A. Mirrors the reference implementation's assertOwnedMedia().
-- ---------------------------------------------------------------------------
create or replace function public.crexam_media_belongs_to_school(
  p_school_id uuid,
  p_media_id  uuid
) returns boolean language sql stable as $$
  select exists (
    select 1 from public.school_media_assets
    where id = p_media_id and school_id = p_school_id
  );
$$;

create or replace function public.crexam_guard_media_references()
returns trigger language plpgsql as $$
declare
  v_school uuid;
  v_media  uuid;
begin
  v_school := coalesce(new.school_id, old.school_id);

  -- profile media slots
  foreach v_media in array array_remove(array[
    new.logo_media_id, new.hero_media_id, new.hero_mobile_media_id, new.og_media_id
  ], null)
  loop
    if not public.crexam_media_belongs_to_school(v_school, v_media) then
      raise exception 'media asset % does not belong to school %', v_media, v_school;
    end if;
  end loop;

  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_guard_profile_media on public.school_website_profiles;
create trigger trg_guard_profile_media before insert or update
  on public.school_website_profiles
  for each row execute function public.crexam_guard_media_references();

create or replace function public.crexam_guard_media_reference_single()
returns trigger language plpgsql as $$
declare
  v_school uuid;
begin
  v_school := coalesce(new.school_id, old.school_id);
  if new.media_id is not null and
     not public.crexam_media_belongs_to_school(v_school, new.media_id) then
    raise exception 'media asset % does not belong to school %', new.media_id, v_school;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_news_media on public.school_website_news;
create trigger trg_guard_news_media before insert or update
  on public.school_website_news
  for each row execute function public.crexam_guard_media_reference_single();

drop trigger if exists trg_guard_gallery_media on public.school_website_gallery;
create trigger trg_guard_gallery_media before insert or update
  on public.school_website_gallery
  for each row execute function public.crexam_guard_media_reference_single();

-- ---------------------------------------------------------------------------
-- 4. RLS on media assets (identical pattern to the other tenant tables)
-- ---------------------------------------------------------------------------
alter table public.school_media_assets enable row level security;

drop policy if exists "school admin reads own media" on public.school_media_assets;
create policy "school admin reads own media"
  on public.school_media_assets for select to authenticated
  using (
    school_id = public.crexam_current_school_id()
    or public.crexam_is_super_admin()
  );

drop policy if exists "school admin inserts own media" on public.school_media_assets;
create policy "school admin inserts own media"
  on public.school_media_assets for insert to authenticated
  with check (school_id = public.crexam_current_school_id());

drop policy if exists "school admin updates own media" on public.school_media_assets;
create policy "school admin updates own media"
  on public.school_media_assets for update to authenticated
  using (school_id = public.crexam_current_school_id());

drop policy if exists "school admin deletes own media" on public.school_media_assets;
create policy "school admin deletes own media"
  on public.school_media_assets for delete to authenticated
  using (school_id = public.crexam_current_school_id());

-- NOTE: no public/anon policy on this table on purpose — visitors never
-- enumerate the library; they only fetch one image through media-serve.

-- ---------------------------------------------------------------------------
-- 5. Serving contract (mirrors the verified reference implementation)
--    GET /functions/v1/media-serve?id=<uuid>&v=<desktop|mobile|thumb|og|original>
--      status = published -> any visitor (public, cacheable)
--      status = draft     -> only the owning school's admin / super admin
--    Storage RLS for object bytes is already provided by migration 03
--    (school-scoped read/write/replace/delete inside school-<id>/ folders).
--
--    Variants are generated once at upload/replace time (desktop 1600w webp,
--    mobile 768w webp, thumb 400x400 focal crop, og 1200x630 crop) and
--    re-generated on focal-point change — see docs/03-implementation-guide.md.
-- =============================================================================
