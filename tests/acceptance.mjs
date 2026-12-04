// CREXAM — Multi-tenant school website system: automated acceptance test suite.
// Runs against the live reference application (Next.js dev server on :3000).
// Exercises the five verification priorities:
//   P1 Website Management | P2 Tenant persistence/isolation | P3 Portal integration
//   P4 Admissions integration | P5 Domains, publishing, SEO
// Every assertion below is executed over real HTTP; results are printed and
// written to acceptance-results.json for the verification report.

const BASE = process.env.BASE_URL || "http://localhost:3000";
const DEMO_PASSWORD = "Demo@1234";
// Per-run test IPs: the app throttles per client IP (login 12/10min, admissions
// 5/hour), so each suite execution uses its own randomly assigned address
// buckets — this both isolates runs and lets the throttles themselves be
// tested explicitly below.
const octet = () => 2 + Math.floor(Math.random() * 250);
const LOGIN_IP = `192.0.2.${octet()}`;
const ADMISSIONS_TEST_IP = `198.51.100.${octet()}`;
const BRUTE_IP = `203.0.113.${octet()}`;

const results = [];
let passed = 0, failed = 0;

function record(priority, id, ok, detail) {
  const entry = { priority, id, ok, detail };
  results.push(entry);
  if (ok) passed++; else failed++;
  console.log(`${ok ? "PASS" : "FAIL"}  [${priority}] ${id}${detail ? " — " + detail : ""}`);
  return ok;
}

async function api(method, path, body, cookie, extraHeaders = {}) {
  const headers = { "content-type": "application/json", ...extraHeaders };
  if (cookie) headers.cookie = cookie;
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.getSetCookie?.() ?? [];
  let json = null;
  try { json = await res.json(); } catch { /* non-json */ }
  return { status: res.status, json, cookie: setCookie.find((c) => c.startsWith("creexam_session=")) };
}

async function login(email, password = DEMO_PASSWORD, schoolSlug) {
  const r = await api("POST", "/api/auth/login", { email, password, schoolSlug }, undefined, { "x-forwarded-for": LOGIN_IP });
  return r;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  console.log(`CREXAM acceptance suite against ${BASE}\n`);

  // =====================================================================
  // Load the seeded tenants so cross-school assertions use real IDs
  // =====================================================================
  const dir = await api("GET", "/api/public/directory");
  const crestSlug = "crestfield", harborSlug = "harborlight", willowSlug = "willowmere";
  record("P5", "public directory lists only published websites",
    dir.status === 200 && dir.json.schools.every((s) => s.slug !== willowSlug) && dir.json.schools.some((s) => s.slug === crestSlug),
    dir.json.schools.map((s) => s.slug).join(", "));

  // ---------------------------------------------------------------- Sessions
  const crestAdmin = await login("principal@crestfield.edu");
  const harborAdmin = await login("provost@harborlight.edu");
  const willowAdmin = await login("head@willowmere.edu");
  const student = await login("student@crestfield.edu");
  const parent = await login("parent@crestfield.edu");
  const teacher = await login("teacher@crestfield.edu");
  const superAdmin = await login("super@creexam.app");
  const personaLogins = { crestAdmin, harborAdmin, willowAdmin, student, parent, teacher, superAdmin };
  const allOk = Object.values(personaLogins).every((r) => r.status === 200);
  record("P3", "all portal personas authenticate against the shared CREXAM login",
    allOk,
    Object.entries(personaLogins).map(([k, v]) => `${k}:${v.status}`).join(" "));
  const CA = crestAdmin.cookie, HA = harborAdmin.cookie, WA = willowAdmin.cookie,
        SA = student.cookie, PA = parent.cookie, TA = teacher.cookie, SU = superAdmin.cookie;

  // Get school ids for tampering tests
  const meCrest = await api("GET", "/api/portal/me", undefined, CA);
  const crestSchoolId = meCrest.json.schoolSlug === crestSlug ? null : null;
  const adminDataCrest = await api("GET", "/api/admin/website", undefined, CA);
  const adminDataHarbor = await api("GET", "/api/admin/website", undefined, HA);
  const crestId = adminDataCrest.json.school.slug === crestSlug ? null : null;
  // school ids are not exposed in the admin payload (by design); use enquiry/news ids for cross-school tests
  const crestNewsId = adminDataCrest.json.news.find((n) => !n.isPublished)?.id ?? adminDataCrest.json.news[0]?.id;
  const crestGalleryId = adminDataCrest.json.gallery[0]?.id;
  const crestEnquiryId = adminDataCrest.json.enquiries[0]?.id;

  // =====================================================================
  // P1 — WEBSITE MANAGEMENT
  // =====================================================================
  record("P1", "school admin can read own website configuration",
    adminDataCrest.status === 200 && adminDataCrest.json.school.slug === crestSlug &&
      Array.isArray(adminDataCrest.json.sections) && adminDataCrest.json.profile,
    `status ${adminDataCrest.json.profile.publicationStatus}, ${adminDataCrest.json.sections.length} sections, ${adminDataCrest.json.news.length} news, ${adminDataCrest.json.gallery.length} gallery items`);

  const anonAdmin = await api("GET", "/api/admin/website");
  record("P1", "unauthenticated request to admin API is rejected",
    anonAdmin.status === 403, `HTTP ${anonAdmin.status}`);

  const studentAdmin = await api("GET", "/api/admin/website", undefined, SA);
  record("P2", "STUDENT role cannot open Website Management API",
    studentAdmin.status === 403, `HTTP ${studentAdmin.status}`);

  // Branding update + persistence
  const beforeColor = adminDataCrest.json.profile.primaryColor;
  const upBrand = await api("POST", "/api/admin/website", {
    action: "updateProfile", payload: { primaryColor: "#4b2e83", heroHeading: "Where curious minds become confident leaders" },
  }, CA);
  const afterBrand = await api("GET", "/api/admin/website", undefined, CA);
  record("P1", "branding update persists against the school's website profile",
    upBrand.status === 200 && afterBrand.json.profile.primaryColor === "#4b2e83",
    `primaryColour ${beforeColor} -> ${afterBrand.json.profile.primaryColor}`);

  const badBrand = await api("POST", "/api/admin/website", {
    action: "updateProfile", payload: { primaryColor: "not-a-color" },
  }, CA);
  record("P1", "invalid colour is rejected by server-side validation",
    badBrand.status === 400, `HTTP ${badBrand.status}: ${badBrand.json.error}`);

  // School identity update
  const upIdentity = await api("POST", "/api/admin/website", {
    action: "updateSchoolIdentity", payload: { motto: "Knowledge, Character, Service" },
  }, CA);
  record("P1", "school identity (shared source of truth) is editable by its own admin",
    upIdentity.status === 200, `HTTP ${upIdentity.status}`);

  // Section content update (typed JSON)
  const upSection = await api("POST", "/api/admin/website", {
    action: "updateSection", payload: {
      sectionKey: "about",
      content: { ...adminDataCrest.json.sections.find((s) => s.sectionKey === "about").content, mission: "Verification mission: tenant-scoped section writes persist." },
    },
  }, CA);
  const checkSection = await api("GET", "/api/public/site?slug=" + crestSlug);
  const aboutSection = checkSection.json.sections.find((s) => s.sectionKey === "about");
  record("P1", "section content edit persists and appears in the public bundle",
    upSection.status === 200 && /Verification mission/.test(aboutSection?.content?.mission ?? ""),
    "about.mission updated and served publicly");

  const badSection = await api("POST", "/api/admin/website", {
    action: "updateSection", payload: { sectionKey: "contact", content: { officeHours: "x".repeat(6000) } },
  }, CA);
  record("P1", "oversized/invalid section content is rejected (safe renderer guarantee)",
    badSection.status === 400, `HTTP ${badSection.status}`);

  // News create (draft) -> publish -> appears publicly
  const newsDraft = await api("POST", "/api/admin/website", {
    action: "newsCreate", payload: { title: "Acceptance-test announcement", body: "Draft created by the automated acceptance suite.", category: "Announcement", isPublished: false },
  }, CA);
  let newsDraftListed = null;
  {
    const d = await api("GET", "/api/admin/website", undefined, CA);
    newsDraftListed = d.json.news.find((n) => n.id === newsDraft.json.id);
  }
  const publicDraftCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P1", "news can be saved as draft (invisible publicly)",
    newsDraft.status === 200 && newsDraftListed && newsDraftListed.isPublished === false &&
      !publicDraftCheck.json.news.some((n) => n.id === newsDraft.json.id),
    "draft exists in admin API, absent from public bundle");

  const newsPub = await api("POST", "/api/admin/website", {
    action: "newsUpdate", payload: { id: newsDraft.json.id, isPublished: true },
  }, CA);
  const publicPubCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P1", "publishing the news item makes it public",
    newsPub.status === 200 && publicPubCheck.json.news.some((n) => n.id === newsDraft.json.id),
    "news id now present in public bundle");

  // Gallery
  const gal = await api("POST", "/api/admin/website", {
    action: "galleryCreate", payload: { title: "Acceptance-test gallery tile", caption: "suite", category: "Test", gradientFrom: "#4b2e83", gradientTo: "#2b1a4d", isPublished: true, displayOrder: 9 },
  }, CA);
  const galCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P1", "gallery item is managed and served publicly",
    gal.status === 200 && galCheck.json.gallery.some((g) => g.id === gal.json.id),
    "gallery item visible in public bundle");

  // =====================================================================
  // P1/P2 — MEDIA LIBRARY (tenant-scoped image management)
  // =====================================================================
  // helpers + generated test images
  const sharp = (await import("sharp")).default;
  async function apiForm(path, form, cookie) {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    const res = await fetch(`${BASE}${path}`, { method: "POST", headers, body: form });
    let json = null;
    try { json = await res.json(); } catch { /* non-json */ }
    return { status: res.status, json };
  }
  async function apiRaw(path, cookie) {
    const headers = {};
    if (cookie) headers.cookie = cookie;
    const res = await fetch(`${BASE}${path}`, { headers });
    const buf = Buffer.from(await res.arrayBuffer());
    return { status: res.status, type: res.headers.get("content-type") ?? "", cache: res.headers.get("cache-control") ?? "", buf };
  }
  const solid = (rgb, w, h, format = "jpeg") =>
    sharp({ create: { width: w, height: h, channels: 3, background: rgb } }).toFormat(format).toBuffer();
  const asFile = (buf, name, type) => new Blob([buf], { type });
  function uploadForm(file, { title, description, altText, category, status } = {}) {
    const form = new FormData();
    form.set("file", file);
    if (title) form.set("title", title);
    if (description) form.set("description", description);
    if (altText) form.set("altText", altText);
    if (category) form.set("category", category);
    if (status) form.set("status", status);
    return form;
  }

  // --- auth gating on the media endpoints -------------------------------
  const anonMedia = await api("GET", "/api/admin/website/media");
  record("P1", "media library API rejects unauthenticated access",
    anonMedia.status === 403, `HTTP ${anonMedia.status}`);
  const studentMedia = await api("GET", "/api/admin/website/media", undefined, SA);
  record("P1", "media library API rejects non-admin roles",
    studentMedia.status === 403, `HTTP ${studentMedia.status}`);

  // --- two schools upload different hero images ---------------------------
  const crestHeroBuf = await solid({ r: 210, g: 60, b: 60 }, 1600, 900);   // red hero
  const up1 = await apiForm("/api/admin/website/media", uploadForm(asFile(crestHeroBuf, "crest-hero.jpg", "image/jpeg"), {
    title: "Crestfield campus hero", altText: "Students in front of the Crestfield main block",
    description: "Main campus at morning assembly", category: "hero-desktop", status: "published",
  }), CA);
  record("P1", "school admin can upload a hero image with full metadata",
    up1.status === 201 && up1.json.media?.id && up1.json.media?.urls?.desktop && up1.json.media?.width === 1600,
    `id=${up1.json.media?.id}, variants=${Object.keys(up1.json.media?.urls ?? {}).join(",")}`);
  const crestHeroId = up1.json.media?.id;

  const harborHeroBuf = await solid({ r: 40, g: 90, b: 200 }, 1600, 900);  // blue hero
  const up2 = await apiForm("/api/admin/website/media", uploadForm(asFile(harborHeroBuf, "harbor-hero.jpg", "image/jpeg"), {
    title: "Harborlight campus hero", altText: "Harborlight harbour-side campus", category: "hero-desktop", status: "published",
  }), HA);
  record("P1", "a second school uploads its own different hero image",
    up2.status === 201 && up2.json.media?.id && up2.json.media?.id !== crestHeroId,
    `id=${up2.json.media?.id}`);
  const harborHeroId = up2.json.media?.id;

  // library isolation at listing level
  const harborLibrary = await api("GET", "/api/admin/website/media", undefined, HA);
  record("P2", "each school's media library lists only its own uploads",
    !harborLibrary.json.media.some((m) => m.id === crestHeroId) && harborLibrary.json.media.some((m) => m.id === harborHeroId),
    `harborlight library: ${harborLibrary.json.media.length} asset(s), crestfield hero absent`);

  // --- set the hero slot; each school shows its OWN image ----------------
  const setHero = await api("POST", "/api/admin/website", {
    action: "updateProfile", payload: { heroMediaId: crestHeroId },
  }, CA);
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { heroMediaId: harborHeroId } }, HA);
  const crestBundle = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const harborBundle = await api("GET", `/api/public/site?slug=${harborSlug}`);
  const crestHeroUrl = crestBundle.json.profile.media?.heroDesktop?.url;
  const harborHeroUrl = harborBundle.json.profile.media?.heroDesktop?.url;
  const crestImg = await apiRaw(crestHeroUrl ?? "/api/media/none");
  const harborImg = await apiRaw(harborHeroUrl ?? "/api/media/none");
  record("P1", "two schools set different heroes and each public site serves its OWN image",
    setHero.status === 200 && !!crestHeroUrl && !!harborHeroUrl &&
      crestImg.status === 200 && harborImg.status === 200 &&
      crestHeroUrl.includes(crestHeroId) && harborHeroUrl.includes(harborHeroId) &&
      Buffer.compare(crestImg.buf, harborImg.buf) !== 0,
    `crest ${crestImg.type} vs harbor ${harborImg.type} — bytes differ`);

  // Regression: the Branding tab saves the FULL profile draft — including
  // nullable columns serialised as null and extra row fields (id, schoolId,
  // templateKey…). That payload shape must validate: previously every null
  // failed ProfileConfigSchema (optional() only allows undefined) and each
  // branding save from the UI returned HTTP 400.
  const adminForDraft = await api("GET", "/api/admin/website", undefined, CA);
  const fullDraft = { ...adminForDraft.json.profile, heroMediaId: crestHeroId };
  const fullDraftSave = await api("POST", "/api/admin/website", { action: "updateProfile", payload: fullDraft }, CA);
  const fullDraftCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P1", "the full branding draft round-trips (nullable columns arrive as null)",
    fullDraftSave.status === 200 && fullDraftCheck.json.profile.media?.heroDesktop?.url?.includes(crestHeroId),
    `HTTP ${fullDraftSave.status} — hero preserved through the round-trip`);

  // public serving of a published image + responsive variants
  const desktopImg = await apiRaw(`/api/media/${crestHeroId}?v=desktop`);
  const mobileImg = await apiRaw(`/api/media/${crestHeroId}?v=mobile`);
  const thumbImg = await apiRaw(`/api/media/${crestHeroId}?v=thumb`);
  record("P1", "uploaded images get responsive variants served publicly",
    desktopImg.status === 200 && mobileImg.status === 200 && thumbImg.status === 200 &&
      /image\/(webp|jpeg|png)/.test(desktopImg.type) && /image\/(webp|jpeg|png)/.test(mobileImg.type) &&
      desktopImg.buf.length > 0 && mobileImg.buf.length < desktopImg.buf.length,
    `desktop ${desktopImg.type} ${desktopImg.buf.length}B, mobile ${mobileImg.buf.length}B, thumb ${thumbImg.buf.length}B`);

  // separate mobile hero
  const mobileHeroBuf = await solid({ r: 230, g: 140, b: 40 }, 900, 700);
  const upMobile = await apiForm("/api/admin/website/media", uploadForm(asFile(mobileHeroBuf, "crest-hero-mobile.jpg", "image/jpeg"), {
    title: "Crestfield hero (mobile)", altText: "Assembly viewed on a phone", category: "hero-mobile", status: "published",
  }), CA);
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { heroMobileMediaId: upMobile.json.media.id } }, CA);
  const bundleMobile = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const mobileUrl = bundleMobile.json.profile.media?.heroMobile?.mobileUrl;
  const mobileFetch = await apiRaw(mobileUrl ?? "/api/media/none");
  record("P1", "a separate mobile hero image is served on small screens",
    upMobile.status === 201 && !!mobileUrl && mobileFetch.status === 200 && mobileUrl.includes(upMobile.json.media.id),
    `heroMobile.mobileUrl=${mobileUrl} (${mobileFetch.type})`);

  // OG image slot
  const ogBuf = await solid({ r: 20, g: 100, b: 60 }, 1200, 630);
  const upOg = await apiForm("/api/admin/website/media", uploadForm(asFile(ogBuf, "crest-og.jpg", "image/jpeg"), {
    title: "Crestfield social share card", altText: "Crestfield Academy social preview", category: "social-og", status: "published",
  }), CA);
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { ogMediaId: upOg.json.media.id } }, CA);
  const bundleOg = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P1", "the Open Graph image slot resolves in the public bundle",
    upOg.status === 201 && bundleOg.json.profile.media?.og?.url?.includes(upOg.json.media.id),
    "og image part of the published bundle");

  // --- draft images are never public --------------------------------------
  const draftBuf = await solid({ r: 120, g: 20, b: 120 }, 1000, 750);
  const upDraft = await apiForm("/api/admin/website/media", uploadForm(asFile(draftBuf, "draft-image.jpg", "image/jpeg"), {
    title: "Unpublished draft image", category: "gallery", status: "draft",
  }), CA);
  const draftId = upDraft.json.media?.id;
  const draftAnon = await apiRaw(`/api/media/${draftId}`);
  const draftOwner = await apiRaw(`/api/media/${draftId}`, CA);
  const draftStudent = await apiRaw(`/api/media/${draftId}`, SA);
  record("P1", "draft images are hidden from visitors but visible to the owning admin",
    draftAnon.status === 404 && draftOwner.status === 200 && draftStudent.status === 404,
    `anonymous=${draftAnon.status}, owning admin=${draftOwner.status}, student=${draftStudent.status}`);

  // draft image set as hero does not go public (resolves only in preview)
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { heroMediaId: draftId } }, CA);
  const draftHeroPublic = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const draftHeroPreview = await api("GET", `/api/public/site?slug=${crestSlug}&preview=1`, undefined, CA);
  record("P1", "a draft image used as the hero stays out of the public bundle (preview-only)",
    draftHeroPublic.json.profile.media?.heroDesktop === null &&
      draftHeroPreview.json.profile.media?.heroDesktop?.url?.includes(draftId),
    "public bundle: heroDesktop null; preview: resolves");
  // restore the published hero
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { heroMediaId: crestHeroId } }, CA);

  // --- gallery images: upload several, attach, verify caption + alt text ----
  const galColors = [{ r: 60, g: 160, b: 90 }, { r: 90, g: 70, b: 160 }, { r: 160, g: 130, b: 40 }];
  const galleryMediaIds = [];
  const libraryGalleryItemIds = [];
  for (let i = 0; i < 3; i++) {
    const buf = await solid(galColors[i], 1000, 750);
    const up = await apiForm("/api/admin/website/media", uploadForm(asFile(buf, `library-photo-${i + 1}.jpg`, "image/jpeg"), {
      title: `Campus photo ${i + 1}`,
      altText: `Crestfield campus photo ${i + 1} for screen readers`,
      description: `Caption for campus photo ${i + 1}`,
      category: "gallery", status: "published",
    }), CA);
    galleryMediaIds.push(up.json.media.id);
    const gi = await api("POST", "/api/admin/website", {
      action: "galleryCreate", payload: {
        title: `Media-library gallery photo ${i + 1}`,
        caption: `Caption for campus photo ${i + 1}`,
        altText: `Crestfield campus photo ${i + 1} for screen readers`,
        category: "Campus Life", mediaId: up.json.media.id,
        gradientFrom: "#2f7d5a", gradientTo: "#1a5a40", isPublished: true, displayOrder: 20 + i,
      },
    }, CA);
    if (gi.json?.id) libraryGalleryItemIds.push(gi.json.id);
    if (i === 0) {
      record("P1", "gallery item can be created pointing at a media-library image",
        gi.status === 200, `gallery id=${gi.json.id}`);
    }
  }
  const galBundle = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const libItems = galBundle.json.gallery.filter((g) => galleryMediaIds.includes(g.media?.id));
  const captionsOk = libItems.length === 3 && libItems.every((g) => /Caption for campus photo/.test(g.caption ?? ""));
  const altOk = libItems.length === 3 && libItems.every((g) => /screen readers/.test(g.altText ?? "") || /screen readers/.test(g.media?.alt ?? ""));
  const imgFetches = await Promise.all(libItems.map((g) => apiRaw(g.media.url)));
  record("P1", "multiple uploaded gallery images display with captions and alt text",
    libItems.length === 3 && captionsOk && altOk && imgFetches.every((f) => f.status === 200),
    `3 gallery images in public bundle, ${imgFetches.filter((f) => f.status === 200).length}/3 served`);

  // --- news cover image ----------------------------------------------------
  const newsCoverUp = await apiForm("/api/admin/website/media", uploadForm(asFile(await solid({ r: 40, g: 130, b: 130 }, 900, 600), "news-cover.jpg", "image/jpeg"), {
    title: "Science fair cover", altText: "Students at the science fair", category: "news", status: "published",
  }), CA);
  const newsWithCover = await api("POST", "/api/admin/website", {
    action: "newsCreate", payload: { title: "Acceptance-test news with cover", body: "Announcement carrying a media-library cover image.", category: "Events", isPublished: true, mediaId: newsCoverUp.json.media.id },
  }, CA);
  const newsBundle = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const coveredNews = newsBundle.json.news.find((n) => n.id === newsWithCover.json.id);
  record("P1", "news articles can carry a cover image from the library",
    newsWithCover.status === 200 && coveredNews?.media?.url?.includes(newsCoverUp.json.media.id),
    "cover resolved in the public bundle");

  // --- metadata editing + focal repositioning -------------------------------
  const metaPatch = await api("PATCH", `/api/admin/website/media/${crestHeroId}`, {
    title: "Crestfield hero (renamed)", altText: "Renamed alt text for the hero", description: "Updated caption",
    category: "hero-banner",
  }, CA);
  const metaFetch = await api("GET", `/api/admin/website/media/${crestHeroId}`, undefined, CA);
  record("P1", "image metadata (title, caption, alt text, category) is editable",
    metaPatch.status === 200 && metaFetch.json.media.title === "Crestfield hero (renamed)" &&
      metaFetch.json.media.altText === "Renamed alt text for the hero" && metaFetch.json.media.category === "hero-banner",
    "metadata updated and re-read");

  const focalOk = await api("PATCH", `/api/admin/website/media/${crestHeroId}`, { focalX: 0.2, focalY: 0.3 }, CA);
  const thumbAfter = await apiRaw(`/api/media/${crestHeroId}?v=thumb`);
  record("P1", "focal-point repositioning regenerates crops server-side",
    focalOk.status === 200 && thumbAfter.status === 200 && focalOk.json.media.focalX === 0.2,
    `focal (0.5,0.5)->(0.2,0.3), thumb re-served ${thumbAfter.status}`);

  // --- replace the hero image -----------------------------------------------
  const replaceBuf = await solid({ r: 240, g: 200, b: 30 }, 1600, 900); // yellow replacement
  const oldImg = await apiRaw(`/api/media/${crestHeroId}?v=desktop`);
  const replaceForm = new FormData();
  replaceForm.set("file", asFile(replaceBuf, "crest-hero-v2.jpg", "image/jpeg"));
  const replaceCall = await apiForm(`/api/admin/website/media/${crestHeroId}/replace`, replaceForm, CA);
  const newImg = await apiRaw(`/api/media/${crestHeroId}?v=desktop`);
  record("P1", "replacing an image keeps its id and updates every place it is used",
    replaceCall.status === 200 && newImg.status === 200 && Buffer.compare(oldImg.buf, newImg.buf) !== 0 &&
      crestHeroId === replaceCall.json.media?.id,
    "same id, new bytes — hero reference stays valid");

  // --- invalid uploads rejected --------------------------------------------
  const textAsJpg = asFile(Buffer.from("definitely not an image, just text"), "fake.jpg", "image/jpeg");
  const badType = await apiForm("/api/admin/website/media", uploadForm(textAsJpg, { category: "gallery", status: "draft" }), CA);
  record("P1", "non-image files claiming to be images are rejected",
    badType.status === 400, `HTTP ${badType.status}: ${badType.json.error}`);

  const bigBuf = Buffer.alloc(9 * 1024 * 1024, 7); // 9 MB > 8 MB limit
  const big = await apiForm("/api/admin/website/media", uploadForm(asFile(bigBuf, "too-big.jpg", "image/jpeg"), { category: "gallery" }), CA);
  record("P1", "oversized files (over 8 MB) are rejected",
    big.status === 400 && /too large/i.test(big.json.error ?? ""), `HTTP ${big.status}: ${big.json.error}`);

  const undersizedHero = await solid({ r: 10, g: 10, b: 10 }, 800, 300);
  const small = await apiForm("/api/admin/website/media", uploadForm(asFile(undersizedHero, "small-hero.jpg", "image/jpeg"), { category: "hero-desktop" }), CA);
  record("P1", "under-dimensioned hero images are rejected with guidance",
    small.status === 400 && /at least 1200×600/i.test(small.json.error ?? ""), `HTTP ${small.status}: ${small.json.error}`);

  const svgWithScript = asFile(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><script>alert(1)</script><rect width="64" height="64"/></svg>`), "evil.svg", "image/svg+xml");
  const badSvg = await apiForm("/api/admin/website/media", uploadForm(svgWithScript, { category: "logo-favicon" }), CA);
  record("P1", "SVG uploads with active content are screened out",
    badSvg.status === 400 && /active content/i.test(badSvg.json.error ?? ""), `HTTP ${badSvg.status}: ${badSvg.json.error}`);

  const safeSvg = asFile(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><circle cx="32" cy="32" r="30" fill="#2f7d5a"/></svg>`), "mark.svg", "image/svg+xml");
  const svgOk = await apiForm("/api/admin/website/media", uploadForm(safeSvg, { title: "Vector logo mark", category: "logo-favicon", status: "published" }), CA);
  record("P1", "safe SVG logos are accepted for the logo & favicon category",
    svgOk.status === 201 && svgOk.json.media.mimeType === "image/svg+xml", `id=${svgOk.json.media?.id}`);
  const svgId = svgOk.json.media?.id;

  // --- cross-school isolation on media endpoints -----------------------------
  const crossGet = await api("GET", `/api/admin/website/media/${crestHeroId}`, undefined, HA);
  record("P2", "another school cannot read a media asset's details",
    crossGet.status === 404, `HTTP ${crossGet.status}`);

  const crossPatch = await api("PATCH", `/api/admin/website/media/${crestHeroId}`, { title: "hijacked" }, HA);
  record("P2", "another school cannot update a media asset",
    crossPatch.status === 404, `HTTP ${crossPatch.status}`);

  const crossReplaceForm = new FormData();
  crossReplaceForm.set("file", asFile(await solid({ r: 0, g: 0, b: 0 }, 1300, 700), "evil.jpg", "image/jpeg"));
  const crossReplace = await apiForm(`/api/admin/website/media/${crestHeroId}/replace`, crossReplaceForm, HA);
  record("P2", "another school cannot replace a media asset's file",
    crossReplace.status === 404, `HTTP ${crossReplace.status}`);

  const heroStillServed = await apiRaw(`/api/media/${crestHeroId}?v=desktop`);
  record("P2", "attempted cross-school tampering leaves the image intact",
    heroStillServed.status === 200 && Buffer.compare(heroStillServed.buf, newImg.buf) === 0,
    "bytes unchanged after the attempted replace");

  const crossDelete = await api("DELETE", `/api/admin/website/media/${crestHeroId}`, undefined, HA);
  record("P2", "another school cannot delete a media asset",
    crossDelete.status === 404, `HTTP ${crossDelete.status}`);

  // cross-school reference in a profile slot is rejected server-side
  const foreignSlot = await api("POST", "/api/admin/website", {
    action: "updateProfile", payload: { heroMediaId: crestHeroId },
  }, HA);
  record("P2", "referencing another school's media id in a config slot is rejected",
    foreignSlot.status === 400 && /does not belong/i.test(foreignSlot.json.error ?? ""),
    `HTTP ${foreignSlot.status}: ${foreignSlot.json.error}`);

  // --- delete guard + delete -----------------------------------------------
  const delInUse = await api("DELETE", `/api/admin/website/media/${crestHeroId}`, undefined, CA);
  record("P1", "deleting an image that is still in use is blocked with a usage list",
    delInUse.status === 409 && /in use/i.test(delInUse.json.error ?? ""), `HTTP ${delInUse.status}: ${delInUse.json.error}`);

  // (logout/re-login persistence is verified after the P5 block, just before
  //  cleanup, so this media block never disturbs the other suites' sessions)


  // Wizard progress
  const step = await api("POST", "/api/admin/website", { action: "setOnboardingStep", payload: { step: 6 } }, WA);
  const willowData = await api("GET", "/api/admin/website", undefined, WA);
  record("P1", "setup wizard progress is tracked per school",
    step.status === 200 && willowData.json?.profile?.onboardingStep >= 6,
    `willowmere onboardingStep = ${willowData.json?.profile?.onboardingStep}`);

  // Regression (full-draft round-trip on a mostly-unconfigured school):
  // willowmere's profile serialises many nulls (tagline, hero description,
  // CTA labels, SEO fields…). The Branding tab's whole-draft save must
  // validate instead of failing on each null column.
  const willowFull = await api("POST", "/api/admin/website", {
    action: "updateProfile", payload: willowData.json.profile,
  }, WA);
  record("P1", "a mostly-unconfigured school's full branding draft round-trips nulls",
    willowFull.status === 200,
    `HTTP ${willowFull.status}${willowFull.status !== 200 ? ": " + (willowFull.json?.error ?? "") : ""}`);

  // Publish gating: incomplete site cannot publish
  const willowPublish = await api("POST", "/api/admin/website", { action: "publish" }, WA);
  record("P1", "incomplete website is refused publication with a missing-items list",
    willowPublish.status === 400 && Array.isArray(willowPublish.json.missing) && willowPublish.json.missing.length > 0,
    `missing: ${willowPublish.json.missing?.join("; ")}`);

  // Draft website stays private
  const willowPublic = await api("GET", `/api/public/site?slug=${willowSlug}`);
  record("P1", "draft website is not publicly visible",
    willowPublic.status === 404 && willowPublic.json.code === "not_published",
    `HTTP ${willowPublic.status} (${willowPublic.json.code})`);

  // Preview is allowed for the owning admin
  const willowPreview = await api("GET", `/api/public/site?slug=${willowSlug}&preview=1`, undefined, WA);
  record("P1", "owning admin can preview the unpublished website",
    willowPreview.status === 200 && willowPreview.json.preview === true,
    "preview bundle returned with draft content");

  // Unpublish + republish round trip
  const unpublish = await api("POST", "/api/admin/website", { action: "unpublish" }, CA);
  const goneCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const republish = await api("POST", "/api/admin/website", { action: "publish" }, CA);
  const backCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P1", "unpublish/republish round-trip controls public visibility",
    unpublish.status === 200 && goneCheck.status === 404 && republish.status === 200 && backCheck.status === 200,
    `public 200 -> 404 -> 200`);

  // =====================================================================
  // P2 — TENANT PERSISTENCE AND ISOLATION
  // =====================================================================
  // Harborlight admin sees only harborlight content
  const harborOnly = await api("GET", "/api/admin/website", undefined, HA);
  const mixedLeak =
    harborOnly.json.news.some((n) => n.id === newsDraft.json.id) ||
    harborOnly.json.gallery.some((g) => g.id === gal.json.id) ||
    harborOnly.json.enquiries.some((e) => e.id === crestEnquiryId) ||
    harborOnly.json.school.slug !== harborSlug;
  record("P2", "school admin payload contains only its own school's records",
    harborOnly.status === 200 && !mixedLeak,
    `school=${harborOnly.json.school.slug}, ${harborOnly.json.news.length} news, ${harborOnly.json.enquiries.length} enquiries — no crestfield records present`);

  // Cross-school news update attempt
  const crossNews = await api("POST", "/api/admin/website", {
    action: "newsUpdate", payload: { id: crestNewsId, title: "hijacked" },
  }, HA);
  record("P2", "admin A cannot update school B's news item",
    crossNews.status === 404, `HTTP ${crossNews.status}: ${crossNews.json.error}`);

  // Cross-school gallery delete attempt
  await api("POST", "/api/admin/website", { action: "galleryDelete", payload: { id: crestGalleryId } }, HA);
  const galStill = await api("GET", "/api/admin/website", undefined, CA);
  record("P2", "admin A cannot delete school B's gallery item",
    galStill.json.gallery.some((g) => g.id === crestGalleryId),
    "crestfield gallery item still present after delete attempt from harborlight session");

  // Cross-school enquiry status attempt
  const crossEnquiry = await api("POST", "/api/admin/website", {
    action: "enquiryStatus", payload: { id: crestEnquiryId, status: "rejected" },
  }, HA);
  record("P2", "admin A cannot change school B's enquiry status",
    crossEnquiry.status === 404, `HTTP ${crossEnquiry.status}`);

  // School id tampering: payload tries to move the write to another school
  const beforeHarborColor = harborOnly.json.profile.primaryColor;
  const tamper = await api("POST", "/api/admin/website", {
    action: "updateProfile",
    payload: { primaryColor: "#ff0000", schoolId: "attacker-crestfield-id", slug: crestSlug },
  }, HA);
  const afterTamperCrest = await api("GET", "/api/admin/website", undefined, CA);
  const afterTamperHarbor = await api("GET", "/api/admin/website", undefined, HA);
  record("P2", "browser-supplied school identifiers never redirect the write — schoolId comes from the session",
    tamper.status === 200 && afterTamperHarbor.json.profile.primaryColor === "#ff0000" && afterTamperCrest.json.profile.primaryColor === "#4b2e83",
    "harborlight's own profile updated (and restored below); crestfield untouched");

  // restore harborlight colour
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { primaryColor: beforeHarborColor } }, HA);

  // Cross-school preview attempt: harborlight admin cannot preview willowmere draft
  const crossPreview = await api("GET", `/api/public/site?slug=${willowSlug}&preview=1`, undefined, HA);
  record("P2", "admin cannot preview another school's draft website",
    crossPreview.status === 404, `HTTP ${crossPreview.status}`);

  // Super admin CAN preview (platform role)
  const superPreview = await api("GET", `/api/public/site?slug=${willowSlug}&preview=1`, undefined, SU);
  record("P2", "super admin retains platform-wide preview (existing role rules preserved)",
    superPreview.status === 200 && superPreview.json.preview === true, "super preview allowed");

  // Role scoping inside portals
  const parentMe = await api("GET", "/api/portal/me", undefined, PA);
  record("P2", "parent portal data is scoped to the session school and linked children only",
    parentMe.status === 200 && parentMe.json.role === "PARENT" && parentMe.json.schoolSlug === crestSlug && Array.isArray(parentMe.json.children),
    `${parentMe.json.children.length} linked children`);

  const studentMe = await api("GET", "/api/portal/me", undefined, SA);
  record("P2", "student portal returns own records only",
    studentMe.status === 200 && studentMe.json.student && studentMe.json.schoolSlug === crestSlug,
    `student ${studentMe.json.student?.fullName}, ${studentMe.json.student?.results.length} results`);

  const anonPortal = await api("GET", "/api/portal/me");
  record("P2", "unauthenticated portal access is rejected",
    anonPortal.status === 401, `HTTP ${anonPortal.status}`);

  // Brute-force throttling on the shared login (12 attempts / 10 min / IP)
  {
    let early = null, last = null;
    for (let i = 0; i < 13; i++) {
      const r = await api("POST", "/api/auth/login", { email: "nobody@creexam.app", password: "wrong" }, undefined, { "x-forwarded-for": BRUTE_IP });
      if (i === 0) early = r.status;
      last = r.status;
    }
    record("P3", "login brute-force throttling engages after the configured attempts",
      early === 401 && last === 429,
      `1st attempt ${early} (invalid credentials), 13th attempt ${last} (throttled)`);
  }

  // =====================================================================
  // P3 — PORTAL INTEGRATION
  // =====================================================================
  const sess = await api("GET", "/api/auth/session", undefined, CA);
  record("P3", "session endpoint returns the authenticated user with role and tenant",
    sess.status === 200 && sess.json.user.role === "SCHOOL_ADMIN" && sess.json.user.schoolSlug === crestSlug,
    `${sess.json.user.email} -> ${sess.json.user.role} @ ${sess.json.user.schoolSlug}`);

  // Tenant-aware login: crestfield student entering via harborlight's portal is rejected
  const crossTenantLogin = await login("student@crestfield.edu", DEMO_PASSWORD, harborSlug);
  record("P3", "login from another school's portal entry is rejected server-side",
    crossTenantLogin.status === 403 && /does not belong/.test(crossTenantLogin.json.error),
    `HTTP ${crossTenantLogin.status}: ${crossTenantLogin.json.error}`);

  // Correct tenant login works
  const ownTenantLogin = await login("student@crestfield.edu", DEMO_PASSWORD, crestSlug);
  record("P3", "login from the owning school's portal entry succeeds",
    ownTenantLogin.status === 200 && ownTenantLogin.json.user.role === "STUDENT" && ownTenantLogin.json.user.schoolSlug === crestSlug,
    "student authenticated via crestfield portal entry");

  // Role-based dashboards
  const teacherMe = await api("GET", "/api/portal/me", undefined, TA);
  record("P3", "teacher dashboard serves its school's classes and students",
    teacherMe.status === 200 && teacherMe.json.role === "TEACHER" && Array.isArray(teacherMe.json.classes) && teacherMe.json.classes.length > 0,
    `${teacherMe.json.classes.length} classes @ ${teacherMe.json.schoolSlug}`);

  const adminMe = await api("GET", "/api/portal/me", undefined, CA);
  record("P3", "school admin dashboard surfaces website status and enquiry counts",
    adminMe.status === 200 && adminMe.json.stats && "newEnquiries" in adminMe.json.stats && adminMe.json.websiteStatus,
    `website ${adminMe.json.websiteStatus.publicationStatus}, ${adminMe.json.stats.newEnquiries} new enquiries`);

  const superMe = await api("GET", "/api/portal/me", undefined, SU);
  record("P3", "super admin retains platform-wide oversight",
    superMe.status === 200 && superMe.json.platform?.schools?.length >= 3,
    `${superMe.json.platform.schools.length} schools in platform overview`);

  // Invalid credentials
  const badLogin = await login("principal@crestfield.edu", "wrong-password");
  record("P3", "invalid credentials are rejected",
    badLogin.status === 401, `HTTP ${badLogin.status}`);

  // Logout terminates the session
  const logout = await api("POST", "/api/auth/logout", undefined, student.cookie);
  const afterLogout = await api("GET", "/api/portal/me", undefined, student.cookie);
  record("P3", "logout destroys the server-side session",
    logout.status === 200 && afterLogout.status === 401,
    "portal access after logout -> 401");

  // =====================================================================
  // P4 — ADMISSIONS INTEGRATION
  // =====================================================================
  const app1 = await api("POST", "/api/public/admissions", {
    slug: crestSlug,
    student: { firstName: "Amara", lastName: "Test", dob: "2018-04", gender: "female" },
    guardian: { name: "Mrs. Test Guardian", email: "guardian.test@example.com", phone: "+2348000000001", relationship: "Parent" },
    classApplied: "Primary 3",
    previousSchool: "", address: "", notes: "Submitted by automated acceptance suite",
  }, undefined, { "x-forwarded-for": ADMISSIONS_TEST_IP });
  record("P4", "valid public application is accepted with a reference code",
    app1.status === 200 && !!app1.json.referenceCode,
    `reference ${app1.json.referenceCode}`);

  const badApp = await api("POST", "/api/public/admissions", {
    slug: crestSlug,
    student: { firstName: "", lastName: "Test" },
    guardian: { name: "g", email: "not-an-email" },
    classApplied: "Primary 3",
  }, undefined, { "x-forwarded-for": ADMISSIONS_TEST_IP });
  record("P4", "invalid submissions are rejected with field errors",
    badApp.status === 400, `HTTP ${badApp.status}: ${badApp.json.error}`);

  const wrongClass = await api("POST", "/api/public/admissions", {
    slug: crestSlug,
    student: { firstName: "Ok", lastName: "Class" },
    guardian: { name: "Guardian", email: "ok@example.com" },
    classApplied: "Grade 12 (not offered)",
  }, undefined, { "x-forwarded-for": ADMISSIONS_TEST_IP });
  record("P4", "class not in the school's published admission list is rejected",
    wrongClass.status === 400, `HTTP ${wrongClass.status}: ${wrongClass.json.error}`);

  const unpublishedApp = await api("POST", "/api/public/admissions", {
    slug: willowSlug,
    student: { firstName: "No", lastName: "Publish" },
    guardian: { name: "Guardian", email: "np@example.com" },
    classApplied: "Primary 3",
  }, undefined, { "x-forwarded-for": ADMISSIONS_TEST_IP });
  record("P4", "applications are not accepted for unpublished school websites",
    unpublishedApp.status === 404, `HTTP ${unpublishedApp.status}`);

  // Persistence against the correct school + admin visibility
  const crestAfterApp = await api("GET", "/api/admin/website", undefined, CA);
  const storedEnquiry = crestAfterApp.json.enquiries.find((e) => e.referenceCode === app1.json.referenceCode);
  record("P4", "submission is stored against the correct school and visible to its admin",
    !!storedEnquiry && storedEnquiry.classApplied === "Primary 3" && storedEnquiry.status === "new",
    `enquiry ${storedEnquiry?.referenceCode} status=${storedEnquiry?.status}`);

  const harborAfterApp = await api("GET", "/api/admin/website", undefined, HA);
  record("P4", "another school's admin cannot see the submission",
    !harborAfterApp.json.enquiries.some((e) => e.referenceCode === app1.json.referenceCode),
    "enquiry absent from harborlight inbox");

  if (storedEnquiry) {
    const setStatus = await api("POST", "/api/admin/website", {
      action: "enquiryStatus", payload: { id: storedEnquiry.id, status: "reviewed" },
    }, CA);
    const afterStatus = await api("GET", "/api/admin/website", undefined, CA);
    const nowStatus = afterStatus.json.enquiries.find((e) => e.id === storedEnquiry.id)?.status;
    record("P4", "admin can progress the enquiry through its workflow",
      setStatus.status === 200 && nowStatus === "reviewed", `status new -> ${nowStatus}`);
  } else {
    record("P4", "admin can progress the enquiry through its workflow", false, "submission was not stored");
  }

  // =====================================================================
  // P5 — DOMAINS, PUBLISHING, SEO, PRODUCTION-READINESS
  // =====================================================================
  // Domain lifecycle for crestfield (id is read back from the admin domain list)
  const domAdd = await api("POST", "/api/admin/website", {
    action: "domainAdd", payload: { domain: "crestfield-academy.edu.ng" },
  }, CA);
  const domList1 = await api("GET", "/api/admin/website", undefined, CA);
  const domId = domList1.json.domains.find((d) => d.domain === "crestfield-academy.edu.ng")?.id ?? null;
  record("P5", "custom domain request is registered with a verification token",
    domAdd.status === 200 && /creexam-verify-/.test(domAdd.json.verificationToken) && !!domId,
    `token ${domAdd.json.verificationToken}, id ${domId}`);

  const conflict = await api("POST", "/api/admin/website", {
    action: "domainAdd", payload: { domain: "crestfield-academy.edu.ng" },
  }, HA);
  record("P5", "a domain cannot be claimed by two schools",
    conflict.status === 409, `HTTP ${conflict.status}: ${conflict.json.error}`);

  // Unverified domain must NOT resolve
  const unverified = await api("GET", `/api/public/site?domain=crestfield-academy.edu.ng`);
  record("P5", "unverified domain does not resolve to a tenant website",
    unverified.status === 404, `HTTP ${unverified.status}`);

  // Verify + activate, then resolution works
  await api("POST", "/api/admin/website", { action: "domainVerify", payload: { id: domId } }, CA);
  const activate = await api("POST", "/api/admin/website", { action: "domainActivate", payload: { id: domId } }, CA);
  const viaDomain = await api("GET", `/api/public/site?domain=crestfield-academy.edu.ng`);
  record("P5", "verified + activated custom domain resolves to the correct school website",
    activate.status === 200 && viaDomain.status === 200 && viaDomain.json.slug === crestSlug,
    `domain -> slug=${viaDomain.json.slug}, school=${viaDomain.json.name}`);

  // Only one active domain per school
  const dom2 = await api("POST", "/api/admin/website", { action: "domainAdd", payload: { domain: "crestfield.sch.ng" } }, CA);
  const domList2 = await api("GET", "/api/admin/website", undefined, CA);
  const dom2Id = domList2.json.domains.find((d) => d.domain === "crestfield.sch.ng")?.id;
  await api("POST", "/api/admin/website", { action: "domainVerify", payload: { id: dom2Id } }, CA);
  await api("POST", "/api/admin/website", { action: "domainActivate", payload: { id: dom2Id } }, CA);
  const domainListAfter = await api("GET", "/api/admin/website", undefined, CA);
  const activeCount = domainListAfter.json.domains.filter((d) => d.isActive).length;
  record("P5", "activating a second domain deactivates the first (one active custom domain)",
    activeCount === 1 && domainListAfter.json.domains.find((d) => d.isActive).domain === "crestfield.sch.ng",
    `active=${domainListAfter.json.domains.find((d) => d.isActive).domain}`);

  // SEO fields served in the public bundle
  const seoCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P5", "school-specific SEO metadata is part of the published bundle",
    !!seoCheck.json.profile.seoTitle && !!seoCheck.json.profile.seoDescription,
    `seoTitle="${seoCheck.json.profile.seoTitle}"`);

  // Publication suspension by super admin (platform control)
  const superList = await api("GET", "/api/super", undefined, SU);
  const crestIdForSuper = superList.json.schools.find((s) => s.slug === crestSlug)?.id;
  const suspend = await api("POST", "/api/super", { action: "suspendWebsite", payload: { schoolId: crestIdForSuper } }, SU);
  const suspendedPublic = await api("GET", `/api/public/site?slug=${crestSlug}`);
  const suspendedPublish = await api("POST", "/api/admin/website", { action: "publish" }, CA);
  const restore = await api("POST", "/api/super", { action: "restoreWebsite", payload: { schoolId: crestIdForSuper } }, SU);
  const reRepublish = await api("POST", "/api/admin/website", { action: "publish" }, CA);
  const finalPublic = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P5", "platform suspension hides the site and blocks school self-publishing; restore reverses it",
    suspend.status === 200 && suspendedPublic.status === 404 && suspendedPublish.status === 403 &&
      restore.status === 200 && reRepublish.status === 200 && finalPublic.status === 200,
    "suspend -> public 404 & publish 403 -> restore -> republish -> public 200");

  // Super oversight data (no private records)
  const superOversight = await api("GET", "/api/super", undefined, SU);
  const schoolEntry = superOversight.json.schools.find((s) => s.slug === crestSlug);
  record("P5", "super-admin oversight sees domains, publication status and counts only",
    schoolEntry && Array.isArray(schoolEntry.domains) && schoolEntry.websiteStatus === "published" && schoolEntry.enquiryCount >= 1 && !schoolEntry.students,
    `crestfield: status=${schoolEntry?.websiteStatus}, domains=${schoolEntry?.domains.length}, enquiries=${schoolEntry?.enquiryCount}, no student rows exposed`);

  const superForbidden = await api("GET", "/api/super", undefined, CA);
  record("P5", "school admin cannot call the super-admin oversight API",
    superForbidden.status === 403, `HTTP ${superForbidden.status}`);

  // =====================================================================
  // P2 — MEDIA PERSISTENCE (runs after P5 so the crestfield session CA
  // stays valid for the domain/publication suites above)
  // =====================================================================
  const logoutCrest = await api("POST", "/api/auth/logout", undefined, CA);
  const reloginCrest = await login("principal@crestfield.edu");
  const CA2 = reloginCrest.cookie;
  const libraryAfterRelogin = await api("GET", "/api/admin/website/media", undefined, CA2);
  const heroAfterRelogin = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P2", "uploads persist after logout and re-login (tenant-scoped storage)",
    logoutCrest.status === 200 && libraryAfterRelogin.json.media.some((m) => m.id === crestHeroId) &&
      heroAfterRelogin.json.profile.media?.heroDesktop?.url?.includes(crestHeroId),
    "media + hero reference survive a fresh session");

  const finalAdmin = await api("GET", "/api/admin/website", undefined, CA2);
  const finalPublicCheck = await api("GET", `/api/public/site?slug=${crestSlug}`);
  record("P2", "existing site content is preserved after media operations (no data loss)",
    finalAdmin.json.news.length >= adminDataCrest.json.news.length - 1 &&
      finalPublicCheck.json.sections.filter((s) => s.sectionKey !== "home-extras").length >= 8 &&
      finalPublicCheck.json.news.length >= 4,
    `news ${finalAdmin.json.news.length}, sections ${finalPublicCheck.json.sections.length}, gallery ${finalPublicCheck.json.gallery.length}`);

  // =====================================================================
  // Cleanup — remove acceptance-suite artefacts from the reference DB
  // =====================================================================
  // Media library cleanup: clear the uploaded-image slots, remove suite-created
  // records, then delete the uploaded assets themselves (files + variants).
  await api("POST", "/api/admin/website", {
    action: "updateProfile", payload: { heroMediaId: "", heroMobileMediaId: "", ogMediaId: "", logoMediaId: "" },
  }, CA2).catch(() => {});
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { heroMediaId: "" } }, HA).catch(() => {});
  if (newsWithCover?.json?.id) await api("POST", "/api/admin/website", { action: "newsDelete", payload: { id: newsWithCover.json.id } }, CA2).catch(() => {});
  for (const gid of libraryGalleryItemIds) await api("POST", "/api/admin/website", { action: "galleryDelete", payload: { id: gid } }, CA2).catch(() => {});
  const suiteAssetIds = [crestHeroId, upMobile?.json?.media?.id, upOg?.json?.media?.id, draftId, ...galleryMediaIds, newsCoverUp?.json?.media?.id, svgId].filter(Boolean);
  let mediaDeleted = 0;
  for (const mid of suiteAssetIds) {
    const r = await api("DELETE", `/api/admin/website/media/${mid}`, undefined, CA2).catch(() => null);
    if (r?.status === 200) mediaDeleted++;
  }
  await api("DELETE", `/api/admin/website/media/${harborHeroId}`, undefined, HA).catch(() => {});
  console.log(`Cleanup: removed ${mediaDeleted}/${suiteAssetIds.length} uploaded media assets (files + variants)`);

  await api("POST", "/api/admin/website", { action: "newsDelete", payload: { id: newsDraft.json.id } }, CA2);
  await api("POST", "/api/admin/website", { action: "galleryDelete", payload: { id: gal.json.id } }, CA2);
  await api("POST", "/api/admin/website", { action: "domainRemove", payload: { id: domId } }, CA2);
  if (dom2Id) await api("POST", "/api/admin/website", { action: "domainRemove", payload: { id: dom2Id } }, CA2);
  // Re-activate the seeded demo domain: the one-active-domain test above
  // deactivated crestfieldacademy.edu.ng, and without this the platform
  // directory would fall back to the slug after every suite run.
  const seededDomainId = domList1.json.domains.find((d) => d.domain === "crestfieldacademy.edu.ng")?.id;
  if (seededDomainId) {
    await api("POST", "/api/admin/website", { action: "domainActivate", payload: { id: seededDomainId } }, CA2).catch(() => {});
  }
  await api("POST", "/api/admin/website", { action: "updateProfile", payload: { primaryColor: beforeColor } }, CA2);
  const originalMission = adminDataCrest.json.sections.find((s) => s.sectionKey === "about").content.mission;
  await api("POST", "/api/admin/website", {
    action: "updateSection", payload: { sectionKey: "about", content: { ...adminDataCrest.json.sections.find((s) => s.sectionKey === "about").content, mission: originalMission } },
  }, CA2);
  await api("POST", "/api/admin/website", { action: "setOnboardingStep", payload: { step: 0 } }, WA).catch(() => {});
  console.log("\nCleanup: removed suite-created news/gallery/domains/media and restored branding + about.mission");

  // ---------------------------------------------------------------- report
  const summary = { total: results.length, passed, failed, results, executedAt: new Date().toISOString(), baseUrl: BASE };
  const fs = await import("fs");
  fs.writeFileSync(new URL("./acceptance-results.json", import.meta.url), JSON.stringify(summary, null, 2));
  console.log(`\n===== ${passed}/${results.length} passed, ${failed} failed =====`);
  process.exit(failed > 0 ? 1 : 0);
}

main().catch((e) => { console.error("SUITE ERROR:", e); process.exit(2); });
