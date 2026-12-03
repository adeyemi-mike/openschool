# PORTABLE FRONTEND — from the verified CREXAM reference implementation

These React/TypeScript files are the complete website system frontend, extracted
from the reference implementation that passed the 84/84 acceptance suite
(`../tests/acceptance-results.json`). They are written for the CREXAM stack
conventions and port into the Lovable project with minimal friction.

## What is here

```
src/
├── lib/
│   ├── schemas.ts          # zod content schemas + shared types (drop-in reuse)
│   ├── media.ts            # NEW: Media Library domain rules — 13 image
│   │                       #      categories, statuses, variants, upload limits
│   ├── mediaServer.ts      # NEW: DTO mapping, usage tracking, tenant-scoped
│   │                       #      media resolution (drafts never go public)
│   ├── storage.ts          # NEW: upload validation (type/size/dimension sniff,
│   │                       #      SVG screening) + responsive variant generation
│   │                       #      (desktop/mobile/thumb/og) + focal-point crops
│   ├── tenant.ts           # bundle assembly incl. media refs (logo, hero
│   │                       #      desktop/mobile, og, covers, portraits)
│   ├── websiteClient.ts    # Edge-Function data layer for Lovable
│   ├── client.ts           # reference fetch helpers (adapt to Lovable patterns)
│   └── utils.ts            # cn() helper (Lovable already ships this)
├── components/
│   ├── app/                # SPA router, session provider, shared login view
│   ├── admin/              # Website Management module (13 tabs + wizard):
│   │   ├── MediaPicker.tsx  # NEW: reusable image picker from the school's own
│   │   │                    #      library (used by branding/news/gallery/sections)
│   │   └── tabs/MediaLibraryTab.tsx # NEW: upload, organise, edit metadata,
│   │                        #      focal reposition, replace, publish, delete
│   ├── portal/             # Portal shells + role dashboards + super oversight
│   └── site/               # the shared website template engine:
│       ├── SchoolSiteView  # SchoolWebsiteRenderer — renders EVERY tenant; uses
│       │                    # uploaded logo (fallback: approved logo mark) + OG meta
│       ├── AdmissionsApply # multi-step public application form
│       ├── procedural.tsx  # brand-coloured fallback visuals (used whenever a
│       │                    # school has not uploaded its own image yet)
│       └── sections/       # HomePage (hero desktop/mobile picture + news covers)
│                            # + per-section pages (covers, leadership portraits,
│                            # gallery images with caption/alt, news covers)
```

## Media Library (new module — Website Management → Media Library)

- Upload with validation: JPEG/PNG/WebP (+ safe SVG only for logo & favicon),
  max 8 MB, real-image sniffing, per-category minimum dimensions.
- 13 categories covering the 12 required image groups (logo/favicon, hero
  desktop, hero mobile, homepage banner, about/campus, academics, facilities,
  student life, admissions banners, leadership portraits, news, gallery,
  social/OG).
- Metadata per image: title, caption/description, alt text, category, status
  (draft/published), upload date, usage list.
- Editing: metadata, focal-point repositioning (regenerates crops server-side),
  replace file in place (keeps id + all references), publish/unpublish,
  delete guarded while in use.
- Reuse: pickers inside Branding (logo, hero desktop/mobile, OG), News covers,
  Gallery items and section covers/portraits — one upload, many usages.
- Serving: `/api/media/<id>?v=desktop|mobile|thumb|og|original`; published
  images are public and cacheable, drafts are visible only to the owning
  school's admin (404 for everyone else).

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
