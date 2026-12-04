#!/bin/bash
# Dev launcher.
# - In the build sandbox: boots the embedded Postgres (scripts/pgtest) and
#   points the app at it, overriding any platform-injected DATABASE_URL.
# - On any other machine (no scripts/pgtest folder): runs the normal Next dev
#   server using the DATABASE_URL from .env (e.g. your Neon connection string).
cd "$(dirname "$0")/.." || exit 1

if [ -x scripts/pgtest/ensure-pg.sh ]; then
  bash scripts/pgtest/ensure-pg.sh || true
  export DATABASE_URL="postgresql://creexam:creexam_dev@127.0.0.1:5433/creexam"
  export DIRECT_DATABASE_URL="postgresql://creexam:creexam_dev@127.0.0.1:5433/creexam"
fi

next dev -p 3000 2>&1 | tee dev.log
