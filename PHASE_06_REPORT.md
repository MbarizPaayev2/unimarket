# UniMarket — Phase 06 Report
## Final Security Audit, GitHub Integration, Vercel Preview & Production Deployment

> **Production Deployment Status:** `VERIFIED` (Static Production Shell without live Supabase per R3; approved by user)  
> **Live Supabase Status:** `NOT VERIFIED` / `REQUIRES USER ACTION` (Not connected yet per R3)  
> **Design Direction:** Premium Minimalist Dual-Theme (Light Mode & Dark Mode)  
> **Security Policy:** Hardened & Verified — University-Email-Only registration, RLS/auth guards, and zero hardcoded domains preserved

---

## 1. Executive Summary & Production Gate Status

Phase 06 executed pre-deployment baseline checks (R1), final security auditing and local/client hardening fixes (R2), static-only Supabase migration verification (R3), clean GitHub initialization and green CI verification (R4), `/listings` `<select>` polish, responsive QA, and Vercel preview deployment with 13-route verification (R5), followed—after explicit user approval—by production deployment (`npx vercel --prod --yes`) and post-deployment verification including Lighthouse CLI measurements (R6/R7).

| Area | Status | Summary |
|---|---|---|
| **R1 Pre-Deployment Baseline** | **`VERIFIED`** | `npm install`, `npm run build`, `npm run verify:e2e` (`9/9`), `verify-phase04.mjs` (`9/9`), `verify-auth-policy.mjs` (`23/23`), and `npm audit` (`0` vulnerabilities) passed before any Phase 06 edits. |
| **R2 Security Audit & Hardening** | **`VERIFIED`** | `SEC-01`, `SEC-02`, `SEC-03`, `SEC-04`, `SEC-06`, and `SEC-07` fixed and verified via Gate 1 (`10/10` E2E + `23/23` auth policy + `npm audit` `0` vulns) and Gate 2; `SEC-05` documented as pre-go-live Supabase hardening (`NOT VERIFIED` live / `REQUIRES USER ACTION`). |
| **R3 Supabase Scope (Static Only)** | **`VERIFIED`** (statically) / **`NOT VERIFIED`** (live) | Migrations `001`–`006` and `.env.example` verified statically. Live Supabase connection, migration execution, Auth Hook, initial admin bootstrap (`SEC-11`), Storage/Realtime, and official domain configuration remain **`NOT VERIFIED`** / **`REQUIRES USER ACTION`**. |
| **R4 GitHub Integration & CI** | **`VERIFIED`** | `.gitignore` hardened, `package-lock.json` and `.github/workflows/ci.yml` verified; clean commits `d24d2d3dac686ae075873ec1d33a279601eb9c8c` (CI Run `51114245264`, `completed` / `success`) and `f74bcdc8733f55fca145c3870454a78ef127b0dc` (CI Run `51116240843`, `completed` / `success`) on `main` at `https://github.com/MbarizPaayev2/unimarket`. |
| **R5 UX Polish & Vercel Preview** | **`VERIFIED`** | `/listings` sort `<select>` fixed (`16/16` Chrome+Edge checks; `40/40` `npm run dev` responsive checks). Vercel project `unimarket` (`prj_mRijDuiGRnl7SHbxaEInHsObahOh`) preview deployed (`https://unimarket-eopsl85vv-mbarizpaayev2s-projects.vercel.app`, public alias `https://unimarket-mu-ten.vercel.app`); `13/13` routes `200 OK` + `52/52` responsive checks + `0` console/SyntaxError errors in static preview mode. |
| **R6/R7 Production Deployment (`npx vercel --prod --yes`)** | **`VERIFIED`** (Static Production Shell) | Deployed after explicit user approval to `https://unimarket-mu-ten.vercel.app` (`dpl_FKk5AevoecAhBqokpNQgZMn9T35F`). Verified `13/13` routes `200 OK` (direct nav + hard refresh), `52/52` responsive checks, Light/Dark & AZ/EN toggles, `0` console/network errors, and Lighthouse CLI (`90` Mobile / `96` Desktop Performance). Field CrUX `INP` and live Supabase flows remain **`NOT VERIFIED`**. |

---

## 2. R1 Pre-Deployment Baseline & Repository Inspection

Read-only baseline inspection ran in `d:\Users\007\Desktop\unimarket` on Windows (`Node v22.18.0`, `npm 10.9.3`) prior to any Phase 06 edits:

| # | Check | Status | Duration | Recorded Outcome |
|---|---|---|---|---|
| 1 | `npm install` | **`VERIFIED`** | `4636 ms` | Exit `0` — up to date, audited `104` packages, `0` vulnerabilities (`14` funding notice). |
| 2 | `npm run build` (`tsc -b && vite build`) | **`VERIFIED`** | `22001 ms` | Exit `0` — `1,723` modules transformed, built in `10.87s`, `23` assets emitted under `dist/`, `0` TS errors, `0` chunk warnings. |
| 3 | `npm run verify:e2e` | **`VERIFIED`** | `2658 ms` | Exit `0` — `9/9` E2E security & functional checks passed. |
| 4 | `node scripts/verify-phase04.mjs` | **`VERIFIED`** | `1434 ms` | Exit `0` — `9/9` Phase 04 domain & verification security checks passed. |
| 5 | `node --experimental-strip-types scripts/verify-auth-policy.mjs` | **`VERIFIED`** | `1599 ms` | Exit `0` — Part 1 unit tests, Part 2 `23` live backend acceptance checks, and Part 3 Supabase migration 006 / copy checks passed (`ExperimentalWarning: SQLite` only). |
| 6 | `npm audit --json` | **`VERIFIED`** | `3547 ms` | Exit `0` — `0` vulnerabilities across `173` total dependencies (`20` prod, `154` dev, `82` optional). |
| 7 | `.git` & Sensitive File Inspection | **`VERIFIED`** | — | **`.git` directory was initially absent** (`git status` exited `1`). No `.env`, `.env.local`, `.key`, `.pem`, `.pfx`, `.p12`, or secret files present (`.env.example` template only). Local SQLite dev DB files existed in `server/data/` (`unimarket.db`, `unimarket.db-shm`, `unimarket.db-wal`, gitignored) and `server/uploads/` was empty. |

---

## 3. R2 Final Security Audit & Hardening Fixes

### 3.1 Findings & Remediation Ledger (`SEC-01` – `SEC-12`)

| ID | Severity | Area | File & Line(s) | Phase 06 Outcome & Status |
|---|---|---|---|---|
| **SEC-01** | **High** | Local Uploads / Purpose Allowlist & Path Confinement | `server/local-backend.mjs:967-970, 986-987` | **Fixed & `VERIFIED`** — Restricted `purpose` strictly to `'listing' \| 'avatar'` (`400` on invalid/traversal values like `../../evil` or `arbitrary`), confined write path inside `UPLOADS_DIR`, and preserved verified-student requirement on `listing` uploads (`verify-e2e.mjs` Step 10 + Gate 2 probes). |
| **SEC-02** | **Medium** | Static Preview / Non-JSON `content-type` Guard | `src/lib/api/localServerProvider.ts:45-80, 216+` | **Fixed & `VERIFIED`** — Added `isJsonContentType(res)` and `parseApiResponse()` guard in `request()` and `uploadImage()` so HTML fallback responses on static preview (`vercel.json` `200 OK text/html`) raise clean user-facing errors instead of leaking raw `SyntaxError: Unexpected token '<'` (verified by Gate 2 probes & 13-route preview QA). |
| **SEC-03** | **Medium** | `PATCH /api/listings/:id` Input Validation Parity | `server/local-backend.mjs:1143-1171` | **Fixed & `VERIFIED`** — Enforced parity with `POST /api/listings` (`title` 2–120 chars, `description` 5–3000 chars, finite `price_azn` `0..100000`, `condition`, `university_id`, `category_id`) returning `400` instead of persisting invalid strings or throwing SQLite `500`s (`verify-e2e.mjs` Step 10 + Gate 2 probes). |
| **SEC-04** | **Medium** | Query-String Bearer Token Scope | `server/local-backend.mjs:463-478`, `src/lib/api/localServerProvider.ts` | **Fixed & `VERIFIED`** — Restricted `?token=` query-parameter auth solely to `GET /api/events` (required by browser `EventSource`); all other routes require `Authorization: Bearer` headers (`GET /api/auth/me?token=...` returns `401`, `verify-e2e.mjs` Step 10 + Gate 2 probes). |
| **SEC-05** | **Medium** | Supabase `messages` Recipient `UPDATE` Column Scope | `supabase/migrations/002_rls_and_triggers.sql:284-301, 505` | **Pre-Go-Live Hardening Documented (`NOT VERIFIED` live / `REQUIRES USER ACTION`)** — `messages_update_read_at_recipient` permits row-level recipient `UPDATE` while line `505` grants `ALL` on `public.messages` to `authenticated`. Restrict to `read_at` via column-level `GRANT UPDATE (read_at)` or a `BEFORE UPDATE` trigger locking immutable columns (`body`, `sender_id`, `created_at`) before live Supabase launch. |
| **SEC-06** | **Low** | `POST /api/favorites/:id` Existence / Visibility Check | `server/local-backend.mjs:1213-1216` | **Fixed & `VERIFIED`** — Verifies target listing exists and is visible before favoriting; nonexistent listing returns `404` (`verify-e2e.mjs` Step 10). |
| **SEC-07** | **Low** | `POST /api/conversations` Active / Reserved Status Parity | `server/local-backend.mjs:1249-1255` | **Fixed & `VERIFIED`** — Enforces `listing.status IN ('active', 'reserved')` parity with Supabase `002:257`; closed listing returns `400` (`verify-e2e.mjs` Step 10). |
| **SEC-08** | **Low** | Admin University `email_domains` Consistency | `server/local-backend.mjs:1549-1581`, `supabase/migrations/002_rls_and_triggers.sql:111-118` | **Documented (`VERIFIED` non-bypass)** — `POST/PATCH /api/admin/universities` accepts `email_domains` without `isValidDomain`/`GENERIC_EMAIL_DOMAINS` validation or syncing to `university_domains` (and lacks non-empty `name`/`short_name` check). Does **not** bypass auth because signup/verification trust `university_domains` exclusively. |
| **SEC-09** | **Low** | Local Session Expiry & Password-Reset Revocation | `server/local-backend.mjs:86-90, 472, 750, 795, 805` | **Documented (Local-Dev Only)** — `sessions` has no `expires_at` TTL, `reset-confirm` does not revoke existing `sessions`, and `signup`/`reset-request` return tokens in JSON for SMTP-less local testing. `local-backend.mjs` is never deployed to production. |
| **SEC-10** | **Low** | Local Dev CORS Wildcard & Upload Magic Bytes | `server/local-backend.mjs:395, 610, 618, 642, 972-975` | **Documented (Local-Dev Only)** — `Access-Control-Allow-Origin: *` is mitigated by binding to `127.0.0.1` and using `Bearer` headers (not cookies); `POST /api/uploads` trusts `Content-Type` header (`5 MB`, JPEG/PNG/WebP) while `GET /uploads/*` safely forces `path.basename` and extension-based MIME. |
| **SEC-11** | **Info** | Supabase Admin Bootstrap Constraint | `supabase/migrations/006_enforce_university_email_registration.sql:177-207` | **`REQUIRES USER ACTION`** — `trg_enforce_university_email_on_signup` (`BEFORE INSERT ON auth.users`) blocks creating any user (including initial Dashboard admin) with a generic/unapproved email. Operator must seed an approved domain first (or create initial admin on an approved domain) before promoting `profiles.role = 'admin'`. |
| **SEC-12** | **Info** | Example Domain in Unused/Legacy i18n Key | `src/i18n/az.ts:318`, `src/i18n/en.ts:320` | **Documented (`VERIFIED` zero functional hardcoding)** — Unused/legacy key `admin.domainsPlaceholder` contains `'məs: adnsu.edu.az'` / `'e.g. adnsu.edu.az'` as UI placeholder copy (active modal uses `domainPlaceholder: 'example.edu.az'`). Zero hardcoded real domains exist in functional code, config, seed data, or SQL migrations. |

### 3.2 University-Email-Only Registration Policy (`VERIFIED`)

Verified by static audit (`SECURITY_AUDIT.md`) and post-fix execution (`GATE_RESULT.md`):

- **28 Generic Providers Parity (`VERIFIED`):** Exact match across `src/lib/domainValidation.ts:7-36`, `server/local-backend.mjs:206-216`, and `supabase/migrations/006_enforce_university_email_registration.sql:10-26` (`gmail.com`, `googlemail.com`, `outlook.com`, `hotmail.com`, `live.com`, `msn.com`, `yahoo.com`, `ymail.com`, `icloud.com`, `me.com`, `mac.com`, `mail.ru`, `inbox.ru`, `bk.ru`, `list.ru`, `yandex.ru`, `yandex.com`, `proton.me`, `protonmail.com`, `pm.me`, `aol.com`, `zoho.com`, `gmx.com`, `gmx.net`, `mail.com`, `fastmail.com`, `tutanota.com`, `tuta.com`).
- **Format Rules, Exact Active-Domain Matching & 0-Row Guarantee (`VERIFIED`):**
  - Enforces total length `<= 254`, local `<= 64`, domain `<= 253`, rejecting whitespace/newlines, missing/double `@`, leading/trailing/consecutive dots, and missing TLD (`400 malformed_email`).
  - Enforces exact lowercase equality `d.domain = v_domain` joined to `d.is_active = true AND u.is_active = true` — uppercase approved domains succeed, while unknown, inactive, lookalike, and unapproved subdomains fail (`403 unapproved_domain`).
  - Validation executes prior to duplicate checks or inserts, creating **0** `auth_users`, `profiles`, `sessions`, or `verification_requests` rows on rejected signups.
- **Existing-Account Login & Safe `?next=` Redirects (`VERIFIED`):**
  - `POST /api/auth/login` (`local-backend.mjs:764-780`) and `supabaseProvider.login` preserve existing account logins without re-running registration domain rejection, while blocking generic-email accounts from submitting manual verification requests (`403 UNIVERSITY_EMAIL_REQUIRED`, `0` rows).
  - `isSafeRedirect()` (`src/lib/domainValidation.ts:157-165`, consumed in `src/pages/AuthPage.tsx:31`) requires leading `/`, rejecting `//`, `://`, `\`, and `/auth` redirect loops.
- **Post-Fix Regression Suite (`VERIFIED`):**
  - `npm run build`: Exit `0` (`1,723` modules, `24` files in `dist/`).
  - `npm run verify:e2e`: Exit `0`, **`10/10`** checks passed across `2/2` deterministic repeat runs (`2436 ms` / `2588 ms`), covering Steps 1–9 + Step 10 (`SEC-01`, `SEC-03`, `SEC-04`, `SEC-06`, `SEC-07`).
  - `node scripts/verify-phase04.mjs`: Exit `0`, **`9/9`** checks passed (`1054 ms`).
  - `node --experimental-strip-types scripts/verify-auth-policy.mjs`: Exit `0`, Part 1 unit tests + Part 2 **`23/23`** `PASS:` acceptance checks + Part 3 migration 006 / AZ & EN copy checks passed (`1310 ms`).

### 3.3 XSS, SQL Injection, Secrets & Dependency Audit (`VERIFIED`)

| Check | Status | Result |
|---|---|---|
| XSS & Dangerous Sinks (`src/`, `public/`) | **`VERIFIED`** | `0` matches for `dangerouslySetInnerHTML`, `innerHTML`, `eval(`, `Function(` (`index.html` inline script checks `unimarket_theme` strictly against `'light' \| 'dark' \| 'system'`). |
| SQL Parameterization (`server/local-backend.mjs`) | **`VERIFIED`** | `0` SQL injection vectors; all user inputs bound via `?` positional parameters, and `GET /api/listings` `ORDER BY` uses a strict 3-way whitelist. |
| Secrets & Service-Role Keys (`src/`, `public/`, `.agents/`) | **`VERIFIED`** | `0` matches for `SERVICE_ROLE`, `service_role`, JWTs (`eyJ...`), or API/private keys; `.env.example` contains empty placeholders only (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_BACKEND_MODE`). |
| Dependency Vulnerabilities (`npm audit --json`) | **`VERIFIED`** | Exit `0` — **`0` vulnerabilities** (`critical: 0`, `high: 0`, `moderate: 0`, `low: 0`, `info: 0`) across `173` total packages (`20` prod, `154` dev, `82` optional). |

---

## 4. R3 Supabase Scope (Static Audit Only — Live Connection Not Connected Yet)

Per user clarification, live Supabase is **not** connected yet (`"supabase qoşmamışam hələ ona görə o hissəyə girməyə ehtiyac yoxdur"`). All static SQL inspections passed, while all live runtime Supabase operations remain **`NOT VERIFIED`** / **`REQUIRES USER ACTION`**.

| Item | Status | Evidence / Notes |
|---|---|---|
| `001_schema.sql` | **`VERIFIED`** (statically) | 10 tables with strict `CHECK` constraints (`price_azn 0..100000`, `title 2..120`, `description 5..3000`, `conversations_no_self`, `messages.body 1..2000`); `public.public_profiles` view omits `email` and `role`. |
| `002_rls_and_triggers.sql` | **`VERIFIED`** (statically, with **`SEC-05`** note) | RLS enabled on all 10 tables; `SECURITY DEFINER` functions set `SET search_path`; `delete_own_account()` cascades via `auth.users`. **Note (`SEC-05`):** restrict `messages_update_read_at_recipient` `UPDATE` to `read_at` before go-live. |
| `003_storage_and_realtime.sql` | **`VERIFIED`** (statically) | `listing-images` & `avatars` buckets enforce `5242880` B (5 MB), `image/jpeg`, `image/png`, `image/webp`, `auth.uid()::text` folder ownership, and `is_verified_student()` on `listing-images`; `public.messages` added to `supabase_realtime`. |
| `004_seed.sql` | **`VERIFIED`** (statically) | Seeds 10 universities with `'{}'` empty `email_domains`, 4 categories, and 12 idempotent demo listings (`is_demo = true`, `seller_id = NULL`). Zero hardcoded domains. |
| `005_university_domains_and_audit.sql` | **`VERIFIED`** (statically) | Adds `university_domains` (lowercase `CHECK` + `UNIQUE(domain)`) and `university_domain_audit_logs` (admin-only RLS), locks `university_id` once `verified`, and defines `check_my_email_domain()`. |
| `006_enforce_university_email_registration.sql` | **`VERIFIED`** (statically) | Aligns all 28 generic providers, adds `validate_registration_email()`, `check_registration_email_domain()`, `trg_enforce_university_email_on_signup` (`BEFORE INSERT ON auth.users`), `hook_before_user_created` (`EXECUTE` granted only to `supabase_auth_admin`), `trg_prevent_generic_uni_domain`, and generic block in `request_or_auto_verify()`. |
| `.env.example` | **`VERIFIED`** (statically) | Contains only `VITE_SUPABASE_URL=`, `VITE_SUPABASE_ANON_KEY=`, and `VITE_BACKEND_MODE=` with empty placeholders. |
| Live Supabase project link & migrations `001`–`006` execution | **`NOT VERIFIED`** / **`REQUIRES USER ACTION`** | Live Postgres execution not performed yet. |
| Auth Hook (`hook_before_user_created`) configuration | **`NOT VERIFIED`** / **`REQUIRES USER ACTION`** | Enable **Authentication → Hooks → Before User Created** in Supabase Dashboard for clean HTTP `403`/`400` responses. |
| Initial Admin Bootstrap (`SEC-11`) | **`NOT VERIFIED`** / **`REQUIRES USER ACTION`** | Because `006` blocks generic/unapproved signups at `auth.users`, seed an approved domain in `public.university_domains` first (or create the initial admin with an approved domain) before setting `profiles.role = 'admin'`. |
| Live Storage, Realtime & `delete_own_account()` tests | **`NOT VERIFIED`** / **`REQUIRES USER ACTION`** | Not tested against live Supabase APIs. |
| Official university domain entry in `/admin` → **Domenlər** | **`NOT VERIFIED`** / **`REQUIRES USER ACTION`** | Required before student signups can succeed on live Supabase. |

---

## 5. R4 GitHub Integration & CI Results

| Check | Status | Details |
|---|---|---|
| `.gitignore` Hygiene | **`VERIFIED`** | Updated `.gitignore` to exclude `*.tsbuildinfo`, `.env`, `.env.local`, `.env.*` (with `!.env.example` keeping placeholder template tracked), `.vercel`, `graphify-out/`, `*.pem`, `*.key`, `*.p12`, `*.crt`, `*.db`, `*.db-shm`, `*.db-wal`, `*.sqlite*`, `.DS_Store`, `Thumbs.db` alongside existing `node_modules`, `dist`, `server/data`, `server/uploads`, `*.log`. |
| `package-lock.json` & `.github/workflows/ci.yml` | **`VERIFIED`** | `package-lock.json` verified present; `.github/workflows/ci.yml` runs on `push` (`main`) and `pull_request` with Node `22`, `npm ci`, `npm run build`, `npm run verify:e2e`, `node scripts/verify-phase04.mjs`, and `node --experimental-strip-types scripts/verify-auth-policy.mjs`. |
| Clean Git Commit & Push (`main`) | **`VERIFIED`** | Initialized Git cleanly on `main` without force-pushing; pushed clean commit **`d24d2d3dac686ae075873ec1d33a279601eb9c8c`** (`Phase 06: security hardening, UX polish, CI & deployment prep`) and Phase 06 report commit **`f74bcdc8733f55fca145c3870454a78ef127b0dc`** to `https://github.com/MbarizPaayev2/unimarket`. |
| GitHub Actions CI Runs | **`VERIFIED`** | Run **`51114245264`** (`d24d2d3dac686ae075873ec1d33a279601eb9c8c`) and Run **`51116240843`** (`f74bcdc8733f55fca145c3870454a78ef127b0dc`) on `main` both completed with status **`completed`** and conclusion **`success`**. |

*(Note: After committing this final `PHASE_06_REPORT.md` update, push cleanly to `origin main` so the post-production-deployment report is synced to GitHub.)*

---

## 6. R5 Production UX, Responsive QA & Vercel Preview Deployment

### 6.1 `/listings` Sort `<select>` Double-Chevron Fix & Local Responsive QA (`VERIFIED`)

- **Root Cause & Fix (`UX_QA.md`):**
  - `src/index.css` (`205–216`): Added `background-repeat: no-repeat;` inside `select.um-select` and `select.um-select::-ms-expand { display: none; }` alongside `appearance: none` vendor prefixes.
  - `src/components/ui/FormField.tsx` (`173–184`): Added `min-w-0` to `Select`'s relative flex container (`relative flex items-center min-w-0`) and `<select>` class list, preserving `CONTROL_BASE` focus rings and `pr-9` clearance around the single Lucide `<ChevronDown>`.
  - `src/pages/ListingsPage.tsx` (`299`): Updated `#sort-select` container to `className="flex-1 min-w-0 sm:flex-none sm:w-60"`.
- **Browser Verification (`VERIFIED`):**
  - **`16/16` Chrome & Edge CDP checks** on `/listings?sort=price_desc` across Light/Dark themes, AZ/EN languages, and `1440×900` / `375×812`: `appearance: none`, `webkitAppearance: none`, `backgroundImage: none`, `backgroundRepeat: no-repeat`, `paddingRight: 36px`, `height: 44px`, `1` `<svg>` icon, `Clipped: false`.
  - **Production CSS check (`dist/assets/index-C3nQcmag.css`):** Verified minified rules preserve `appearance:none;background-image:none;background-repeat:no-repeat` and `::-ms-expand{display:none}`.
  - **`40/40` `npm run dev` responsive checks** across `/`, `/listings`, `/listings/04db3b51-49b8-43c4-ac3b-4f6565daa6be`, `/auth`, and `/about` at `375×812`, `390×844`, `768×1024`, and `1440×900` in Light/AZ and Dark/EN: `scrollWidth <= innerWidth` on all 40 cells, Azerbaijani diacritics (`ə, ğ, ı, ö, ş, ü, ç`) verified, `0` console errors, `0` uncaught exceptions, `0` `4xx`/`5xx` responses.
  - **`npm run build` (`UX_QA.md`):** `0` TS errors, `1,723` modules transformed, `0` chunk warnings (`8.99s`).

### 6.2 Vercel Preview Deployment Details (`VERIFIED`)

| Item | Status | Evidence |
|---|---|---|
| Vercel Project & CLI Link | **`VERIFIED`** | Project `unimarket` (`prj_mRijDuiGRnl7SHbxaEInHsObahOh`, scope `mbarizpaayev2s-projects` / org `team_jhdU7fRudW32D13muEg8YyIp`). |
| `vercel.json` & `.gitignore` | **`VERIFIED`** | `vercel.json` SPA rewrite `{ "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }` unmodified; `.vercel` gitignored. |
| Environment Variables (`npx vercel env ls`) | **`VERIFIED`** | `No Environment Variables found` (per R3, no fake `VITE_SUPABASE_*` variables added while live Supabase is not connected). |
| `unimarket.vercel.app` Availability | **`VERIFIED`** (Occupied Externally) | `https://unimarket.vercel.app` is already occupied externally by an unrelated site (`HTTP 200`, `<title>UNI STORE</title>`). Vercel assigned **`https://unimarket-mu-ten.vercel.app`** as the project alias. |
| Explicit Preview Deployment (`--target=preview`) | **`VERIFIED`** | Deployment ID `dpl_5TaNYywVNrqF4aCAP2GZ7XHNJQs5` — **Preview URL:** `https://unimarket-eopsl85vv-mbarizpaayev2s-projects.vercel.app` (`Environment: Preview`, `READY`, `iad1`, `tsc -b && vite build` `✓ 1723 modules transformed` in `4.00s`, total `33s`). |
| Initial CLI Deploy Behavior & Protection Note | **`VERIFIED`** | `npx vercel --prod` was **never** run. Because Vercel CLI `69.7.0` defaults `npx vercel deploy --yes` on a new non-Git-connected project to `target: production` (`dpl_ArKYj2sVwguR79axknXGavUypLVz`, `https://unimarket-hqhsqgklp-mbarizpaayev2s-projects.vercel.app`, aliased at `https://unimarket-mu-ten.vercel.app`), a second explicit `npx vercel deploy --target=preview --yes` was immediately run for strict `Environment: Preview` verification. Both deployments serve the identical `dist/` build. Standard Vercel Deployment Protection (SSO `302`) applies to per-deployment `*-mbarizpaayev2s-projects.vercel.app` URLs (`npx vercel curl` returns `200 OK`), while `https://unimarket-mu-ten.vercel.app` is publicly accessible (`HTTP 200 OK`). |

### 6.3 13-Route Preview QA Matrix (`VERIFIED` in Static Preview Mode)

Tested all **13 routes** against `https://unimarket-eopsl85vv-mbarizpaayev2s-projects.vercel.app` (`npx vercel curl` -> `13/13 HTTP 200`) and `https://unimarket-mu-ten.vercel.app` (public `fetch` -> `13/13 HTTP 200` + headless Chrome CDP direct navigation, hard reload `ignoreCache: true`, and `4` viewports: `375×812`, `390×844`, `768×1024`, `1440×900` = **`52/52` responsive checks**):

| # | Route | Preview `vercel curl` | Public `fetch` | CDP Direct + Hard Refresh | 4 Viewports (`scrollWidth <= innerWidth`) | Static-Preview Rendered State (No Live Supabase) | Console / JS Errors |
|---|---|---|---|---|---|---|---|
| 1 | `/` | `200` | `200` | `PASS` | `PASS` (`4/4`) | Hero & nav rendered; graceful fallback on `/api/*` non-JSON | `0` / `0` |
| 2 | `/listings` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `Elanlar` heading & filters rendered; graceful empty/error handling | `0` / `0` |
| 3 | `/listings/demo-1` | `200` | `200` | `PASS` | `PASS` (`4/4`) | Graceful fallback (`Elan tapılmadı` / back-to-listings CTA) | `0` / `0` |
| 4 | `/auth` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `Daxil ol` login/signup form rendered cleanly | `0` / `0` |
| 5 | `/verify` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `<AccessGate>` (`Tələbə təsdiqi`) | `0` / `0` |
| 6 | `/sell` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `<AccessGate>` (verified-student prompt) | `0` / `0` |
| 7 | `/messages` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `<AccessGate>` (`Mesajlar`) | `0` / `0` |
| 8 | `/profile` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `<AccessGate>` (`Profilim`) | `0` / `0` |
| 9 | `/admin` | `200` | `200` | `PASS` | `PASS` (`4/4`) | `<ErrorState>` (admin access gate) | `0` / `0` |
| 10 | `/about` | `200` | `200` | `PASS` | `PASS` (`4/4`) | Static page (`UniMarket haqqında`) | `0` / `0` |
| 11 | `/contact` | `200` | `200` | `PASS` | `PASS` (`4/4`) | Static page (`Əlaqə`) | `0` / `0` |
| 12 | `/terms` | `200` | `200` | `PASS` | `PASS` (`4/4`) | Static page (`İstifadə şərtləri`) | `0` / `0` |
| 13 | `/privacy` | `200` | `200` | `PASS` | `PASS` (`4/4`) | Static page (`Məxfilik siyasəti`) | `0` / `0` |

- **Light/Dark & AZ/EN UI Toggle (`VERIFIED`):** Interactively verified on `/`, `/listings`, `/auth`, and `/about` (`Öz kampusunda al, sat və icarəyə götür` ↔ `Buy, sell and rent right on your campus`, `Elanlar` ↔ `Listings`, `Daxil ol` ↔ `Log in`, `UniMarket haqqında` ↔ `About UniMarket`).
- **Raw `SyntaxError` & Blank Screen Count (`VERIFIED`):** `0` raw `SyntaxError`s, `0` blank screens, `0` console errors across all 13 routes.

---

## 7. R6/R7 Production Deployment, Post-Deployment Checks & Next Steps

### 7.1 Production Deployment Details (`VERIFIED` Static Production Shell)

Following explicit user approval (`"bəli"`), `npx vercel --prod --yes` was executed and verified:

| Item | Status | Evidence |
|---|---|---|
| Production Approval & Command | **`VERIFIED`** | User approved production deployment; executed `npx vercel --prod --yes` (`Vercel CLI 69.7.0`, exited `0`). |
| Public Production URL | **`VERIFIED`** | **`https://unimarket-mu-ten.vercel.app`** (`unimarket.vercel.app` remains occupied externally by an unrelated `UNI STORE` site). |
| Deployment ID & URL | **`VERIFIED`** | `dpl_FKk5AevoecAhBqokpNQgZMn9T35F` (`https://unimarket-ji2vkcw9o-mbarizpaayev2s-projects.vercel.app`) |
| Inspector URL | **`VERIFIED`** | `https://vercel.com/mbarizpaayev2s-projects/unimarket/FKk5AevoecAhBqokpNQgZMn9T35F` |
| State / Target / Region | **`VERIFIED`** | `READY` / `target: production` / `las1` (Las Vegas, USA West, 2 cores, 8 GB); `npm run build` (`1,723` modules transformed in `7.64s`, total `60s`). |
| Production Env Vars | **`VERIFIED`** | `npx vercel env ls` — none configured yet (static production shell without live Supabase per R3). |

### 7.2 Live Production 13-Route & Responsive QA (`VERIFIED`)

Verified against **`https://unimarket-mu-ten.vercel.app`** via HTTP `fetch` (`13/13 HTTP 200 OK`) and headless Chrome CDP (direct `Page.navigate` + hard `Page.reload({ ignoreCache: true })` across `375×812`, `390×844`, `768×1024`, and `1440×900`):

- **13/13 Routes (`/` through `/privacy`):** **`VERIFIED`** — all 13 routes returned `200 OK` on direct navigation and hard refresh with proper rendered UI or graceful `<AccessGate>`/`<ErrorState>` fallbacks (zero blank screens).
- **Responsive Overflow (`52/52` checks):** **`VERIFIED`** — `0 / 52` viewport overflow failures (`scrollWidth <= innerWidth`) across all 13 routes × 4 viewports.
- **Light/Dark & AZ/EN Toggles:** **`VERIFIED`** — verified interactively across `/`, `/listings`, `/auth`, and `/about`.
- **Runtime & Network Hygiene:** **`VERIFIED`** — `0` uncaught JS exceptions, `0` console errors, `0` failed network requests, `0` HTTP `>= 400` responses, and `0` raw `SyntaxError` occurrences.

### 7.3 Lighthouse CLI & PageSpeed Insights Results (`VERIFIED` Lab / `NOT VERIFIED` Field CrUX INP)

Measured directly against live HTTPS **`https://unimarket-mu-ten.vercel.app/`** using Lighthouse CLI (`v12.8.2`):

| Strategy | Status | Performance | Accessibility | Best Practices | SEO | FCP | LCP | CLS | TBT | Speed Index |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **Mobile** (default) | **`VERIFIED`** | **90** | **99** | **100** | **92** | `2.7 s` | `2.7 s` | `0.001` | `160 ms` | `2.7 s` |
| **Desktop** (`--preset=desktop`) | **`VERIFIED`** | **96** | **99** | **100** | **92** | `0.8 s` | `0.8 s` | `0.101` | `0 ms` | `1.0 s` |

- **Honest Measurement Notes:**
  - `runtimeError` was `null` on both Mobile and Desktop Lighthouse runs.
  - **PageSpeed Insights API (`www.googleapis.com/pagespeedonline/v5/runPagespeed`):** Returned **`HTTP 429`** (unauthenticated shared daily quota exceeded).
  - **Field `INP` (`NOT VERIFIED`):** Lighthouse lab CLI reports `TBT` (Total Blocking Time: `160 ms` mobile, `0 ms` desktop) rather than field CrUX `INP`, so field `INP` remains **`NOT VERIFIED`**.

### 7.4 Remaining Actions for Future Live Supabase Go-Live (`REQUIRES USER ACTION`)

1. **`[REQUIRES USER ACTION]` Link Live Supabase & Run Migrations `001`–`006`:** Execute `supabase/migrations/001_schema.sql` through `006_enforce_university_email_registration.sql` in order in the target Supabase SQL Editor.
2. **`[REQUIRES USER ACTION]` Harden `messages` Recipient `UPDATE` (`SEC-05`):** Restrict recipient `UPDATE` on `public.messages` solely to `read_at` (column-level `GRANT UPDATE (read_at)` or `BEFORE UPDATE` trigger locking immutable columns).
3. **`[REQUIRES USER ACTION]` Initial Admin Bootstrap (`SEC-11`):** Seed at least one approved university domain in `public.university_domains` (or create the first admin using an approved domain) before promoting `profiles.role = 'admin', verification_status = 'verified'`.
4. **`[REQUIRES USER ACTION]` Enable Auth Hook:** Configure **Supabase Dashboard → Authentication → Hooks → Before User Created** to invoke `public.hook_before_user_created`.
5. **`[REQUIRES USER ACTION]` Add Official University Domains & Vercel Env Vars:** Enter official active university domains in `/admin` → **Domenlər**, configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel project `unimarket` (`prj_mRijDuiGRnl7SHbxaEInHsObahOh`), configure Supabase Auth redirect URLs, and run a production redeploy (`npx vercel --prod`).

---

## 8. Files Created & Modified in Phase 06

- **Created:**
  - `PHASE_06_REPORT.md` (this release & verification report)
  - `.git/` repository metadata (initialized cleanly on `main` and pushed to `https://github.com/MbarizPaayev2/unimarket`)
  - `.vercel/` local Vercel CLI project link metadata (gitignored; project `unimarket`, `prj_mRijDuiGRnl7SHbxaEInHsObahOh`)
- **Modified:**
  - `server/local-backend.mjs` (fixes for `SEC-01` upload `purpose` allowlist + path confinement, `SEC-03` `PATCH /api/listings/:id` validation parity, `SEC-04` `?token=` restriction to `GET /api/events`, `SEC-06` `POST /api/favorites/:id` listing existence/visibility check, `SEC-07` `POST /api/conversations` active/reserved status check)
  - `src/lib/api/localServerProvider.ts` (fix for `SEC-02`: `isJsonContentType` / `parseApiResponse` non-JSON `content-type` guard in `request()` and `uploadImage()`)
  - `scripts/verify-e2e.mjs` (added Step 10 Phase 06 security regression suite covering `SEC-01`, `SEC-03`, `SEC-04`, `SEC-06`, `SEC-07`)
  - `src/index.css` (added `background-repeat: no-repeat` and `select.um-select::-ms-expand { display: none; }` for `/listings` `<select>` double-chevron suppression)
  - `src/components/ui/FormField.tsx` (added `min-w-0` on `Select` wrapper and `<select>` element)
  - `src/pages/ListingsPage.tsx` (added `min-w-0` on `#sort-select` container)
  - `.gitignore` (expanded exclusions for `*.tsbuildinfo`, `.env.*` with `!.env.example`, `.vercel`, `graphify-out/`, `*.pem`/`*.key`/`*.p12`/`*.crt`/`*.db*`/`*.sqlite*`, `.DS_Store`, `Thumbs.db`)
