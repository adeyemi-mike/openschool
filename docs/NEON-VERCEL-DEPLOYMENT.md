# Deploying CREXAM on Vercel with a Neon Postgres database

This guide takes the project from a fresh copy of the repository to a running
multi-tenant school website platform on Vercel, with **Neon** as the Postgres
database.

You will need:

- A [Neon](https://neon.com) account (the free plan is enough)
- A [Vercel](https://vercel.com) account
- Node.js 18+ or Bun on your machine, for the one-time database setup

---

## What the application expects

| Item | Value |
| --- | --- |
| Framework | Next.js 16 (App Router), TypeScript |
| Database | Neon Postgres, accessed through Prisma ORM |
| Runtime connection (`DATABASE_URL`) | the **pooled** Neon connection string (`-pooler` in the host) |
| CLI connection (`DIRECT_DATABASE_URL`) | the **direct** Neon connection string (no `-pooler`) |
| Media files | Stored inside Postgres (tenant-scoped rows) — no S3/Supabase Storage needed |
| Authentication | Session cookies stored in Postgres — no external auth provider needed |

`DATABASE_URL` is used by the running app. When it points at
`*.neon.tech`, the app automatically connects through Neon's serverless
HTTP driver (`@prisma/adapter-neon`), which is the correct mode for Vercel
functions: no TCP pools, no connection limits, cold-start friendly.
`DIRECT_DATABASE_URL` is used only by the Prisma CLI (`db push`, seeding).

---

## Step 1 — Create the Neon project

1. Sign in at [neon.com](https://neon.com) → **Create project**. Name it
   e.g. `creexam`, pick the region closest to your users.
2. Open the project **Dashboard**. You will find both connection strings:
   - **Pooled connection** — host contains `-pooler`
   - **Direct connection** — host without `-pooler`
   Both end with `?sslmode=require`. Keep both handy.

## Step 2 — One-time local setup (creates the schema + demo data)

Run this once from your computer; it writes directly to your Neon database.

```bash
cd crexam                        # the project folder
npm install                       # or: bun install

cp .env.example .env              # then edit .env:
#   DATABASE_URL        <- your POOLED  Neon connection string
#   DIRECT_DATABASE_URL <- your DIRECT Neon connection string

npx prisma db push                # creates all 15 tables in Neon
npm run db:seed                   # loads the 3 demo schools + demo accounts
```

Prefer SQL over CLI? Open the **SQL Editor** in the Neon console, paste the
contents of `prisma/neon-setup.sql`, and run it — that creates the exact
same schema. You still need `npm run db:seed` once afterwards for the demo
data (it can run with the direct connection string in `.env`).

## Step 3 — Upload to Vercel

### Option A: deploy through GitHub (recommended)

1. Create a repository on GitHub for this project.
2. From the project folder:

   ```bash
   git init
   git add .
   git commit -m "CREXAM: Neon + Vercel deployment"
   git push        # after adding your GitHub remote
   ```

   `.gitignore` already excludes `.env`, so your database password is never
   committed. Double-check with `git status` that `.env` is not listed.

3. In Vercel: **Add New… → Project → Import** the repository.
   Vercel auto-detects Next.js; keep the default build command
   (`npm run build`, which runs `prisma generate && next build`).
4. Before the first deploy, set the environment variable:
   **Project → Settings → Environment Variables**:
   - `DATABASE_URL` = your **pooled** Neon connection string
5. Deploy. The build takes a couple of minutes.

### Option B: deploy from the terminal with the Vercel CLI

```bash
npm i -g vercel
vercel login
vercel            # from the project folder; accept the Next.js defaults
vercel env add DATABASE_URL production   # paste the POOLED string when asked
vercel --prod
```

## Step 4 — Verify the deployment

Open your `https://<project>.vercel.app` URL:

- The CREXAM platform home lists the two published demo schools
  (Crestfield Academy, Harborlight College).
- Open a school website; the hero, sections, news and gallery render.
- **Portal Login** → `principal@crestfield.edu` / `Demo@1234` →
  Website Management opens with all tabs, including the Media Library.
- Upload a test image in the Media Library — it appears immediately and its
  thumbnail is served from `/api/media/<id>?v=thumb` (straight from Neon).

Optional full regression: the acceptance suite can run against the deployed
URL:

```bash
BASE_URL=https://<project>.vercel.app node tests/acceptance.mjs
```

(86 checks: tenant isolation, media library, admissions routing, portal
auth, domain resolution, SEO.)

---

## Environment variables reference

| Variable | Where | Value |
| --- | --- | --- |
| `DATABASE_URL` | Vercel + local `.env` | Neon **pooled** connection string (with `-pooler`) |
| `DIRECT_DATABASE_URL` | local `.env` only | Neon **direct** connection string (no `-pooler`); used by `prisma db push` / seeding |

No other secrets are required: sessions, media storage and authentication all
live in the Neon database.

## Demo accounts created by the seed

All use the password `Demo@1234` — remove or change these before real use
(the accounts live in the `PortalUser` table):

| Email | Role | School |
| --- | --- | --- |
| `super@creexam.app` | SUPER_ADMIN | platform |
| `principal@crestfield.edu` | SCHOOL_ADMIN | Crestfield Academy |
| `provost@harborlight.edu` | SCHOOL_ADMIN | Harborlight College |
| `head@willowmere.edu` | SCHOOL_ADMIN | Willowmere School (draft) |
| `teacher@crestfield.edu` | TEACHER | Crestfield |
| `parent@crestfield.edu` | PARENT | Crestfield |
| `student@crestfield.edu` | STUDENT | Crestfield |

## How to reach a specific school's website

- On the shared domain: the platform home lists published schools; the URL
  is `https://<project>.vercel.app/#/site/<slug>` (e.g. `/…/#/site/crestfield`).
- Custom domains: the Domain tab (per school) stores verified custom domains,
  and the public site API resolves them (`?domain=yourdomain.ng`). Wiring
  host-header → tenant resolution in Vercel middleware is the documented
  next step (see `download/crexam-website-system/middleware/` in the delivery
  package for the reference implementation).

## Troubleshooting

- **`P1001: Can't reach database server`** during `prisma db push` — you used
  the pooled string as `DIRECT_DATABASE_URL`, or your Neon project is
  paused. Check both.
- **Empty site / "This website is not published yet"** — run
  `npm run db:seed`; Crestfield and Harborlight are seeded as `published`,
  Willowmere is a deliberate draft tenant.
- **Login fails with 429** — the login API rate-limits by IP
  (12 attempts / 10 minutes). Wait a moment.
- **Images stop loading after redeploying** — they don't: media lives in
  Postgres, not the filesystem, so redeployments never lose uploads.
- **Neon went to sleep and the first request is slow** — that is Neon
  autosuspend (free plan). The first request wakes it (~0.5 s).

## Production notes

- Media bytes are stored base64-encoded in a `text` column (`MediaBlob`
  table). This is a deliberate trade-off so the exact same code path works
  through Neon's HTTP driver and any pooling layer. When the library grows
  past a few thousand images, move to object storage (Vercel Blob or S3)
  and keep `MediaAsset` metadata as-is.
- In-memory rate limiting is per-serverless-instance (acceptable for a
  demo; use Redis/Edge middleware for strict production limits).
- Set up a [Neon branch protection](https://neon.com/docs/introduction/branching)
  workflow if you want staging databases.
