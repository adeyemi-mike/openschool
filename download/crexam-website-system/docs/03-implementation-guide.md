# CREXAM — Implementation Guide (applying this package to the production project)

**Golden rule before anything else:** the Lovable preview and Vercel
production share the live Supabase backend. Apply nothing automatically.
Review each SQL file in the Supabase SQL editor first, on a **staging**
Supabase project when possible, and apply to production only after the RLS
harness passes.

## Step 0 — Pre-flight audit (30 min)

Complete the production-repo checklist at the end of
`docs/01-architecture-and-audit.md` (table/column names, role values, existing
domain management, existing router). Write down the answers — they feed the
`ADAPT` markers below.

## Step 1 — Database (reviewed, manual, non-destructive)

1. Open the Supabase SQL editor.
2. Review `supabase/migrations/01_website_schema.sql`:
   - replace `public.schools` / `public.profiles` with your actual table names
     (`ADAPT 1` and `ADAPT 2` markers);
   - confirm nothing existing is dropped or altered (by design nothing is).
3. Apply it. Repeat for `02_rls_policies.sql` (adjust role literals to your
   `profiles.role` values) and `03_storage_and_provisioning.sql`.
4. Provision an existing school: `select public.provision_school_website('<school-id>');`
   Repeat for every school that should receive the module (idempotent).
5. Execute `supabase/rls-test-harness.sql` on staging with two test admins and
   confirm every printed line matches its EXPECTED value.

## Step 2 — Edge Functions

```bash
supabase functions deploy tenant-resolve --no-verify-jwt
supabase functions deploy site-bundle    --no-verify-jwt
supabase functions deploy admissions-submit --no-verify-jwt
supabase functions deploy seo --no-verify-jwt
```

Required function secrets (all standard, no new external services):
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`,
`CREXAM_PLATFORM_DOMAIN`.

The service-role key exists only in the Edge Function environment — never in
client code, matching the technical rules.

## Step 3 — Frontend (Lovable project)

1. Copy `web/src/lib/schemas.ts` verbatim (typed content + zod — the contract
   between admin editors and the public renderer).
2. Copy `web/src/lib/websiteClient.ts` (Edge-Function data layer).
3. Copy `web/src/components/site/*` (the shared website engine) and
   `web/src/components/admin/*` (Website Management module) into the project,
   keeping the shadcn/ui imports that the Lovable project already provides.
4. Mount the Website Management module inside the EXISTING school-admin
   dashboard navigation (do not create a second dashboard) and the public
   website view inside the existing router.
5. Replace the reference session layer with the existing Supabase auth session
   — keep the `SessionUser` shape (`role`, `schoolId`, `schoolName`,
   `schoolSlug`) so portal/admin components work unchanged.
6. Portal login entries (school site → portal): call the existing Supabase
   sign-in, then verify server-side that the account's `profiles.school_id`
   matches the school website the visitor came from (the reference
   implementation's `/api/auth/login` shows the exact behaviour, including the
   rejection message for accounts from another school).

## Step 4 — Domains and routing (production-only, manual)

1. Vercel project → add the school's custom domain (or enable a wildcard
   domain and point DNS CNAME to `cname.vercel-dns.com`). Do this per school
   at their request — never automatically.
2. For Next.js deployments, install `middleware/vercel-tenant-middleware.ts`.
   For the Lovable SPA deployment, resolve the host client-side via
   `resolveTenantFromHost()` on first load instead.
3. Real DNS verification for `domainVerify`: replace the simulated check with
   an actual TXT lookup of `creexam-verify-<token>` (the reference marks the
   exact spot). Use a DNS-over-HTTPS query from the Edge Function — e.g.
   `https://dns.google/resolve?name=<domain>&type=TXT` — and require the token
   to appear before flipping `is_verified`.

## Step 5 — Verification on production

Run `docs/04-manual-acceptance-checklist.md` end-to-end with two real test
schools and their real admin accounts. Re-run the RLS harness on staging after
every schema change. Only then flip the first school's website to published.

## Rollback

Every migration is additive with `drop policy if exists` / `create table if
not exists` semantics. Rollback order and safety steps are detailed in
`docs/05-deployment-and-rollback.md`.
