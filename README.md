# Ventro Cycling — coaching payment tracker

A one-screen dashboard for a single-operator coaching business: see who has
paid for the current month, mark clients paid in one click, and track a
running summary of collected vs. outstanding revenue.

Private, single-user tool — signs in via Supabase magic link and every row is
scoped to that one account with Row Level Security.

## How it works

"Paid this month" is **derived**, not stored as a flag. A row in `payments`
for `(client_id, period)` means that client paid for that month; its absence
means unpaid. The dashboard left-joins active clients against payments for the
selected period — nothing pre-generates a row per client per month, so there's
no cron job or bookkeeping step to keep in sync.

## 1. Create the Supabase project

1. Create a new project at [supabase.com](https://supabase.com).
2. In **Project Settings → API**, copy the **Project URL** and the **anon /
   public key** — you'll need them for `.env` in step 3.
3. In **Authentication → Sign In / Providers**, make sure **Email** is enabled
   and, since this app is magic-link only, you can turn **off** "Confirm
   email" / password sign-up if you don't want a password option offered.
4. In **Authentication → URL Configuration**, add your local dev URL
   (`http://localhost:5173`) and your deployed URL (once you have one) to
   **Redirect URLs** — the magic link won't complete sign-in otherwise.

## 2. Run the schema

Open **SQL Editor** in the Supabase dashboard, paste the contents of
[`schema.sql`](schema.sql), and run it. This creates the `clients`,
`payments`, and `extra_income` tables, the `unique (client_id, period)`
constraint that stops a client being marked paid twice in one month, and the
RLS policies that scope every row to its owner (`user_id = auth.uid()`).

If you already ran an earlier version of this schema, re-running the whole
file will error on `policy ... already exists` for the tables you have. Just
run the new part instead — the `extra_income` table, its index, and its RLS
policy — copied from the bottom of `schema.sql`.

## 3. Configure the app

```bash
cp .env.example .env
```

Fill in the two values from step 1:

```
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

## 4. Install and run

```bash
npm install
npm run dev
```

Open the app, enter your email, and click the magic link sent to your inbox.
Since RLS scopes rows to `auth.uid()`, the account you sign in with the first
time becomes the only account that can ever see this data.

## 5. Add example clients

There's no seed SQL for `clients` because each row needs `user_id`, which
only exists once you've signed in for the first time. Instead, once you're
logged in, add clients from the **Clients** tab. A few to try, matching the
reference tiers:

| Name          | Tier        | Monthly price |
|---------------|-------------|---------------|
| Alex Runner   | Core        | €150          |
| Jamie Sprinter| Performance | €250          |
| Sam Podium    | PRO         | €400          |

## Deploying

This is a static Vite build — deploy the `dist/` folder to Vercel, Render,
GitHub Pages, or any static host. Set `VITE_SUPABASE_URL` and
`VITE_SUPABASE_ANON_KEY` as build-time environment variables on whichever
platform you use, and add the deployed URL to Supabase's **Redirect URLs**
(Authentication → URL Configuration) so the magic link works there too.

```bash
npm run build   # outputs to dist/
```

### GitHub Pages

[`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) builds and
publishes `dist/` on every push to `main`.

1. **Repo → Settings → Pages** — set **Source** to **GitHub Actions**.
2. **Repo → Settings → Secrets and variables → Actions** — add two repository
   secrets: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (same values as
   your local `.env`). The build step needs them at build time since Vite
   inlines `VITE_*` vars into the bundle.
3. Push to `main` (or run the workflow manually from the **Actions** tab).
   The first successful run publishes to
   `https://<your-github-username>.github.io/my-dashboard-coach/`.
4. Add that URL to Supabase's **Authentication → URL Configuration → Redirect
   URLs**, or the magic link will redirect back to a page Supabase refuses to
   complete sign-in on.

`vite.config.ts` sets `base: '/my-dashboard-coach/'` for the production build
so assets resolve correctly under that subpath — if you rename the repo,
update `base` (and the workflow's implied path) to match.

## Project structure

```
schema.sql                    tables, constraint, RLS policies
src/lib/supabase.ts           Supabase client (reads VITE_SUPABASE_* env vars)
src/lib/period.ts             YYYY-MM month helpers (current/shift/format/trailing range)
src/types.ts                  Client / Payment / ExtraIncome types, tier price table
src/components/Login.tsx      magic-link sign-in screen
src/components/Dashboard.tsx  month selector, paid/unpaid rows, summary line, extra income
src/components/IncomeChart.tsx  trailing 6-month income bar chart (SVG, no chart library)
src/components/ClientsAdmin.tsx  add / edit / pause / archive clients
```

## What's intentionally not here

- **Stripe / invoicing** (§14 UStG) — the schema's `method` column already
  anticipates a `'stripe'` value, but no collection flow is implemented.
- **Multi-user support** — one Supabase user, one RLS policy per table.
- **Notifications, reminders, or exports** — out of scope for now.
