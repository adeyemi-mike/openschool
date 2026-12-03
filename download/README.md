# CREXAM Deliverables

Main package this session:

- `crexam-website-system/` — the complete school website system package
  (production Supabase migrations + RLS + RLS test harness — now including
  migration 04 for the Media Library — five Edge Functions (tenant-resolve,
  site-bundle, media-serve, admissions-submit, seo), Vercel middleware,
  portable verified frontend including the Media Library admin UI and
  media-aware website renderer, the 84/84 acceptance suite + results, and
  five documentation files).
- `crexam-website-system.zip` — the same package, zipped.

The runnable reference application lives in the project workspace
(`src/`, `prisma/`, `tests/`) and is the environment against which the
84/84 acceptance results in the package were executed (53 original
assertions + 31 Media Library assertions, all passing; plus browser
journeys through the real admin UI, including a UI upload that rendered
on the public site with its alt text).
