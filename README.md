# Malithi & Timal's wedding planner

A private wedding planner for two: budget, guests, seating, checklist and the wedding day plan, with Claude built in for seating ideas and questions. It is the production version of the first planner prototype, and its numbers follow the formulas in the original "Malithi & Timal" Google Sheet.

- **App:** Next.js (App Router) on Vercel
- **Data:** Supabase Postgres (Sydney)
- **Assistant:** Claude (`claude-opus-5-5`) through the Anthropic API, called only from the server
- **Design:** the Spaceberry design framework (type, spacing, radius, pill buttons, bordered cards, light and dark) with a wedding palette

## How it fits together

```
Browser ──(password cookie)──> Next.js route handlers ──(publishable key + x-app-key)──> Supabase
                                         └──> Claude API (planner data + question)
```

- **Login.** One shared password in `APP_PASSWORD`. Signing in sets an HttpOnly cookie signed with a key derived from `APP_PASSWORD` and `SESSION_SECRET`, valid for 30 days. Changing either variable in Vercel (and redeploying) signs everyone out.
- **Database access.** The browser never talks to Supabase. The server calls the Data API with the publishable key and a secret `x-app-key` header. Row level security on every table only allows a request whose `x-app-key` hashes (SHA-256) to a value in `private.app_keys`. The publishable key on its own can read and change nothing.
- **Claude.** `POST /api/assistant` loads the latest saved data, builds a plain-text snapshot (`src/lib/assistant/prompt.ts`), and streams Claude's answer. The fixed system prompt comes first so it can be prompt-cached; the data snapshot follows. Guest emails, phones and addresses are left out of the snapshot. Claude can read but not change the planner.

## Calculations (same as the sheet)

All in `src/lib/calc.ts`, with tests in `tests/`:

| Number | Formula |
| --- | --- |
| Total spent | sum of actual costs |
| Remaining budget | planned budget - total spent |
| Balance per expense | actual - paid (blank when there's no actual cost) |
| Per category | sum of planned and actual, difference = planned - actual |
| Total guests | guest entries + children |
| Waiting on RSVP | entries - yes - no |
| Seats per guest | 1 + children |
| Seats available | total table capacity - seats assigned |
| Checklist % | round(done / total × 100), blank tasks ignored |

## Environment variables

See `.env.example`. In Vercel set `APP_PASSWORD`, `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_APP_KEY` and `ANTHROPIC_API_KEY` for Production and Preview.

### Rotating secrets

- **Password:** change `APP_PASSWORD` in Vercel, then redeploy.
- **Database app key:** generate a new random value, insert its SHA-256 into `private.app_keys`, update `SUPABASE_APP_KEY` in Vercel, redeploy, then delete the old hash.
  ```sql
  insert into private.app_keys (key_hash, label) values (encode(extensions.digest('NEW_KEY', 'sha256'), 'hex'), 'vercel-2027');
  ```

## Development

```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm test` | Unit and API tests (calculations, seating, import, login, validation, Claude prompt) |
| `npm run e2e` | Builds the app and runs a real-browser check of the main flows against a local mock database (needs Chrome; set `CHROME_PATH` if it isn't `/usr/bin/google-chrome`) |
| `npm run lint` | ESLint |

Database schema: `supabase/migrations/`.

## Moving data from the first planner

In the first planner, open **Settings & backup** and download a backup (.json). In this app, open **Settings**, choose **Restore a backup** and pick that file. It merges in: rows with the same id are updated, nothing else is removed.
