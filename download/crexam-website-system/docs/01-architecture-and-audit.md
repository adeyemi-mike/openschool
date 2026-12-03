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
6. Storage buckets already present (create the two new buckets only if absent).
7. Existing Edge Functions layout and deploy workflow.

Every place that depends on these facts is marked `ADAPT` in the SQL and
TypeScript files.
