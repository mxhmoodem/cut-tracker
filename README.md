# Cut Tracker

A 12-week cutting tracker: plan the day's meals, log the morning weigh-in, and read
the trend rather than the noise. Ported from the Claude Design project
`Cut Tracker.dc.html`.

Offline-first: every edit is written locally and instantly, and goes to Postgres
when you press Save. It opens and records in a basement gym with no signal.

**Deploying it? See [DEPLOY.md](DEPLOY.md).**

## Running it

```bash
npm install
cp .env.example .env.local     # optional — see "Storage modes" below
npm run dev                    # http://localhost:5173
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` | Typecheck, bundle, generate the service worker |
| `npm run preview` | Serve the production build (the only way to exercise the SW) |
| `npm test` | Unit tests |
| `npm run typecheck` | Types only |

Any screen is addressable directly, which mirrors the design's `initialScreen`
prop: `?screen=today | weigh | progress | log | setup`.

## Storage modes

The app decides at build time based on whether Supabase env vars are present:

- **Configured** — email + password sign-in, data synced to Postgres, reachable
  from every device.
- **Not configured** — no sign-in screen, everything in local storage on that one
  device.

The fallback is deliberate: a missing environment variable degrades to a working
offline app instead of a blank page.

## Layout

```
src/
  main.tsx            entry; auth gate and ?screen=
  App.tsx             app shell, bottom nav, screen switch
  theme.ts            colours, fonts, card shadow — the design tokens
  index.css           reset, keyframes, hover/focus classes
  domain/             pure logic, no React, no I/O
    types.ts          Macro, Meal, DayLog, Settings, …
    plan.ts           swap groups (MEM), the A/B/C templates, today()
    foods.ts          your own figures over the plan's, and foods you added
    seed.ts           empty and demo starting states
    dates.ts          UTC date maths
    format.ts         number formatting (true minus signs, tabular figures)
    units.ts          kg/lb and cm/in conversion
    selectors.ts      swap resolution, macro rollups, trend regression
    domain.test.ts
  sync/
    supabase.ts       client; isRemoteConfigured
    rows.ts           domain <-> Postgres row mapping
    merge.ts          pure last-write-wins conflict resolution
    merge.test.ts
    engine.ts         pull, merge, push
    photos.ts         progress photos, in Storage rather than a table
  auth/               AuthProvider, SignIn
  state/store.tsx     local-first state, persistence, the save action
  screens/            Today, WeighIn, Progress, Log, Setup
  components/         ui.tsx, TrendChart, SwapSheet, FoodSheet, ImageSlot, SaveBar
supabase/migrations/  schema + row-level security
```

`domain/` and `sync/merge.ts` are free of React and I/O, so the trend maths and
conflict resolution are testable on their own — which is where the tests are.

## How it works

**The rotation.** Each weekday maps to template A, B or C (Setup → Rotation).
Sunday is always a flex day: same macros, free choice, logged by hand.

**Swaps.** Components marked as swappable resolve against a group — carb, lean
protein, dairy or latte milk. A swap applies to that day only; the latte default
is a setting. Weetabix Protein is capped at 2 servings a day, and the sheet
disables it once the rest of the day already spends the cap.

**Your foods.** The plan's macros are generic; brands are not. Setup → Foods
restates any food's name, serving and macros, and adds foods of your own to a
swap group. Only the difference from the plan is stored, keyed by food rather
than by template component — so one edit to "Whole eggs, 3" covers templates A
and B, and resetting it puts the plan's figures back. Everything downstream —
the day's plan, the swap sheet, meal totals, adherence — reads through
`domain/foods.ts`, so an edit lands everywhere at once.

**The trend.** Daily weigh-ins are noise; the 7-day rolling mean is the signal.
The weekly rate is a least-squares slope through the settled means, so it ignores
points whose window has not yet filled. The first 9 days are shaded on the chart
because that drop is water and glycogen.

**Checkpoints.** Every 14 days. The gauge reads the rate against a 0.7–1.0 kg/week
target band and says which single thing to change. Nothing moves between
checkpoints.

**Saving is explicit.** Each row carries the timestamp of its last local edit. A
save pulls the whole table (a 12-week cut is a few hundred rows), keeps whichever
side is newer per row, and pushes back only the rows this device won.

It runs on launch — the one moment another device's edits can arrive without
warning — and then only when you press Save. Nothing is pushed in the background
and nothing is pulled down mid-session, so the screen never changes under you and
the server never gets a half-finished thought. The bar above the tab bar counts
what this device is holding and is the only way to send it.

That count is a timestamp comparison against the last successful save, not a
diff, so it is honest about rows and silent about fields: editing one meal twice
before saving still reads as one unsaved day.

## Notes

- **Progress photos** go to a private Supabase Storage bucket, one object per
  slot at `photos/<user id>/day-1.jpg`. They are deliberately outside
  `PersistedState`: the log syncs as whole tables under a last-write-wins stamp,
  and a photo is a few hundred kilobytes that only ever has one author. Reads go
  through a short-lived signed URL, uploads are re-encoded to a bounded JPEG in
  the browser first, and both happen immediately rather than waiting for Save.
  With no backend configured they fall back to data URLs under
  `cutTracker.photos.v1`, which is also where photos from before the move sit
  until the Progress screen next opens and sends them up.
- **The macro row's figure column is 84px**, matching the design. On a
  fully-eaten day `1,840 / 1,850` wraps to two lines; a `white-space: nowrap`
  there fixes it if that bothers you.
- **`Cut Tracker.dc.html`**, `support.js` and `image-slot.js` are the imported
  design-canvas source, kept for reference. Nothing in the build imports them.
