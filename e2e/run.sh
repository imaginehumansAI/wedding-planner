#!/usr/bin/env bash
# Builds the app, starts the mock database and the app, runs the browser check, then stops both.
set -euo pipefail
cd "$(dirname "$0")/.."
npx next build >/dev/null
node e2e/mock-postgrest.mjs & MOCK=$!
SUPABASE_URL=http://localhost:54321 SUPABASE_PUBLISHABLE_KEY=test SUPABASE_APP_KEY=test APP_PASSWORD=test-pass SESSION_SECRET=test PORT=3005 node node_modules/next/dist/bin/next start & APP=$!
trap 'kill $MOCK $APP 2>/dev/null || true' EXIT
for i in $(seq 1 30); do curl -s -o /dev/null localhost:3005/login && break; sleep 1; done
node e2e/flow.mjs
