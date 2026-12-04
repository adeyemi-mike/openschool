// Post-build step: copies static assets into the standalone output used by the
// sandbox's self-hosted preview server. On Vercel there is no standalone
// output (next.config disables it when VERCEL is set), so this is a no-op.
import { cpSync, existsSync } from "node:fs";

const standalone = ".next/standalone";
if (existsSync(standalone)) {
  cpSync(".next/static", `${standalone}/.next/static`, { recursive: true });
  cpSync("public", `${standalone}/public`, { recursive: true });
  console.log("postbuild: static assets copied into standalone output");
} else {
  console.log("postbuild: no standalone output (Vercel build) — skipped");
}
