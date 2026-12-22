# UniMarket

**The Peer-to-Peer Campus Marketplace for Students**

A peer-to-peer campus marketplace for university students in Azerbaijan. Buy, sell, and rent textbooks, tech, and lecture notes safely within your campus community.

- **Live Preview / Production:** [unimarket-mu-ten.vercel.app](https://unimarket-mu-ten.vercel.app) *(static frontend shell — connect Supabase for live data & auth)*
- **Languages:** Azerbaijani (default) & English
- **Themes:** Light & Dark (system preference aware)
- **Contact:** `ask.unimarket@gmail.com`

---

## Features

- **Verified student community:** Official university-email-only registration enforced at the Auth, backend, and database boundaries (no generic providers like Gmail, Outlook, or Yahoo).
- **Hybrid domain management:** Admins manage officially approved email domains per university with full audit logging (`ADNSU`, `UNEC`, `BDU`, `AzTU`, `ATU`, `UFAZ`, `AzMİU`, `BMU`, `MAA`, `AU`).
- **Campus marketplace:** Browse, search, filter (university, category, sale/rent, condition, price range), sort, and paginate listings without needing an account.
- **Listing management:** Up to 5 photos (JPG/PNG/WebP, 5 MB max), live 8% fee breakdown (noted as free during pilot), preview before publishing, edit/reserve/close/delete controls.
- **Realtime messaging:** One-to-one listing-bound conversations with unread badges and participant-only access.
- **Admin moderation:** Verification queue, domain & audit log management, reports, listing moderation, demo cleanup, and category/university management.
- **Mobile-first & accessible:** Responsive from `375px` up, 5-tab mobile bottom nav, keyboard focus traps, skip-to-content link, and full Azerbaijani diacritic support (`ə, ğ, ı, ö, ş, ü, ç`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, React Router
- **Backend / Database:** Supabase (PostgreSQL, Auth, Storage, Realtime) with Row Level Security (RLS)
- **Local Dev Fallback:** Node.js 22+ built-in `node:sqlite` + SSE realtime messaging (`server/local-backend.mjs`)
- **CI & Hosting:** GitHub Actions + Vercel (`vercel.json` SPA rewrites)

---

## Quick Start (Local Development)

Requires **Node.js 22+**.

```bash
npm install
npm run dev
```

This starts:
- Local API server: `http://127.0.0.1:8787`
- Vite frontend: `http://localhost:5173`

When Supabase environment variables are not configured in `.env`, the app automatically runs against the local SQLite backend seeded with 10 universities (empty `email_domains`), 4 categories, and 12 neutral SVG demo listings (`is_demo = true`).

To test `/admin` locally, refer to `server/local-backend.mjs` for the local-only dev admin bootstrap configuration (never used in production).

---

## Production Setup (Supabase)

### 1. Run SQL migrations in order
In your Supabase Dashboard → **SQL Editor**, apply all 6 migrations sequentially:

1. `supabase/migrations/001_schema.sql` — Core tables, indexes, and `public_profiles` view
2. `supabase/migrations/002_rls_and_triggers.sql` — RLS on all tables, anti-escalation triggers, RPCs
3. `supabase/migrations/003_storage_and_realtime.sql` — `listing-images` & `avatars` buckets + Realtime publication
4. `supabase/migrations/004_seed.sql` — 10 universities, 4 categories, 12 example listings (`is_demo = true`)
5. `supabase/migrations/005_university_domains_and_audit.sql` — Hybrid domain management & audit log tables
6. `supabase/migrations/006_enforce_university_email_registration.sql` — University-email-only signup enforcement trigger & Auth Hook

### 2. Enable the Auth Hook (Recommended)
In **Supabase Dashboard → Authentication → Hooks → Before User Created**, enable `public.hook_before_user_created` for clean HTTP `403` error responses. (The `BEFORE INSERT ON auth.users` trigger in migration `006` already blocks invalid signups at the database level.)

### 3. Configure environment variables
Copy `.env.example` to `.env` locally (and set the same keys in Vercel Project Settings → Environment Variables):

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_PUBLIC_ANON_KEY
```

> **Security:** Never place `SUPABASE_SERVICE_ROLE_KEY` in any `VITE_*` variable or client-side code.

### 4. Promote the first admin account
After signing up and confirming your email on an approved domain, run in the Supabase SQL Editor:

```sql
UPDATE public.profiles
SET role = 'admin', verification_status = 'verified'
WHERE id = (SELECT id FROM auth.users WHERE email = 'your-email@university.edu.az');
```

Then open `/admin` to add officially confirmed university domains, review verification requests, moderate listings, or remove the 12 demo listings in one click.

### 5. Auth Redirect URLs & Hosting
- `vercel.json` and `public/_redirects` are pre-configured for SPA routing so deep links and refreshes work without `404`s.
- Add your production domain to **Supabase → Authentication → URL Configuration** (`Site URL` and `Redirect URLs`).

---

## Configuration

All business constants live in `src/config/app.ts`:

| Constant | Value |
|---|---|
| `COMMISSION_RATE` | `0.08` (8%) |
| `PILOT_NO_FEES` | `true` |
| `CONTACT_EMAIL` | `ask.unimarket@gmail.com` |
| `MAX_LISTING_IMAGES` | `5` |
| `MAX_IMAGE_SIZE_BYTES` | `5 MB` |

---

## Verification & CI

The same checks run automatically via `.github/workflows/ci.yml`:

```bash
# TypeScript check & production build
npm run build

# E2E security & functional suite
npm run verify:e2e

# Hybrid domain & verification security suite
node scripts/verify-phase04.mjs

# University-email-only auth policy suite
node --experimental-strip-types scripts/verify-auth-policy.mjs
```

---

## License & Status

Pilot release — Terms and Privacy pages are marked as drafts pending legal review.
