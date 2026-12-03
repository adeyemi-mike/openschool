-- =============================================================================
-- CREXAM — RLS tenant-isolation test harness
-- =============================================================================
-- HOW TO RUN (staging Supabase project first, never production):
--   1. Apply migrations 01-03.
--   2. In Authentication -> Users, create two test users (or use two existing
--      staging school-admin accounts):
--        admin-a@staging.test  -> profiles row: role 'SCHOOL_ADMIN', school_id = <SCHOOL_A>
--        admin-b@staging.test  -> profiles row: role 'SCHOOL_ADMIN', school_id = <SCHOOL_B>
--      and put their auth.users id values into the constants below.
--   3. Paste this whole file into the Supabase SQL editor and run it.
--      It executes inside a transaction and ROLLS BACK — nothing is persisted.
--
-- Every query prints its actual result next to the EXPECTED value.
-- The suite passes when every printed line equals its EXPECTED.
-- =============================================================================

do $$
declare
  user_a text := '<AUTH_USERS_ID_ADMIN_A>';   -- e.g. '3f9c....-....'
  user_b text := '<AUTH_USERS_ID_ADMIN_B>';
  school_a text := '<SCHOOL_A_ID>';
  school_b text := '<SCHOOL_B_ID>';
  v_count int;
  v_msg text;
begin
  -- ---------------------------------------------------------------- setup
  perform set_config('request.jwt.claims',
    json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- ------------------------------------------------- A reads A's rows only
  select count(*) into v_count from public.school_website_profiles
    where school_id = school_a::uuid;
  raise notice 'A sees own profile rows: % (EXPECTED 1)', v_count;

  select count(*) into v_count from public.school_website_profiles;
  raise notice 'A sees total profile rows: % (EXPECTED 1 — B''s profile must be invisible)', v_count;

  -- ------------------------------------------------- cross-tenant UPDATE
  update public.school_website_profiles set site_title = 'hijacked'
    where school_id = school_b::uuid;
  get diagnostics v_count = row_count;
  raise notice 'A cross-school update touched rows: % (EXPECTED 0)', v_count;

  perform set_config('request.jwt.claims', json_build_object('sub', user_b, 'role', 'authenticated')::text, true);
  select site_title into v_msg from public.school_website_profiles where school_id = school_b::uuid;
  raise notice 'B''s site_title after A''s cross-school update attempt: "%" (EXPECTED: original value, not "hijacked")', v_msg;

  -- ------------------------------------------------- A cannot read B's news
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  select count(*) into v_count from public.school_website_news where school_id = school_b::uuid;
  raise notice 'A sees B news rows: % (EXPECTED 0)', v_count;

  select count(*) into v_count from public.school_admission_enquiries where school_id = school_b::uuid;
  raise notice 'A sees B enquiries: % (EXPECTED 0)', v_count;

  select count(*) into v_count from public.school_admission_enquiries where school_id = school_a::uuid;
  raise notice 'A sees own enquiries: % (EXPECTED >=0, filtered only to own school)', v_count;

  -- ------------------------------------------------- anon gets NOTHING
  set local role anon;
  select count(*) into v_count from public.school_website_profiles;
  raise notice 'anon sees profile rows: % (EXPECTED 0)', v_count;
  select count(*) into v_count from public.school_website_sections;
  raise notice 'anon sees section rows: % (EXPECTED 0 — public data only via the site-bundle Edge Function)', v_count;
  select count(*) into v_count from public.school_website_news;
  raise notice 'anon sees news rows: % (EXPECTED 0)', v_count;
  select count(*) into v_count from public.school_admission_enquiries;
  raise notice 'anon sees enquiry rows: % (EXPECTED 0)', v_count;

  -- anon insert attempt on enquiries must fail outright (no anon insert policy)
  begin
    insert into public.school_admission_enquiries (school_id, reference_code, student_first_name, student_last_name, class_applied, guardian_name, guardian_email)
    values (school_a::uuid, 'ATTACK-001', 'X', 'Y', 'Primary 1', 'Z', 'z@test.test');
    raise notice 'anon insert into enquiries: ALLOWED (EXPECTED: must FAIL — this is a CRITICAL failure)';
  exception when others then
    raise notice 'anon insert into enquiries: BLOCKED (%) (EXPECTED: BLOCKED)', sqlerrm;
  end;

  -- ------------------------------------------- other roles get no website mgmt
  perform set_config('request.jwt.claims',
    json_build_object('sub', '<AUTH_USERS_ID_STUDENT_A>', 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into v_count from public.school_website_sections;
  raise notice 'student sees website section rows: % (EXPECTED 0 — no website-management policies for student/parent/teacher roles)', v_count;

  -- ------------------------------------------------------- suspension guard
  perform set_config('request.jwt.claims', json_build_object('sub', user_a, 'role', 'authenticated')::text, true);
  begin
    update public.school_website_profiles set publication_status = 'suspended'
      where school_id = school_a::uuid;
    raise notice 'school admin sets suspended: ALLOWED (EXPECTED: must FAIL — platform-only control)';
  exception when others then
    raise notice 'school admin sets suspended: BLOCKED (%) (EXPECTED: BLOCKED)', sqlerrm;
  end;

  -- publish-guard: an incomplete profile cannot be published
  begin
    update public.school_website_profiles set publication_status = 'published'
      where school_id = school_a::uuid and coalesce(site_title, '') = '';
    raise notice 'incomplete site publish: ALLOWED (EXPECTED: must FAIL with WEBSITE_INCOMPLETE)';
  exception when others then
    raise notice 'incomplete site publish: BLOCKED (%) (EXPECTED: BLOCKED with WEBSITE_INCOMPLETE)', sqlerrm;
  end;

  raise notice 'RLS harness finished — verify every line above matches its EXPECTED value.';
  raise exception 'ROLLBACK: harness always aborts so no test data persists';
end;
$$;
