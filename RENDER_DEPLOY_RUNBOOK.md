# NAMETS — Render Deploy Runbook

**Goal:** Get the `translations[0]` crash fix live on Render and keep the frontend bundle in sync.

---

## What was fixed (already committed to `main`)

Commit `f0bc7f5` — "Fix: guard translations array access to prevent Quran card crash"

Files changed:
- `frontend/app/src/pages/Home.tsx` — Verse of the Day card: `verse.translations[0]` → `verse.translations?.[0]` with fallback "No translation available"
- `frontend/app/src/pages/islam/Quran.tsx` — both reader views: `a.translations.map(...)` → `a.translations?.map(...)` + empty fallback

This stops `TypeError: undefined is not an object (evaluating 'a.translations[0]')` from killing the home page when translation data is missing.

---

## Why the Render deploy FAILED

From your Render build log:

```
Executing user build command: npm run build
npm error path /opt/buildhome/repo/package.json
npm error enoent Could not read package.json
```

**Root cause:** Render is running `npm run build` at the repo **root**, but:
1. `package.json` lives in `frontend/app/`, not the root — so `npm run build` fails immediately (`ENOENT`).
2. Render's **Python** runtime doesn't run Node/npm by default anyway.

Because the build step failed, Django never reached `collectstatic`/`migrate`, and my fix was **never deployed**. That's why you still see the crash on the live site.

**Where `npm run build` came from:** It is **not** in `render.yaml` on disk (the file only lists `pip install` + `collectstatic` + `migrate`). It was added as a **build-command override in the Render dashboard UI**. That override must be removed.

---

## Step-by-step: fix the deploy

### Step 1 — Remove the bad `npm run build` override (Render dashboard)

1. Log into the **Render dashboard** → your `namets-website` web service.
2. Go to **Settings** → **Build & Deploy** (or wherever the custom build command is set).
3. **Delete any `npm run build`** from the build command.
4. The build command should be exactly (matching `render.yaml`):
   ```
   pip install -r requirements.txt && python manage.py collectstatic --noinput && python manage.py migrate
   ```
5. Save changes.

### Step 2 — Rebuild the SPA bundle with the fix and push

The `static/spa/app.js` bundle committed to git was compiled **before** my fix. To ship the fix, rebuild it locally:

```bash
# On your machine (you need Node/npm installed)
cd frontend/app
npm ci
npm run build
```

This regenerates `static/spa/app.js`, `app.css`, and chunks — now including my `translations?.` guard.

Then commit and push:

```bash
cd /Users/macbookair/Desktop/Web/NAMETS_Web/namets\ website
git add static/spa/ staticfiles/spa/
git commit -m "Rebuild SPA bundle with translations crash fix

Rebuild static/spa assets so the deployed bundle includes the
translations optional-chaining guard for the Quran card.

Co-Authored-By: Claude Code <noreply@anthropic.com>"
git push origin main
```

Render will auto-deploy from `main` once you push.

### Step 3 — Confirm the deploy is live

1. In Render dashboard, wait for the `namets-website` service to show **live** (green) after the push.
2. Visit: `https://namets-website.onrender.com/`
3. The "Verse of the Day" Quran card should load without crashing.
4. If translation data is missing, it now shows **"No translation available"** instead of throwing.

---

## Step 4 — Cloudflare Worker (manual, not done by me)

I do not have Cloudflare MCP access in this session, so I cannot deploy to the Worker for you.

If your frontend is served through `namets-web.muhammad-iliyasu2348.workers.dev`:
1. Cloudflare dashboard → **Workers & Pages** → `namets-web`
2. Deploy the updated frontend bundle (via Wrangler `wrangler deploy` or dashboard upload)
3. `render.yaml` already trusts that Worker origin in `CSRF_TRUSTED_ORIGINS`, so cross-origin posts will work once both sides are updated.

---

## Environment variables to verify on Render

Set these in the Render dashboard (from `.env.example`, fill in real values):

- `SECRET_KEY` (50+ random chars)
- `DEBUG=false`
- `DATABASE_URL` (Render Postgres connection string)
- `ALLOWED_HOSTS` = `namets-website.onrender.com` (+ custom domain if you have one)
- `CSRF_TRUSTED_ORIGINS` = `https://namets-website.onrender.com,https://namets-web.muhammad-iliyasu2348.workers.dev`
- `SITE_BASE_URL` = `https://namets-website.onrender.com/`
- `PUBLIC_SITE_URL` = `https://namets-web.muhammad-iliyasu2348.workers.dev`
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `LOGO_URL`
- `BREVO_API_KEY`, `DEFAULT_FROM_EMAIL`, `GMAIL_EMAIL_USER`, `GMAIL_APP_PASSWORD`
- `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`, `PAYSTACK_CALLBACK_URL`
- `N8N_API_TOKEN`, `N8N_WEBHOOK_URL`, `WEBHOOK_SECRET`
- `GEMINI_API_KEY`, `SENTRY_DSN`
- `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_ENDPOINT_URL`, `R2_PUBLIC_DOMAIN` (if using Phase 6 media)
- `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`

`DATABASE_URL` is required — add a Render Postgres database and link it.

---

## If you still see the crash after deploying

Paste the error here and I'll help fix it. Do not remove the Quran/translations feature — the fix is small and correct; the blocker was purely that the build never ran to completion.

---

## Content updates (Study Hub and Prophet stories)

The Render build runs `migrate`, but it does **not** reseed lesson content. After a content
change, run the seeder once against the production database:

```bash
# DATABASE_URL is loaded from .env; confirm it points at the Aiven production DB
python3 manage.py seed_study_hub
# or reseed one released level without touching the others
python3 manage.py seed_study_hub --level 2
```

- Authored lesson packs live in `islamcenter/lesson_packs/`. The seeder writes their rendered
  bodies, objectives, glossary terms, sources and quiz items into `IslamUnit` / `IslamQuiz`.
- Prophet story payloads live in `frontend/app/public/content/prophets/`. The Vite build copies
  them into `static/spa/content/prophets/`, so a normal Render deploy publishes them.
- After changing the SPA, rebuild `static/spa` locally with `cd frontend/app && npx vite build`
  and commit the regenerated bundle, or let the Render build regenerate it from source.
