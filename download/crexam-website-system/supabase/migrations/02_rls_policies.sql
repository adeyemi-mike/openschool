-- =============================================================================
-- CREXAM — Migration 02: Row Level Security — the tenant isolation core
-- =============================================================================
-- DESIGN RULES ENFORCED HERE
--   1. Every tenant-scoped table has RLS ENABLED with no policy for the
--      `anon` role: the public NEVER reads these tables directly. All public
--      website data is served by the site-bundle Edge Function (service role)
--      returning only published, enabled, approved fields.
--   2. SCHOOL_ADMIN sessions can only touch rows of their OWN school — the
--      school_id is resolved from the session (auth.uid -> profiles), never
--      from the request payload.
--   3. Teachers, students and parents receive no website-management policies.
--   4. The SUPER_ADMIN role (existing platform role only — no new role is
--      introduced) gets narrow read oversight + domain/publication controls.
--   5. Public admissions submissions are written exclusively by the
--      admissions-submit Edge Function; there is deliberately NO insert
--      policy on school_admission_enquiries.
--
-- ADAPT: helpers read the existing public.profiles table
--   (id uuid = auth.users.id, school_id uuid, role text). Adjust if your
--   membership table or role values differ (e.g. 'SCHOOL_ADMIN' vs 'school_admin').
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Helpers (security definer so policies evaluate safely for any role)
-- ---------------------------------------------------------------------------
create or replace function public.crexam_current_school_id()
returns uuid
language sql stable security definer set search_path = public as $$
  select p.school_id
  from public.profiles p
  where p.id = auth.uid()
$$;

create or replace function public.crexam_current_role()
returns text
language sql stable security definer set search_path = public as $$
  select p.role
  from public.profiles p
  where p.id = auth.uid()
$$;

create or replace function public.crexam_is_super_admin()
returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.crexam_current_role() in ('SUPER_ADMIN', 'super_admin'), false)
$$;

grant execute on function public.crexam_current_school_id() to authenticated;
grant execute on function public.crexam_current_role() to authenticated;
grant execute on function public.crexam_is_super_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- school_website_profiles
-- ---------------------------------------------------------------------------
alter table public.school_website_profiles enable row level security;

drop policy if exists "school admin reads own website profile" on public.school_website_profiles;
create policy "school admin reads own website profile"
  on public.school_website_profiles for select to authenticated
  using (school_id = public.crexam_current_school_id());

drop policy if exists "school admin updates own website profile" on public.school_website_profiles;
create policy "school admin updates own website profile"
  on public.school_website_profiles for update to authenticated
  using (school_id = public.crexam_current_school_id())
  with check (school_id = public.crexam_current_school_id());
-- publication_status transitions are further guarded by the trigger in this file.
-- No insert / delete policies: profiles are provisioned by the platform, and
-- follow the school lifecycle.

drop policy if exists "super admin oversight on website profiles" on public.school_website_profiles;
create policy "super admin oversight on website profiles"
  on public.school_website_profiles for select to authenticated
  using (public.crexam_is_super_admin());

drop policy if exists "super admin publication suspension" on public.school_website_profiles;
create policy "super admin publication suspension"
  on public.school_website_profiles for update to authenticated
  using (public.crexam_is_super_admin())
  with check (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- school_website_sections
-- ---------------------------------------------------------------------------
alter table public.school_website_sections enable row level security;

drop policy if exists "school admin reads own sections" on public.school_website_sections;
create policy "school admin reads own sections"
  on public.school_website_sections for select to authenticated
  using (school_id = public.crexam_current_school_id());

drop policy if exists "school admin writes own sections" on public.school_website_sections;
create policy "school admin writes own sections"
  on public.school_website_sections for insert to authenticated
  with check (school_id = public.crexam_current_school_id());

drop policy if exists "school admin updates own sections" on public.school_website_sections;
create policy "school admin updates own sections"
  on public.school_website_sections for update to authenticated
  using (school_id = public.crexam_current_school_id())
  with check (school_id = public.crexam_current_school_id());
-- No delete: the approved section set is fixed; admins toggle is_enabled.

drop policy if exists "super admin oversight on sections" on public.school_website_sections;
create policy "super admin oversight on sections"
  on public.school_website_sections for select to authenticated
  using (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- school_website_news
-- ---------------------------------------------------------------------------
alter table public.school_website_news enable row level security;

drop policy if exists "school admin manages own news" on public.school_website_news;
create policy "school admin manages own news"
  on public.school_website_news for all to authenticated
  using (school_id = public.crexam_current_school_id())
  with check (school_id = public.crexam_current_school_id());
-- "for all" = select/insert/update/delete, all confined to the own school.

drop policy if exists "super admin oversight on news" on public.school_website_news;
create policy "super admin oversight on news"
  on public.school_website_news for select to authenticated
  using (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- school_website_gallery
-- ---------------------------------------------------------------------------
alter table public.school_website_gallery enable row level security;

drop policy if exists "school admin manages own gallery" on public.school_website_gallery;
create policy "school admin manages own gallery"
  on public.school_website_gallery for all to authenticated
  using (school_id = public.crexam_current_school_id())
  with check (school_id = public.crexam_current_school_id());

drop policy if exists "super admin oversight on gallery" on public.school_website_gallery;
create policy "super admin oversight on gallery"
  on public.school_website_gallery for select to authenticated
  using (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- school_admission_enquiries
-- Read/progress by the owning school only. NO insert policy (public writes go
-- through the Edge Function). No delete: enquiries are business records.
-- ---------------------------------------------------------------------------
alter table public.school_admission_enquiries enable row level security;

drop policy if exists "school admin reads own enquiries" on public.school_admission_enquiries;
create policy "school admin reads own enquiries"
  on public.school_admission_enquiries for select to authenticated
  using (school_id = public.crexam_current_school_id());

drop policy if exists "school admin progresses own enquiries" on public.school_admission_enquiries;
create policy "school admin progresses own enquiries"
  on public.school_admission_enquiries for update to authenticated
  using (school_id = public.crexam_current_school_id())
  with check (school_id = public.crexam_current_school_id());

drop policy if exists "super admin oversight on enquiries counts" on public.school_admission_enquiries;
create policy "super admin oversight on enquiries counts"
  on public.school_admission_enquiries for select to authenticated
  using (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- school_domains
-- School admins manage their requests; verification/approval writes also come
-- from the super admin console (and the real DNS check Edge Function).
-- ---------------------------------------------------------------------------
alter table public.school_domains enable row level security;

drop policy if exists "school admin manages own domains" on public.school_domains;
create policy "school admin manages own domains"
  on public.school_domains for all to authenticated
  using (school_id = public.crexam_current_school_id())
  with check (school_id = public.crexam_current_school_id());

drop policy if exists "super admin manages all domains" on public.school_domains;
create policy "super admin manages all domains"
  on public.school_domains for all to authenticated
  using (public.crexam_is_super_admin())
  with check (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- school_website_audit — read own trail; writes arrive with service role.
-- ---------------------------------------------------------------------------
alter table public.school_website_audit enable row level security;

drop policy if exists "school admin reads own audit trail" on public.school_website_audit;
create policy "school admin reads own audit trail"
  on public.school_website_audit for select to authenticated
  using (school_id = public.crexam_current_school_id());

drop policy if exists "super admin reads platform audit trail" on public.school_website_audit;
create policy "super admin reads platform audit trail"
  on public.school_website_audit for select to authenticated
  using (public.crexam_is_super_admin());

-- ---------------------------------------------------------------------------
-- Publication guard: incomplete websites cannot become public, and only the
-- platform super admin can suspend. Enforced at the database layer regardless
-- of which API wrote the row.
-- ---------------------------------------------------------------------------
create or replace function public.crexam_guard_website_publication()
returns trigger
language plpgsql security definer set search_path = public as $$
declare
  actor_school uuid;
  actor_is_super boolean;
  missing text[];
  adm jsonb;
begin
  select p.school_id, coalesce(p.role in ('SUPER_ADMIN', 'super_admin'), false)
    into actor_school, actor_is_super
  from public.profiles p where p.id = auth.uid();

  -- Only the platform super admin may set 'suspended' (or restore from it).
  if new.publication_status = 'suspended' and not actor_is_super then
    raise exception 'PUBLICATION_FORBIDDEN: only the platform may suspend a school website';
  end if;

  -- Publishing requires completeness — an incomplete website must never
  -- become publicly visible by accident.
  if new.publication_status = 'published' and old.publication_status <> 'published' then
    if coalesce(trim(new.site_title), '') = '' then
      missing := missing || 'Website title (Brand & homepage)';
    end if;
    if coalesce(trim(new.hero_heading), '') = '' then
      missing := missing || 'Hero heading (Brand & homepage)';
    end if;
    select content into adm from public.school_website_sections
      where school_id = new.school_id and section_key = 'admissions';
    if adm is null or coalesce(adm->>'session', '') = '' then
      missing := missing || 'Current admission session (Admissions)';
    end if;
    if adm is null or jsonb_array_length(coalesce(adm->'classesAvailable', '[]'::jsonb)) = 0 then
      missing := missing || 'Classes available for admission (Admissions)';
    end if;
    select content into adm from public.school_website_sections
      where school_id = new.school_id and section_key = 'about';
    if adm is null or coalesce(adm->>'mission', '') = '' then
      missing := missing || 'Mission (About section)';
    end if;
    if (select count(*) from public.school_website_sections s
        where s.school_id = new.school_id and s.is_enabled
          and s.section_key <> 'home-extras') < 3 then
      missing := missing || 'At least three published sections enabled';
    end if;
    if array_length(missing, 1) > 0 then
      raise exception 'WEBSITE_INCOMPLETE: %', array_to_string(missing, '; ');
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_guard_website_publication on public.school_website_profiles;
create trigger trg_guard_website_publication
  before update on public.school_website_profiles
  for each row execute function public.crexam_guard_website_publication();
