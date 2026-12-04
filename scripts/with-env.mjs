#!/usr/bin/env node
// ---------------------------------------------------------------------------
// with-env.mjs — runs a command with the database environment resolved for
// Neon, so both setup styles work without hand-copying connection strings:
//
//   A. In-built Neon integration on Vercel (Storage tab -> Marketplace -> Neon)
//      injects `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` (direct).
//      After `vercel env pull .env.local` those same variables exist locally.
//   B. Manual setup: `.env` holds `DATABASE_URL` + `DIRECT_DATABASE_URL`.
//
// The Prisma CLI reads `DIRECT_DATABASE_URL` (prisma/schema.prisma), which the
// in-built integration does not set under that name. This wrapper fills it:
//
//   1. keep an existing DIRECT_DATABASE_URL (env var, .env, or .env.local)
//   2. else use DATABASE_URL_UNPOOLED           (in-built integration)
//   3. else derive it from DATABASE_URL          (strip the "-pooler" host
//      label — Neon's pooled host "<endpoint>-pooler.<region>.neon.tech"
//      becomes the direct host without the label)
//
// It also loads `.env.local` and `.env` (already-exported variables win), so
// commands like `tsx prisma/seed.ts` see the database settings without dotenv.
//
// Usage:
//   node scripts/with-env.mjs prisma db push --accept-data-loss
//   node scripts/with-env.mjs tsx prisma/seed.ts
// ---------------------------------------------------------------------------

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";

function loadEnvFile(path) {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, "utf8").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let value = trimmed.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value; // real env wins
  }
}

loadEnvFile(".env.local"); // `vercel env pull` writes here
loadEnvFile(".env");

// Remove the "-pooler" label from the host part of a Neon connection string.
// Only touches text after the userinfo ("user:pass@"), never the password.
function stripPoolerLabel(url) {
  const m = /^([a-zA-Z][a-zA-Z0-9+.-]*:\/\/)([^@]*@)?([^/?#]+)/.exec(url);
  if (!m) return url;
  const [, scheme, userInfo = "", hostPart] = m;
  if (!/-pooler\./.test(hostPart)) return url;
  const directHost = hostPart.replace(/-pooler\./, ".");
  const consumed = scheme.length + userInfo.length + hostPart.length;
  return scheme + userInfo + directHost + url.slice(consumed);
}

function resolveDirectUrl() {
  if (process.env.DIRECT_DATABASE_URL) return "kept as-is (already set)";
  if (process.env.DATABASE_URL_UNPOOLED) {
    process.env.DIRECT_DATABASE_URL = process.env.DATABASE_URL_UNPOOLED;
    return "taken from DATABASE_URL_UNPOOLED (in-built Neon integration)";
  }
  const pooled = process.env.DATABASE_URL;
  if (pooled && pooled.includes("-pooler.")) {
    process.env.DIRECT_DATABASE_URL = stripPoolerLabel(pooled);
    return "derived from DATABASE_URL (removed the -pooler host label)";
  }
  return null;
}

const origin = resolveDirectUrl();
if (origin) {
  console.log(`with-env: DIRECT_DATABASE_URL ${origin}`);
} else if (!process.env.DATABASE_URL) {
  console.warn(
    "with-env: no DATABASE_URL found — set it in .env / .env.local or export it"
  );
}

const [command, ...args] = process.argv.slice(2);
if (!command) {
  console.error("usage: node scripts/with-env.mjs <command> [args...]");
  process.exit(1);
}

// POSIX: spawn resolves the command from PATH directly. Windows: .cmd shims
// (prisma.cmd, tsx.cmd) only work through a shell.
const result = spawnSync(command, args, {
  stdio: "inherit",
  env: { ...process.env },
  shell: process.platform === "win32",
});
process.exit(result.status ?? (result.error ? 1 : 0));
