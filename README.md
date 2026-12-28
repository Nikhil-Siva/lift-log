# XRT/EXERT

A workout tracker for the web and phones. It works offline, installs to the home screen, and syncs between devices when you sign in.

**Live app:** https://nikhil-siva.github.io/lift-log/

## Run it on your computer

You need Node 22 or newer.

```
npm install
npm run dev
```

It works straight away with no accounts. Data stays in the browser.

## Put it online

This repository is already connected to its own Supabase project through `.env.production`, and step 1 has been done there. Follow these steps to set up a separate copy.

### 1. Create the database (Supabase)

1. Create a project at supabase.com.
2. Open **SQL Editor**, paste all of `supabase/migrations/0001_init.sql`, and run it once.
3. Open **Project Settings > API**. Copy the project URL and the public (anon or publishable) key. Never use the secret or service_role key in this app.

### 2. Host the app (Vercel, or any static host)

1. Put this folder in a GitHub repository and import it in Vercel. The build command is `npm run build` and the output folder is `dist`.
2. Put your own `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env.production`, or set them as environment variables, which take priority.
3. Deploy.

**Or use GitHub Pages, which is free for public repositories.** Set **Settings > Pages > Source** to "GitHub Actions". Every push to `main` then deploys. The security headers in `vercel.json` apply only on Vercel.

### 3. Connect the two

In Supabase, open **Authentication > URL Configuration**. Set the Site URL to your live address, and add the same address to the redirect list.

### 4. Before you invite people

- **Email:** Supabase's built-in email is for testing and is heavily limited. Add your own email provider under Authentication > SMTP.
- **Google sign-in:** the button is hidden. To use it, turn on the Google provider in Supabase, then set `VITE_GOOGLE_SIGN_IN=true` in Vercel.
- **Custom database domain:** if you use one, add it to `connect-src` in `vercel.json`.
- **Legal:** read `public/privacy.html` and `public/terms.html`, which are plain-language drafts and not legal advice. Set `VITE_CONTACT_EMAIL` so they show how to reach you. The app stores body weight, which some laws treat as health data.
- **Updates:** installed copies look for a new version when opened, when you come back to them and every half hour, then switch over by themselves (`src/lib/update.ts`, `public/sw-refresh.js`). Settings shows the version.
- **Name:** set in `index.html`, `vite.config.ts` and `src/App.tsx`. The repo, web address and storage keys still say `lift-log`, because changing them would cut off installed apps and saved workouts.

## How it scales

The app itself is static files, so a CDN serves it to any number of people. Each phone works from its own copy of the data and only sends changes. In the database, every query reads just one person's rows. `tests/db.sh` checks that with 500,000 rows.

## Where things are

| Path | What it holds |
|---|---|
| `src/lib/exercises.ts` | Reviewed exercises, evidence labels and sources |
| `src/lib/templates.ts` | Program templates, including the 5-day HIT split |
| `src/lib/engine.ts` | Progression, set order, time estimates, records |
| `src/lib/store.ts`, `sync.ts` | Data on the device, and copying it to the account |
| `src/screens/` | One file per screen |
| `src/styles.css` | Colours and layout, starting with the design tokens |

## Tests

```
npm test               # training logic and two-device sync
./tests/db.sh          # database privacy rules (needs Postgres installed)
npm run build && node tests/week.mjs    # a full training week in Chrome
```
