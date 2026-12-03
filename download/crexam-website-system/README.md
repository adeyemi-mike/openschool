# CREXAM — Reusable Tenant-Configurable School Website System
## Implementation & verification package

One application, one database, one authentication system — every school gets its
own independently branded public website, its own content, its own domain and
its own portal access. This package contains everything built and verified
against the five priorities, plus the production artifacts to apply to the
CREXAM Supabase project.

```
crexam-website-system/
├── docs/
│   ├── 01-architecture-and-audit.md   # architecture + existing-system audit
│   ├── 02-verification-report.md      # EXECUTED results: 84/84 automated + browser journeys
│   ├── 03-implementation-guide.md     # step-by-step apply to the Lovable/Supabase project
│   ├── 04-manual-acceptance-checklist.md  # human browser checklist (two schools)
│   └── 05-deployment-and-rollback.md  # deploy sequence, rollback SQL, Vercel/DNS
├── supabase/
│   ├── migrations/
│   │   ├── 01_website_schema.sql     # additive, reviewed-first (ADAPT markers)
│   │   ├── 02_rls_policies.sql       # the tenant-isolation core (RLS + publication trigger)
│   │   ├── 03_storage_and_provisioning.sql  # school-scoped storage + default provisioning
│   │   └── 04_media_library.sql      # media_assets table + RLS + cross-tenant media
│   │                                 # reference guards (reuses bucket 03 — no new bucket)
│   └── rls-test-harness.sql          # isolation attack suite to run on staging (self-rollback)
├── edge-functions/
│   ├── tenant-resolve/               # host -> school (domain -> subdomain -> slug)
│   ├── site-bundle/                  # narrow public interface (published-only; admin
│   │                                 # preview; resolves Media Library refs incl. drafts)
│   ├── media-serve/                  # NEW: status-gated image gateway (published public,
│   │                                 # drafts admin-only; variant selection; SVG CSP)
│   ├── admissions-submit/            # validated, rate-limited public applications
│   └── seo/                          # per-tenant sitemap.xml + robots.txt
├── middleware/
│   └── vercel-tenant-middleware.ts   # custom-domain routing for Next deployments
├── web/                              # portable frontend from the verified reference
│   └── src/... (see web/README.md)   # incl. Media Library UI + pickers + renderer
└── tests/
    ├── acceptance.mjs                 # the 84-assertion suite (re-runnable)
    └── acceptance-results.json        # machine-readable results of the final run
```

## Status against the five priorities

| Priority | Status |
|---|---|
| 1. Website Management (branding, pages, news, gallery, preview, drafts, publish) | **Verified — 15/15 executed** |
| 1b. Media Library (upload, organise, reuse, replace, delete; 13 categories; drafts private) | **Verified — 31/31 executed** (included in the 84 total) |
| 2. Tenant persistence + isolation (school-id scoping, cross-school denial, incl. media) | **Verified — 13/13 executed**; production RLS provided |
| 3. Portal integration (shared login, role/tenant redirect, cross-school rejection) | **Verified — 10/10 executed** |
| 4. Admissions (stored against correct school, admin-only visibility) | **Verified — 7/7 executed** |
| 5. Domains, publishing, SEO, production readiness | **Verified — 10/10 executed**; production artifacts provided |

Every "verified" line above was actually executed against the running
reference implementation (see `docs/02-verification-report.md` for the full
table with observed outputs). Production artifacts were NOT applied to any
live Supabase project — apply them with `docs/03-implementation-guide.md`.

## Key security properties (design, enforced and tested)

- Tenant resolution is server-side; a browser-supplied slug/domain only ever
  identifies a public website, never authorises anything.
- Every write is scoped by the session's school membership (reference) /
  RLS policies (production) — `school_id` from the request body is ignored.
- Media Library: every asset, upload, read, replace and delete is scoped to
  the session school; cross-school media ids are rejected on write; draft
  images are never served publicly; deletion is blocked while in use.
- One shared authentication system; accounts from another school are rejected
  at tenant-branded portal entries.
- Draft content is served only to the owning school's admin (preview) or the
  platform super admin.
- No arbitrary CSS/JS/HTML from tenants — validated colours, fonts, logo
  marks, typed JSON content and screened images only (SVG active content
  rejected; uploads sniffed for their real format and dimensions).
- Public site data leaves only through the narrow `site-bundle` function;
  image bytes leave only through the status-gated `media-serve` gateway.
- Admissions submissions never create student accounts.

## Start here

1. Read `docs/02-verification-report.md` (what is already proven).
2. Complete the pre-flight audit in `docs/01-architecture-and-audit.md` §3
   against your production repo.
3. Follow `docs/03-implementation-guide.md` in order; finish with
   `docs/04-manual-acceptance-checklist.md`.
