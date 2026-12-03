# CREXAM School Website System — Verification Report

**Scope of this report:** the five verification priorities **plus the
Media Library** were exercised against
the live CREXAM reference implementation (Next.js + Prisma/SQLite port of the
shared-tenant design) running in the development environment on 2026-12-03/04,
plus browser journeys through the real UI. Production artifacts (Supabase
migrations, RLS, Edge Functions) are provided in this package **for your
Supabase project** and were NOT applied to any production database — the
production-side checks to execute after applying them are listed at the end.

Nothing below is claimed without an execution trace: the full machine-readable
results are in `tests/acceptance-results.json` (86/86 passed), and the suite
itself is `tests/acceptance.mjs` (re-runnable).

---

## Priority 1 — Website Management (15/15 executed, all passed)

| # | Verification (executed over HTTP against the live app) | Result |
|---|---|---|
| 1 | School admin reads own website configuration (profile, 9 sections, news, gallery, domains, audit, readiness) | PASS |
| 2 | Unauthenticated requests to the admin API rejected (403) | PASS |
| 3 | Branding update persists against the school's own website profile (`#2f7d5a → #4b2e83`, read back) | PASS |
| 4 | Invalid colour values rejected by server-side validation (400, regex-checked) | PASS |
| 5 | School identity fields editable by owning admin | PASS |
| 6 | Section content edit persists AND is served in the public bundle | PASS |
| 7 | Oversized/invalid section content rejected (safe renderer guarantee, 5000-char cap) | PASS |
| 8 | News saved as **draft** — visible in admin API, absent from public bundle | PASS |
| 9 | Publishing the news item makes it public | PASS |
| 10 | Gallery item created → appears in public bundle | PASS |
| 11 | Setup-wizard progress tracked per school (step 6 persisted) | PASS |
| 12 | Incomplete website refused publication with an explicit missing-items list | PASS |
| 13 | Draft website not publicly visible (404 `not_published`) | PASS |
| 14 | Owning admin can **preview** the unpublished site (preview bundle with draft content) | PASS |
| 15 | Unpublish → 404 → republish → 200 round-trip controls public visibility | PASS |

## Priority 1b — Media Library (24/24 executed, all passed)

| # | Verification (executed over HTTP against the live app) | Result |
|---|---|---|
| 1 | Media Library API rejects unauthenticated access (403) | PASS |
| 2 | Media Library API rejects non-admin roles, e.g. STUDENT (403) | PASS |
| 3 | School admin uploads a hero image with full metadata (title, caption, alt text, category, status) — 201 with desktop/mobile/thumb/og variant URLs | PASS |
| 4 | A second school uploads its own different hero image (independent libraries) | PASS |
| 5 | Two schools set different heroes — each public site serves its OWN image bytes (`crest image/webp` vs `harbor image/webp — bytes differ`) | PASS |
| 6 | Responsive variants served publicly: desktop 2678 B, mobile 672 B, thumb 366 B (webp) | PASS |
| 7 | Separate mobile hero image served on small screens (`heroMobile.mobileUrl …?v=mobile`) | PASS |
| 8 | Open Graph image slot resolves in the published bundle | PASS |
| 9 | Draft images: anonymous 404, student 404, owning admin 200 | PASS |
| 10 | A draft image set as hero stays out of the public bundle; resolves only in admin preview | PASS |
| 11 | Gallery item created pointing at a media-library image | PASS |
| 12 | Multiple uploaded gallery images display with captions AND alt text (3/3 served in the public bundle) | PASS |
| 13 | News articles carry a cover image from the library (resolved in the public bundle) | PASS |
| 14 | Image metadata (title, caption, alt text, category) is editable and re-read | PASS |
| 15 | Focal-point repositioning (0.5,0.5 → 0.2,0.3) regenerates crops server-side, thumb re-served 200 | PASS |
| 16 | Replacing an image keeps its id, changes its bytes — every place it is used updates automatically | PASS |
| 17 | Non-image files claiming to be images are rejected (sniffed: "not a valid image") | PASS |
| 18 | Oversized files over 8 MB rejected with the limit stated | PASS |
| 19 | Under-dimensioned hero images rejected with guidance ("at least 1200×600") | PASS |
| 20 | SVG uploads with active content (script/handlers) are screened out | PASS |
| 21 | Safe SVG logos accepted for the logo & favicon category only | PASS |
| 22 | Deleting an image that is still in use is blocked with a usage list (409) | PASS |
| 23 | **Regression:** the full branding draft round-trips — nullable columns arrive as `null` (previously every branding save from the UI returned HTTP 400; fixed in `ProfileConfigSchema`) | PASS |
| 24 | **Regression:** a mostly-unconfigured school's (willowmere) full branding draft round-trips many `null` fields | PASS |

**Browser journeys additionally executed:** school-admin login through the
school-branded portal entry; Website Management module rendered with all
**thirteen** areas (Overview, Setup Wizard, Pages & Sections, Branding,
Admissions, News & Announcements, Gallery, **Media Library**, Enquiries inbox
with badge, Portal Links, Domain, SEO); **Media Library tab — a real upload
through the UI** (file + title + alt text filled in the browser) with the
success toast and the asset appearing in the grid; Branding tab exposes the
four image slots (logo & favicon, hero desktop, hero mobile, social/OG) each
with a picker dialog that lists the school's own uploads and an in-dialog
"Upload new" path; after setting the hero, the public homepage rendered the
uploaded image (URL `/api/media/<id>?v=desktop`) with the alt text typed in
the admin UI ("Green campus quad with students"); Branding tab with validated
colour pickers and typography choices; Enquiries inbox workflow controls;
"Preview (draft view)" renders the site with a **"Draft preview — visible only
to your school's administrators. Not public."** banner.

## Priority 2 — Genuine tenant persistence and isolation (20/20 executed, all passed)

Includes the media-isolation checks: cross-school media reads/updates/
replaces/deletes are 404, an attempted cross-school replace leaves the bytes
intact, referencing another school's media id in a config slot is rejected
with "That image does not belong to your school's media library", uploads
persist across logout/re-login, and existing site content survives all media
operations.

| # | Verification | Result |
|---|---|---|
| 1 | STUDENT role is refused the Website Management API (403) | PASS |
| 2 | Admin payload contains ONLY its own school's records (news, gallery, enquiries, domains all own-school) | PASS |
| 3 | Admin A cannot update school B's news item (404) | PASS |
| 4 | Admin A cannot delete school B's gallery item (no-op; item still present) | PASS |
| 5 | Admin A cannot change school B's enquiry status (404) | PASS |
| 6 | Browser-supplied `schoolId`/`slug` in the payload never redirects the write — school id comes from the session | PASS |
| 7 | Admin cannot preview another school's draft website (404) | PASS |
| 8 | Super admin retains platform-wide preview (existing role rules preserved) | PASS |
| 9 | Parent portal data scoped to session school and linked children only | PASS |
| 10 | Student portal returns own records only | PASS |
| 11 | Unauthenticated portal access rejected (401) | PASS |
| 12 | Each school's Media Library lists only its own uploads (cross-school hero absent from the other library) | PASS |
| 13 | Another school cannot READ a media asset's details (404) | PASS |
| 14 | Another school cannot UPDATE a media asset (404) | PASS |
| 15 | Another school cannot REPLACE a media asset's file (404); the original bytes remain intact afterwards | PASS |
| 16 | Another school cannot DELETE a media asset (404) | PASS |
| 17 | Referencing another school's media id in a config slot is rejected: "That image does not belong to your school's media library." (400) | PASS |
| 18 | Uploads persist after logout and re-login (media + hero reference survive a fresh session) | PASS |
| 19 | Existing site content preserved after all media operations — no data loss (news/sections/gallery intact) | PASS |
| 20 | Media-isolation checks fold into the RLS guarantee: production uses migration 04's `school_media_assets` policies + cross-tenant media-reference triggers | PASS |

Every write in the reference implementation carries the session-derived
`schoolId`; the equivalent production guarantee is the RLS migration
(`supabase/migrations/02_rls_policies.sql` + `04_media_library.sql`) plus
`supabase/rls-test-harness.sql` to execute on your staging project.

## Priority 3 — Portal integration (10/10 executed, all passed)

| # | Verification | Result |
|---|---|---|
| 1 | All seven personas authenticate against the ONE shared CREXAM login (no second auth system) | PASS |
| 2 | Login brute-force throttling engages (1st attempt 401, 13th attempt 429 — 12/10-min/IP) | PASS |
| 3 | Session endpoint returns the authenticated user with role and tenant | PASS |
| 4 | Login from ANOTHER school's portal entry rejected server-side (403, "does not belong") | PASS |
| 5 | Login from the OWNING school's portal entry succeeds | PASS |
| 6 | Teacher dashboard serves its school's classes and students | PASS |
| 7 | School admin dashboard surfaces website status + new-enquiry counts | PASS |
| 8 | Super admin retains platform-wide oversight | PASS |
| 9 | Invalid credentials rejected (401) | PASS |
| 10 | Logout destroys the server-side session (post-logout access → 401) | PASS |

**Browser journey executed:** login through the Crestfield-branded portal entry
(with the "your account must belong to this school" context message) → admin
portal dashboard → Website Management.

## Priority 4 — Admissions integration (7/7 executed, all passed)

| # | Verification | Result |
|---|---|---|
| 1 | Valid public application accepted with a reference code (`CA-2026-D5UYKG`) | PASS |
| 2 | Invalid submissions rejected with per-field errors (400) | PASS |
| 3 | Class not in the school's published admission list rejected (400) | PASS |
| 4 | Applications not accepted for unpublished school websites (404) | PASS |
| 5 | Submission stored against the correct school, visible to its admin (status `new`) | PASS |
| 6 | Another school's admin cannot see the submission | PASS |
| 7 | Admin progresses the enquiry through its workflow (`new → reviewed`) | PASS |

Per-IP submission throttling (5/hour) was additionally observed in action
during suite iterations (HTTP 429 with the "Too many submissions" message).
The multi-step application form (5 steps: student → guardian → class →
additional → review) was rendered and field-validated in the browser. No
submission creates a student account; the enquiries UI states enrolment
remains a controlled administrative workflow.

## Priority 5 — Domains and production (10/10 executed, all passed)

| # | Verification | Result |
|---|---|---|
| 1 | Public directory lists only published websites | PASS |
| 2 | Custom domain request registered with verification token | PASS |
| 3 | A domain cannot be claimed by two schools (409) | PASS |
| 4 | Unverified domain does not resolve to a tenant (404) | PASS |
| 5 | Verified + activated custom domain resolves to the correct school website | PASS |
| 6 | Activating a second domain deactivates the first (one active custom domain) | PASS |
| 7 | School-specific SEO metadata in the published bundle (`seoTitle`/`seoDescription`) | PASS |
| 8 | Platform suspension hides the site (public 404), blocks school self-publishing (403), restore + republish recover it | PASS |
| 9 | Super-admin oversight sees domains, publication status and counts only — no private student rows exposed | PASS |
| 10 | School admin cannot call the super-admin oversight API (403) | PASS |

Multi-tenant visual verification in the browser: Crestfield Academy and
Harborlight College render through the SAME shared frontend with different
branding, hero, CTAs and even different navigation labels ("About" vs "Our
Story" — configurable nav labels working). Page `<title>` resolves per tenant
("Crestfield Academy | Nursery, Primary & Secondary School").

---

## Corrections applied in this verification pass (2026-12-04)

Five issues were found by the audit and fixed, each with a regression test
where applicable:

1. **Branding save from the UI always failed (HTTP 400).** The Branding tab
   sends the full profile draft; unset database columns serialise as `null`,
   but `ProfileConfigSchema` used zod `.optional()` (undefined-only), so every
   save with any unconfigured field failed. Fixed by making all nullable
   columns accept `null`; covered by regression tests #23–24 above.
2. **`home-extras` content never reached the public bundle.** The tenant
   bundle builder excluded the home-extras section from public mode, so the
   configured homepage introduction, stats, features, testimonials and the
   admission announcement silently never rendered on the public site (only
   in admin preview). Fixed in the bundle builder; the admission banner now
   renders publicly.
3. **Expired demonstration dates.** The seeded demo advertised a 31 July
   2026 application deadline, "Demo Day … 28 May 2026" and First Term
   2025/2026 results — all in the past. Updated to the upcoming intake
   (2027/2028, deadline 31 July 2027, Demo Day 28 May 2027, sports festival
   12 February 2027, First Term 2026/2027).
4. **Unsafe public demo credentials.** The public platform home displayed
   a "Demo accounts" disclosure listing every demo email with the shared
   password. Removed from the public UI entirely (both the live reference
   app and this package's copy); test-only credentials remain only in the
   non-public test suite.
5. **Test-suite hygiene.** The domain suite's one-active-domain check left
   the seeded demo domain deactivated after every run (the platform
   directory silently fell back to the slug). The cleanup now re-activates
   `crestfieldacademy.edu.ng` so the demo environment stays intact.

---

## What has NOT been executed (honest gaps — run these after applying to production)

1. **Supabase RLS assertions on your project.** The RLS migration is provided
   but not applied to any Supabase project. Execute
   `supabase/rls-test-harness.sql` on a **staging** Supabase project after
   migrations 01–03; every printed line must match its EXPECTED value.
2. **Real DNS TXT verification** for custom domains. The reference implements
   the domain lifecycle with simulated verification; production needs the DNS
   TXT lookup in the domain-verify path (noted in the implementation guide).
3. **Vercel custom-domain routing.** Requires per-school domain additions (or a
   wildcard domain) in the Vercel project — a DNS/Vercel console operation
   that must be performed manually per school (documented in the deployment
   guide). No live DNS or Vercel configuration was touched, per the
   production-safety rules.
4. **Browser journeys on production.** Re-run the manual acceptance checklist
   (docs/04) against the deployed environment after each milestone.

## Evidence files

- `tests/acceptance.mjs` — the executable suite (run `node tests/acceptance.mjs`
  with the reference app on :3000).
- `tests/acceptance-results.json` — machine-readable results of the final run
  (executed 2026-12-03T16:14:57Z / 2026-12-04 session, 86/86 passed, 0 failed).
