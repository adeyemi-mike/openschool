-- =============================================================================
-- CREXAM — Migration 03: storage buckets, provisioning, updated_at plumbing
-- =============================================================================
-- Non-destructive: creates one public bucket for published website assets and
-- one PRIVATE bucket for admissions documents; school admins can only write
-- inside their own school's folder; nobody can touch another school's files.
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Buckets
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('school-website-assets', 'school-website-assets', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('admissions-documents', 'admissions-documents', false)   -- PRIVATE
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Published website assets (public read, school-scoped write)
-- Path convention: school-website-assets/school-<school_id>/<filename>
-- ---------------------------------------------------------------------------
drop policy if exists "public read school website assets" on storage.objects;
create policy "public read school website assets"
  on storage.objects for select to public
  using (bucket_id = 'school-website-assets');

drop policy if exists "school admin uploads own school assets" on storage.objects;
create policy "school admin uploads own school assets"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'school-website-assets'
    and (storage.foldername(name))[1] = 'school-' || public.crexam_current_school_id()::text
  );

drop policy if exists "school admin replaces own school assets" on storage.objects;
create policy "school admin replaces own school assets"
  on storage.objects for update to authenticated
  using (
    bucket_id = 'school-website-assets'
    and (storage.foldername(name))[1] = 'school-' || public.crexam_current_school_id()::text
  );

drop policy if exists "school admin removes own school assets" on storage.objects;
create policy "school admin removes own school assets"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'school-website-assets'
    and (storage.foldername(name))[1] = 'school-' || public.crexam_current_school_id()::text
  );

-- ---------------------------------------------------------------------------
-- Admissions documents (PRIVATE: no public policy at all; uploads and reads
-- happen through Edge Functions with the service role)
-- ---------------------------------------------------------------------------
drop policy if exists "school admin reads own admissions documents" on storage.objects;
create policy "school admin reads own admissions documents"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'admissions-documents'
    and (storage.foldername(name))[1] = 'school-' || public.crexam_current_school_id()::text
  );

-- ---------------------------------------------------------------------------
-- Default provisioning — called when a new school is approved onboarded.
-- Idempotent: safe to call multiple times.
-- ---------------------------------------------------------------------------
create or replace function public.provision_school_website(target_school uuid)
returns void
language plpgsql security definer set search_path = public as $$
begin
  insert into public.school_website_profiles (school_id)
  values (target_school)
  on conflict (school_id) do nothing;

  insert into public.school_website_sections (school_id, section_key, nav_label, display_order, is_mandatory, content)
  values
    (target_school, 'about',        'About',        1, false, '{}'::jsonb),
    (target_school, 'academics',    'Academics',    2, false, '{}'::jsonb),
    (target_school, 'admissions',  'Admissions',   3, true,  '{"session":"","classesAvailable":[],"requirements":[],"procedure":[],"requiredDocuments":[],"entranceExamInfo":"","deadlines":"","feesNote":"","scholarships":"","faq":[],"contactEmail":"","contactPhone":""}'::jsonb),
    (target_school, 'student-life', 'Student Life', 4, false, '{}'::jsonb),
    (target_school, 'parents',      'Parents',      5, false, '{}'::jsonb),
    (target_school, 'news',         'News',         6, false, '{}'::jsonb),
    (target_school, 'gallery',      'Gallery',      7, false, '{}'::jsonb),
    (target_school, 'contact',      'Contact',      8, true,  '{}'::jsonb),
    (target_school, 'home-extras',  'Home extras', 99, false, '{"introduction":"","features":[],"stats":[],"testimonials":[],"admissionAnnouncement":""}'::jsonb)
  on conflict (school_id, section_key) do nothing;
end;
$$;

-- Optional automatic provisioning (OFF by default — enable consciously):
-- create trigger trg_provision_school_website
--   after insert on public.schools
--   for each row execute function public.provision_school_website_trigger();

-- ---------------------------------------------------------------------------
-- updated_at maintenance
-- ---------------------------------------------------------------------------
create or replace function public.crexam_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_touch_sections on public.school_website_sections;
create trigger trg_touch_sections before update on public.school_website_sections
  for each row execute function public.crexam_touch_updated_at();
drop trigger if exists trg_touch_news on public.school_website_news;
create trigger trg_touch_news before update on public.school_website_news
  for each row execute function public.crexam_touch_updated_at();
drop trigger if exists trg_touch_gallery on public.school_website_gallery;
create trigger trg_touch_gallery before update on public.school_website_gallery
  for each row execute function public.crexam_touch_updated_at();
drop trigger if exists trg_touch_enquiries on public.school_admission_enquiries;
create trigger trg_touch_enquiries before update on public.school_admission_enquiries
  for each row execute function public.crexam_touch_updated_at();
