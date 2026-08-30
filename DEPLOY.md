# Deploying Cut Tracker

Two services: **Supabase** holds the data, **Vercel** serves the app. The frontend
is a static build — there is no server of your own to run.

Budget about 15 minutes. Everything below is on free tiers.

---

## 1. Create the Supabase project

1. Go to <https://supabase.com/dashboard> and create a project.
2. Pick a region near you and save the database password somewhere safe (you will
   not need it for this app, but you cannot see it again).
3. Wait for provisioning to finish — a minute or two.

## 2. Create the schema

In the dashboard, open **SQL Editor → New query** and run each migration in
order, pasting the whole file each time:

| File | What it adds |
| --- | --- |
| [`0001_init.sql`](supabase/migrations/0001_init.sql) | The four tables (`settings`, `days`, `weigh_ins`, `measurements`), their indexes, and the row-level-security policies that make each row reachable only by its owner. |
| [`0002_foods.sql`](supabase/migrations/0002_foods.sql) | The two `settings` columns holding your own food figures. |
| [`0003_photos.sql`](supabase/migrations/0003_photos.sql) | The private `photos` storage bucket and its policies, so progress photos live on the account instead of the device. |

Every file is safe to re-run.

Verify: **Table Editor** lists the four tables, each showing "RLS enabled", and
`settings` has `foods` and `custom_foods` columns. **Storage** lists a `photos`
bucket, and it must **not** be marked public.

> Prefer the CLI? `supabase link --project-ref <ref>` then `supabase db push`.

**Already running an older deploy?** Run the migrations you are missing on their
own; each one degrades gracefully until you do. Without `0002` the app syncs
everything else as normal and your food edits stay on the device that made them.
Without `0003` the photo frames report that the bucket is missing, and the rest
of the Progress screen is unaffected.

## 3. Turn off open sign-up

This is a single-user app, so you want exactly one account.

1. **Authentication → Sign In / Providers → Email**: make sure Email is enabled.
2. Create your account first — either in the app once it is running, or via
   **Authentication → Users → Add user** (tick *Auto Confirm User* so you can sign
   in immediately).
3. Then **Authentication → Sign In / Providers**: turn **Allow new users to sign
   up** *off*.

Leaving sign-up on means anyone who finds the URL can create an account. They
still could not read your rows — RLS scopes everything to `auth.uid()` — but
there is no reason to allow it.

If you leave email confirmation on, Supabase's built-in mail service is rate
limited and only sends to your own address; add SMTP under **Project Settings →
Auth** if you need real delivery.

## 4. Collect the two keys

**Project Settings → API**:

| Value | Where it goes |
| --- | --- |
| Project URL | `VITE_SUPABASE_URL` |
| `anon` / publishable key | `VITE_SUPABASE_ANON_KEY` |

Both are public by design and ship inside the JavaScript bundle. That is fine:
RLS is what guards the data. **Never use the `service_role` key here** — it
bypasses RLS entirely.

## 5. Run it locally

```bash
cp .env.example .env.local     # then paste your two values in
npm install
npm run dev
```

Without those variables the app still runs, storing everything in local storage
on that one device, with no sign-in screen. That is the intended fallback, so a
missing variable degrades to a working app rather than a blank page.

## 6. Deploy to Vercel

```bash
npm i -g vercel
vercel login
vercel link          # create a new project when prompted
```

Add the environment variables to all three environments:

```bash
vercel env add VITE_SUPABASE_URL production
vercel env add VITE_SUPABASE_ANON_KEY production
vercel env add VITE_SUPABASE_URL preview
vercel env add VITE_SUPABASE_ANON_KEY preview
```

Then ship:

```bash
vercel --prod
```

`vercel.json` already sets the Vite framework preset, the `dist` output
directory, the SPA rewrite, and immutable caching for hashed assets.

> These are build-time variables. Vite inlines them into the bundle, so after
> changing one you must **redeploy** — restarting is not enough.

Prefer the dashboard? Import the Git repo at <https://vercel.com/new>, add the
same two variables under **Settings → Environment Variables**, and every push
deploys.

## 7. Add it to your phone

Open the deployed URL in Safari or Chrome on your phone and choose *Add to Home
Screen*. It installs as a standalone app with its own icon.

This matters for gym use: a service worker precaches the app shell, so it opens
and records edits with no signal at all. Writes queue locally and flush the next
time it reaches the network.

---

## Checking it works

1. Sign in on your laptop, tick a couple of meals, log a weigh-in. **Save** appears
   above the tab bar — press it.
2. In Supabase, **Table Editor → days** should show a row for today with your
   ticked meal ids in `done`.
3. Sign in on your phone. The same data should appear — launch is when a device
   reconciles.
4. Put the phone in aeroplane mode and tick another meal. Save reads
   `Offline · 1 unsaved`; turn the radio back on and press it again.

## How conflicts resolve

Every row carries the timestamp of its last local edit. Saving pulls the whole
table, keeps whichever side is newer **per row**, then pushes back only the rows
your device won. Editing Monday on your phone and Tuesday on your laptop while
both are offline keeps both changes; editing *the same day* on both keeps the
later edit and discards the earlier one.

Because nothing syncs on its own, "later edit" means later by the clock, not by
who saved first — a change made this morning and saved tonight still loses to one
made this afternoon.

That is deliberate — it is a personal log, not a shared document, and per-row
last-write-wins is the behaviour that never surprises you. See
[`src/sync/merge.ts`](src/sync/merge.ts), which is pure and covered by
[`src/sync/merge.test.ts`](src/sync/merge.test.ts).

## Troubleshooting

**Sign-in says "Failed to fetch"** — `VITE_SUPABASE_URL` is wrong or missing.
Check it in the deployed bundle: it is inlined, so a stale deploy keeps the old
value.

**Signed in, but Save fails** — open the console and look for a 401 or 42501.
That means the SQL from step 2 did not run, or RLS is on with no policy. Re-run
the migration.

**"new row violates row-level security policy"** — the row's `user_id` does not
match the signed-in user. This should not happen through the app; it usually
means rows were inserted by hand in the dashboard with the wrong `user_id`.

**Old version keeps loading** — the service worker serves the cached shell first
and updates in the background, so a new deploy appears on second launch. To force
it: DevTools → Application → Service Workers → Unregister, then reload.

**Data on the phone looks stale** — the app only talks to the database on launch
and when you press Save, so another device's changes arrive on the next launch.
*Setup → Check for changes* pulls them without waiting for one.

**Food edits are not reaching the other device** — migration `0002` has not been
applied to the database. Everything else still saves; run it from step 2 and the
edits go up on the next save.

**A photo frame says "Bucket not found"** — migration `0003` has not been applied.
Run it from step 2; the photo is still on the device that took it and goes up the
next time that device opens the Progress screen.

**A photo frame says "new row violates row-level security policy"** — the bucket
exists but its policies do not. Re-run `0003`, which drops and recreates them.
