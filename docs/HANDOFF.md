# Rope Drop: developer handoff

As of 4 December 2026. Design detail is in `docs/DESIGN.md`. The living version of this document, the design system and the screen designs are on claude.ai; this file is the copy for the repository.

## Overview

Rope Drop is a private, installable web app that holds one family's whole Walt Disney World trip: flights, stays, tickets, which park on which day, the ride plan and the Disney Dining Plan credits. It sits beside Disney's own My Disney Experience app, which still does the booking; Rope Drop is the planning layer and the single place the family looks.

**Users.** Two adult logins in one household. No public sign-up, no other users.

**The trip it is built for.** Party of four from London: two adults and two children aged about 7 and 3. Around 14 nights in Florida in late August 2027 with 14-day park tickets. Seven nights (Monday to Monday) are at Disney's Port Orleans Riverside on the Quick-Service Dining Plan; the rest are off-site in a villa. A park most days, plus Disney Springs.

**In scope**

- One timeline for flights, the split stay, tickets and transport
- A day-by-day plan: park, hours, Early Entry, reservations, Lightning Lane windows
- Deadlines worked out from the trip dates, shown in UK time
- Dining plan credit wallet and meal log
- Ride lists filtered by each child's height, with rider switch
- Documents, budget, packing (after the core is working)
- Works offline in the parks

**Out of scope**

- Booking anything with Disney. There is no public Disney API; Lightning Lane, dining reservations and tickets are entered by hand.
- Scraping Disney, TouringPlans or any site whose terms forbid it
- Disney logos, characters, artwork, press images or traced park maps. The brand is original; photos are the family's own.
- Multiple households, public release, app stores

## Tech stack

Two limits shape the design: Vercel's scheduled jobs run once a day on Hobby, and Neon has no built-in sign-in, file storage or live sync.

| Layer | Choice | Notes |
| --- | --- | --- |
| Hosting | Vercel Hobby | Free, personal non-commercial use. |
| Framework | Next.js App Router, TypeScript | Server routes hold all database and third-party calls. |
| UI | Tailwind CSS plus shadcn/ui | Re-skinned with `design/tokens.css`. Fonts: DM Serif Display and Figtree via `next/font`. |
| Database | Neon Postgres, Free plan | 1 GB storage and 100 compute-hours a month per project; compute sleeps after 5 minutes idle, so the first request after a pause is slower. |
| Data access | Drizzle ORM with `@neondatabase/serverless` | Pooled connection string. `docs/schema.sql` is the reference for table definitions. |
| Sign-in | Auth.js with Google | Only emails in `ALLOWED_EMAILS` can sign in. Every row carries `household_id`; every query filters on it server-side. |
| Files | Vercel Blob | Booking PDFs and the family's photos. Serve through an authenticated route; never expose public URLs for documents. |
| Offline | PWA: manifest, Serwist service worker, Dexie (IndexedDB) | The trip is mirrored on the device. Edits go to a local outbox and sync when online; last write wins on `updated_at`. |
| Sync between two phones | Refetch on focus, 30-second polling on in-park screens | Neon has no realtime channel; polling is enough for two users. |
| Scheduled job | One Vercel Cron job, daily | Hobby cron runs at most once a day and only within the scheduled hour. |
| Reminders | Web Push (VAPID) to the installed app | Sent by the daily job: the day before and the morning of each deadline, stating the UK time. |

**What the daily job does.** Refreshes park hours and Early Entry times for the trip dates, the GBP/USD rate and the 10-day forecast, then sends any reminders due in the next 24 hours.

**What is fetched on demand.** Live wait times and flight status load when someone opens the relevant screen, through a server route that caches for 60 seconds (waits) or 15 minutes (flights). Nothing polls in the background.

### External data

| Need | Source | Terms |
| --- | --- | --- |
| Live waits, ride status, park hours, showtimes | ThemeParks.wiki API, https://api.themeparks.wiki/docs/v1 | Free; attribution required; about 300 requests a minute |
| Live waits (fallback) | Queue-Times API, https://queue-times.com/en-US/pages/api | Free; must show a linked "Powered by Queue-Times.com" |
| Flight status | FlightAware AeroAPI, personal tier | About $5 of free queries a month; needs a card on file. Optional: manual status is acceptable for MVP. |
| Weather | Open-Meteo | Free for non-commercial use |
| GBP/USD rate | Frankfurter (ECB reference rates) | Free; daily rate, not the card rate |
| Lightning Lane, dining reservations, tickets, menus, crowd scores, closures | Manual entry | No public Disney API. Do not scrape. |

An Attribution screen under More credits ThemeParks.wiki and Queue-Times.

### Environment variables

See `.env.example`. Set values in Vercel. Never commit `.env` files.

## Features

The MVP is everything needed before the first booking deadline (tickets by 31 March 2027) plus the dining wallet and ride lists; the optimiser and live park mode follow in v2.

### MVP

| Feature | What it does | Done when |
| --- | --- | --- |
| Sign-in | Google sign-in for two allow-listed adults | A third email is refused with an inline message; both adults see the same trip |
| Trip setup | Four steps: dates, travellers (with heights), stays, tickets | Finishing setup creates the trip and generates the deadline list |
| Today | Countdown, next three deadlines, trip stats; during the trip, today's day card and credits left | Countdown matches the outbound flight date; deadlines show UK time |
| Trip timeline | One chronological list: flights, check-ins, each day with its park tag | Days between first and last date all appear; split stay shows both check-ins |
| Flights | Legs with airports, times, booking ref, seats, baggage | Times display in local time for each airport; status can be set by hand |
| Stays | Resort and villa records with dates, refs, perks, a photo slot | Resort stay flags Early Entry and booking perks for its nights only |
| Tickets | One per traveller: product, first-use date, days used | Shows "n of 14 park days planned" and warns past 14 days in the 18-day window |
| Day plan | Per day: park, hours, Early Entry time, transport, notes, reservations | Park can be changed in two taps; Early Entry shows only on resort nights |
| Deadlines | Dates calculated from rules (see Business rules), with reminders | Changing the resort check-in date moves the dining and Lightning Lane deadlines |
| Dining wallet | Credit balances by adult, child and snack; log a meal; pace indicator | Logging a meal for 2 adults and 2 children reduces each pool correctly; balance never goes below zero without a warning |
| Ride list | Attractions per park with minimum height, Lightning Lane type, must/nice/skip | Each ride shows who can ride from stored heights; rider switch flags rides one child cannot do |
| Documents | Upload PDFs and images per traveller with expiry dates | Pinned documents open with the phone offline |
| Offline | App shell and trip data cached on the device | With airplane mode on, Today, Trip, the day plan and the wallet load and accept edits that sync later |

### v2

- **Park-day picker.** A grid of dates against parks, scored on crowd level, hours, Early Entry and party nights; drag a park to another day.
- **Ride plan and optimiser.** Orders the must-do list around Lightning Lane windows, meals and breaks; one-tap "Re-optimise" using live waits. Method: lock the Lightning Lane windows, put Early Entry headliners first, then pick each next ride by priority divided by walk plus expected wait, and tidy with pairwise swaps.
- **Live park mode.** Waits, closed rides and next showtimes for today's park, with a "last updated" stamp.
- **Lightning Lane prep.** Pick targets per day ahead of the booking morning; record the windows you get.
- **Budget.** Items in GBP or USD with the rate stored on each; pre-paid against on-trip spend.
- **Packing lists.** Templates per person with ticks.
- **Weather.** Forecast and afternoon-storm flag on each day card from ten days out.
- **Restaurant browser.** About 40 hand-entered places with plan eligibility, kids' menu flag and best-value picks.

### Later

Email-forward import of confirmations into drafts, a photo journal per day, a "ride passport" for the children, a post-trip summary.

## Business rules

These rules were checked in December 2026 and can change before the trip. Store every number below as editable settings with a "last verified" date, not as constants in code.

### Dining plan (2027 Quick-Service Dining Plan)

- Each person aged 3 or over gets 2 quick-service meals and 1 snack per night of the resort stay, plus one refillable mug for the stay.
- Price per night: $62.78 adult (10+), $25.82 child (3 to 9). Seven nights for two adults and two children comes to $1,240.40.
- Credits granted for this trip: 28 adult meals, 28 child meals, 28 snacks, 4 mugs.
- Credits are pooled across the stay and expire at the end of check-out day.
- A meal credit is one entrée and one drink. Children order from the kids' menu where there is one; where there is none, a child credit covers an adult entrée. The app flags those restaurants.
- A traveller under 3 at check-in needs no plan. The `dining_band` on each traveller decides this.
- Pace indicator: credits left divided by days left, compared with the per-day grant. Warn on check-out day if any remain.

### Deadlines

All are calculated from trip data and shown in UK time.

| Deadline | Rule | Example for a Mon 16 Aug 2027 resort check-in |
| --- | --- | --- |
| Dining reservations open | Resort check-in minus 60 days, 06:00 Eastern | Thu 17 Jun, 11:00 UK |
| Lightning Lane opens (resort nights) | Resort check-in minus 7 days, 07:00 Eastern | Mon 9 Aug, 12:00 UK |
| Lightning Lane opens (off-site days) | Each park day minus 3 days, 07:00 Eastern | Per day |
| 14-day ticket offer ends | Fixed date | Wed 31 Mar 2027 |
| ESTA | Outbound flight minus 72 hours at the latest; remind at minus 30 days | |
| Online check-in | Per airline; manual date | |

Store times in UTC with the IANA zone (`America/New_York`, `Europe/London`) and convert for display, so daylight-saving changes are handled.

### Per-day eligibility

Resort perks apply only to nights at the Disney resort, including check-in and check-out days: 30-minute Early Entry at every park, the 7-day Lightning Lane window and booking the whole stay's dining at 60 days. Villa days get none. Work this out per day from the stay that covers it.

### Lightning Lane

- Multi Pass: three bookings in one park ahead of time, then one more at a time after using one.
- Single Pass: paid per ride, at most two a day.
- A booking is a return window. Store start and end; arrival is allowed 5 minutes early to 15 minutes late.

### Tickets

The UK 14-Day Magic Ticket allows any 14 park days inside 18 calendar days from first use. Count planned park days per traveller and warn at 15.

### Heights and rider switch

Store each ride's minimum height in centimetres and each child's measured height. A child can ride when their height is at or above the minimum. If a ride is a must-do and one child cannot ride, mark it "Rider switch". Published minimums differ between sources for several rides, so seed from Disney's own attraction pages and re-check in July 2027.

| Minimum | Examples |
| --- | --- |
| 81 cm | Tomorrowland Speedway (as passenger), Alien Swirling Saucers |
| 89 cm | The Barnstormer |
| 97 cm | Seven Dwarfs Mine Train, Slinky Dog Dash, Smugglers Run, Kali River Rapids |
| 102 cm | Rise of the Resistance, Star Tours, Tower of Terror, Test Track, Soarin' |
| 112 cm | Space Mountain, Flight of Passage, Expedition Everest |
| 122 cm | Rock 'n' Roller Coaster |

## Data model

26 Postgres tables; `docs/schema.sql` has every column, constraint and seed row. Every user-owned table carries `household_id` and `updated_at` (for last-write-wins sync).

- **Credits are a ledger, not a counter.** Check-in writes positive entries to `credit_entry` (for this trip +28 adult meals, +28 child meals, +28 snacks, +4 mugs). Logging a meal writes negative entries tied to the meal. The balance is the sum, so deleting a meal restores its credits and two phones cannot double-count.
- **Deadlines keep their rule.** A calculated deadline stores the rule text and the resulting `due_at_utc`. When a stay or flight date changes, recalculate every deadline that has a rule.
- **Sensitive data.** Passport numbers and similar identifiers are not stored as fields. Travel documents live as uploaded files behind sign-in.

## Screens and navigation

Five bottom tabs: Today, Trip, Parks, Dining, More. Four screens are designed (static HTML in `design/screens/`); the rest follow the same components.

| Screen | Tab | Phase | Designed |
| --- | --- | --- | --- |
| Setup (4 steps) | none | MVP | No |
| Today, before the trip | Today | MVP | Yes, `today.html` |
| Today, during the trip | Today | MVP | No |
| Trip timeline | Trip | MVP | Yes, `trip.html` |
| Flight detail | Trip | MVP | No |
| Stay detail | Trip | MVP | No |
| Tickets | Trip | MVP | No |
| Day plan | Parks | MVP | Yes, `park-day.html` (with the v2 ride plan) |
| Ride list with height filter | Parks | MVP | No |
| Attraction detail | Parks | MVP | No |
| Park-day picker | Parks | v2 | No |
| Live park mode | Parks | v2 | No |
| Dining wallet | Dining | MVP | Yes, `dining.html` |
| Log a meal (bottom sheet) | Dining | MVP | No |
| Restaurant list and detail | Dining | v2 | No |
| Reservations | Dining | MVP | No |
| Deadlines | More | MVP | No |
| Documents and viewer | More | MVP | No |
| Budget | More | v2 | No |
| Packing | More | v2 | No |
| Settings, household, attribution | More | MVP | No |

**Interaction rules**

- Messages appear inline on the screen (a banner or text under the field). No browser alerts or confirm dialogs.
- Touch targets are at least 48px; in-park screens are usable one-handed.
- Every screen that shows fetched data shows when it was last updated.
- Each list has an empty state with one action, for example "No flights yet. Add your outbound flight."
- Offline: a small banner says "Offline: changes will sync" and nothing is disabled.

## Brand and assets

Rope Drop's design (version 4) pairs six painted scenes of a sunlit turn-of-the-century high street and park moods with a quiet editorial interface. The scenes are original AI-generated images of generic period subjects; nothing belongs to Disney. Full rules are in `docs/DESIGN.md`.

| Asset | File | Status |
| --- | --- | --- |
| Logo mark | `assets/logo/rope-drop-mark.svg` | Done |
| App icon master, 1024 | `assets/logo/rope-drop-app-icon.svg` | Done; export PNG 180, 192, 512 and maskable 512 |
| Scenes (13) | `assets/illustrations/*.jpg` | Done; mapping in DESIGN.md section 9. Make AVIF/WebP versions at build |
| Custom icons (12) | `assets/icons/*.svg` | Done |
| Reference screens (4) | `design/screens/*.html` | Done; 17 more to build from the components |
| Scenes for Disney Springs, resort and rest days | 2 to 3 | Not made; reuse `dining.jpg` for now |

## Build plan

Build in small steps, each deployed to Vercel and checked before the next. Each step changes only the files it needs. Target: steps 1 to 12 live by mid-March 2027, ahead of the ticket deadline.

| Step | Build | Accept when |
| --- | --- | --- |
| 1 | Next.js project, Tailwind, `tokens.css`, fonts, deploy to Vercel | The deployed page shows "Rope Drop" in DM Serif Display on the paper background |
| 2 | Neon project, Drizzle, `household`, `app_user`, `trip` tables | A server route returns the seeded trip from Neon |
| 3 | Auth.js Google sign-in with the email allow-list | Allowed email reaches the app; any other sees an inline "not authorised" message |
| 4 | App shell: five-tab bar, empty screens, PWA manifest and icons | Installs to a phone home screen with the Rope Drop icon; tabs switch |
| 5 | Travellers and trip setup flow | Completing setup stores four travellers with heights and dining bands |
| 6 | Stays and flights: add, edit, list | Split stay shows two records; flight times show in each airport's local time |
| 7 | `park_day` rows generated for every trip date; Trip timeline | Timeline matches the Trip design; changing trip dates adds or removes days |
| 8 | Deadlines calculated from rules; Today screen | Today matches the design; moving resort check-in moves the dining and Lightning Lane dates |
| 9 | Day plan: set park, hours, Early Entry, transport, notes, reservations | Early Entry appears only on resort-stay days |
| 10 | Dining plan, credit ledger, wallet, log-a-meal sheet | Balances match the Business rules example; deleting a meal restores credits |
| 11 | Seed parks and attractions; ride list with height logic and must/nice/skip | Changing a child's height updates who can ride without a reload |
| 12 | Offline: service worker, Dexie mirror, outbox sync | Airplane-mode test in Features passes on a real phone |
| 13 | Documents with Vercel Blob | A pinned PDF opens offline; its URL fails when signed out |
| 14 | Daily cron: park hours, FX, weather, Web Push reminders | A test deadline due tomorrow produces one push on each phone |
| 15 | v2: ride plan steps, live waits, Re-optimise | Day plan matches the Park day design with live data and attribution |
| 16 | v2: park-day picker, budget, packing, restaurant browser | Each meets its line in Features |

## Distribution and legal

For the family's own use, distribute as an installed PWA or through TestFlight internal testing; neither needs App Review. Before any public App Store listing or client release, all of the following are required. This is not legal advice.

| Requirement | Why | Change to the spec |
| --- | --- | --- |
| Native build (React Native/Expo) | A wrapped web app risks rejection under App Store guideline 4.2 (minimum functionality) | Replaces the PWA for the store version |
| Sign in with Apple alongside Google | Guideline 4.8: Google-only sign-in is rejected | Add to step 3 |
| In-app account deletion | Guideline 5.1.1(v) | Add to Settings |
| Privacy policy, in the app and in App Store Connect | Guideline 5.1.1(i); UK GDPR once other families' data is held | Add a hosted page and a Settings link |
| Demo account for reviewers | The email allow-list blocks App Review | Add a demo mode |
| Non-affiliation notice | Park and ride names are Disney trademarks, used descriptively only | Store description and Attribution screen: "Rope Drop is not affiliated with, endorsed by or sponsored by The Walt Disney Company. Park and attraction names are used to describe the trips the app plans." |
| No Disney in name, icon, subtitle or screenshots | Guideline 5.2.1 (third-party IP) | Already the case; keep it |
| Paid service tiers | Vercel Hobby, Open-Meteo free and FlightAware personal tiers are for non-commercial use | Vercel Pro, commercial weather and flight plans |
| Terms of use with an accuracy disclaimer | Dining prices, booking rules and ride heights change; heights are a safety matter | Add a hosted page; height screens say to follow posted signs |
| Trademark search on "Rope Drop" | Not yet checked | UK IPO and USPTO search before a client invests in the name |
| IP assignment in the client contract | The design is original and assignable | Contract clause |

## Open decisions

None blocks steps 1 to 4. The designs use sample dates (fly Mon 16 Aug 2027, resort 16 to 23 Aug, villa 23 to 30 Aug) until real bookings are entered.

- [ ] Stay order: resort first or villa first, and the real flight dates
- [ ] Will the youngest be 3 at resort check-in? This decides whether she needs a dining plan (14 fewer child meals, 7 fewer snacks if not)
- [ ] Lightning Lane: every day, selected days or none
- [ ] Halloween party night: yes or no (Magic Kingdom closes early to day guests on party nights)
- [ ] Car hire for the whole trip or villa days only
- [ ] Flight status: pay nothing and set it by hand, or add FlightAware (card needed)
- [ ] Should both adults edit, or one plan and one view

### Re-verify before the trip

| Item | When | Why |
| --- | --- | --- |
| Ride height minimums | July 2027 | Sources disagree on several rides; Disney's attraction pages are the authority |
| Lightning Lane rules and booking windows | June 2027 | Rules were last confirmed for 2026 |
| 2027 Halloween party dates | When announced, mid-2027 | They set which Magic Kingdom days close early |
| New openings at Animal Kingdom and Hollywood Studios | July 2027 | Both are listed for 2027 with no date and may not be open in late August |
| Dining plan prices and rules | At booking | Prices above were published for 2027 |
| Vercel Hobby and Neon Free limits | Before step 1 | Free-tier terms change |
