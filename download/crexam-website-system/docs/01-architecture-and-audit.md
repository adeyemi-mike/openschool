# CREXAM — Architecture and Existing-System Audit

## 1. Architecture delivered

One shared application serves every tenant school website. The separation
required by the master specification is implemented as follows:

```
CREXAM APPLICATION (one deployment, one database, one auth system)
│
├── School Website Engine (shared renderer — one component set)
│     web/src/components/site/* — SchoolSiteView renders EVERY tenant from
│     its resolved configuration. Zero tenant-specific components.
│
├── Tenant Resolver (server-side only)
│     Reference: src/lib/tenant.ts → slug or verified+active domain.
│     Production: edge-functions/tenant-resolve + middleware/ (Vercel host tag)
│     Order: custom domain → subdomain → slug fallback.
│
├── Tenant configuration + content (per-school rows)
│     profiles (1:1 per school), sections (typed JSON per section key),
│     news, gallery, enquiries — every row carries school_id.
│
├── Branding & assets
│     Validated colours/fonts/logo-marks + storage bucket school-<id>/ paths.
│
├── Media Library (Website Management → Media Library)
│     school_media_assets: one catalogue per school; files live in the SAME
│     school-scoped bucket (school-<id>/) — no second storage system.
│     13 image categories (logo/favicon, hero desktop/mobile, homepage banner,
│     about/campus, academics, facilities, student life, admissions banners,
│     leadership portraits, news, gallery, social/OG). Uploads are validated
│     (type sniff, size, dimensions, SVG screening) and gain responsive
│     variants (desktop/mobile/thumb/og) + a focal point for crops.
│     Published images are public and cacheable; drafts are visible only to
│     the owning school's admin; replacement keeps the asset id so every
│     usage updates; deletion is blocked while the image is in use.
│     Reference: src/lib/{media,storage,mediaServer}.ts + admin tabs;
│     Production: migration 04 + edge-functions/media-serve.
│
├── Domain management
│     school_domains: request → verify (DNS TXT) → activate; unique per school;
│     one active custom domain; only verified+active domains resolve.
│
├── CREXAM Authentication (existing system — reused, not replaced)
│     One shared login; school-branded portal entries pass the tenant context
│     and the server rejects accounts from other schools.
│
├── Existing portals (student / parent / teacher / school-admin / super)
│     Portal dashboards scoped by the session's school membership + role.
│
└── Super-admin oversight (existing console, extended only)
      Publication status, domain approvals, suspension — no private records.
```

### Reference implementation ↔ production mapping

| Reference (verified here) | Production artifact (in this package) |
|---|---|
| `/api/public/site` (narrow public endpoint) | `edge-functions/site-bundle` |
| `/api/media/[id]?v=…` (status-gated image serving) | `edge-functions/media-serve` |
| `src/lib/storage.ts` upload validation + variant generation | same pipeline run server-side at upload/replace time (see guide §3b) |
| `src/lib/media.ts` categories/limits | `school_media_assets` checks in `04_media_library.sql` |
| `assertOwnedMedia` on every media write | `crexam_media_belongs_to_school` triggers in `04_media_library.sql` |
| files under `db/media/<schoolId>/` | `school-website-assets/school-<school_id>/` objects (bucket from migration 03) |
| `/api/auth/login` + sessions | existing Supabase auth (JWT) — unchanged |
| Prisma queries with session-scoped `schoolId` | Supabase RLS (`02_rls_policies.sql`) |
| `/api/public/admissions` | `edge-functions/admissions-submit` |
| `src/lib/tenant.ts` resolver | `edge-functions/tenant-resolve` + Vercel middleware |
| in-memory rate limiter | `school_rate_limits` table (DB-backed, no new services) |
| publication/readiness checks in route code | DB trigger `crexam_guard_website_publication` |
| audit log writes | `school_website_audit` (service-role writes) |

## 2. Audit of the existing application (reference environment)

Executed against the codebase in this workspace before implementation, per the
mandatory Milestone-1 audit:

| Area | Existing implementation found | Decision |
|---|---|---|
| Routing | single-route SPA with hash router (public site, portals, admin as views) | reused; no new route tree |
| Tenant model | `School` with slug/name/contacts; portal users carry `schoolId` + `role` | reused as source of truth; website profile attached 1:1 — no duplicate school identity |
| Authentication | session-cookie login, role set SUPER_ADMIN / SCHOOL_ADMIN / TEACHER / PARENT / STUDENT | reused verbatim; no second auth system added |
| School-admin dashboard | AdminPortal with stats/audit | extended with the Website Management module (`portal/website`) — not a second dashboard |
| Super-admin console | SuperPortal platform overview | extended only with website status/domain/suspend controls |
| Domain management | `SchoolDomain` lifecycle with verification tokens | reused; resolver only trusts verified+active |
| Admissions records | `AdmissionEnquiry` (tenant-scoped, reference codes) | reused; kept separate from platform sales leads |
| News / gallery | none (new) | new tenant-scoped tables |
| Branding config | none (new) | new website profile with validated tokens only |
| CBT / results | student results + parent links existed | untouched; results stay behind authenticated portals only |

**Audit conclusion:** nothing existing was duplicated; every new capability
extends existing entities (school, users, domains, enquiries) and the website
system adds exactly five new content entities + one audit entity.

## 3. Audit checklist for the production CREXAM repo (Lovable + Supabase)

The production codebase is private and was NOT accessible from this
environment — the following must be confirmed against the live repo before
applying the package (this is Milestone 1 on your side):

1. Exact names of the schools/tenants table and its primary-key type.
2. Exact membership table mapping `auth.users.id → school_id + role`, and the
   literal role values (`SCHOOL_ADMIN` vs `school_admin`).
3. Existing RLS patterns to follow (helper functions already present?).
4. Existing domain-management and onboarding flow (reuse vs the
   `school_domains` table provided here — do not create a duplicate).
5. Existing public site routes and the router (hash vs path routing) so the
   portable components' `navigate()` map onto it.
6. Storage buckets already present, and the `storage.objects` RLS policies
   covering them (inspect BEFORE adding tables, buckets or policies — the
   Media Library reuses the existing school-scoped bucket from migration 03
   rather than creating new storage infrastructure; align folder naming
   `school-<school_id>/` with what your policies already expect).
7. Existing Edge Functions layout and deploy workflow.
8. Whether image bytes are currently served straight from a public bucket
   (if so, keep the Media Library's status gate in `media-serve` in front of
   published/draft decisions so drafts can never be fetched by URL guess).

Every place that depends on these facts is marked `ADAPT` in the SQL and
TypeScript files.
