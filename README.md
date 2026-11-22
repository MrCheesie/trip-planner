# Trip Planner

A tiny, no-login planner for one-day outings. Who is coming, who is driving,
what each stop costs, and the poll that settles where you eat. Share one link;
nobody signs up for anything.

Built with **Astro + Preact** on the front end and **Supabase** (free tier) for
storage. Deploys to **Vercel**.

---

## Quick start

```bash
pnpm install
cp .env.example .env      # then paste your Supabase values
```

Run the schema once — open your Supabase project → **SQL Editor** → paste the
contents of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.

```bash
pnpm dev                  # http://localhost:4321
```

Without Supabase keys the app still runs, in **preview mode**: trips are saved in
your browser's `localStorage` and are not shareable. A banner tells you so.

---

## Environment

| Variable | Where it is used | Notes |
| --- | --- | --- |
| `SUPABASE_URL` | server only | `https://<ref>.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | server only | the `sb_publishable_…` key |
| `SUPABASE_SECRET_KEY` | **nowhere** | never imported by the app; not needed at all |

**No key reaches the browser.** Every read and write goes through this site's own
`/api/trips` routes, which run on the server and hold the credentials. The
publishable key is used rather than the secret one so that Row Level Security
stays in the loop as a second line of defence.

You can confirm it yourself:

```bash
pnpm build
grep -r "sb_publishable" dist/client || echo "no key in the client bundle"
```

---

## Scripts

| Command | Does |
| --- | --- |
| `pnpm dev` | dev server at `localhost:4321` |
| `pnpm build` | production build (Vercel serverless output) |
| `pnpm preview` | preview the built site |
| `pnpm check` | TypeScript + Astro diagnostics |

---

## How it is put together

```
src/
├── pages/
│   ├── index.astro              homepage: hero, create form, recent trips
│   ├── credits.astro            /credits
│   ├── 404.astro                the "off the map" not-found page
│   ├── api/trips/
│   │   ├── index.ts             GET list · POST create
│   │   └── [id].ts              GET one  · PUT save
│   └── [tripId]/
│       ├── edit.astro           /<id>/edit  — the editor
│       └── view.astro           /<id>/view  — the shareable plan (polls votable)
├── components/                  Preact islands
├── layouts/Layout.astro         <head>, header, footer
├── lib/
│   ├── types.ts                 the TripDoc shape + normalisation
│   ├── compute.ts               money split, car grouping, countdown
│   ├── store.ts                 browser side: /api/trips or localStorage
│   ├── serverStore.ts           server side: the only place Supabase is touched
│   ├── api.ts                   JSON helpers, validation, error shapes
│   ├── vote.ts                  applying a single poll vote
│   └── id.ts                    short link-safe ids
└── styles/global.css            design tokens and all styling
```

Deeper explanations: [EXPLAINATION.md](EXPLAINATION.md) (how it works, like
you're five) and [DECISIONS.md](DECISIONS.md) (every choice and its trade-off).

---

## Data model

One table, one row per trip, whole document in JSONB:

```sql
create table public.trips (
  id          text primary key,   -- the short code in the URL
  data        jsonb not null,     -- the entire trip
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
```

The document (`TripDoc` in `src/lib/types.ts`) holds `people`, `steps`,
`extras` and `polls`. Reads are defensive: a document written by an older build
never crashes a newer one.

---

## Deploying to Vercel

1. Push the repo and import it in Vercel.
2. Add `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in **Settings → Environment
   Variables**. The form has **Import .env** — choose your `.env`, or paste its
   contents into the Key field. Tick **Production, Preview and Development** for
   both. They are server-only; do not add a `PUBLIC_` prefix.
3. **Redeploy** (Deployments → ⋯ → Redeploy). Environment changes only apply to
   new deployments. Astro's Vercel adapter produces the serverless function
   automatically, and `vercel.json` adds `no-store` on `/api/*` plus a few
   security headers.

Trim `.env` to those two lines before importing, or delete the extra rows in
the dashboard afterwards: `SUPABASE_SECRET_KEY` and `SUPABASE_JWKS_URL` are not
used by the app, and a live secret key has no business sitting in a project that
never reads it.

Trip pages are rendered on demand (`output: 'server'`), because trip ids are
created at runtime — and because server rendering gives each shared link a real
title and preview in chat apps.

Sanity check after deploying: open a trip, view source, and search for
`sb_publishable`. It should not be there.

---

## What it deliberately does not do

- **No accounts.** Ever. The link is the key.
- **No real-time multi-editor sync.** Last save wins (poll votes merge).
- **No delete button.** Deleting a trip is a dashboard-only action.
- **No full multi-day itinerary.** One start date, optional end date.
