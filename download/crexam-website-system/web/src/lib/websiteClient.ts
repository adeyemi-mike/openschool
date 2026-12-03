// CREXAM — website client for the Lovable/React frontend
// ---------------------------------------------------------------------------
// Drop-in data layer replacing the reference implementation's Next.js API
// routes with the four Supabase Edge Functions. Same response shapes as the
// verified reference (tests/acceptance.mjs), so the portable components under
// web/src/components work unchanged.
//
// Supabase JS is already configured in the existing CREXAM app — reuse that
// instance for authenticated calls; these helpers only add the website API.
// ---------------------------------------------------------------------------

const FN = (name: string) =>
  `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/${name}`;

async function getJSON<T>(url: string, init?: RequestInit): Promise<{ status: number; json: T | null }> {
  const res = await fetch(url, init);
  let json: T | null = null;
  try { json = (await res.json()) as T; } catch { /* non-json */ }
  return { status: res.status, json };
}

export function authHeaders(token: string | null): Record<string, string> {
  return token ? { authorization: `Bearer ${token}` } : {};
}

// Public site bundle — anonymous call. preview=1 additionally requires the
// caller's Supabase access token (the function verifies school membership).
export function fetchSiteBundle(params: {
  slug?: string;
  domain?: string;
  preview?: boolean;
  accessToken?: string | null;
}) {
  const q = new URLSearchParams();
  if (params.slug) q.set("slug", params.slug);
  if (params.domain) q.set("domain", params.domain);
  if (params.preview) q.set("preview", "1");
  return getJSON<any>(`${FN("site-bundle")}?${q}`, {
    headers: authHeaders(params.accessToken ?? null),
  });
}

// Resolve a tenant from the current browser host (custom domain / subdomain).
export function resolveTenantFromHost(host: string) {
  return getJSON<any>(`${FN("tenant-resolve")}?host=${encodeURIComponent(host)}`);
}

// Public admissions submission (validated + rate-limited in the function).
export function submitAdmissionsApplication(payload: unknown) {
  return getJSON<any>(`${FN("admissions-submit")}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
}
