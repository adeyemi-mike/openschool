# PORTABLE FRONTEND — from the verified CREXAM reference implementation

These React/TypeScript files are the complete website system frontend, extracted
from the reference implementation that passed the 53/53 acceptance suite
(`../tests/acceptance-results.json`). They are written for the CREXAM stack
conventions and port into the Lovable project with minimal friction.

## What is here

```
src/
├── lib/
│   ├── schemas.ts          # zod content schemas + shared types (drop-in reuse)
│   ├── websiteClient.ts    # NEW: Edge-Function data layer for Lovable
│   ├── client.ts           # reference fetch helpers (adapt to Lovable patterns)
│   └── utils.ts            # cn() helper (Lovable already ships this)
├── components/
│   ├── app/                # SPA router, session provider, shared login view
│   ├── admin/              # Website Management module (12 tabs + wizard)
│   ├── portal/             # Portal shells + role dashboards + super oversight
│   └── site/               # the shared website template engine:
│       ├── SchoolSiteView  # SchoolWebsiteRenderer — renders EVERY tenant
│       ├── AdmissionsApply # multi-step public application form
│       ├── procedural.tsx  # brand-coloured procedural hero/logo (no binaries
│       │                    # required; swap storage URLs when assets are used)
│       └── sections/       # HomePage + per-section page renderers
```

## Porting into the existing CREXAM Lovable project

1. Keep the existing Lovable router/navigation — these components assume a
   small hash-router surface (`router.tsx`). Either keep that router for the
   website views or re-map `navigate()/Link` to the existing router.
2. `useApi` / `apiPost` in `lib/client.ts` point at the reference Next.js
   API routes. For production replace those calls with:
   - `fetchSiteBundle` / `resolveTenantFromHost` / `submitAdmissionsApplication`
     from `lib/websiteClient.ts` (Edge Functions), and
   - Supabase JS queries for admin writes (RLS enforces the tenant scope).
3. `session.tsx` is a session-cookie implementation; in production the existing
   Supabase auth (already in CREXAM) is the session — keep its `SessionUser`
   shape (`role`, `schoolId`, `schoolName`, `schoolSlug`) so all portal and
   admin components work unchanged.
4. Section components read typed JSON (`schemas.ts`) — reuse `schemas.ts`
   verbatim so the admin editors and public renderer stay in lock-step.

## What is deliberately NOT included

- No new authentication system (production uses existing Supabase auth).
- No tenant-specific hardcoded components — every school renders through the
  same components from its resolved configuration.
- No CSS/JS from tenants — only validated colours, fonts, logo marks and typed
  content (`schemas.ts`).
