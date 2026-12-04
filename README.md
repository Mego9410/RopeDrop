# Rope Drop

Our family's Walt Disney World trip planner: a phone-first web app (installable to the Home Screen) for park days, ride plans, dining-plan credits, reservations, booking-window deadlines, budget, documents, packing and memories.

Built with Next.js 16 (App Router, server actions), Drizzle ORM on Neon Postgres, Vercel Blob for photos and documents, and web push for reminders. Styling uses the design tokens in `design/`.

## What it does

| Area | What you get |
| --- | --- |
| **Today** | Countdown in sleeps, "Day N of M" during the trip, next park day with hours, Early Entry and the forecast, upcoming reservations, deadlines and dining credits left. |
| **Days** | One page per trip day: choose the park (and a hop), hours (pre-filled from the published schedule), crowd score, transport and notes. Build a plan step by step or add all must-dos at once. Mark steps done (with the wait) or skipped, reorder them, and set Lightning Lane return windows. On the day itself, live standby waits show on each ride. Height warnings and Rider Switch hints come from each traveller's height. |
| **Rides** | Every attraction by park and land with minimum height (cm and in), Lightning Lane type, Rider Switch and indoor flags. Mark each must, nice or skip. |
| **Dining** | Set up the Quick-Service Dining Plan: credits are granted per adult and child for each night, and under-3s get none. Log meals against the credit ledger. See credits left, the pace per night, expiry, refillable mugs, and whether the plan has paid for itself. |
| **Trip** | Travellers, flights (times entered in local time zones, live status optional), stays and their perks, tickets, transport, reservations, deadlines, budget (currency conversion, who paid), documents (kept offline), packing lists, memories and family members. |
| **Deadlines** | "Work out booking windows" sets the dining-reservation, Lightning Lane, ESTA and online check-in dates from the trip's own data. Dates are in UK and Orlando time, and they update when the trip changes. A push reminder goes out the evening before each one. |

Every table carries `household_id`, and every query filters by the signed-in user's household. Sign-in is Google through Neon Auth. Only the emails in `ALLOWED_EMAILS`, and family members invited from Trip, then Household, get in; anyone else sees an inline "not authorised" message.

## Deploy (Vercel + Neon)

1. **Import the repo in Vercel:** New Project, then pick `RopeDrop`. Framework: Next.js (auto-detected).
2. **Add Neon:** in the Vercel project, go to Storage, then Create Database, then Neon (Serverless Postgres), with Neon Auth turned on. Connect it to the project. This sets `DATABASE_URL` and `NEON_AUTH_BASE_URL`. In the Neon console, under Auth, add your production domain to the trusted domains.
3. **Add Blob:** Storage, then Create, then Blob. Connect it. This sets `BLOB_READ_WRITE_TOKEN`.
4. **Set the environment variables** (Settings → Environment Variables). See `.env.example` for all of them:
   - `NEON_AUTH_COOKIE_SECRET`: `openssl rand -base64 48` (at least 32 characters)
   - `APP_URL`: your production URL, e.g. `https://rope-drop.vercel.app`
   - `ALLOWED_EMAILS`: the Google accounts that may sign in, comma separated
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: from `npx web-push generate-vapid-keys`
   - `CRON_SECRET`: any long random string. Vercel sends it to the reminder cron.
   - `AERODATABOX_API_KEY`: optional, for live flight status
5. **Create the tables and reference data**, from your machine with the Neon connection string:
   ```bash
   DATABASE_URL="postgres://…" npm run db:migrate
   ```
   ```bash
   DATABASE_URL="postgres://…" npm run db:seed
   ```
6. **Redeploy**, open the site, and sign in with Google.

The reminder cron (`vercel.json`) runs daily at 18:00 UTC, which works on the Hobby plan.

## Develop locally

```bash
npm install
```
```bash
cp .env.example .env.local
```

To work without Postgres, set `DATABASE_URL=pglite:./.pglite` in `.env.local`. PGlite then runs an embedded Postgres. Sign-in still needs `NEON_AUTH_BASE_URL` and `NEON_AUTH_COOKIE_SECRET` (`vercel env pull` fetches the first). Then:

```bash
npm run db:migrate && npm run db:seed && npm run dev
```

Without `BLOB_READ_WRITE_TOKEN`, uploads are stored inline (development only).

```bash
npm test        # time zones, deadline rules, credit ledger, ride eligibility
```
```bash
npm run lint    # TypeScript
```

## Data notes

- `drizzle/0000_init.sql` is `design/schema.sql` as given. `src/db/schema.ts` mirrors it for Drizzle. Add later changes as new numbered files in `drizzle/`.
- Attraction heights, Lightning Lane types and restaurants in `scripts/seed-data.mjs` are a starting set with `last_verified` left empty. Check them against the Disney app, since rides close for refurbishment and get re-themed.
- Live data comes from free public APIs and degrades quietly when they're down: [ThemeParks.wiki](https://themeparks.wiki) (waits, hours), [Open-Meteo](https://open-meteo.com) (forecast) and [Frankfurter](https://frankfurter.app) (exchange rates).

## Repository layout

- `src/app`: pages (`(app)/…`), sign-in, API routes (push, cron)
- `src/actions`: server actions (all writes; household-scoped)
- `src/lib`: auth, time zones, deadline rules, credit ledger, live data, push, Blob
- `src/db`: Drizzle schema and client
- `design/`: the asset pack (logo, icons, tokens, reference schema)
- `scripts/`: migrate and seed
- `public/sw.js`: service worker (offline pages and documents, push)

All artwork is original to this project. No Disney logos, characters or imagery are included.
