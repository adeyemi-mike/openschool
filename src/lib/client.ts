"use client";

import { useCallback, useEffect, useState } from "react";

// Minimal typed client for the CREXAM reference app. Relative paths only.
export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "same-origin" });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new Error((data && (data.error as string)) || `Request failed (${res.status})`);
  return data as T;
}

export async function apiPost<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(path, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body ?? {}),
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error((data && (data.error as string)) || `Request failed (${res.status})`);
    (err as Error & { data?: unknown }).data = data;
    throw err;
  }
  return data as T;
}

/** Multipart form upload (media library files). Never sends a school id —
 *  the server derives the tenant from the session cookie. */
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(path, { method: "POST", credentials: "same-origin", body: form });
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const err = new Error((data && (data.error as string)) || `Upload failed (${res.status})`);
    (err as Error & { data?: unknown }).data = data;
    throw err;
  }
  return data as T;
}

export function useApi<T>(path: string | null, deps: unknown[] = []) {
  const [state, setState] = useState<{ data: T | null; error: string | null; fetched: boolean }>({
    data: null,
    error: null,
    fetched: false,
  });
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);

  // Reset the fetch state whenever the endpoint itself changes
  // (render-phase sync — no setState inside an effect body).
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setState({ data: null, error: null, fetched: false });
  }

  useEffect(() => {
    if (!path) return;
    let live = true;
    apiGet<T>(path)
      .then((d) => { if (live) setState({ data: d, error: null, fetched: true }); })
      .catch((e: Error) => { if (live) setState({ data: null, error: e.message, fetched: true }); });
    return () => { live = false; };
  }, [path, tick, ...deps]);

  const loading = !!path && !state.fetched;
  return { data: state.data, error: state.error, loading, refresh };
}

export const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(" ");

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}
