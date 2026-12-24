# SHOODO

**Do what you should do.** Plan your day, focus with friends, build your streak.

SHOODO is a social productivity web app: daily tasks, a completion percentage, streaks, friends and a leaderboard, study rooms with one shared Pomodoro timer, soundscapes and chat, challenges, achievements and notifications.

Built with Next.js, TypeScript, Tailwind CSS and Supabase (Postgres, Auth, Realtime, Storage).

## Run it locally

You need Node 22 or newer. You don't need Docker or a Supabase account.

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:3000 and create an account. Any email address works, and no email is sent.

Until `.env.local` names a real Supabase project, `npm run dev` also starts **a local backend**: embedded Postgres running the same migrations as production, with its data in `.local/db`. Stop the server and delete that folder to start fresh.

The local backend (`local-backend/`) is a development stand-in, not Supabase. It covers only the parts of auth, data, storage and realtime this app uses, listens only on your own machine, and must never be deployed. Try the app once against a real Supabase project before you launch.

## Go live

### 1. Create the database

1. Create a project at [supabase.com](https://supabase.com).
2. Sign in to the Supabase CLI:

   ```powershell
   npx supabase login
   ```

3. Link this folder to your project. The project ref is in its dashboard URL:

   ```powershell
   npx supabase link --project-ref YOUR-PROJECT-REF
   ```

4. Create the tables, rules and functions:

   ```powershell
   npx supabase db push
   ```

If the CLI says there is no config file, run `npx supabase init` once, then repeat the step.

The `grants_and_jobs` migration also schedules two jobs if the `pg_cron` extension is available: one finishes timers nobody was watching, the other closes finished days and sends evening reminders. If the push warns that scheduled jobs were not created, enable `pg_cron` under **Integrations → Cron** and run the last block of that migration again in the SQL editor. Streaks are correct either way, but evening reminders need the job.

### 2. Configure Supabase

- **Realtime settings:** turn off public access, so only private channels are allowed. Study rooms use private channels only.
- **Authentication → URL configuration:** set the Site URL to your address, and add `https://YOUR-DOMAIN/auth/callback` as a redirect URL. Add `http://localhost:3000/auth/callback` too if you'll develop against this project.
- **Authentication → Email:** connect your own SMTP provider before inviting people. Supabase's built-in sender is meant for testing and is tightly rate limited.

### 3. Connect the app

Copy `.env.example` to `.env.local` and fill in two values from your project's API settings:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Publishable key |
| `NEXT_PUBLIC_SITE_URL` (optional) | Your public address, such as `https://shoodo.example` |

Both Supabase values are safe to expose in a browser. SHOODO needs no other key, so don't add a secret or service-role key.

### 4. Deploy to Vercel

1. Push this repository to GitHub and import it in Vercel. The default Next.js settings work.
2. Add the variables above to the project, then deploy.

## Product rules

| Rule | How it works |
|---|---|
| Securing a day | Completed ÷ planned tasks must reach your line. The default is 75%, and exactly 75% counts. You can choose 70, 75, 80, 90 or 100%. |
| Empty days | A day with no tasks never adds to a streak. It pauses it, and a third empty day in a row ends it. |
| Until midnight | Today stays live. Adding or unchecking tasks can un-secure it. |
| Past days | Locked. Finishing, moving or deleting an old task doesn't change history. Overdue tasks can be moved to today. |
| Changing your line | Applies from today onward. |
| Timezones | Days follow your chosen timezone. Changing it never reopens a finished day. |
| Focus in rooms | You're credited for the time you were present. A session counts as a Pomodoro if you were there for at least half of it. |
| Room ownership | Closing a tab changes nothing. If the owner leaves the room for good, it passes to the longest-standing member. An empty room is archived. |

## How it's built

```
src/app/              routes
src/features/         one folder per feature: UI, server actions, queries
src/components/ui/    design system
src/lib/              Supabase clients, session, dates, errors, types
supabase/migrations/  schema, business rules, row level security
local-backend/        development stand-in for Supabase
tests/                unit, database and end-to-end tests
```

- **Postgres owns the rules.** Streaks, permissions, timers and challenge progress are computed in the database, never accepted from a browser.
- **Streaks are derived.** There is no counter to increment. A streak is calculated from daily totals, so refreshes and multiple devices can't double-count.
- **Timers are timestamps.** Clients work out the remaining time from a start time and the server's clock. Nothing is written every second.
- **Realtime is limited to study rooms.** Other pages load data normally.

## Security

- Row level security is on for every table, and all access runs as the signed-in user.
- Column-level grants limit what a user can change even on their own rows. Progress, streaks and achievements are read-only.
- Friends read through functions that check the friendship and the owner's sharing settings. Task notes and private tasks are never included.
- Room timer, music and chat events can only be sent by the database. Members can send only presence and reactions.
- Signed-out visitors can't read any table or call any database function.

## Tests

| Command | Checks |
|---|---|
| `npm test` | Streak rules, permissions and room timing, on embedded Postgres |
| `npm run test:e2e` | A production build in a real browser, desktop and mobile, plus accessibility. Needs Chrome. |
| `npm run typecheck` | Types |
| `npm run lint` | Lint |

End-to-end tests start their own in-memory backend, so they never touch your development data. Run `npm run build` again before `npm start`, because the test build points at that backend.
