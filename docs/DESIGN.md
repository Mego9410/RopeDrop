# Rope Drop: design specification

Version 4, 4 December 2026. This replaces version 3. Where this file and a reference screen in `design/screens/` disagree, the reference screen wins; tell Oliver about the mismatch.

Read with:
- `design/screens/*.html` and `screens.css`: the four approved screens at 390 x 844
- `design/tokens.css`, `design/tokens.json`, `design/tailwind.preset.ts`
- `assets/illustrations/*.jpg`: the thirteen painted scenes
- `assets/logo/`, `assets/icons/`

## 1. Idea

**Painted postcards, quiet interface.** Each main screen opens on a painted scene of a sunlit turn-of-the-century high street, or of the day's park mood, in a gouache travel-poster style. The scene carries all the warmth and period character. Everything below it is calm, editorial and restrained: one serif for titles and figures, one sans for everything else, hairlines instead of boxes, and one cherry-red action per screen.

Rules:

1. **The painting is the decoration.** No bunting, stamps, ribbons, ornamental rules or textures in the interface. If a screen needs more character, it gets a scene, not ornament.
2. **Titles sit on the sky.** Every scene has calm sky on its left or top. Titles and the countdown are set in `ink` in that space. Text never sits over buildings, foliage or detail.
3. **Cherry means go.** One primary action or the next deadline per screen.
4. **Colour is for names, not surfaces.** Each park has an ink colour used for its name and small markers (the dot in the week strip). Surfaces are always `paper` or white.

Never use Disney logos, wordmarks, characters, castles, mouse-ear shapes, Disney lettering, park maps or photos of the parks. The scenes are original, AI-generated images of generic period subjects; any new scene must follow the prompt rules in section 9.

## 2. Tokens

| Token | Hex | Use |
| --- | --- | --- |
| `paper` | #FFFDF8 | Ground of every screen; the fade at the foot of every image |
| `card` | #FFFFFF | Flight card |
| `line` | #EEE7DA | Hairlines between rows and around the facts strip |
| `rail` | #DCCFB5 | Day-plan rail; flight route line |
| `ink` | #1F2433 | Text; titles on the sky; selected day; logo ground |
| `mute` | #626776 | Secondary text |
| `cherry` | #C0303F | One action per screen; next deadline; active-tab dot; "now" dot |
| `gold` | #B98A2B | Lightning Lane dot; plane on the route; snack credits |
| `gold-light` | #F1D58C | Logo sun |
| `ll` | #F6E7C1 | Lightning Lane tag ground (text #7A5810) |
| `mk` | #2D4FA3 | Magic Kingdom name; child-credit bar |
| `epcot` | #5B3A92 | EPCOT name |
| `studios` | #A8382A | Hollywood Studios name |
| `ak` | #2F6B3C | Animal Kingdom name; "On pace" |
| `springs` | #0E6B70 | Disney Springs and resort-day name |
| `rest` | #7A5A0E | Arrival, travel and rest-day name |

All text pairs meet AA (4.5:1) on `paper`.

**Type.** DM Serif Display for titles and figures; Figtree for everything else. Styles: `countdown` 128/108 (Today only), `title` 42/42, `next-days` 40/38, `credits` 40/40, `airport` 30/34, `figure` 20/24, `day-name` 18/24; `body` 16/24, `row-title` 16/22 600, `small` 14/20, `detail` 13/18, `caption` 11/14 600.

**Space and shape.** Screen margin 24px. Radius 12px (thumbnails, selected day), 20px (flight card, next-deadline card), pill (buttons). No shadows except under the floating Re-optimise button.

## 3. Layout

- Designed at 390 x 844; content column max 480px.
- Tab bar: 84px, `paper` at 96% opacity, `line` hairline on top. Inactive icons and labels #9A9DA8; active `ink` with a 4px `cherry` dot under the label.
- Scenes are full-bleed at the top of a screen and fade into `paper` over their bottom 60 to 120px, so content flows out of the painting without a hard edge.

## 4. Components

### SceneHeader
- Full-bleed image, `object-fit: cover`, cropped so the sky sits behind the title. Bottom fade: linear gradient from transparent to `paper`.
- Title block at 24px from the left and 22px from the top: a 13px 600 line in #4C5060 (the date or "Night 3 of 7"), then `title` in `ink`, max width 190px so it stays on the sky.
- Heights: Today 476px, park day 262px, Dining 226px.

### Countdown (Today)
- Centred on the sky of the hero: `countdown` figure in `ink`, then "days until the rope drops" (15px 600), then the flight line (13px #4C5060).
- During the trip it reads the day ("Day 2") and the hero swaps to the day's park scene.

### NextDeadline
- `cherry` card, 20px radius, overlapping the hero's fade by 40px. `next-days` figure over "days", title (16px 700, one line) over detail, chevron. Links to Deadlines.

### DeadlineRow
- Figure in DM Serif 24px, then title (15px 600) over detail (13px `mute`). Hairline between rows.

### WeekStrip (Trip)
- Seven equal columns: weekday caption, date in DM Serif 20px, 6px dot in the park ink. Selected day: `ink` fill, 12px radius, white date.

### FlightCard
- White, `line` border, 20px radius. Heading and seat in caption `mute`; airport codes in `airport`; route as a `rail` hairline with a `gold` plane; times and duration beneath.

### DayRow
- Date column 30px; 60 x 48 thumbnail (12px radius) cropped from the park's scene; park name in `day-name` and the park ink over a detail line; key time in `figure` over a caption. Travel days use a plane icon on #F3EBDD instead of a thumbnail. Hairline between rows. Whole row links to the day plan.

### FactsStrip (park day)
- Three equal columns between two `line` hairlines, separated by vertical hairlines: `figure` over a 12px label.

### PlanStep
- Time column 46px (13px 600 `mute`, tabular), 9px dot on a 1px `rail` line, content, optional wait (`figure` over "min").
- Dots: planned = `paper` with 1.5px `ink` ring; now = `cherry` with a soft halo; Lightning Lane = `gold` with a halo plus an `ll` tag ("Lightning Lane 10:05 to 11:05"); done = `ak` with white check; skipped = ring in `mute`, title struck through.
- Rider switch only when someone cannot ride: four 20px tokens (A, A, 7, 3), the one who cannot ride as an outline, then the text.

### Re-optimise
- Pill button, `cherry`, 52px tall, with a soft cherry shadow, at the right of a footer row whose left side shows data freshness ("Waits 2 min old", "ThemeParks.wiki").

### CreditPools (Dining)
- Three columns: caption label, `credits` figure with "of 28", a 5px bar in the pool colour (adults `ink`, children `mk`, snacks `gold`) on `line`.
- Pace line between hairlines: "**On pace.** About 9 a day uses every credit by checkout on Mon 23 Aug." Ahead and Behind change the bold phrase; on checkout day with credits left it turns `cherry`.

### SetupHero (Setup)
- `setup.jpg` flat lay set below the wordmark on a `#F8EEDB` field, with a 60px fade from the field into the image so text never sits on the painting. Title and one-sentence intro above it.

### StepProgress (Setup)
- Four numbered steps (Dates, Travellers, Stays, Tickets): the current step is `ink` with a filled number, done steps get a `gold` tick, later steps `mute`. One primary button below: "Start with your dates", and a text link for importing existing confirmations.

### TonightCard (Today during the trip)
- Row card with a 72px `evening.jpg` thumbnail, a "Tonight" label, the evening event in 16px 700 and one `mute` line (back-by time, saved spot). Shown from 15:00 on days with an evening plan.

### Button
- Primary: `cherry`, white 16px 700, pill, 52px. One per screen. Labels are verbs ("Log a meal"); the toast repeats them ("Meal logged").

## 5. Screens

- **Today** (`today.html`): hero scene with wordmark, initials, countdown; NextDeadline; two DeadlineRows.
- **Trip** (`trip.html`): title and "Week 1 of 2"; WeekStrip; FlightCard; DayRows for the week.
- **Park day** (`park-day.html`): SceneHeader with the park's scene; FactsStrip; PlanSteps; footer with Re-optimise.
- **Dining** (`dining.html`): SceneHeader with the dining scene; CreditPools; pace line; Log a meal; today's meals.
- **Setup** (`setup.html`): SetupHero; StepProgress on step 1 (dates). First run and whenever no trip exists.
- **Today during the trip** (`today-trip.html`): park SceneHeader for today's park; the next PlanStep with its wait; "See the whole day" link; TonightCard. Replaces the countdown once the first travel day starts.
- **Not drawn yet:** Log a meal sheet, flight, stay, tickets, ride list, attraction, reservations, deadlines, documents, settings, attribution. Use these components; tab roots without a scene use the Trip title row.

## 6. States

| State | Treatment |
| --- | --- |
| Loading | `line` blocks in the shape of the content; the scene loads with a `paper` placeholder |
| Empty | One sentence, one action: "No flights yet." with "Add your outbound flight" |
| Offline | Thin `ink` banner under the header: "Offline. Changes will sync." |
| Stale data | Freshness caption turns `cherry` after 15 minutes |
| Error | Inline in `cherry` under the field: what happened and how to fix it |
| Ride closed | Title struck through, "Closed now", wait removed |

## 7. Motion

- Scenes fade in over 300ms; on Today the countdown ticks down from yesterday's value on first open each day.
- Sheets slide up over 250ms; tabs switch instantly.
- `prefers-reduced-motion`: all instant.

## 8. Copy

UK English, sentence case, plain verbs. Dates "Mon 16 Aug"; park times as printed; flights 24-hour. Booking windows name the time zone ("12:00 UK time").

## 9. Imagery

- Thirteen scenes in `assets/illustrations/` (900 to 1200px wide). Serve as responsive images (AVIF/WebP with JPEG fallback).

| Scene | Used for |
| --- | --- |
| `hero-street.jpg` | Today before the trip (tall hero) |
| `park-mk.jpg`, `park-epcot.jpg`, `park-studios.jpg`, `park-ak.jpg` | Park day headers and Today during the trip, by park |
| `dining.jpg` | Dining tab header |
| `springs.jpg` | Disney Springs days: day header and Trip thumbnail |
| `water-park.jpg` | Water park days |
| `resort-pool.jpg` | Resort and pool rest days |
| `villa.jpg` | Villa / stay screens and villa rest days |
| `arrival.jpg` | Travel days: flight and arrival header, Trip thumbnail |
| `evening.jpg` | TonightCard and evening plans |
| `setup.jpg` | Setup and empty states (no trip yet) |

- Day type decides the scene: park key first, then `springs`, `water`, `rest-resort`, `rest-villa`, `travel`. Fall back to `hero-street.jpg`.
- New scenes are generated with the same style line: "refined mid-century travel-poster gouache painting, soft grain, limited palette, morning light, calm empty sky on the left third for a title". Every prompt must also say: "entirely original and fictional, no castles, no cartoon characters, no mouse ears, no logos, no recognisable theme-park landmarks or rides, no readable text, no people."
- Check each new image for anything resembling a real landmark before using it.

## 10. Accessibility

- AA contrast for all text. Text sits only on calm sky or on `paper`.
- Images are decorative (`alt=""`); the title and facts carry the information.
- 48px targets; primary actions in thumb reach; layouts hold at 130% text size.
