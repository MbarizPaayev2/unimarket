# UniMarket — Phase 02 Report
## Foundation, Premium Design System & Dual-Theme Implementation

> **Status:** Complete & Verified  
> **Companion Docs:** [UI_UX_AUDIT.md](./UI_UX_AUDIT.md) · [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)  
> **Protected Files Modified:** **NONE** (`src/lib/api/*`, `src/lib/supabase.ts`, `src/config/app.ts`, `server/*`, `supabase/*`, `package.json` are 100% untouched)

---

## 1. Files Created

### Assets & Theme Configuration
- `public/logo.png` — Approved brand logo copied verbatim from root `UniMarket_Logo.png` (176,914 bytes) and linked as favicon in `index.html`.
- `src/theme/tokens.ts` — Typed semantic CSS variable constants synced with `src/index.css`.

### Shared Utilities & Hooks
- `src/lib/cn.ts` — Lightweight className combiner (zero new dependencies).
- `src/lib/formatters.ts` — `formatPriceLabel`, `conditionLabel`, `listingStatusMeta`, `verificationStatusMeta`, `formatShortDate` (decoupled from `ListingCard.tsx`).
- `src/lib/validation.ts` — `validateImageFile` (MIME + 5 MB validation using `APP_CONFIG`).
- `src/hooks/useCatalog.ts` — Module-level cached `universities` & `categories` hook with in-flight promise deduplication and `invalidateCatalog()`.
- `src/hooks/useDebouncedValue.ts` — Generic debounce hook (`300ms` default).
- `src/hooks/useDocumentTitle.ts` — Dynamic per-route `<title>` updater.
- `src/hooks/useImageUpload.ts` — Validated multi/single image upload helper over `api.uploadImage`.

### Contexts & Localization
- `src/contexts/ThemeContext.tsx` — Dual-theme state (`light | dark | system`), `localStorage` persistence (`unimarket_theme`), OS `prefers-color-scheme` live listener, cross-tab `storage` sync, and `<meta name="theme-color">` updates.
- `src/contexts/ToastContext.tsx` — Centralized global toast queue (`success | error | warning | info`, max 3 stacked, auto-dismiss + manual dismiss).
- `src/i18n/index.ts` — Re-exports `az`, `en`, `TranslationDict`, and `Lang`.

### Reusable UI Primitive Library (`src/components/ui/`) — **Zero Hardcoded Hex Colors**
- `Button.tsx` (`Button`, `ButtonLink`, `IconButton` — 7 variants, 3 sizes, `loading` spinner + `aria-busy`)
- `FormField.tsx` (`FormField`, `Input` with password toggle, `Select`, `Textarea` with live char count)
- `SelectionControls.tsx` (`Checkbox`, `Radio`, `Switch`)
- `SearchField.tsx` (`hero` & `toolbar` variants, parent `focus-within` halo, clear button)
- `Badge.tsx` (`sale`, `rent`, `demo`, `reserved`, `verified`, `success`, `warning`, `danger`, `neutral`, `counter`)
- `Avatar.tsx` (`sm | md | lg | xl`, image/initial fallback)
- `Card.tsx` (`.um-card` surface primitive)
- `Alert.tsx` (`info | success | warning | danger`, `role="status" | "alert"`)
- `Modal.tsx` (`Dialog`/`Modal` — `useId()`, **focus trap**, initial focus, focus restoration, Escape close)
- `ConfirmDialog.tsx` (accessible replacement for `window.confirm`)
- `Dropdown.tsx` (keyboard arrow navigation, Escape close, focus restore, outside click)
- `Tabs.tsx` (`Tabs` underline + `SegmentedControl`, full `role="tablist"/"tab"`, `aria-selected`)
- `Tooltip.tsx` (accessible `role="tooltip"` + `aria-describedby`)
- `Breadcrumbs.tsx` (`Breadcrumb`/`Breadcrumbs`, `aria-current="page"`)
- `Pagination.tsx` (`LoadMorePagination` + numbered `Pagination`)
- `Toast.tsx` (`Toaster` viewport, `role="status" | "alert"`, `aria-live="polite" | "assertive"`)
- `StateViews.tsx` (`Skeleton`, `LoadingGrid`, `LoadingIndicator`, `PageLoader`, `EmptyState`, `ErrorState`)
- `ThemeToggle.tsx` (accessible `Light / Dark / System` dropdown switcher)
- `index.ts` (barrel export)

---

## 2. Files Modified
- `index.html` — Added favicon (`/logo.png`), `<meta name="theme-color">`, synchronous `<head>` FOUC-prevention `<script>`, trimmed unused `Poppins 800` weight, removed hardcoded `<body>` colors.
- `src/index.css` — Full Light (`:root`) and Dark (`[data-theme="dark"], .dark`) semantic CSS variables, `@custom-variant dark`, `color-scheme: light/dark`, `overflow-x: clip`, refined `.um-card`, WCAG-compliant `:focus-visible` (`#0A7A90` Light / `#38C6DD` Dark), `prefers-reduced-motion`, `forced-colors`.
- `src/i18n/az.ts` & `src/i18n/en.ts` — Added `theme`, `nav.sellShort`, `nav.skipToContent`, `common.{copyLink,linkCopied,all,free,step,of,clear,showPassword,hidePassword}`, `sell.{invalidPrice,stepDetails,stepPreview,coverPhoto,moveLeft,moveRight,rentPilotNote}`, and `admin` status/placeholder keys (strict 1:1 parity enforced by TypeScript).
- `src/contexts/LanguageContext.tsx` — Memoized `setLang`, `format`, and provider value.
- `src/contexts/AuthContext.tsx` — Memoized provider value, stabilized `toggleFavorite` via refs, and added **centralized realtime listener registry** (`subscribeToMessages`) preventing duplicate SSE streams and Supabase `'unimarket-messages'` channel collisions.
- `src/components/Logo.tsx` — Uses approved `/logo.png` + theme-aware wordmark tokens (`var(--text-primary)` / `var(--brand-logo-accent)`).
- `src/components/Modal.tsx` & `src/components/StateViews.tsx` — Converted to thin re-exports of `src/components/ui/*` so there is a **single canonical implementation** with zero breaking imports.
- `src/components/Layout.tsx` — Minimal chrome update: mounted `<ThemeToggle />`, switched header/footer/mobile-nav surfaces & text tokens to semantic CSS variables, and changed root wrapper to `overflow-x-clip`.
- `src/pages/MessagesPage.tsx` — Switched from direct `api.subscribeMessages()` to `useAuth().subscribeToMessages()` with `activeConvoIdRef` (fixes thread-switch reconnect churn and channel collision without touching `src/lib/api/*`).
- `src/App.tsx` — Wrapped app in `ThemeProvider` → `LanguageProvider` → `ToastProvider` → `AuthProvider` → `BrowserRouter` + `<Toaster />`.

---

## 3. Architecture Decisions & Deviations
- **Approved Logo (`UniMarket_Logo.png`):** Kept untouched visually at `public/logo.png` (177 kB). Note: no image-compression CLI is installed in this Windows workspace; optimizing it further to WebP (~10–15 kB) is noted as an optional Phase 05 asset polish item.
- **Centralized Realtime Listener Registry:** Implemented cleanly inside `AuthContext.tsx` without touching any protected `src/lib/api/*` file. One subscription per authenticated user fans out to both the unread badge and `MessagesPage`.
- **Single Source of Truth for Primitives:** Old `src/components/Modal.tsx` and `StateViews.tsx` simply re-export `src/components/ui/*` so no competing implementations exist and no page imports break before Phase 03/04.
- **Zero New Dependencies:** Added **0** runtime or dev packages.

---

## 4. Verification Results (vs Phase 01 Baseline)

| Check | Phase 01 Baseline | Phase 02 Result |
|---|---|---|
| TypeScript (`tsc -b`) | 0 errors | **PASS — 0 errors** |
| Production build (`vite build`) | 661.20 kB JS / 37.59 kB CSS | **PASS — 676.01 kB JS (188.01 kB gzip) / 51.16 kB CSS (9.71 kB gzip)** |
| E2E Security & Functional (`npm run verify:e2e`) | 9/9 PASS | **PASS — 9/9 PASS** (incl. realtime SSE messaging & 403 guards) |
| Hardcoded hex in `src/components/ui/*` & `Logo.tsx` | N/A | **PASS — 0 hits** |
| `/logo.png` network load & console errors | 404 on `/logo.png` | **PASS — 0 console errors, 0 4xx/5xx responses** |
| Theme switcher dropdown + `Escape` key close | N/A | **PASS** |
| Dark Mode hard reload persistence (no FOUC) | N/A | **PASS** (`data-theme="dark"` & `.dark` persisted) |
| Mobile `375×812` header & zero horizontal scroll | PASS | **PASS** (`html/body/main/header = 360px` inside `375px` viewport) |

---

## 5. Remaining Issues (Expected for Phases 03–04)
- **Page-level hardcoded colors in Dark Mode:** Browser verification confirmed that while header/canvas/footer adapt cleanly to Dark Mode, unmigrated page contents (`HomePage` hero logo pill, section headings, category/step cards, and remaining pages) still contain Phase 01 hardcoded `text-[#0D2765]` / `bg-white` classes. All of these will be replaced with `src/components/ui/*` primitives and semantic tokens during Phases 03 and 04.
- **Bundle splitting (`>500 kB` chunk warning):** Scheduled for Phase 05 (`React.lazy` routes + `manualChunks`).
- **Root `UniMarket_Logo.png` file size (177 kB):** Optional compression to WebP/resized PNG in Phase 05.

---

## 6. Recommended Next Phase (Phase 03)
**Layout Shell & Public Marketplace Pages Redesign (Light & Dark Mode):**
- Decompose `src/components/layout/{Layout,Header,Footer,MobileBottomNav}.tsx` (add Skip-to-Content link, single semantic `<footer>`, `aria-current="page"`, dedicated `t.nav.sellShort`).
- Redesign `HomePage.tsx` (Premium Minimalist clean surface hero — removing duplicate `<Logo />`, 3-stop gradient & `blur-3xl` blobs — plus university quick-filter & empty state).
- Redesign `ListingsPage.tsx` (debounced search & price inputs via `useDebouncedValue`, unique filter IDs, active filter chips, mobile filter drawer with badge count, `LoadMorePagination`).
- Redesign `ListingDetailPage.tsx` (breadcrumbs, mobile Price/CTA-first ordering, gallery prev/next/counter/lightbox, copy-link toast, `ConfirmDialog` replacing `window.confirm`, category attribute).
