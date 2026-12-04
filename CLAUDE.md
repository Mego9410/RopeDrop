# Rope Drop

Private, installable web app (PWA) that holds one family's Walt Disney World trip: flights, stays, tickets, park days, ride plan and Disney Dining Plan credits. Two adult users, one household, personal use only.

Read these before starting:

- `docs/HANDOFF.md`: product spec, business rules, build plan
- `docs/DESIGN.md`: design specification: tokens, components, screens, states, motion, copy
- `docs/schema.sql`: reference for every table

## Stack

- Next.js App Router, TypeScript, Tailwind, shadcn/ui, deployed on Vercel Hobby
- Neon Postgres (free plan) via Drizzle ORM and `@neondatabase/serverless`, pooled connection string
- Auth.js with Google sign-in, restricted to `ALLOWED_EMAILS`
- Vercel Blob for documents and photos, served through authenticated routes only
- PWA: Serwist service worker, Dexie (IndexedDB) mirror, outbox sync, last write wins on `updated_at`
- One daily Vercel Cron job (Hobby allows once a day). Live waits and flight status are fetched on demand, never polled in the background.

## Working rules

- Work in very small steps. Do one step of the build plan in `docs/HANDOFF.md` at a time, then stop and report against that step's acceptance criterion.
- Change only the files the step needs. No refactoring outside the step.
- UI messages are inline on the screen. Never use `alert()`, `confirm()` or `prompt()`.
- Never commit `.env` files. Add new variable names to `.env.example`.
- Every user-owned table has `household_id`; every query filters on the signed-in user's household, server-side.
- Store times in UTC with an IANA zone; show booking deadlines in UK time.
- Park rules, prices, booking windows and ride heights are data with a `last_verified` date, not constants.
- UK English in all copy. Dates as "Mon 16 Aug".

## Design

Version 4: painted scenes at the top of each main screen, a quiet editorial interface below. `docs/DESIGN.md` and the reference screens are the standard to match.

- Reference screens: `design/screens/setup.html`, `today.html`, `today-trip.html`, `trip.html`, `park-day.html`, `dining.html` (styles embedded; same stylesheet in `screens.css`; images load from `assets/illustrations/`). Open them at 390px wide. Sample data only.
- Tokens: `design/tokens.css`, `design/tokens.json`, `design/tailwind.preset.ts`. Use token names; do not invent colours.
- Fonts via `next/font/google`: DM Serif Display (titles, figures) and Figtree (everything else).
- Scenes: `assets/illustrations/*.jpg`. Do not add ornament to the interface; character comes from the scenes.
- Cherry (`#C0303F`) once per screen. Park colours are for names and small markers only.
- Build components exactly as `docs/DESIGN.md` section 4 describes them; ask before adding new ones.

## Not allowed

- No Disney logos, characters, castles, mouse-ear shapes, artwork, press images, script lettering or traced park maps. Park and ride names appear as plain text. Photos are the family's own, added through photo slots.
- No scraping of Disney, TouringPlans or any site whose terms forbid it. Lightning Lane, dining reservations, tickets and menus are entered by hand.
- No public sign-up, no analytics, no third-party trackers.

## Status

The app in `src/` was built against an earlier design (Fraunces and DM Sans, sand and twilight palette). The design is now version 4, in `docs/DESIGN.md`, `design/` and `assets/`. Next: restyle the app to version 4, one screen at a time (tokens and fonts first, then Today, Trip, Park day, Dining, Setup), keeping behaviour unchanged. The old `design/logo/` and `design/icons/` are superseded by `assets/logo/` and `assets/icons/`; copy the new ones into `public/` as part of the restyle.
