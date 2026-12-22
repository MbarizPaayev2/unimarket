# UniMarket — Deep UI/UX, Architecture, Accessibility & Performance Audit

> **Phase:** 01 — Deep Audit, Design System & Architecture Planning  
> **Direction:** Premium Minimalist Dual-Theme (Light Mode & Dark Mode)  
> **Status:** Audit Complete — Ready for Phase 02 Implementation (zero application code modified in this phase)  
> **Companion Spec:** [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)

---

## 1. Executive Summary & Baseline Metrics

### 1.1 Scope Inspected
All findings below were verified directly against the repository by the Orchestrator and 5 specialized audit agents:
- **Config & Entry:** `package.json`, `tsconfig.json`, `tsconfig.app.json`, `vite.config.ts`, `index.html`, `src/index.css`, `src/main.tsx`, `src/App.tsx`, `src/config/app.ts`
- **Contexts & API:** `src/contexts/AuthContext.tsx`, `src/contexts/LanguageContext.tsx`, `src/lib/supabase.ts`, `src/lib/api/{index,types,localServerProvider,supabaseProvider}.ts`
- **Components (5):** `Layout.tsx`, `ListingCard.tsx`, `Logo.tsx`, `Modal.tsx`, `StateViews.tsx`
- **Pages (10):** `HomePage.tsx`, `ListingsPage.tsx`, `ListingDetailPage.tsx`, `SellPage.tsx`, `AuthPage.tsx`, `VerifyPage.tsx`, `MessagesPage.tsx`, `ProfilePage.tsx`, `AdminPage.tsx`, `StaticPages.tsx`
- **i18n & Assets:** `src/i18n/{az,en}.ts`, `public/demo/*.svg` (12 files), root asset `UniMarket_Logo.png` (177 kB, unused)
- **Backend & Verification:** `server/local-backend.mjs`, `supabase/migrations/001`–`004`, `scripts/verify-e2e.mjs`

### 1.2 Verified Baseline (`2026-12-22`)
| Metric / Check | Result | Notes |
|---|---|---|
| TypeScript (`tsc -b`) | **PASS (0 errors)** | `strict: true`, `noUnusedLocals`, `noUnusedParameters` active |
| Production JS bundle | **661.20 kB** (`183.95 kB` gzip) | Triggers Vite >500 kB chunk warning |
| Production CSS bundle | **37.59 kB** (`7.40 kB` gzip) | Tailwind v4 |
| Build time | **7.60s** | 1,680 modules transformed |
| E2E API/Security (`npm run verify:e2e`) | **PASS (9/9 checks)** | Auth, RBAC, upload checks, SSE realtime, owner/admin permissions |
| ESLint / Vitest / Playwright | **Not configured** | Missing static lint & UI/DOM regression suite |

---

## 2. Complete UI/UX Audit (Agent 1)

### 2.1 Visual Inconsistencies
1. **Unused `@theme` tokens & 347 hardcoded hex occurrences:** `src/index.css:3-19` defines `@theme` brand colors, yet **0 TSX files reference them**. All 15 component/page files hardcode hex values (`SellPage.tsx`: 48, `ListingDetailPage.tsx`: 45, `AdminPage.tsx`: 31, `ProfilePage.tsx`: 28) plus ad-hoc tints (`#E8EEF9`, `#E2E8F5`, `#E7F3F7`, `#B45309`, `#92400E`, `#ffc738`, `#b52a2d`). Neutral text randomly mixes `text-[#0D2765]/70–90` with `text-slate-400–700` inside the same card (`ListingCard.tsx:115-124`).
2. **Competing primary & destructive button hierarchy:** Primary actions switch arbitrarily between teal (`Layout.tsx:98`, `HomePage.tsx:115`, `SellPage.tsx:260`, `VerifyPage.tsx:194`), navy (`Layout.tsx:127`, `SellPage.tsx:518`, `AuthPage.tsx:242`, `ProfilePage.tsx:335`), and bright yellow (`HomePage.tsx:217`). Destructive actions mix solid red (`ProfilePage.tsx:347`, `AdminPage.tsx:156`), outlined red (`ListingDetailPage.tsx:370`), and soft-tinted red (`ListingDetailPage.tsx:420`, `AdminPage.tsx:238,324`).
3. **Border-radius, shadow & container drift:**
   - Radii drift between `24px` (`HomePage.tsx:210`), `22px` (`.um-card` / `ListingDetailPage.tsx:429`), `16px` (`rounded-2xl`), `12px` (`rounded-xl`), and `rounded-full`. On `ListingsPage.tsx:246`, a `22px` card search bar sits next to `rounded-full` filter/sort controls.
   - Container widths vary without a clear grid system (`max-w-7xl`, `6xl`, `5xl`, `4xl`, `3xl`, `2xl`, `md`).
   - `.um-card` applies a heavy 28px tinted shadow to *every* surface including inputs and selects (`ListingsPage.tsx:246,284`).
4. **Heavy hero & typography clutter:**
   - `HomePage.tsx:66-121` stacks a 3-stop saturated gradient, two `blur-3xl` blobs, a pill badge, a **duplicate `<Logo />` white pill** right beneath the header logo, an `extrabold` 5xl heading, and a `shadow-xl` search bar.
   - `Poppins font-extrabold` (800) is overused for headings, prices, and badges, producing a heavier feel than modern Linear/Stripe/Notion marketplaces.
   - Too many saturated rainbow accents (`HomePage.tsx:20-25,185-187`) compete simultaneously across categories, steps, badges, and admin nav.

### 2.2 User-Journey Friction Across All 9 Flows
| Flow | File(s) & Lines | Key Friction Points |
|---|---|---|
| **Discovering** | `HomePage.tsx:66-175` | No university quick-filter on Home; no `EmptyState` when `newest` is empty; duplicate `<Logo />` directly below header. |
| **Searching & Filtering** | `ListingsPage.tsx:39,153,196-218,251-296` | Search doesn't reset cleanly on native clear; no active filter chips or mobile active-count badge; `min_price`/`max_price` fire API calls on every keystroke; mobile filters push content down instead of using a drawer; hardcoded `'All'/'Hamısı'` (`L153`) ignores unused `t.listingsPage.allTypes`. |
| **Listing Detail** | `ListingDetailPage.tsx:115-148,169-277` | Detached description pushes Price/Title/CTA below description on mobile; missing `category` in attributes; no breadcrumbs, no copy-link/share button, no gallery prev/next/counter/lightbox; `handleReportSubmit` swallows errors silently (`no catch`). |
| **Saving Favourites** | `ListingCard.tsx:45-53`, `ProfilePage.tsx:278-287` | No toast confirmation on save/unsave; unauthenticated redirect to `/auth` loses `?next=` return URL; un-favouriting inside Profile leaves stale card in local `favorites` state until reload. |
| **Contacting Sellers** | `ListingDetailPage.tsx:77-80,329-331` | Lost `?next=` return URL after login; unverified helper text is plain non-clickable text. |
| **Posting / Editing** | `SellPage.tsx:40,150-151,198-204,294-307,450` | No step indicator (`Details -> Preview`); no cover photo label or reordering; preview shows only `images[0]` and hides fee breakdown; hardcoded English `'Invalid price'` (`L151`); `0 AZN` allowed without "Free" label; no cancel/unsaved-changes guard; rent fee clarification omitted. |
| **Verification** | `VerifyPage.tsx:128-130` | Full submission form stays active while `status === 'pending'` (risk of duplicate submissions); never displays user's email or whether selected university has configured `email_domains`. |
| **Messaging** | `MessagesPage.tsx:145,153,181,240,284-332` | Fixed `h-[62vh]` cramps chat when mobile keyboard opens; no date dividers or empty-thread prompt; `handleSend` errors set `error` state that is **never rendered** when conversations exist; single-line `<input>` instead of auto-growing textarea. |
| **Profile & Admin** | `ProfilePage.tsx:124-161,210-300`, `AdminPage.tsx:79-138,171-411` | **Profile:** avatar upload is hover-only (invisible on touch devices); avatar errors/success only show inside `settings` tab; no listing counts on tabs; `handleDeleteAccount` lacks loading/error handling. **Admin:** listing delete (`L94-97,323`) fires immediately with **no confirmation**; zero `try/catch` or loading states on all 8 mutations; hardcoded English strings (`updated.`, `Name`, `Short`, `AZ`, `EN`, `slug`) & raw enum statuses (`pending`, `open`, `hidden`); no pending badge counts on tabs; no listing search/filter. |

### 2.3 Missing / Weak Interaction Patterns
1. **No global Toast notification system** (ephemeral inline banners or completely invisible errors).
2. **Native `window.confirm()`** in `ListingDetailPage.tsx:106` and `AdminPage.tsx:100` (inconsistent with `<Modal>` in `ProfilePage.tsx:356`).
3. **No Breadcrumbs** on detail, sell, verify, or static pages.
4. **No field-level validation**, password visibility toggle, or character counters.
5. **No `?next=` return-URL preservation** across login/verify redirects.
6. **No async loading/disabled indicators** on status changes, admin moderation, or account deletion.
7. **`StaticPages.tsx`** uses inline `lang === 'az' ? ... : ...` ternaries instead of `src/i18n/{az,en}.ts`.

---

## 3. Component Architecture Assessment & Proposed Structure (Agent 3)

### 3.1 Existing Architecture & Duplicated Patterns
- **Pages are monolithic** (350–526 lines each), mixing API fetching, validation, sub-views, and styling.
- **Flat `src/components/`** (5 files) mixes chrome (`Layout`, `Logo`), primitives (`Modal`, `StateViews`), and domain cards (`ListingCard`).
- **11 verified duplications:**
  1. Form labels & inputs across 7 pages.
  2. Pill button variants repeated across all 10 pages, `Layout.tsx`, and `StateViews.tsx`.
  3. Horizontal scrollable tabs & segmented controls (`ProfilePage`, `AdminPage`, `ListingsPage`, `SellPage`).
  4. Listing/demo/verification badges & unread counter pills (`ListingCard`, `ListingDetailPage`, `SellPage`, `Layout`, `MessagesPage`, `ProfilePage`, `VerifyPage`, `AdminPage`).
  5. Circular user avatar fallback (`Layout`, `ListingDetailPage`, `ProfilePage`, `MessagesPage`).
  6. Auth/verification centered access gates (`SellPage`, `VerifyPage`, `MessagesPage`, `ProfilePage`).
  7. Alert/error/notice banners across 6 pages.
  8. Mixed confirm patterns (`Modal` vs `window.confirm` vs unconfirmed delete).
  9. Uncached `api.getUniversities()` / `api.getCategories()` fetched independently in 7 pages.
  10. Image MIME + 5 MB validation duplicated in `SellPage.tsx:121-130` and `ProfilePage.tsx:103-110`.
  11. Domain helpers (`formatPriceLabel`, `conditionLabel`) exported from `ListingCard.tsx:9-35` instead of `src/lib/formatters.ts`.

### 3.2 Dependencies Audit (`package.json`)
- **Runtime (5):** `@supabase/supabase-js`, `lucide-react`, `react`, `react-dom`, `react-router-dom` — **all necessary**.
- **Dev (7):** `@tailwindcss/vite`, `tailwindcss`, `@vitejs/plugin-react`, `vite`, `typescript`, `@types/react`, `@types/react-dom` — **all necessary**.
- **Decision:** **Zero new runtime dependencies.** A 4-line `cn()` helper, module-level cached `useCatalog()` hook, and accessible React + Tailwind v4 primitives fulfill all requirements without bloating the bundle. (Dev tooling like ESLint/Vitest/Playwright may be added optionally in Phase 05.)

### 3.3 Proposed Folder Structure (100% Contract-Preserving)
```text
src/
├── theme/
│   └── tokens.ts                  # Semantic token references synced with src/index.css
├── i18n/
│   ├── az.ts                      # Complete Azerbaijani dictionary (incl. StaticPages & Admin)
│   ├── en.ts                      # Complete English dictionary (1:1 key parity)
│   └── index.ts                   # Re-exports & Lang type
├── config/app.ts                  # Unchanged (COMMISSION_RATE, limits, CONTACT_EMAIL)
├── lib/
│   ├── cn.ts                      # Lightweight className joiner
│   ├── formatters.ts              # formatPriceLabel, conditionLabel, status metas, formatDate
│   ├── validation.ts              # validateImageFile (MIME + 5 MB check)
│   ├── supabase.ts                # Unchanged
│   └── api/                       # Unchanged contracts, RLS, and providers
├── contexts/
│   ├── ThemeContext.tsx           # Dual-theme state (light | dark | system) + OS listener
│   ├── ToastContext.tsx           # Global non-blocking toast queue
│   ├── LanguageContext.tsx        # Memoized AZ/EN context
│   └── AuthContext.tsx            # Memoized auth + centralized realtime message listener registry
├── hooks/
│   ├── useCatalog.ts              # Cached universities/categories + invalidateCatalog()
│   ├── useDebouncedValue.ts       # Debounce hook for search & price filters
│   ├── useDocumentTitle.ts        # Dynamic per-route <title>
│   └── useImageUpload.ts          # Validated upload helper
├── components/
│   ├── ui/                        # Pure primitives (Button, Input, Select, Textarea, SearchField,
│   │                              # Badge, Avatar, Alert, Card, Tabs, Breadcrumbs, Dropdown,
│   │                              # Modal, ConfirmDialog, Pagination, Toast, Skeleton, StateViews)
│   ├── layout/                    # Layout, Header, Footer, MobileBottomNav, ThemeToggle, Logo
│   └── features/
│       ├── auth/                  # AccessGate
│       ├── listings/              # ListingCard, ListingBadges, ListingFilters, ListingGallery,
│       │                          # ListingPreview, ReportListingModal
│       ├── messages/              # ConversationList, ChatWindow
│       └── admin/                 # VerificationsTab, ReportsTab, ListingsTab,
│                                  # UniversitiesTab, CategoriesTab
└── pages/                         # Route orchestrators (all 15 routes preserved verbatim)
```

---

## 4. Responsive & WCAG 2.1 AA Accessibility Audit (Agent 4)

### 4.1 Priority Issue Matrix
| Priority | Issue | File(s) & Line(s) | Fix |
|---|---|---|---|
| **P0** | Nested `<button>` inside `<Link>` (invalid HTML / screen-reader break) | `ListingCard.tsx:56-134` | Wrap in `<article className="relative">`; stretch `<Link>` with `after:inset-0` and place heart `<button>` as sibling `z-10`. |
| **P0** | Duplicate DOM `id`s (`f-uni`, `f-cat`, `f-cond`, `f-min`, `f-max`) when mobile filters open | `ListingsPage.tsx:109-233,294-306` | Render single container or prefix IDs (`mobile-` / `desktop-`). |
| **P0** | `Modal` lacks focus trap, initial focus & focus restore; hardcoded `id="modal-title"` | `Modal.tsx:11-55` | Use `useId()`, trap `Tab`/`Shift+Tab`, focus first element, restore trigger focus on close. |
| **P0** | Unlabeled Admin inputs (6 inputs) & icon-only Delete button | `AdminPage.tsx:321-327,335-352,394-411` | Add `<label>` / `aria-label` to all inputs and delete button. |
| **P0** | Removed focus indicator (`focus:outline-none`) with no parent ring | `HomePage.tsx:111`, `ListingsPage.tsx:257` | Add `focus-within:ring-2 focus-within:ring-[var(--focus-ring)]` on parent `<form>`. |
| **P1** | 12+ touch targets `<44×44px` (down to `24×24px` photo remove button) | `SellPage.tsx:298`, `ListingCard.tsx:98`, `Modal.tsx:43`, `Layout.tsx:86,167`, `ListingsPage.tsx:157,259`, `MessagesPage.tsx:252,275,341`, `ProfilePage.tsx:176,240`, `AuthPage.tsx:274`, `AdminPage.tsx:228-385` | Ensure min `40–44px` interactive hit area on mobile (visual icon can stay compact with padded button). |
| **P1** | `overflow-x: hidden` breaks `position: sticky` on Header & Listings sidebar | `index.css:25,32`, `Layout.tsx:25` | Replace with `overflow-x: clip`. |
| **P1** | Double mobile bottom padding (~180px dead space) | `index.css:64-66`, `Layout.tsx:167` | Unify into single semantic `<footer>` inside Layout with consistent bottom clearance. |
| **P1** | `MessagesPage` fixed `h-[62vh]` collapses with virtual keyboard | `MessagesPage.tsx:181,240` | Use `h-[calc(100dvh-13rem)] md:h-[68vh]` with matching `<aside>` height cap. |
| **P1** | Hover-only avatar upload overlay (unreachable on touch/keyboard) | `ProfilePage.tsx:150-161` | Persistent corner camera badge + `focus-within:opacity-100`. |
| **P1** | Missing Skip-to-Content link, mobile `aria-current="page"`, tab ARIA roles, `aria-expanded`, `aria-live` / `role="alert"` / `role="log"` | `Layout.tsx`, `ListingsPage.tsx`, `ProfilePage.tsx`, `AdminPage.tsx`, `MessagesPage.tsx`, `StateViews.tsx` | Add full semantic landmarks, ARIA state attributes, and live regions. |
| **P2** | Inverted mobile order & `<h2>` before `<h1>` on `ListingDetailPage` | `ListingDetailPage.tsx:167-244` | Place Price/Title/CTA right below Gallery on `<lg`; correct heading order across all pages. |
| **P2** | `AdminPage` `sm:grid-cols-4` cramps at 640–768px & fixed `w-44` domain input | `AdminPage.tsx:334,377,393` | Use `sm:grid-cols-2 lg:grid-cols-4` and `flex-1 min-w-0 sm:w-48`. |
| **P2** | Badge/Heart overlap risk on 375px cards (`~164px` wide) | `ListingCard.tsx:75-107` | Add `right-12` clearance to top-left badge stack. |
| **P2** | `ProfilePage` `max-w-5xl` + `lg:grid-cols-4` squeezes cards to `228px` | `ProfilePage.tsx:140,271,282` | Align container to `max-w-7xl` or cap grid at `lg:grid-cols-3`. |
| **P2** | Static `<title>` across routes; `t.nav.sell.split(' ')[0]` fragile label | `index.html:6`, `Layout.tsx:194` | Add `useDocumentTitle()` hook and dedicated `t.nav.sellShort` key. |

### 4.2 WCAG 2.1 AA Color Contrast Audit (Light Mode Baseline)
| Location | Pair | Ratio | Status | Remediation |
|---|---|---|---|---|
| `ListingCard.tsx:69`, `ListingDetailPage.tsx:178` | `slate-400` on `#E8EEF9` | **~2.1:1** | FAIL | Use `--text-muted` (`#4F6285`, **5.3:1**+) |
| `MessagesPage.tsx:302`, `HomePage.tsx:111` | `slate-400` on `#FFFFFF` | **~2.5:1** | FAIL | Use `--text-muted` (`#4F6285`, **6.1:1**) |
| `index.css:59` (`:focus-visible`) | `#1A9FB8` on `#F2F5FC` | **2.88:1** | FAIL (1.4.11) | Use `#0A7A90` (**4.6:1** on `#F2F5FC`) |
| `Logo.tsx:67` (`size="sm"`) | `#1A9FB8` on `#FFFFFF` | **3.14:1** | FAIL (normal text) | Use `#0A7A90` (**5.0:1** on `#FFFFFF`) |
| `Layout.tsx:167`, `ListingsPage.tsx:311` | `slate-500` on `#F2F5FC` | **4.29:1** | FAIL | Use `--text-muted` (`#4F6285`, **5.3:1**) |
| `ListingDetailPage.tsx:162` | `#CE3336` on `#CE3336/12` over `#F2F5FC` | **4.19:1** | FAIL | Use `#B91C1C` (**5.4:1**+) for text on tinted danger bg |
| `ListingCard.tsx:77,91` | `#0D2765` on `#FFB703` | **8.05:1** | PASS (AAA) | Keep dark navy ink on yellow; never pair yellow with white |

**Dark Mode & Forced-Colors Traps:**
- Missing `color-scheme: light` / `dark` causes mismatched native controls (`<select>`, scrollbars).
- Several inputs/textareas omit explicit surface/text classes (`SellPage`, `ListingDetailPage`, `AdminPage`, `ProfilePage`, `VerifyPage`).
- `.um-card` border `rgba(13,39,101,0.06)` vanishes in Windows High Contrast (`forced-colors: active`).

---

## 5. Performance & Quality Audit (Agent 5)

1. **Monolithic 661.2 kB Bundle (`src/App.tsx:5-20`, `vite.config.ts`):**
   - All 10 pages + both API providers + `@supabase/supabase-js` + both i18n dictionaries ship in one file.
   - **Fix:** `React.lazy` + `Suspense` for non-home routes (`AdminPage`, `SellPage`, `MessagesPage`, `ProfilePage`, `ListingDetailPage`, `ListingsPage`, `VerifyPage`, `AuthPage`, `StaticPages`), `manualChunks` (`react-vendor`, `supabase`, `icons`), and conditional dynamic import for `supabaseProvider`. **Target:** main entry chunk `<250 kB` raw (`<80 kB` gzip).
2. **Critical Realtime Channel Collision & Churn (`AuthContext.tsx:56-64`, `MessagesPage.tsx:72-108`, `supabaseProvider.ts:531-545`):**
   - Both `AuthContext` and `MessagesPage` call `api.subscribeMessages()`, opening **two SSE streams** in local mode and colliding on channel name `'unimarket-messages'` in Supabase mode (unmounting `MessagesPage` calls `removeChannel` and kills `AuthContext`'s unread subscription).
   - `MessagesPage.tsx:108` includes `activeConvoId` in effect deps, tearing down & reconnecting on every thread switch.
   - **Fix:** Single subscription inside `AuthContext` (keyed only on `session?.user.id`) exposing a `subscribe(listener)` registry; read `activeConvoId` via `useRef` in `MessagesPage`.
3. **Unnecessary Re-renders:**
   - `AuthContext.tsx:104-119` & `LanguageContext.tsx:36-43` allocate fresh provider value objects every render; `toggleFavorite` recreates whenever `favoriteIds` changes. Memoize with `useMemo`/`useCallback` + ref-backed membership check; wrap `ListingCard` in `React.memo`.
4. **Uncached Reference Data:**
   - `getUniversities()` and `getCategories()` are fetched across 7 pages with zero caching, and `supabaseProvider.ts:32-35` re-fetches both tables on every `hydrateListings()` call. Fix with `useCatalog()` in-memory cache + promise deduplication.
5. **Guaranteed `/logo.png` 404 on Every Load (`Logo.tsx:10,18-27`):**
   - `public/logo.png` does not exist (`UniMarket_Logo.png`, 177 kB, sits unused in the repo root). Every page load fires 2–3 failed 404 requests + fallback flicker.
   - **Fix:** Optimize `UniMarket_Logo.png` into `public/logo.png` (<15 kB, appropriately sized) OR use the crisp inline SVG directly with no speculative 404 request.
6. **Asset & Filter Hygiene:**
   - Trim unused Google Font weights if desired; keep `latin-ext` and `display=swap`.
   - Demo SVGs (12 files, ~17.8 kB total) are tiny and CLS-safe (`aspect-[4/3]`). Add `decoding="async"` on images, `loading="lazy"` on thumbnails, and fixed aspect container on `SellPage` preview.
   - Debounce `ListingsPage` search & price inputs (`300ms`) and cancel stale requests (`AbortController` / request ID guard).

---

## 6. Orchestrator Conflict Resolutions

Where audit agents recommended slightly different approaches, the Orchestrator established **one unified decision** for Phase 02+:

| Topic | Conflicting Proposals | Final Unified Decision |
|---|---|---|
| **Headings Font** | Agent 1: switch headings to Inter; Agent 2: keep Poppins | **Keep `Poppins` for headings** (honors Section 6 of the brief) but drop heavy `font-extrabold` (800) in favor of crisp **`600` (semibold) / `700` (bold)** with `-0.02em` tracking; use `Inter` for all body/UI text. |
| **Hero Surface** | Agent 1: light minimalist hero; Agent 2: dark navy gradient hero | **Premium Minimalist light/clean surface hero** (Light: crisp white/subtle canvas with hairline border; Dark: `#0F182E` elevated surface with hairline border) — removes the 3-stop rainbow gradient, `blur-3xl` blobs, and duplicate `<Logo />`. |
| **Focus Ring & Small Logo Accent** | Agent 2: `#1A9FB8`; Agent 4: fails WCAG (`2.88:1` / `3.14:1`) | **Use `#0A7A90` in Light Mode** (`4.6:1` focus ring on `#F2F5FC`, `5.0:1` wordmark on `#FFFFFF`) and **`#22B5CD` / `#38C6DD` in Dark Mode** (`>6.9:1`). Keep `#1A9FB8` strictly for icons, decorative accents, and large display usage. |
| **Card Shadows & Radius** | Agent 1: `16px` + hairlines; Agent 2: `22px` + 28px shadows | **Use `20px` card radius** (`rounded-[20px]`) paired with **crisp hairline borders (`1px solid var(--border-default)`) and restrained subtle shadows** (`0 1px 2px` + soft ambient lift on hover) for an authentic Linear/Stripe minimalist feel. |
| **Logo Asset** | Agent 5: remove `/logo.png` fallback or optimize root PNG | **Resize/optimize root `UniMarket_Logo.png` into `public/logo.png`** (target ≤15 kB, crisp 2x/3x display) so the brand logo renders with zero 404 requests and zero flicker. Keep inline SVG fallback only if the file is ever removed. |
| **Realtime Subscription Fix** | Agent 3: mark `src/contexts/*` protected; Agent 5: centralize realtime in `AuthContext` | **Centralize realtime subscription inside `AuthContext.tsx`** with a listener registry (fixes the live Supabase `removeChannel` collision bug without changing any API contract in `src/lib/api/*` or `server/*`). |
| **Primary CTA Color** | Currently teal vs navy vs yellow randomly | **One consistent primary action token (`--accent-primary`: `#0A7A90` Light / `#22B5CD` Dark)** for primary CTAs, with `--brand-action` (`#0D2765` Light / `#2F56D0` Dark) strictly for secondary solid actions and Sale badges. Reserve `--status-warning-solid` (`#FFB703`) strictly for Demo/Reserved badges (with `#0D2765` text). |

---

## 7. Prioritized Implementation Roadmap & File Ownership (Phases 02–05)

### Phase Roadmap
- **Phase 02 — Foundation, Dual Theme & Primitives:**
  - `index.html` FOUC-prevention script + `public/logo.png` optimization + dynamic `<title>`.
  - `src/index.css` semantic Light/Dark CSS variables (`color-scheme`, `overflow-x: clip`, reduced-motion, `forced-colors`).
  - `ThemeContext`, `ToastContext`, memoized `LanguageContext`, memoized `AuthContext` + centralized realtime listener registry.
  - Shared utilities (`cn.ts`, `formatters.ts`, `validation.ts`), `useCatalog()`, `useDebouncedValue()`, `useDocumentTitle()`, complete i18n parity (`az.ts`/`en.ts`).
  - Full `src/components/ui/` primitive library (accessible `Modal` with focus trap, `ConfirmDialog`, `Button`, `Input`/`Select`/`Textarea`, `SearchField`, `Badge`, `Avatar`, `Alert`, `Tabs`, `Breadcrumbs`, `Dropdown`, `Toast`, `Skeleton`/`StateViews`).
- **Phase 03 — Layout Shell & Core Marketplace Pages:**
  - `src/components/layout/{Layout,Header,Footer,MobileBottomNav,ThemeToggle,Logo}.tsx` (Theme switcher, Skip-to-Content, single semantic `<footer>`, `aria-current="page"`).
  - Premium Minimalist `HomePage` (clean hero + university quick-filter + empty state), `ListingsPage` (debounced search/price, unique IDs, active filter chips, mobile filter drawer), `ListingDetailPage` (breadcrumbs, mobile Price/CTA-first order, gallery lightbox, copy link, `ConfirmDialog`, error handling).
- **Phase 04 — Authenticated Flows & Admin Modernization:**
  - `SellPage` (2-step indicator, cover/reorder photos, multi-image preview, inline validation, rent fee clarity), `AuthPage` (`?next=` redirect, password toggle), `VerifyPage` (locked/status clarity while pending, shows user email), `MessagesPage` (`100dvh` mobile height, date dividers, inline send errors, auto-grow textarea, single realtime listener), `ProfilePage` (touch-friendly avatar upload, tab counts, live favourites sync), `AdminPage` (split into 5 tab components, confirmation dialog on delete, `try/catch` + loading states, pending counts, full i18n, labeled inputs).
- **Phase 05 — Code Splitting, Tooling & Final QA:**
  - Route-based `React.lazy` + `Suspense` + `manualChunks` in `vite.config.ts` (target main entry `<250 kB`).
  - Optional dev tooling: ESLint (`react-hooks` + `jsx-a11y`), Vitest unit tests (formatters, i18n parity, `ListingCard`).
  - Full regression verification across desktop (`1280px`), tablet (`768px`), and mobile (`375px`) in **both Light Mode and Dark Mode**.

### Non-Overlapping File Ownership Matrix
| Track | Exclusive Write Ownership | Depends On |
|---|---|---|
| **Track 1 — Theme & Primitives** | `index.html`, `public/logo.png`, `src/index.css`, `src/theme/*`, `src/lib/cn.ts`, `src/contexts/{ThemeContext,ToastContext}.tsx`, `src/components/ui/*` | None |
| **Track 2 — Hooks, Logic, Context Perf & i18n** | `src/lib/{formatters,validation}.ts`, `src/hooks/*`, `src/i18n/*`, `src/contexts/{AuthContext,LanguageContext}.tsx` | None |
| **Track 3 — Layout & Routing** | `src/components/layout/*`, `src/App.tsx`, `vite.config.ts` | Tracks 1 & 2 |
| **Track 4 — Discovery & Sell** | `src/components/features/listings/*`, `src/pages/{HomePage,ListingsPage,ListingDetailPage,SellPage}.tsx` | Tracks 1 & 2 |
| **Track 5 — Auth, Profile & Messages** | `src/components/features/{auth,messages}/*`, `src/pages/{AuthPage,VerifyPage,ProfilePage,MessagesPage}.tsx` | Tracks 1 & 2 |
| **Track 6 — Admin & Static** | `src/components/features/admin/*`, `src/pages/{AdminPage,StaticPages}.tsx` | Tracks 1 & 2 |
| **Protected (Never Alter)** | `src/lib/api/*`, `src/lib/supabase.ts`, `src/config/app.ts`, `server/*`, `supabase/*` | — |

### Potential Risks & Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Moving components breaks imports or deep routes | Build/runtime failures | Migrate imports in Track 3–6 before deleting old flat `src/components/*.tsx`; verify all 15 routes. |
| Dark mode flash (FOUC) on first paint | Jarring UX | Synchronous `<script>` in `<head>` + `color-scheme` + CSS variables on `:root` before bundle executes. |
| Breaking Supabase RLS or local auth during refactor | Security regression | Keep `src/lib/api/*`, `server/*`, and `supabase/*` completely untouched; re-run `npm run verify:e2e`. |
| Centralizing realtime drops incoming messages | Broken chat | Test 2-user live message delivery + unread badge count + thread switching in both browser and E2E. |
| Mobile regression at `375px` | Horizontal overflow / cramped targets | Mandatory `375×812` browser check with `scrollWidth <= innerWidth` and virtual-keyboard-safe `100dvh`. |

### Regression Testing Strategy
1. **Every Phase Gate:** `npm run build` (0 TS errors, bundle budget `<250 kB` main chunk after Phase 05) + `npm run verify:e2e` (9/9 security & API checks pass).
2. **Browser Smoke Matrix (Light & Dark Mode × Desktop `1280px` / Tablet `768px` / Mobile `375px`):**
   - Zero console errors and zero 4xx/5xx network responses (confirms `/logo.png` 404 is resolved).
   - No-FOUC verification on hard reload in Dark Mode.
   - Public browse → university filter → listing detail → AZ/EN switch (`ə, ğ, ı, ö, ş, ü, ç`) → deep route refresh (`/listings`, `/about`, `/verify`).
   - Full keyboard navigation pass: Skip link, Tab order, visible focus rings, `Modal` focus trap & Escape restore, `ListingCard` favourite button decoupled from card link.
