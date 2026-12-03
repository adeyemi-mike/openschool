# CREXAM — Manual Acceptance-Test Checklist

Execute with TWO simultaneously active test schools (School A and School B),
each with a real admin account, on the deployed environment. Tick only what
you actually observed. This checklist mirrors the master specification's
acceptance criteria (§19) and expands the already-executed automated suite
(`tests/acceptance.mjs`, 53/53) with journeys that need a human in the browser.

## A. Multiple tenant websites

- [ ] School A's website shows A's name, logo mark, colours, contact details, content and navigation.
- [ ] School B's website shows a DIFFERENT branding set (colours, hero, navigation labels).
- [ ] Both render through the same frontend (same deployment, no per-school build).
- [ ] Each website displays only its own published content (news, gallery, sections).
- [ ] Changing a URL slug/school parameter does NOT change which protected records the session can access.

## B. Tenant isolation (browser + direct API)

- [ ] School A admin opens Website Management: only A's settings and content are shown.
- [ ] School B admin likewise sees only B's data.
- [ ] A cannot read B's draft content (404 on preview of B's draft site).
- [ ] B cannot see A's gallery or admissions enquiries.
- [ ] Direct API calls (curl with B's session token against A's school routes) are rejected — not just hidden buttons.
- [ ] RLS harness on staging: every line matches EXPECTED.

## B2. Media Library (tenant image management — Website Management → Media Library)

Two-school image journeys (mirrors the executed automated block):

- [ ] School A admin uploads a hero image (JPEG, ≥1200×600) with title, caption and alt text; it appears in A's library grid with "published" status.
- [ ] School B admin uploads a DIFFERENT hero image; B's site shows B's image and A's site shows A's image (no shared placeholder, no leakage).
- [ ] A draft image is invisible to the public (404 as anonymous) and to the other school's admin, but previewable by the owning admin.
- [ ] Setting a draft image as the hero leaves the public homepage without an image; the admin preview shows it.
- [ ] The hero is replaced with a new file (same id): every place it is used updates without re-editing each one.
- [ ] Multiple images are attached to gallery items; each renders with its caption and alt text (check the alt attribute in the DOM).
- [ ] A separate mobile hero is served on narrow screens (DevTools → responsive, verify the `?v=mobile` request in the network tab).
- [ ] Focal-point repositioning in the editor regenerates the thumbnail/OG crop (check the preview image).
- [ ] Rejected uploads show a clear message: text file renamed .jpg, >8 MB file, 800×300 hero for the desktop-hero category, SVG with a script for logo & favicon.
- [ ] A clean SVG logo is accepted ONLY for the logo & favicon category.
- [ ] Deleting an image that is still used (hero/gallery/news cover) is blocked with a usage list; after clearing its usages the delete succeeds and the files are gone.
- [ ] Cross-school tampering: with B's session, open `/api/admin/website/media/<A's image id>` → 404; PATCH/DELETE/replace likewise; referencing A's media id in B's hero slot → 400.
- [ ] After logging out and back in, A's uploads are still there and still referenced by the published site.
- [ ] A news article carries a cover image chosen from the library (no duplicate upload needed — the picker lists existing images).

## C. Website onboarding wizard

- [ ] Newly provisioned school has a default website profile (run `provision_school_website`).
- [ ] Admin completes the 9-step wizard: identity → branding → website info → academics → admissions → sections → portal integration → domain → preview & publish.
- [ ] Progress is shown; incomplete mandatory fields are identified explicitly.
- [ ] Save as draft works and nothing becomes public.
- [ ] Preview renders the realistic site with a "draft — not public" indicator.
- [ ] Publish is possible only when readiness checks pass (missing-items list shown otherwise).
- [ ] An incomplete site never becomes accidentally public.

## D. Domain resolution

- [ ] A verified custom domain resolves to the correct school website.
- [ ] An unverified/inactive domain does NOT resolve (404 / platform home).
- [ ] The same domain cannot be registered by a second school (409).
- [ ] The slug fallback URL resolves to the correct tenant.
- [ ] Activating a second custom domain deactivates the first (one active).
- [ ] Editing a URL parameter cannot change protected tenant access.

## E. Portal integration

- [ ] Student portal link opens the genuine CREXAM student login; after sign-in the student dashboard shows the student's own records.
- [ ] Parent portal link likewise; parent sees only their linked children.
- [ ] Teacher/staff portal link likewise; teacher sees their school's classes.
- [ ] School administrator link opens the existing school administration login.
- [ ] A School-A account attempting sign-in from School B's portal entry is rejected with a clear message.
- [ ] Existing logout, password recovery and session behaviour remain intact.
- [ ] Existing role redirects are unchanged (no new role introduced).

## F. Admissions

- [ ] A valid public submission stores and shows a reference code + confirmation message.
- [ ] The submission appears in the correct school's enquiries inbox only.
- [ ] The other school's inbox does not show it.
- [ ] Invalid submissions (missing guardian email, wrong class, empty names) are rejected with field errors.
- [ ] Repeated submissions from one connection are throttled (429 after the limit).
- [ ] No student account is created by a public submission.
- [ ] Enquiry status can be progressed (new → reviewed → accepted/rejected) by the owning admin only.

## G. Publication and SEO

- [ ] Published websites load correctly on mobile widths (320/375/390), tablet, laptop, desktop.
- [ ] Draft websites remain private (404).
- [ ] Page title, meta description and canonical URL reflect the school's verified domain or fallback URL.
- [ ] `/sitemap.xml` and `/robots.txt` per tenant: published sites allowed, drafts `Disallow: /`.
- [ ] Preview/admin routes are not indexed.
- [ ] Images load (from the school-scoped storage bucket).
- [ ] Mobile navigation (hamburger) works.
- [ ] Invalid routes show an appropriate error state.
- [ ] Public website pages contain no protected information (no student names, no results, no admin data).

## H. Regression (existing platform must remain intact)

- [ ] Existing school administration screens still operate.
- [ ] Existing super-admin console still operates.
- [ ] Existing examination / CBT functions still operate.
- [ ] Existing student, parent and teacher portals still operate.
- [ ] Existing tenant isolation still intact (run your pre-existing isolation tests).
- [ ] No new roles or permission bypasses exist.

## Evidence policy

Per the master specification: a test is only "passed" when it was actually
executed and its result observed. Keep screenshots/HTTP traces for each tick
above as acceptance evidence.
