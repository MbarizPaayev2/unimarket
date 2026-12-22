# UniMarket — Phase 04 Critical Authentication Policy Fix Report
## Student University Email Only Registration

> **Status:** Implemented & Verified  
> **Policy:** Only officially approved and active university email domains in `public.university_domains` may be used to create new UniMarket accounts.  
> **Hardcoded Real University Domains:** **NONE**  
> **Service-Role Keys in Browser Code:** **NONE**

---

## 1. Files Created & Modified

### Created
- **`supabase/migrations/006_enforce_university_email_registration.sql`** — Authoritative database-level & Supabase Auth enforcement (`public.validate_registration_email`, `public.check_registration_email_domain`, `BEFORE INSERT ON auth.users` trigger `trg_enforce_university_email_on_signup`, Supabase Auth Before User Created Hook `public.hook_before_user_created`, `trg_prevent_generic_uni_domain` on `public.university_domains`, and generic-provider block in `public.request_or_auto_verify`).
- **`scripts/verify-auth-policy.mjs`** — Unit tests for `src/lib/domainValidation.ts`, all 14 security/acceptance cases against the live local backend + SQLite row verification, and Supabase migration/provider/localization contract checks.
- **`scripts/verify-auth-browser.mjs`** — Headless Chrome CDP browser verification for Light/Dark themes, AZ/EN languages, exact policy error messages, existing legitimate account login, and `?next=` redirect preservation.
- **`PHASE_04_AUTH_POLICY_FIX_REPORT.md`** — This report.

### Modified
- **`src/lib/domainValidation.ts`** — Expanded aligned `GENERIC_EMAIL_DOMAINS`, added `UNIVERSITY_EMAIL_REQUIRED_CODE`, `validateRegistrationEmail()`, and `isUniversityEmailPolicyError()`.
- **`server/local-backend.mjs`** — Added strict `extractEmailDomain()` and `validateRegistrationEmail()` querying active `university_domains` joined with active `universities`, added `POST /api/auth/check-email`, enforced domain policy in `POST /api/auth/signup` (`403 UNIVERSITY_EMAIL_REQUIRED` / `400 INVALID_EMAIL`) before any `auth_users`/`profiles`/`sessions` insert, and blocked generic email providers in `POST /api/verify` (`403`).
- **`src/lib/api/types.ts`** — Added `RegistrationEmailCheckResult` and `checkRegistrationEmail(email)` to `UniMarketApi`.
- **`src/lib/api/localServerProvider.ts`** — Added `checkRegistrationEmail()` and preserved structured error `code` from backend responses.
- **`src/lib/api/supabaseProvider.ts`** — Added `checkRegistrationEmail()` calling `check_registration_email_domain` RPC and enforced pre-check in `signup()` prior to `supabase.auth.signUp()`.
- **`src/pages/AuthPage.tsx`** — Added real-time blur validation, pre-submit format + active-domain check, duplicate-submit guard, localized AZ/EN policy error mapping, and helper text while preserving login, `?next=` redirects, email confirmation, and password recovery.
- **`src/pages/VerifyPage.tsx`** — Blocked verification request form rendering for generic-email accounts and surfaced policy alert (`tone="danger"`).
- **`src/i18n/az.ts`** & **`src/i18n/en.ts`** — Added exact required Azerbaijani and English registration restriction messages, invalid-email copy, helper hint, and updated `verify.genericEmailNotice` with 1:1 parity.
- **`vite.config.ts`** — Added optional `LOCAL_API_PORT` env fallback (default `8787`) for isolated test runs.
- **`scripts/verify-e2e.mjs`** & **`scripts/verify-phase04.mjs`** — Updated test fixtures to use an admin-registered temporary test university domain for valid signups and assert `403 UNIVERSITY_EMAIL_REQUIRED` on blocked signups.

---

## 2. Enforcement Mechanism (Defense in Depth)

Registration is enforced at **every layer** using identical rules (strict email format validation, generic provider rejection, and exact case-insensitive normalized domain matching against active rows in `public.university_domains` belonging to active `public.universities` — zero wildcards, zero substring matching, zero implicit subdomain matching):

1. **Supabase Auth & Postgres Boundary (`006_enforce_university_email_registration.sql`):**
   - **Database-level `BEFORE INSERT ON auth.users` trigger (`trg_enforce_university_email_on_signup`):** Executes inside the same Postgres transaction as user creation. Any signup (via frontend, `supabase.auth.signUp()`, or direct HTTP `POST /auth/v1/signup`) using Gmail, Outlook, Yahoo, any other generic provider, an unknown/inactive/lookalike/subdomain domain, or a malformed email raises an exception (`P0001` / `22023`) and aborts the transaction. **No `auth.users` row, no `public.profiles` row, and no `public.verification_requests` row is created.**
   - **Supabase Auth "Before User Created" Hook (`public.hook_before_user_created`):** Provided in migration `006` with `GRANT EXECUTE` restricted to `supabase_auth_admin` so operators can additionally enable the Auth Hook in Supabase Dashboard → Authentication → Hooks for clean HTTP `403` JSON responses.
   - **Domain Table Guard (`trg_prevent_generic_uni_domain`):** Prevents generic email providers from ever being inserted into `public.university_domains`.
   - **Verification Guard (`public.request_or_auto_verify`):** Explicitly blocks generic email providers from creating even manual `verification_requests`.
   - **Existing Functionality Preserved:** `BEFORE INSERT` never touches existing users, never blocks login (`signInWithPassword`), email confirmation, password recovery, RLS policies, or domain admin/audit logs.

2. **Local Development Backend (`server/local-backend.mjs`):**
   - `POST /api/auth/signup` runs `validateRegistrationEmail()` before any database write. Rejected requests return HTTP `403` (`UNIVERSITY_EMAIL_REQUIRED`) or HTTP `400` (`INVALID_EMAIL`) without inserting into `auth_users`, `profiles`, `sessions`, or `verification_requests`.
   - `POST /api/auth/check-email` provides the same non-leaking pre-check used by the UI.
   - `POST /api/verify` blocks generic email providers with HTTP `403` (`UNIVERSITY_EMAIL_REQUIRED`).

3. **Frontend UX (`AuthPage.tsx`, `VerifyPage.tsx`):**
   - Validates email format and generic providers on blur and before submit, then verifies against active approved domains via `api.checkRegistrationEmail()`.
   - Displays the exact required Azerbaijani / English policy message and prevents submission for rejected domains.

---

## 3. Existing Accounts Review (Untouched)

Per Section 5, existing accounts were **not deleted or modified**. Inspection of `server/data/unimarket.db` shows 3 pre-existing local development accounts registered with `gmail.com` prior to this policy update:
- `tmn007a@gmail.com`
- `pmn007a@gmail.com`
- `test@gmail.com`

These accounts remain untouched for separate administrative review. Existing legitimate accounts (e.g., `admin@unimarket.local`) continue to log in normally.

---

## 4. Tests Executed & Actual Results

| Test Suite / Check | Command | Actual Result |
|---|---|---|
| Domain validation unit tests (`src/lib/domainValidation.ts`) | `node --experimental-strip-types scripts/verify-auth-policy.mjs` (Part 1) | **PASS** — all normalization, format, generic-provider, exact-match, subdomain, lookalike, and redirect checks passed |
| Local backend acceptance tests (all 14 Section 6 cases + malformed whitespace/dot edge cases + SQLite 0-row counts + generic `POST /api/verify` block) | `node --experimental-strip-types scripts/verify-auth-policy.mjs` (Part 2) | **PASS** — active approved & uppercase allowed (201), confirmation & password recovery preserved (200); Gmail, Googlemail, Outlook, Hotmail, Yahoo, Proton, Mail.ru, unknown, inactive, lookalike, subdomain blocked (403); malformed emails (including space/newline after `@`, leading/consecutive dots) blocked (400); exact SQLite row counts confirmed 0 new `auth_users`/`profiles`/`verification_requests` rows; generic-email `POST /api/verify` blocked (403, 0 rows); existing account login allowed (200) |
| Supabase migration 006, provider & AZ/EN copy contract checks | `node --experimental-strip-types scripts/verify-auth-policy.mjs` (Part 3) | **PASS** — all triggers, RPCs, hooks, no service-role keys, and exact AZ/EN copy verified |
| Existing E2E security suite | `npm run verify:e2e` | **PASS** — 9/9 checks passed |
| Phase 04 domain & verification security suite | `node scripts/verify-phase04.mjs` | **PASS** — 9/9 groups passed |
| TypeScript checks & production build | `npm run build` (`tsc -b && vite build`) | **PASS** — 0 TS errors, 1,721 modules built (`dist/assets/index-CnAcle5S.js` 723.55 kB, CSS 55.07 kB) |
| Browser tests (Light & Dark themes, AZ & EN languages, `?next=` redirect) | `node scripts/verify-auth-browser.mjs` | **PASS** — Light+AZ blocked `gmail.com` with exact AZ message; Dark+EN blocked `unknown-uni.edu.az` with exact EN message; login redirected to `/sell`; 0 browser runtime exceptions |
| Static hygiene check (`#hex`, `bg-white`, `text-slate-*`, `window.confirm`, `SERVICE_ROLE`) | PowerShell `Select-String` across modified files | **PASS** — 0 hits |

### Honest Environment Note on Live Supabase Execution
No `.env` file with live `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` credentials is configured in this workspace, and no local Postgres/Supabase CLI instance is installed. Therefore, **live execution of `006_enforce_university_email_registration.sql` against a live Supabase project was NOT executed from this machine** and must be applied in the Supabase SQL Editor (after migrations `001`–`005`) and verified against the target Supabase project's `/auth/v1/signup` endpoint during deployment.

---

## 5. Auth Boundary Confirmation & Production Deployment Steps

- **Local Auth Boundary Confirmed:** Direct `POST /api/auth/signup` calls with `gmail.com`, `outlook.com`, `yahoo.com`, other generic providers, unknown domains, inactive domains, lookalikes, unapproved subdomains, and malformed emails are blocked at the server boundary (`403`/`400`) with zero `auth_users`, `profiles`, or `verification_requests` records created.
- **Supabase Auth Boundary Implemented:** `supabase/migrations/006_enforce_university_email_registration.sql` enforces the identical policy via `BEFORE INSERT ON auth.users` (and optional `hook_before_user_created` Auth Hook).
- **Production Checklist:**
  1. Run `supabase/migrations/006_enforce_university_email_registration.sql` in the Supabase SQL Editor.
  2. *(Recommended)* Enable `public.hook_before_user_created` in **Supabase Dashboard → Authentication → Hooks → Before User Created** for clean HTTP `403` error payloads (the `BEFORE INSERT ON auth.users` trigger already enforces the block even without the Dashboard hook).
  3. Add officially confirmed university domains in `/admin` → **Domenlər** before opening student registration for those universities.
  4. Restart any already-running local `server/local-backend.mjs` process so it picks up the updated backend code.
