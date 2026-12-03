// CREXAM Edge Function — media-serve
// ---------------------------------------------------------------------------
// The single gateway through which Media Library image bytes leave Supabase
// (mirrors the verified reference implementation /api/media/[id]):
//   * status = published → any visitor may fetch (public, cacheable)
//   * status = draft     → ONLY the owning school's admin or the platform
//                          super admin (anonymous visitors get 404)
//   * ?v=desktop|mobile|thumb|og|original selects the stored variant
//   * SVG is served with a strict CSP + nosniff so it can never execute
// Storage RLS already scopes object bytes per school (migration 03); this
// function adds the status gate on top.
// Deploy: supabase functions deploy media-serve --no-verify-jwt
// ---------------------------------------------------------------------------

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const URL_ = Deno.env.get("SUPABASE_URL")!;
const BUCKET = "school-website-assets";

const admin = createClient(URL_, SERVICE_ROLE, { auth: { persistSession: false } });

const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "authorization, content-type",
};

const VARIANTS = ["original", "desktop", "mobile", "thumb", "og"];

function notFound() {
  return new Response("Not found", { status: 404, headers: cors });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "GET") return new Response("Method not allowed", { status: 405, headers: cors });

  const url = new URL(req.url);
  const id = url.searchParams.get("id") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(id)) return notFound();

  const { data: row } = await admin
    .from("school_media_assets")
    .select("id, school_id, status, storage_path, variants, mime_type")
    .eq("id", id)
    .maybeSingle();
  if (!row) return notFound();

  // ---- draft assets are admin-only ------------------------------------------
  if (row.status !== "published") {
    const authHeader = req.headers.get("authorization") ?? "";
    let allowed = false;
    if (authHeader.startsWith("Bearer ")) {
      const asUser = createClient(URL_, ANON_KEY, {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false },
      });
      const { data: { user } } = await asUser.auth.getUser();
      if (user) {
        const { data: profile } = await admin
          .from("profiles")
          .select("school_id, role")
          .eq("id", user.id).maybeSingle();
        allowed = (profile as any)?.role === "SUPER_ADMIN" ||
          ((profile as any)?.role === "SCHOOL_ADMIN" && (profile as any)?.school_id === row.school_id);
      }
    }
    if (!allowed) return notFound();
  }

  // ---- variant selection ------------------------------------------------------
  const vParam = url.searchParams.get("v") ?? "desktop";
  const variant = VARIANTS.includes(vParam) ? vParam : "desktop";
  let variants: Record<string, { path?: string }> = {};
  try { variants = typeof row.variants === "string" ? JSON.parse(row.variants) : (row.variants ?? {}); } catch { /* empty */ }
  const info = variants[variant] ?? variants["original"];
  const objectPath = info?.path ?? row.storage_path;
  if (!objectPath || !objectPath.startsWith(`school-${row.school_id}/`)) return notFound();

  const { data: file, error } = await admin.storage.from(BUCKET).download(objectPath);
  if (error || !file) return notFound();

  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = objectPath.split(".").pop()?.toLowerCase() ?? "";
  const mime = ext === "webp" ? "image/webp" : ext === "jpg" ? "image/jpeg"
    : ext === "png" ? "image/png" : ext === "svg" ? "image/svg+xml" : "application/octet-stream";

  const headers = new Headers({
    "content-type": mime,
    "content-length": String(bytes.length),
    "x-content-type-options": "nosniff",
    "access-control-allow-origin": "*",
    "cache-control": row.status === "published"
      ? "public, max-age=3600, stale-while-revalidate=86400"
      : "private, no-store",
  });
  if (mime === "image/svg+xml") {
    headers.set("content-security-policy", "default-src 'none'; style-src 'unsafe-inline'; sandbox");
  }
  return new Response(bytes, { status: 200, headers });
});
