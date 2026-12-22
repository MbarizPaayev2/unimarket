# UniMarket — Phase 03 Report
## Layout Shell Decomposition & Premium Public Marketplace Redesign

> **Status:** Complete & Verified  
> **Design Direction:** Premium Minimalist Dual-Theme (Light Mode & Dark Mode), guided by `DESIGN_SYSTEM.md`, `UI_UX_AUDIT.md`, `PHASE_02_REPORT.md`, `design-taste-frontend`, and `taste-copywriting`  
> **Protected Files Modified:** **NONE** (`src/lib/api/*`, `src/lib/supabase.ts`, `src/config/app.ts`, `server/*`, `supabase/*`, `package.json`)

---

## 1. Executive Summary
Phase 03 decomposed the monolithic `Layout.tsx` shell into focused accessible components and redesigned all three public marketplace pages (**Home**, **Listings**, **Listing Detail**) plus shared listing feature components using Phase 02 semantic CSS variables and `src/components/ui/*` primitives. Every Phase 03 file contains **zero hardcoded hex colors, zero `bg-white`, zero `text-slate-*`, and zero `window.confirm()` calls**.

---

## 2. Architecture & Component Changes

### Layout Shell (`src/components/layout/`)
- `SkipToContent.tsx` — Keyboard skip link targeting `#main-content`.
- `DesktopNavigation.tsx` — `NavLink` items with `aria-current="page"`, unread `Badge variant="counter"`, and role-gated Admin link.
- `Header.tsx` — Sticky `h-16` glass header with `Logo`, `DesktopNavigation`, `ThemeToggle`, `AZ`/`EN` switcher, and desktop-only Sell/Profile/Login controls (`hidden md:flex` wrapper fixes mobile clipping bug where `ButtonLink`'s `inline-flex` overrode `hidden`).
- `MobileBottomNav.tsx` — 5-tab fixed bottom nav (`Ana səhifə`, `Axtar`, `Yerləşdir`, `Mesajlar` + unread badge, `Profil`), `aria-current="page"`, active indicator bar, `>=44×44px` touch targets, `safe-area-inset-bottom`.
- `Footer.tsx` — Single semantic `<footer>` across all viewports with `Logo`, tagline, `ask.unimarket@gmail.com`, navigation links, and mobile clearance (`pb-24 md:pb-8`).
- `Layout.tsx` — Composes `SkipToContent`, `Header`, `<main id="main-content" tabIndex={-1}>`, `Footer`, and `MobileBottomNav`.
- `index.ts` — Barrel export.
- `src/components/Layout.tsx` — Thin re-export of `./layout/Layout` (zero duplicate implementations).

### Shared Marketplace Feature Components (`src/components/features/listings/`)
- `ListingCard.tsx` — Fixed nested interactive elements (`<article className="relative">` + stretched `<Link className="after:inset-0">` + sibling favourite `<button>` with `40×40px` hit target and toast feedback), `right-12` badge clearance, `tabular-nums` price, `loading="lazy" decoding="async"`, `React.memo`.
- `ListingFilters.tsx` — Reusable filter controls with `idPrefix` (eliminates duplicate DOM `id`s between mobile drawer and desktop rail), `Select`, `SegmentedControl`, and validated min/max price `Input`s (`min > max` error).
- `ListingGallery.tsx` — `aspect-[4/3]` gallery with prev/next `IconButton`s, `1 / N` counter, clickable thumbnails (`aria-current="true"`), and fullscreen lightbox `Modal` with `ArrowLeft`/`ArrowRight`/`Escape` keyboard support.
- `ReportListingModal.tsx` — Accessible report modal using `Modal`, `Select`, `Textarea` (with char counter), `Button`, `useToast`, and `try/catch` error handling.
- `index.ts` — Barrel export.
- `src/components/ListingCard.tsx` — Thin re-export of `./features/listings/ListingCard` and `formatters`.

### Redesigned Pages
- **`src/pages/HomePage.tsx`**: Clean elevated surface hero (removed 3-stop gradient, `blur-3xl` blobs, and duplicate `<Logo />`), prominent `SearchField` navigating to `/listings?q=...`, real university quick-filter chips from `useCatalog()`, real category tiles with single-color Lucide icons, recent listings with `LoadingGrid`/`ErrorState`/`EmptyState`, clean 3-column hairline "How it works" section (no `01/02/03` watermarks or rainbow icon boxes), and understated bottom CTA.
- **`src/pages/ListingsPage.tsx`**: `useDebouncedValue(300ms)` for search & price inputs with settled-value guard (so pressing Enter immediately never resets), request-ID stale-response guard, deduplicated `LoadMorePagination`, removable **Active Filter Chips** synced with URL query params, accessible **Mobile Filter Drawer** (`Modal` with count badge, Clear All, and Apply), sticky desktop sidebar, `min <= max` validation, and differentiated empty states (no matches vs no listings).
- **`src/pages/ListingDetailPage.tsx`**: `Breadcrumbs` (`Home → Listings → Category → Title`), mobile-first order (`Gallery → Price/Title/Actions → Attributes/Seller → Description`), `<h1>` before `<h2>`, `ListingGallery` with lightbox, `Avatar` + verified badge (public profile only), Copy-link Share button with toast, Save/Unsave with toast, `ReportListingModal`, and **`ConfirmDialog`** replacing `window.confirm()` for owner/admin deletion. On `<sm`, the 3 secondary buttons (`Yadda saxla`, `Paylaş`, `Şikayət et`) stack icon + full label (`53.35px` tall) with zero truncation.

---

## 3. Files Created & Modified
- **Created (13):** `src/components/layout/{SkipToContent,DesktopNavigation,Header,MobileBottomNav,Footer,Layout,index}.tsx`, `src/components/features/listings/{ListingCard,ListingFilters,ListingGallery,ReportListingModal,index}.tsx`, `PHASE_03_REPORT.md`
- **Modified (7):** `src/components/Layout.tsx`, `src/components/ListingCard.tsx`, `src/pages/HomePage.tsx`, `src/pages/ListingsPage.tsx`, `src/pages/ListingDetailPage.tsx`, `src/i18n/az.ts`, `src/i18n/en.ts`

---

## 4. Translation Keys Added (1:1 AZ/EN Parity)
- `home`: `exploreCta`, `universitiesTitle`, `universitiesEmpty`, `newestEmptyTitle`, `newestEmptyDesc`
- `listingsPage`: `applyFilters`, `activeFilters`, `filterDrawerTitle`, `invalidPriceRange`, `noListingsTitle`, `noListingsDesc`, `clearSearch`, `removeFilter`
- `listing`: `share`, `shareFailed`, `savedToast`, `unsavedToast`, `statusUpdatedToast`, `deletedToast`, `notFoundTitle`, `notFoundDesc`, `prevPhoto`, `nextPhoto`, `openLightbox`, `photoCounter`, `confirmDeleteTitle`

---

## 5. Verification Results (Actual Executed Runs)

| Check | Result |
|---|---|
| Static hygiene (`#hex`, `bg-white`, `text-slate-*`, `window.confirm()`) | **PASS — 0 code hits** across all Phase 03 files |
| TypeScript & production build (`npm run build`) | **PASS — 0 errors** (`1,714` modules; `699.00 kB` JS / `194.31 kB` gzip; `56.93 kB` CSS / `10.52 kB` gzip) |
| E2E Security & Functional (`npm run verify:e2e`) | **PASS — 9/9 checks** |
| Desktop Light Mode Home (`1440×900`) | **PASS** — clean hero, 10 real universities, 4 categories, 8 listings, 1 `<footer>`, `/logo.png` loaded |
| Desktop Dark Mode (`Qaranlıq`) on `/`, `/listings`, `/listings/:id` | **PASS** — strong light-on-dark contrast across every redesigned section |
| AZ/EN toggle & Azerbaijani diacritics | **PASS** |
| BDU chip → `/listings?university_id=...`, active chip removal, sorting (`4..25 AZN`), debounced search & clear | **PASS** |
| Listing detail Breadcrumbs, Gallery Lightbox + `Escape`, Share toast (`"Link kopyalandı"`) | **PASS** |
| Responsive overflow (`375×812`, `390×844`, `768×1024`, `1440×900`) | **PASS — 0 horizontal overflow** (`360px`, `375.2px`, `752.8px`, `1424.8px` inner widths) |
| `375×812` Header fix re-check | **PASS** — only `UniMarket` (`16..160.29`), `Görünüş` (`238.01..274.01`), `EN` (`282.01..344.00`) inside `360.00px` header (`16px` margin, 0 clipping) |
| `375×812` Detail action buttons fix re-check | **PASS** — `Yadda saxla`, `Paylaş`, `Şikayət et` each `90.13 × 53.35px`, full labels visible, 0 truncation |
| `375×812` Mobile Filters Drawer & 5-tab bottom nav | **PASS** — drawer opens/closes with `Escape`; 5 tabs `72×64px` each with `aria-current="page"` |
| Console & Network Errors | **PASS — 0 console errors, 0 4xx/5xx errors** (50 requests) |

---

## 6. Known Limitations & Recommendations for Phase 04
- **Unmigrated Pages (Expected for Phase 04):** `SellPage`, `AuthPage`, `VerifyPage`, `MessagesPage`, `ProfilePage`, `AdminPage`, and `StaticPages` still carry Phase 01 hardcoded colors/inline markup and `window.confirm` (in `AdminPage`). Migrate all of them to `src/components/ui/*` primitives and semantic tokens in Phase 04.
- **Bundle Splitting (Phase 05):** `dist/assets/index-*.js` is `699 kB` raw; add route-based `React.lazy` + `Suspense` and Vite `manualChunks` in Phase 05.
- **Backend Sort Options:** Only `newest`, `price_asc`, and `price_desc` are supported by the existing backend API (`oldest` was intentionally excluded rather than faked).
- **Root `UniMarket_Logo.png` (177 kB):** Optionally compress to WebP in Phase 05.
