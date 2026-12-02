# Time4Gains

A simple workout log with real progress tracking: a Strong-style workout logger, templates, strength progress per lift, weekly volume, a muscle map, and stall alerts. All the numbers are plain math, with no AI.

Built with Next.js, Supabase (database and sign-in) and Vercel (hosting).

## Setup (one time)

1. **Supabase:** create a new project. In the SQL Editor, paste and run `supabase/migrations/0001_fit_app.sql`.
2. **Supabase, Authentication:**
   - URL Configuration: set Site URL to your Vercel address, and add it under Redirect URLs.
   - Sign In / Providers, Email: turn **Confirm email** off while it is a private beta (the built-in email sender has very low limits).
3. **Vercel:** import this repo and add these environment variables, then deploy:
   - `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` (Supabase, Project Settings, API)
   - `NEXT_PUBLIC_FEEDBACK_EMAIL` (optional: shows a "Send feedback" button in Settings)

## Run locally

```
npm install
npm run dev
```

Create `.env.local` with the two Supabase variables above.
