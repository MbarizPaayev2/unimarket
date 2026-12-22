# UniMarket

**The Peer-to-Peer Campus Marketplace for Students**

A peer-to-peer campus marketplace for university students in Azerbaijan. Buy, sell, and rent textbooks, tech, and lecture notes safely within your campus community.

- **Live URL:** [unimarket-az.vercel.app](https://unimarket-az.vercel.app)
- **Languages:** Azerbaijani (default) & English
- **Themes:** Light & Dark (system preference aware)
- **Contact:** `ask.unimarket@gmail.com`

---

## Features

- **All 44 official Azerbaijan universities:** Seeded automatically with empty `email_domains` (only admins add officially confirmed domains) — searchable right in signup.
- **Verified student community:** Official university-email-only registration enforced inside the Python FastAPI backend (28 generic email providers blocked; exact case-insensitive domain match only).
- **Hybrid domain management:** Admins manage approved email domains per university with full audit logging.
- **Campus marketplace:** Browse, search, filter (university, category, sale/rent, condition, price range), sort, and paginate listings without an account.
- **Listing management:** Up to 5 photos (JPG/PNG/WebP, 5 MB max), live 8% fee breakdown (free during pilot), preview before publishing, edit/reserve/close/delete controls.
- **Realtime messaging:** One-to-one listing-bound conversations via Server-Sent Events (SSE) with unread badges and participant-only access.
- **Redesigned Dashboards:** Sidebar Admin Workspace (Moderation & Platform groups, clickable KPI strip) and 2-column Student Dashboard (`ProfilePage`).
- **Mobile-first & accessible:** Responsive from `375px` up, 5-tab mobile bottom nav, keyboard focus traps, skip-to-content link, and full Azerbaijani diacritic support (`ə, ğ, ı, ö, ş, ü, ç`).

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, React Router
- **Backend API:** Python 3.12+ **FastAPI** + built-in **`sqlite3`** (`backend/app.py`) with `scrypt` password hashing & SSE realtime messaging
- **Hosting / Serverless:** Vercel (React static build + `/api/index.py` Python Serverless function via `vercel.json`)
- **CI:** GitHub Actions (`.github/workflows/ci.yml`)

> **Note on Vercel persistence:** No external database is required. Locally, SQLite persists at `backend/data/unimarket.db`. On Vercel serverless without an external DB, `/tmp/unimarket.db` is ephemeral and re-seeds cleanly on cold starts.

---

## Quick Start (Local Development)

Requires **Node.js 22+** and **Python 3.12+**.

```bash
pip install -r requirements.txt
npm install
npm run dev
```

This starts:
- Python FastAPI backend: `http://127.0.0.1:8787`
- Vite React frontend: `http://localhost:5173`

Local development seeds all 44 universities, 4 categories, and 12 neutral SVG demo listings (`is_demo = true`). Refer to `backend/app.py` for the seeded local test accounts.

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
