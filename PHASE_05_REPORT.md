# UniMarket — Phase 05 Report
## Performance Engineering, Bundle Optimization & Production Quality

> **Status:** Complete & Verified  
> **Design Direction:** Premium Minimalist Dual-Theme (Light Mode & Dark Mode)  
> **Deployment / GitHub Push:** Not performed (reserved for Phase 06)  
> **Security Policy:** Unchanged — University-Email-Only registration, RLS, and zero hardcoded domains preserved

---

## 1. Executive Summary
Phase 05 optimized UniMarket's production bundle, route loading, brand asset delivery, catalog caching, stale-response protection, and CI automation without changing business logic, backend contracts, or security rules.

Key verified outcomes:
- **App entry chunk reduced by 85.3%:** `index-*.js` dropped from **723.55 kB** (`200.99 kB` gzip) to **106.00 kB** (`31.01 kB` gzip).
- **Initial `/` JS payload reduced by 13.4% raw / 10.0% gzip:** **626.89 kB** (`180.97 kB` gzip) vs **723.55 kB** (`200.99 kB` gzip), eliminating the Vite `>500 kB` chunk warning completely.
- **Logo asset reduced by 97.8%:** `public/logo.webp` is **3,866 bytes** (128×128 RGBA) vs `public/logo.png` **176,914 bytes** (568×568 RGBA); original `UniMarket_Logo.png` and `public/logo.png` fallback remain untouched.
- **All automated & browser checks passed:** `npm run build` (0 TS errors), `npm run verify:e2e` (9/9), `verify-phase04.mjs` (9/9), `verify-auth-policy.mjs` (all unit, 14+ acceptance, 0-row SQLite, and Supabase contract checks), and full live browser QA across 9 routes, 4 viewports, Light/Dark themes, and AZ/EN languages.

---

## 2. Initial Baseline Measurements (Fresh Pre-Change Run)

Measured immediately before Phase 05 edits via `npm run build`:

| Metric | Phase 04 Historical Ref | Fresh Phase 05 Baseline |
|---|---:|---:|
| Total JS output (raw) | 719.85 kB | **723.55 kB** |
| Total JS output (gzip) | 199.91 kB | **200.99 kB** |
| Initial `/` JS payload (raw / gzip) | 719.85 kB / 199.91 kB | **723.55 kB / 200.99 kB** |
| CSS bundle (raw / gzip) | 55.07 kB / 10.08 kB | **55.07 kB / 10.08 kB** |
| `dist/index.html` (raw / gzip) | — | **1.88 kB / 0.91 kB** |
| Vite modules transformed | 1,721 | **1,721** |
| Chunk size warning (>500 kB) | YES | **YES** |
| Logo asset (`public/logo.png`) | 177 kB | **176,914 B** (568×568 RGBA) |

---

## 3. Final Performance Measurements

Measured after Phase 05 edits via `npm run build` (`vite v6.4.6`, built in `7.54s`):

| Metric | Baseline | Phase 05 Final | Delta |
|---|---:|---:|---:|
| Entry chunk `index-*.js` (raw) | 723.55 kB | **106.00 kB** | **−617.55 kB (−85.3%)** |
| Entry chunk `index-*.js` (gzip) | 200.99 kB | **31.01 kB** | **−169.98 kB (−84.6%)** |
| Initial `/` JS payload (raw) | 723.55 kB | **626.89 kB** | **−96.66 kB (−13.4%)** |
| Initial `/` JS payload (gzip) | 200.99 kB | **180.97 kB** | **−20.02 kB (−10.0%)** |
| Total JS output across all chunks (raw) | 723.55 kB | **733.92 kB** | +10.37 kB (+1.4% split overhead) |
| CSS bundle (raw / gzip) | 55.07 kB / 10.08 kB | **55.07 kB / 10.08 kB** | 0 B |
| `dist/index.html` (raw / gzip) | 1.88 kB / 0.91 kB | **2.12 kB / 0.98 kB** | +0.24 kB (modulepreload hints) |
| Vite modules transformed | 1,721 | **1,723** | +2 (`RouteErrorBoundary`) |
| Vite `>500 kB` chunk warning | YES | **NONE** | Resolved |
| Header/footer logo served | 176,914 B (`logo.png`) | **3,866 B (`logo.webp`)** | **−173,048 B (−97.8%)** |

---

## 4. Bundle Splitting Strategy
1. **Vendor `manualChunks` in `vite.config.ts`:**
   - `react-vendor`: `react`, `react-dom`, `react-router`, `scheduler`
   - `supabase`: `@supabase/*`
   - `icons`: `lucide-react`
2. **Route-based `React.lazy()` + `Suspense` in `src/App.tsx`:**
   - `HomePage` stays **eager** so `/` avoids any lazy-loading waterfall.
   - All other routes are lazy-loaded: `ListingsPage`, `ListingDetailPage`, `SellPage`, `AuthPage`, `VerifyPage`, `MessagesPage`, `ProfilePage`, `AdminPage`, and `StaticPages` (`AboutPage`, `ContactPage`, `TermsPage`, `PrivacyPage`, `NotFoundPage`).
   - Wrapped inside `<RouteErrorBoundary>` + `<Suspense fallback={<PageLoader />}>` to handle chunk-load errors gracefully with retry/reload and preserve route guards & `?next=` redirects.

---

## 5. Largest Chunks (Post-Optimization)

| Chunk | Raw | Gzip | Loaded on `/`? |
|---|---:|---:|---|
| `react-vendor-C3jEIm1U.js` | 263.30 kB | 83.64 kB | Yes (`modulepreload`) |
| `supabase-gggzLGR4.js` | 232.82 kB | 60.88 kB | Yes (`modulepreload`) |
| `index-D9Kg-4Di.js` | 106.00 kB | 31.01 kB | Yes (entry + `HomePage`) |
| `icons-DuH0gywL.js` | 24.77 kB | 5.44 kB | Yes (`modulepreload`) |
| `AdminPage-DTAvLeRF.js` | 20.14 kB | 5.27 kB | No (lazy) |
| `ListingDetailPage-CrH9azVb.js` | 16.11 kB | 4.60 kB | No (lazy) |
| `SellPage-But5jLYW.js` | 13.12 kB | 4.18 kB | No (lazy) |
| `ListingsPage-f0fBq_0g.js` | 10.73 kB | 3.67 kB | No (lazy) |
| `MessagesPage-C5z98yQN.js` | 8.96 kB | 3.32 kB | No (lazy) |
| `ProfilePage-B-II0TXJ.js` | 7.48 kB | 2.79 kB | No (lazy) |
| `AuthPage-CoEhZQ8c.js` | 6.63 kB | 2.31 kB | No (lazy) |
| `VerifyPage-Dj0ndRmv.js` | 6.14 kB | 2.17 kB | No (lazy) |
| `StaticPages-BfT8zvaZ.js` | 5.02 kB | 1.28 kB | No (lazy) |

Shared UI sub-chunks (`FormField`, `Modal`, `Tabs`, `Alert`, `Breadcrumbs`, `AccessGate`, `useImageUpload`, `ConfirmDialog`, `Card`) range from `0.32 kB` to `3.75 kB` raw and are loaded only when needed by lazy routes.

---

## 6. Initial Payload Comparison (`dist/index.html`)

- **Before:** 1 monolithic script (`index-CnAcle5S.js` = `723.55 kB` raw / `200.99 kB` gzip)
- **After:** 4 parallel-preloaded scripts:
  - `index-D9Kg-4Di.js` (`106.00 kB` / `31.01 kB` gzip)
  - `react-vendor-C3jEIm1U.js` (`263.30 kB` / `83.64 kB` gzip)
  - `supabase-gggzLGR4.js` (`232.82 kB` / `60.88 kB` gzip)
  - `icons-DuH0gywL.js` (`24.77 kB` / `5.44 kB` gzip)
- **Total initial JS:** **626.89 kB raw / 180.97 kB gzip** (**−96.66 kB raw / −20.02 kB gzip**).
- Vendor chunks (`react-vendor`, `supabase`, `icons`) are now cached independently by the browser across app deployments.

---

## 7. Asset Optimization Results

| Asset | Dimensions | Format | Size | Role |
|---|---|---|---:|---|
| `UniMarket_Logo.png` (root) | 568×568 RGBA | PNG | 176,914 B | Untouched original |
| `public/logo.png` | 568×568 RGBA | PNG | 176,914 B | Favicon + `<picture>` fallback |
| `public/logo.webp` | 128×128 RGBA | WebP (`q=90, method=6`) | **3,866 B** | Primary header/footer logo (**−97.8%**) |

Image loading attributes verified:
- `src/components/Logo.tsx`: `<picture>` serving `/logo.webp` with `/logo.png` fallback, explicit `width`/`height`, `decoding="async"`.
- `src/components/features/listings/ListingCard.tsx`: `loading="lazy"`, `decoding="async"` inside explicit `aspect-[4/3]` container.
- `src/components/features/listings/ListingGallery.tsx`: primary photo now sets `loading="eager"`, `decoding="async"`, `fetchPriority="high"`; thumbnails use `loading="lazy"`.
- `src/pages/MessagesPage.tsx`: conversation thumbnail now sets explicit `width={48} height={48}` with `loading="lazy" decoding="async"`.
- Supabase Storage URLs and upload previews were left untouched.

---

## 8. Data Caching Implementation
- **`src/hooks/useCatalog.ts`**: Added `CATALOG_TTL_MS = 5 * 60 * 1000` (5-minute TTL via `fetchedAt` + `isCacheFresh()`) alongside existing in-flight promise deduplication and `invalidateCatalog()`.
- **Invalidation verification**: Confirmed `AdminPage.tsx` calls `invalidateCatalog()` after every catalog mutation (`onAddUniversity`, `onCreateDomain`, `onUpdateDomain`, `onDeleteDomain`, `CategoriesTab.onAdd`).
- **Stale-response protection**: Added `requestIdRef` cancellation guards to `HomePage.tsx` (`loadListings`) and `MessagesPage.tsx` (`loadConversations`), matching `ListingsPage.tsx`.
- **Security**: Only public active `universities` and `categories` are cached globally. No private conversations, admin data, or user-specific profiles enter shared caches. `AuthContext.logout()` resets `session`, `unreadCount`, and `favoriteIds`.

---

## 9. Realtime Improvements
Verified `src/contexts/AuthContext.tsx` and `src/pages/MessagesPage.tsx`:
- Exactly **one** `api.subscribeMessages()` subscription is created per authenticated `session.user.id`, with unmount/logout cleanup returning `unsubscribe`.
- `MessagesPage` subscribes exclusively through `useAuth().subscribeToMessages()` using `activeConvoIdRef` — switching conversation threads does **not** recreate SSE/Supabase channels.
- Incoming messages deduplicate by `id` (`prev.some((m) => m.id === msg.id)`), and unread counts update cleanly without stale closures.

---

## 10. React Rendering Improvements
- Verified `ListingCard` is already wrapped with `React.memo` and uses stable `toggleFavorite` (ref-backed) from `AuthContext`, avoiding unnecessary card re-renders when toggling favorites.
- Verified `AuthContext`, `LanguageContext`, and `ThemeContext` memoize provider values with `useMemo` and callbacks with `useCallback`.
- No speculative over-memoization was added.

---

## 11. Lighthouse & Core Web Vitals Results
- **Honest measurement note:** Lighthouse CLI is not installed in this workspace, and the built-in `webview_browser` tool does not expose `page.evaluate()`, so automated **FCP, LCP, CLS, and INP** numeric scores could **not** be queried directly and are **not fabricated**.
- **Directly observed live browser metrics on `http://localhost:5173/` (`1440×900`):**
  - `/logo.webp` loaded `200 OK` (`image/webp`, `3,866 B`, rendered `34×34 px` header / `28×28 px` footer).
  - Listing detail primary image loaded with `loading="eager"`, `fetchpriority="high"`, `decoding="async"`.
  - Home listing cards (8 `/demo/*.svg`) loaded with `loading="lazy"`, `decoding="async"`.
  - `0` console errors, `0` `4xx`/`5xx` network responses across all tested routes.
  - Zero page-level horizontal overflow at `375×812`, `390×844`, `768×1024`, and `1440×900`.
- **Phase 06 recommendation:** Run Lighthouse / PageSpeed Insights against the deployed production HTTPS build to record official LCP, CLS, INP, and Performance scores.

---

## 12. CI Infrastructure
Created **[.github/workflows/ci.yml](file:///d:/Users/007/Desktop/unimarket/.github/workflows/ci.yml)** (triggered on `push` to `main` and `pull_request`, Node 22):
1. `npm ci`
2. `npm run build` (`tsc -b && vite build`)
3. `npm run verify:e2e`
4. `node scripts/verify-phase04.mjs`
5. `node --experimental-strip-types scripts/verify-auth-policy.mjs`

ESLint/Vitest/Playwright were intentionally not added as new devDependencies in this phase to keep zero dependency churn; the existing Node 22 built-in E2E & security suites run cleanly in CI.

---

## 13. Regression & Security Test Results

| Check / Suite | Result |
|---|---|
| `npm run build` (`tsc -b && vite build`) | **PASS** — 0 TS errors, 0 chunk warnings, 1,723 modules |
| `npm run verify:e2e` | **PASS — 9/9** (anon browse, signup/confirm, unverified 403, self-escalation 403, admin approval, upload validation, verified post, SSE realtime + 3rd-user 403, owner edit/close/delete vs non-owner 403 vs admin hide) |
| `node scripts/verify-phase04.mjs` | **PASS — 9/9** (domain validation, normalized multi-domain + inactive, unconfirmed no auto-verify, 409 duplicate pending, 403 non-admin, uppercase auto-verify + uni lock, lookalike/subdomain/inactive/generic blocked, audit logs) |
| `node --experimental-strip-types scripts/verify-auth-policy.mjs` | **PASS** — unit tests, 14+ acceptance cases, malformed whitespace/dot edge cases, 0-row SQLite assertions, generic `POST /api/verify` block, Supabase migration 006 & AZ/EN copy checks |
| Browser direct nav + hard reload (`/listings`, `/auth`, `/verify`, `/sell`, `/messages`, `/profile`, `/admin`, `/about`, `/listings/:id`) | **PASS** — all `200 OK`, no blank screens, no 404 |
| Responsive overflow (`375×812`, `390×844`, `768×1024`, `1440×900`) on `/` and `/listings` | **PASS** — `360 <= 375`, `375.2 <= 390`, `752.8 <= 768`, `1424.8 <= 1440` |
| Light / Dark mode toggle (`data-theme`) | **PASS** — clean contrast across all sections |
| AZ / EN toggle + Azerbaijani diacritics (`ə, ğ, ı, ö, ş, ü, ç`) | **PASS** |
| Console & Network Errors | **PASS** — 0 console errors, 0 `4xx`/`5xx` |

---

## 14. Files Created & Modified
- **Created:**
  - `src/components/RouteErrorBoundary.tsx`
  - `public/logo.webp`
  - `.github/workflows/ci.yml`
  - `PHASE_05_REPORT.md`
- **Modified:**
  - `vite.config.ts` (`manualChunks` vendor splitting)
  - `src/App.tsx` (route-based `React.lazy` + `Suspense` + `RouteErrorBoundary`)
  - `src/components/Logo.tsx` (`<picture>` serving `/logo.webp` with `/logo.png` fallback)
  - `src/components/features/listings/ListingGallery.tsx` (`loading="eager"`, `fetchPriority="high"` on primary image)
  - `src/hooks/useCatalog.ts` (5-minute TTL cache)
  - `src/pages/HomePage.tsx` (request-ID stale-response guard)
  - `src/pages/MessagesPage.tsx` (explicit `48×48` thumbnail dimensions + request-ID stale-response guard)

---

## 15. Remaining Performance Issues
1. **`supabase-gggzLGR4.js` (`232.82 kB` raw / `60.88 kB` gzip) loads eagerly on `/`:** Because `src/lib/api/index.ts` statically imports `supabaseProvider.ts`, it is preloaded even in local dev mode. In production Supabase mode it *is* needed for public listing reads, so keeping it eager avoids an extra waterfall; making it dynamically imported only helps local dev builds.
2. **Minor visual detail on `/listings` sort `<select>`:** Browser QA noted the native `▼` arrow appears alongside the custom chevron inside `Select`. Worth a quick `appearance-none` tweak in Phase 06 polish.
3. **Font delivery:** Google Fonts (`Inter`, `Poppins`) still require an external stylesheet request; self-hosting or keeping preconnect can be evaluated during Phase 06 deployment.
4. **No automated Lighthouse/Playwright CI job yet:** Deferred to Phase 06 once deployed to HTTPS staging/production.

---

## 16. Recommendations for Phase 06
1. Push repository to GitHub (confirm CI workflow `.github/workflows/ci.yml` passes green).
2. Deploy to Vercel (using existing `vercel.json` SPA rewrites) with production `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`.
3. Run Supabase migrations `001`–`006` in order, promote first admin account, enable `public.hook_before_user_created`, and enter official university email domains in `/admin`.
4. Fix the minor `appearance-none` double-chevron on `Select` and run Lighthouse / Web Vitals audit against the live HTTPS deployment.
5. Configure production domain & Supabase Auth redirect URLs.
