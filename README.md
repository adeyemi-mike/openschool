# CREXAM — Reusable Multi-Tenant School Website System

One Next.js application serves many independently branded school websites:
each school gets its own site configuration, sections, news, gallery and
Media Library, all isolated by `schoolId` on every query and API route.

**Deployment target: Vercel (app) + Neon Postgres (database).** The fastest
setup is the **in-built Neon integration**: add Neon from your Vercel
project's Storage tab and `DATABASE_URL` is injected for you.

Read **[docs/NEON-VERCEL-DEPLOYMENT.md](docs/NEON-VERCEL-DEPLOYMENT.md)** for
the full step-by-step setup (in-built integration or manual Neon project,
schema + seed, Vercel upload, verification checklist and troubleshooting).

## Quick start (local)

```bash
npm install

# EITHER pull the in-built Neon integration's variables:
npm i -g vercel && vercel link && vercel env pull .env.local
# OR: cp .env.example .env   # and fill in your Neon connection strings

npm run db:push               # create the schema (auto-resolves the direct URL)
npm run db:seed               # demo tenants + accounts (password Demo@1234)
npm run dev                    # http://localhost:3000
```

## Stack

| Layer | Choice |
| --- | --- |
| App | Next.js 16 App Router, TypeScript, Tailwind CSS 4, shadcn/ui |
| Database | Neon Postgres via Prisma ORM (HTTP serverless driver on Vercel) |
| Media | Stored in Postgres (`MediaAsset` metadata + `MediaBlob` bytes), tenant-scoped |
| Auth | Session cookies in Postgres (shared CREXAM portal login) |
| Tests | `tests/acceptance.mjs` — 86 end-to-end checks over real HTTP |

## Layout

```
prisma/schema.prisma          15-table multi-tenant schema
prisma/seed.ts                demo tenants, accounts, classes, results
prisma/neon-setup.sql         the schema as plain SQL (Neon SQL editor)
src/app/api/...               public site / auth / admin / media routes
src/components/...            platform home, school site view, admin portal
scripts/postbuild.mjs         build helper (Vercel-safe)
scripts/with-env.mjs          resolves Neon CLI env (in-built integration support)
tests/acceptance.mjs          acceptance suite (BASE_URL configurable)
docs/NEON-VERCEL-DEPLOYMENT.md  deployment guide
```
