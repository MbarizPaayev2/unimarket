# UniMarket — Tələbələr üçün kampus bazarı

A full-stack peer-to-peer campus marketplace for university students in Azerbaijan. Built with React, TypeScript, Vite, Tailwind CSS, and Supabase (with a built-in Node 22 + SQLite local dev backend for running without Supabase keys).

## Quick Start (Local Development)

Requires **Node.js 22+**.

```powershell
npm install
npm run dev
```

This starts:
- Local API server (Node 22 + `node:sqlite` + SSE realtime messages): `http://127.0.0.1:8787`
- Vite React frontend: `http://localhost:5173`

When Supabase keys are **not** set in `.env`, the app automatically uses the local SQLite backend with:
- All 10 Azerbaijan universities (`ADNSU`, `UNEC`, `BDU`, `AzTU`, `ATU`, `UFAZ`, `AzMİU`, `BMU`, `MAA`, `AU`) with empty `email_domains`
- All 4 categories (`books`, `tech`, `notes`, `other`)
- 12 original neutral SVG example listings (`is_demo = true`)
- Local-only admin account for testing the `/admin` panel:
  - Email: `admin@unimarket.local`
  - Password: `Admin123!`

## Production Setup (Supabase)

To switch to Supabase in production, complete these manual steps:

### 1. Create a Supabase project & run SQL migrations
In your Supabase Dashboard → **SQL Editor**, run these four files **in order**:
1. `supabase/migrations/001_schema.sql` — Tables, indexes, `public_profiles` view
2. `supabase/migrations/002_rls_and_triggers.sql` — RLS enabled on all 10 tables, triggers preventing self-promotion, security-definer RPCs
3. `supabase/migrations/003_storage_and_realtime.sql` — `listing-images` and `avatars` buckets (JPG/PNG/WebP, 5 MB max) + Realtime publication for `messages`
4. `supabase/migrations/004_seed.sql` — 10 universities, 4 categories, 12 example listings (`is_demo = true`)

### 2. Configure environment variables
Copy `.env.example` to `.env` (or set in Vercel / Netlify environment settings):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

> **Security:** Never put `SUPABASE_SERVICE_ROLE_KEY` in any `VITE_*` variable or browser code.

### 3. Promote your first admin account
Sign up normally on the site, confirm your email, then run this once in the Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'admin', verification_status = 'verified'
WHERE id = (SELECT id FROM auth.users WHERE email = 'your-email@example.com');
```

Afterwards, open `/admin` to:
- Approve/reject student verification requests
- Fill in each university's `email_domains` for automatic student email verification
- Hide reported listings
- Remove all 12 example listings in one click

### 4. Custom logo
The app renders a vector SVG open-book-with-coin icon by default. To use your own logo image, place it at `public/logo.png` — the app picks it up automatically.

### 5. Deploy & connect a custom domain
- **Vercel:** `vercel.json` is pre-configured with SPA rewrites so refreshing any deep route (`/listings`, `/verify`, `/about`) works without a 404.
- **Netlify / Cloudflare Pages:** `public/_redirects` is pre-configured for SPA routing.
- In Supabase → **Authentication → URL Configuration**, add your production domain to **Site URL** and **Redirect URLs** (`https://yourdomain.com/auth`).

## Key Config
All business constants live in one file: `src/config/app.ts`
- `COMMISSION_RATE`: `0.08` (8%)
- `PILOT_NO_FEES`: `true`
- `CONTACT_EMAIL`: `ask.unimarket@gmail.com`
- `MAX_LISTING_IMAGES`: `5`
- `MAX_IMAGE_SIZE_BYTES`: `5 * 1024 * 1024` (5 MB)

## Verification Commands

```powershell
# TypeScript check + production build
npm run build

# Automated E2E security & functional test suite
npm run verify:e2e
```
