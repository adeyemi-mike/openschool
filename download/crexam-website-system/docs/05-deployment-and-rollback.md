# CREXAM — Deployment and Rollback Instructions

## Production safety rules honoured by this package

Shared production Supabase backend (Lovable preview + Vercel production):

1. No database reset, no dropping tables, no renaming production columns.
2. All migrations here are additive and `if not exists`-guarded.
3. No synthetic records are inserted into production by these files.
4. Nothing here applies migrations, changes DNS, or deploys automatically.
5. Service-role keys appear only inside Edge Function code (server-side).

## Deployment sequence (each step is a deliberate human action)

| # | Action | Where | Reversibility |
|---|---|---|---|
| 1 | Review + apply `01_website_schema.sql` (after ADAPT edits) | Supabase SQL editor (staging first) | `drop table ... cascade` — safe: no existing table references them |
| 2 | Review + apply `02_rls_policies.sql` | same | `drop policy` per policy (names are listed) — existing tables' RLS untouched |
| 3 | Apply `03_storage_and_provisioning.sql` (two new buckets + provisioning fn) | same | buckets/policies removable; function droppable |
| 3b | Apply `04_media_library.sql` (media_assets table + RLS + guards; NO new bucket) | same | fully droppable — see rollback block |
| 4 | Run `rls-test-harness.sql` | staging SQL editor | self-rolling-back (`raise` at end) |
| 5 | Deploy the five Edge Functions | `supabase functions deploy <name> --no-verify-jwt` | delete function |
| 6 | Merge the frontend (components from `web/`) into the Lovable project; deploy through the normal Lovable/Vercel flow | git | git revert |
| 7 | Provision per-school defaults: `select provision_school_website('<id>');` | SQL editor, per school | rows deletable |
| 8 | Per-school domain: add domain in Vercel + school sets DNS CNAME; verify TXT token; activate | Vercel console + school_domains | deactivate domain, remove from Vercel |
| 9 | School admin completes wizard → publish | Website Management UI | unpublish (one click) |

## Rollback procedures

**Frontend:** revert the merge commit in the Lovable project and redeploy.
The database changes are backward compatible — the old frontend simply does
not use the new tables.

**Edge Functions:** `supabase functions delete <name>` (or redeploy a previous
version). The public website depends on `site-bundle`; deleting it makes
school sites unreachable — schedule with schools.

**Database (full manual rollback, in this order):**

```sql
-- 0. media library (migration 04)
drop trigger if exists trg_guard_profile_media on public.school_website_profiles;
drop trigger if exists trg_guard_news_media on public.school_website_news;
drop trigger if exists trg_guard_gallery_media on public.school_website_gallery;
alter table public.school_website_profiles
  drop column if exists logo_media_id, drop column if exists hero_media_id,
  drop column if exists hero_mobile_media_id, drop column if exists og_media_id;
alter table public.school_website_news drop column if exists media_id;
alter table public.school_website_gallery
  drop column if exists media_id, drop column if exists alt_text;
drop table if exists public.school_media_assets;
drop function if exists public.crexam_guard_media_references();
drop function if exists public.crexam_guard_media_reference_single();
drop function if exists public.crexam_media_belongs_to_school(uuid, uuid);
-- 1. publication guard trigger
drop trigger if exists trg_guard_website_publication on public.school_website_profiles;
-- 2. audit tables
drop table if exists public.school_website_audit;
drop table if exists public.school_rate_limits;
-- 3. website content tables
drop table if exists public.school_admission_enquiries;
drop table if exists public.school_website_gallery;
drop table if exists public.school_website_news;
drop table if exists public.school_website_sections;
drop table if exists public.school_website_profiles;
drop table if exists public.school_domains;
-- 4. helper functions
drop function if exists public.crexam_current_school_id();
drop function if exists public.crexam_current_role();
drop function if exists public.crexam_is_super_admin();
drop function if exists public.provision_school_website(uuid);
drop function if exists public.crexam_guard_website_publication();
```

**Storage rollback:** remove the two policies created for the new buckets and
delete the buckets (`school-website-assets`, `admissions-documents`) — assets
are only website media; nothing pre-existing is affected. NOTE: migration 04
created NO new bucket (it reuses `school-website-assets`), so rolling back the
Media Library never requires bucket surgery — deleting the media rows above
plus the schools' `school-<id>/` objects (if desired) is sufficient.

**Emergency publication stop:** a school site can be hidden instantly without
any code change:
`update school_website_profiles set publication_status='suspended' where school_id='<id>';`
(only the platform super admin may do this — the trigger enforces it), or
suspend from the super-admin console.

## Vercel / DNS specifics (per school — manual, never automated)

1. Custom domain: school adds a CNAME to `cname.vercel-dns.com`; you add the
   domain to the Vercel project; Vercel issues the TLS certificate.
2. Subdomain scheme (`<slug>.creexam.app`): requires a wildcard domain on the
   Vercel project — confirm this is enabled before promising subdomains.
3. After the domain resolves: school admin requests it in Website Management →
   Domain tab → places the `creexam-verify-<token>` TXT record → platform
   verifies → activate. Only then does `tenant-resolve` serve the school.
4. SEO routes: map `/sitemap.xml` and `/robots.txt` to the `seo` Edge
   Function (via `vercel.json` rewrites passing `host`), so each tenant gets
   its own sitemap/robots with canonical URLs on its verified domain.

## Monitoring after rollout

- Watch `school_website_audit` for unexpected `publish.website` /
  `domain.*` events.
- Watch 4xx/5xx on the four Edge Functions in the Supabase dashboard.
- After the first publish per school, re-check the manual acceptance
  checklist sections G (SEO/publication) for that school.
