# Deploying CREXAM on Vercel with a Neon Postgres database

This guide takes the project from a fresh copy of the repository to a running
multi-tenant school website platform on Vercel, with **Neon** as the Postgres
database.

There are two ways to get the Neon database, both fully supported:

- **Option A — the in-built Neon integration (recommended).** You add Neon
  straight from your Vercel project's **Storage** tab (Marketplace →
  *Neon Serverless Postgres*). Vercel provisions the Neon project and injects
  the connection strings into the project's environment variables for you —
  no neon.com sign-up trip, no copy-pasting secrets.
- **Option B — a manual Neon project.** You create the project yourself at
  [neon.com](https://neon.com) and copy the connection strings over.

You will need:

- A [Vercel](https://vercel.com) account
- Node.js 18+ or Bun on your machine, for the one-time database setup
- A Neon database (via Option A or Option B above)

---

## What the application expects

| Item | Value |
| --- | --- |
| Framework | Next.js 16 (App Router), TypeScript |
| Database | Neon Postgres, accessed through Prisma ORM |
| Runtime connection (`DATABASE_URL`) | the **pooled** Neon connection string (`-pooler` in the host) |
| CLI connection (`DIRECT_DATABASE_URL`) | the **direct** Neon connection string (no `-pooler`) — resolved automatically when missing (see below) |
| Media files | Stored inside Postgres (tenant-scoped rows) — no S3/Supabase Storage needed |
| Authentication | Session cookies stored in Postgres — no external auth provider needed |

`DATABASE_URL` is used by the running app. When it points at
`*.neon.tech`, the app automatically connects through Neon's serverless
HTTP driver (`@prisma/adapter-neon`), which is the correct mode for Vercel
functions: no TCP pools, no connection limits, cold-start friendly.
`DIRECT_DATABASE_URL` is used only by the Prisma CLI (`db push`, seeding).

With the **in-built Neon integration** the project additionally receives
`DATABASE_URL_UNPOOLED` (the direct string). The `npm run db:*` commands go
through `scripts/with-env.mjs`, which fills in `DIRECT_DATABASE_URL`
automatically — first from `DATABASE_URL_UNPOOLED`, and failing that by
deriving it from `DATABASE_URL` (the `-pooler` host label removed). So with
Option A you never copy a direct connection string by hand.

---

## Step 1 — Get the Neon database

### Option A — in-built Neon integration on Vercel (recommended)

Do this after your project exists on Vercel (even an empty first deployment
is enough):

1. In Vercel, open your project → **Storage** tab → **Connect database** /
   **Browse Marketplace**.
2. Pick **Neon Serverless Postgres** → **Add Integration** / **Create**.
3. Accept the defaults (free tier is fine; keep **Production + Preview +
   Development** environments selected).

Vercel provisions the Neon database and injects these environment variables
into the project automatically:

| Variable | Meaning |
| --- | --- |
| `DATABASE_URL` | **pooled** connection — what the app uses at runtime |
| `DATABASE_URL_UNPOOLED` | **direct** connection — what `with-env.mjs` maps to `DIRECT_DATABASE_URL` for the Prisma CLI |

You can see them (values hidden) under **Settings → Environment Variables**.
Nothing else needs to be set by hand for the deployed app.

> **Conflict warning:** if you had earlier created a manual `DATABASE_URL`
> variable in Vercel, remove it first (Settings → Environment Variables),
> otherwise the integration setup fails with "Failed to set environment
> variables".

> **Preview branches:** every pull request gets its own Neon branch (a
> full copy of the production database, schema included) with its own
> `DATABASE_URL` injected for that preview deployment. The app adapts
> automatically — the host still matches `*.neon.tech`.

### Option B — manual Neon project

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
```

### Option A — you used the in-built integration

Pull the integration's environment variables into a local `.env.local`:

```bash
npm i -g vercel                 # once
vercel link                       # select your Vercel project
vercel env pull .env.local
```

That file now contains `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED`
(direct). Then simply:

```bash
npm run db:push                   # creates all 15 tables in Neon
npm run db:seed                   # loads the 3 demo schools + demo accounts
```

Both commands run through `scripts/with-env.mjs`, which loads
`.env.local` / `.env`, maps `DATABASE_URL_UNPOOLED` to the
`DIRECT_DATABASE_URL` the Prisma CLI expects, and prints what it did:

```
with-env: DIRECT_DATABASE_URL taken from DATABASE_URL_UNPOOLED (in-built Neon integration)
```

### Option B — manual Neon project

```bash
cp .env.example .env              # then edit .env:
#   DATABASE_URL        <- your POOLED  Neon connection string
#   DIRECT_DATABASE_URL <- your DIRECT Neon connection string

npm run db:push                   # creates all 15 tables in Neon
npm run db:seed                   # loads the 3 demo schools + demo accounts
```

(`DIRECT_DATABASE_URL` is optional even here — leave it out and
`with-env.mjs` derives it from `DATABASE_URL` by dropping the `-pooler`
host label.)

### Prefer SQL over CLI?

Open the **SQL Editor** in the Neon console — with Option A you reach it from
the Vercel **Storage** tab → your database → **Open in Neon Console**; with
Option B it is on neon.com — paste the contents of `prisma/neon-setup.sql`,
and run it. That creates the exact same schema. You still need
`npm run db:seed` once afterwards for the demo data (it runs against the
`DATABASE_URL` it finds in `.env.local` / `.env`).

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
4. Environment variables:
   - **In-built Neon integration (Option A):** nothing to set — the
     integration already injected `DATABASE_URL` for you. Do **not** create
     a second `DATABASE_URL` by hand (it would conflict).
   - **Manual Neon project (Option B):** set
     **Project → Settings → Environment Variables**:
     - `DATABASE_URL` = your **pooled** Neon connection string
5. Deploy. The build takes a couple of minutes.

### Option B: deploy from the terminal with the Vercel CLI

```bash
npm i -g vercel
vercel login
vercel            # from the project folder; accept the Next.js defaults
vercel --prod
```

If you set up the database manually (Option B), also add the runtime
variable before the production deploy:

```bash
vercel env add DATABASE_URL production   # paste the POOLED string when asked
```

With the in-built integration (Option A) this step is already done for you.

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
| `DATABASE_URL` | Vercel (auto-set by the in-built integration) + local `.env` / `.env.local` | Neon **pooled** connection string (with `-pooler`) |
| `DATABASE_URL_UNPOOLED` | auto-set by the in-built Neon integration | Neon **direct** connection string; `with-env.mjs` maps it onto `DIRECT_DATABASE_URL` |
| `DIRECT_DATABASE_URL` | local `.env` only (optional) | Neon **direct** connection string (no `-pooler`); used by `prisma db push` / seeding — auto-resolved by `scripts/with-env.mjs` when absent |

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

- **"Failed to set environment variables" while adding the in-built Neon
  integration** — a manually-created `DATABASE_URL` (or `PGHOST`, `PGUSER`,
  `PGDATABASE`, `PGPASSWORD`) already exists in the Vercel project. Delete or
  rename those first (Settings → Environment Variables), then retry the
  integration.
- **Preview deployments can't reach the database / more previews active than
  your plan allows** — each pull request gets its own Neon branch with its own
  compute; Neon suspends idle ones. Merge or delete old PR branches, or enable
  automatic branch cleanup in the Neon console (Integrations → Vercel →
  Settings).
- **`P1001: Can't reach database server`** during `prisma db push` — you used
  the pooled string as `DIRECT_DATABASE_URL`, or your Neon project is
  paused. Check both (`npm run db:push` resolves the direct string for you
  automatically).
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
