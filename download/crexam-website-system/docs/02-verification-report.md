# CREXAM School Website System — Verification Report

**Scope of this report:** the five verification priorities were exercised against
the live CREXAM reference implementation (Next.js + Prisma/SQLite port of the
shared-tenant design) running in the development environment on 2026-12-03,
plus browser journeys through the real UI. Production artifacts (Supabase
migrations, RLS, Edge Functions) are provided in this package **for your
Supabase project** and were NOT applied to any production database — the
production-side checks to execute after applying them are listed at the end.

Nothing below is claimed without an execution trace: the full machine-readable
results are in `tests/acceptance-results.json` (53/53 passed), and the suite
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

**Browser journeys additionally executed:** school-admin login through the
school-branded portal entry; Website Management module rendered with all
twelve areas (Overview, Setup Wizard, Pages & Sections, Branding, Admissions,
News & Announcements, Gallery, Enquiries inbox with badge, Portal Links,
Domain, SEO, Preview & Publish); Branding tab with validated colour pickers
and typography choices; Enquiries inbox workflow controls; "Preview (draft
view)" renders the site with a **"Draft preview — visible only to your
school's administrators. Not public."** banner.

## Priority 2 — Genuine tenant persistence and isolation (11/11 executed, all passed)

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

Every write in the reference implementation carries the session-derived
`schoolId`; the equivalent production guarantee is the RLS migration
(`supabase/migrations/02_rls_policies.sql`) plus `supabase/rls-test-harness.sql`
to execute on your staging project.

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
  (executed 2026-12-03T11:03:59Z, 53/53 passed, 0 failed).
