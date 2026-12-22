# UniMarket — Dual-Theme Design System Specification

> **Aesthetic Direction:** Premium Minimalist (inspired by the clarity and restraint of Linear, Stripe, and Notion — distinctively UniMarket)  
> **Themes:** Light Mode & Dark Mode (equal craft, dedicated surfaces/borders/contrast — never naive color inversion)  
> **Stack:** React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Lucide Icons, `Poppins` (headings) + `Inter` (body) with `latin-ext`  
> **Companion Audit:** [UI_UX_AUDIT.md](./UI_UX_AUDIT.md)

---

## 1. Brand Palette — Nordic Editorial (60–30–10 System)

> **Color rule:** 60% neutral surfaces, 30% crisp graphite/off-white typography & hairline borders, 10% single primary brand blue (`#0F2A6B` Light / `#2563EB` Dark). Teal (`#0A7A90` / `#2DD4BF`) is reserved for **Verified Student** trust badges & logo accent; purple (`#5B43D6` / `#A78BFA`) is reserved strictly for **Rent** (`İcarə`) listings.

| Brand Token | Light Value | Dark Value | Purpose |
|---|---|---|---|
| `--brand-action` | `#0F2A6B` | `#2563EB` | **Single primary CTA** (`+ Elan yerləşdir`, `Axtar`, `Elanlara bax`), active pagination |
| `--brand-action-hover` | `#1B3F9E` | `#3B82F6` | Primary CTA hover |
| `--accent-primary` | `#0F2A6B` | `#60A5FA` | Links, active icons, Admin indicators, focus emphasis |
| `--status-verified` | `#0A7A90` | `#2DD4BF` | Verified student badge & Hero trust pill |
| `--status-rent` | `#5B43D6` | `#A78BFA` | **Strictly** Rent (`İcarə`) badges & category accents |
| `--status-warning` | `#92400E` | `#FCD34D` | Warning alerts, Demo (`Nümunə`) & Reserved badges |
| `--status-danger-solid` | `#DC2626` | `#DC2626` | Destructive actions, heart fill, unread counter pill |
| `--bg-canvas` | `#F8FAFC` | `#090B10` | Neutral alabaster (Light) / obsidian-carbon (Dark) page canvas |

---

## 2. Semantic CSS Custom Properties (Light & Dark Mode)

Components **must** consume semantic CSS variables — never raw hex codes (`#0D2765`, `#FFFFFF`, `bg-white`, `text-slate-*`).

| Variable | Light Mode (`:root`) | Dark Mode (`[data-theme="dark"]`) | Contrast / Usage |
|---|---|---|---|
| **Surfaces** | | | |
| `--bg-canvas` | `#F8FAFC` | `#090B10` | Neutral page background (`html`, `body`); zero heavy blue cast |
| `--bg-surface` | `#FFFFFF` | `#11141B` | Primary cards, sticky header, footer, inputs |
| `--bg-elevated` | `#FFFFFF` | `#181C26` | Modals, dropdowns, popovers, toasts |
| `--bg-marquee` | `#F4F6F9` | `#0D1017` | University logo wall band beneath Hero |
| `--bg-subtle` | `#F1F5F9` | `#161A24` | Segmented track, secondary fills, icon wells, skeletons |
| `--bg-subtle-hover` | `#E2E8F0` | `#1E2432` | Hover state for subtle fills |
| `--bg-inset` | `#EFF3F8` | `#0B0E14` | Image frames (`aspect-[4/3]`), recessed wells |
| `--bg-glass` | `rgba(255, 255, 255, 0.90)` | `rgba(17, 20, 27, 0.88)` | Sticky header & 5-tab mobile bottom nav |
| `--bg-overlay` | `rgba(15, 23, 42, 0.45)` | `rgba(0, 0, 0, 0.72)` | Modal & drawer backdrop |
| `--bg-cta` | `#0F172A` | `#161E31` | Refined dark bottom CTA surface |
| `--bg-cta-btn` | `#FFFFFF` | `#2563EB` | High-contrast CTA button inside `--bg-cta` (**17.85:1** / **5.17:1**) |
| `--bg-tooltip` | `#0F172A` | `#1E2432` | Neutral elevated tooltip (`--text-tooltip`: `#F8FAFC` / `#F4F6FA`) |
| `--switch-knob` | `#FFFFFF` | `#F8FAFC` | Semantic toggle switch knob |
| **Borders (Hairlines)** | | | |
| `--border-default` | `rgba(15, 23, 42, 0.08)` | `rgba(255, 255, 255, 0.09)` | Card hairlines, section dividers, header/footer rules |
| `--border-strong` | `rgba(15, 23, 42, 0.16)` | `rgba(255, 255, 255, 0.18)` | Inputs, outlined buttons, active borders |
| `--border-interactive` | `rgba(15, 42, 107, 0.40)` | `rgba(96, 165, 250, 0.48)` | Card hover border, focused input border |
| **Typography** | | | |
| `--text-primary` | `#0F172A` | `#F4F6FA` | Neutral graphite / off-white headings & prices (**17.85:1** / **17.03:1** AAA) |
| `--text-secondary` | `#475569` | `#A1ABB8` | Body copy, descriptions, nav links (**7.58:1** / **7.93:1** AAA) |
| `--text-muted` | `#64748B` | `#7C8798` | Captions, metadata, placeholders (**4.55–4.76:1** / **5.07:1** AA) |
| `--text-inverse` | `#FFFFFF` | `#0F172A` | Text on opposite-polarity surfaces |
| **Interactive Accents** | | | |
| `--accent-primary` | `#0F2A6B` | `#60A5FA` | Active tabs, links, Admin indicators (**13.43:1** / **7.25:1** AAA) |
| `--accent-hover` | `#1B3F9E` | `#93C5FD` | Accent hover |
| `--accent-text-on` | `#FFFFFF` | `#090B10` | Ink placed on `--accent-primary` fills |
| `--accent-soft` | `rgba(15, 42, 107, 0.08)` | `rgba(96, 165, 250, 0.14)` | Soft accent pill & icon-well fill |
| `--brand-action` | `#0F2A6B` | `#2563EB` | Unified solid primary CTA buttons (**13.43:1** / **5.17:1** AA+ white) |
| `--brand-action-hover` | `#1B3F9E` | `#3B82F6` | Primary CTA hover |
| `--brand-logo-accent` | `#0A7A90` | `#22B5CD` | Logo "Market" wordmark (**5.00:1** / **7.51:1** AA+) |
| `--brand-icon-accent` | `#0A7A90` | `#22B5CD` | Decorative/UI icons (`MapPin`, etc.) |
| **Semantic Status & Photo Badges** | | | |
| `--status-success` | `#15803D` | `#34D399` | Success text/icon |
| `--status-success-bg` | `rgba(21, 128, 61, 0.10)` | `rgba(52, 211, 153, 0.14)` | Success banner/badge fill |
| `--status-verified` | `#0A7A90` | `#2DD4BF` | Verified student badge (**5.00:1** / **9.90:1**) |
| `--status-verified-bg` | `rgba(10, 122, 144, 0.10)` | `rgba(45, 212, 191, 0.14)` | Verified student badge fill |
| `--status-warning` | `#92400E` | `#FCD34D` | Warning text/icon (**6.37–6.69:1** / **10.68:1**) |
| `--status-warning-bg` | `rgba(245, 158, 11, 0.12)` | `rgba(245, 158, 11, 0.14)` | Warning/Reserved notice banner fill |
| `--status-danger` | `#B91C1C` | `#F87171` | Error text on light/tinted bg |
| `--status-danger-solid` | `#DC2626` | `#DC2626` | Filled danger button / unread counter (**4.83:1** white) |
| `--status-danger-hover` | `#B91C1C` | `#B91C1C` | Danger button hover (**6.47:1** white) |
| `--status-danger-bg` | `rgba(220, 38, 38, 0.10)` | `rgba(248, 113, 113, 0.14)` | Error banner/icon-well fill |
| `--status-rent` | `#5B43D6` | `#A78BFA` | **Rent only** accent (**6.52:1** white) |
| `--status-rent-solid` | `rgba(91, 67, 214, 0.92)` | `rgba(109, 74, 221, 0.90)` | Photo-overlay Rent pill |
| `--status-rent-bg` | `rgba(91, 67, 214, 0.10)` | `rgba(167, 139, 250, 0.15)` | Rent soft badge fill |
| `--badge-sale-bg` | `rgba(15, 23, 42, 0.84)` | `rgba(15, 23, 42, 0.82)` | Frosted photo-overlay Sale pill |
| `--badge-demo-bg` | `rgba(254, 243, 199, 0.94)` | `rgba(46, 38, 20, 0.92)` | Soft Demo / Reserved pill (`#92400E` / `#FCD34D` ink) |
| **Elevation & Focus** | | | |
| `--shadow-xs` | `0 1px 2px rgba(15, 23, 42, 0.05)` | `inset 0 1px 0 rgba(255,255,255,0.05), 0 1px 2px rgba(0,0,0,0.42)` | Subtle card elevation + dark-mode micro-highlight |
| `--shadow-sm` | `0 4px 12px -4px rgba(15, 23, 42, 0.08)` | `inset 0 1px 0 rgba(255,255,255,0.07), 0 4px 14px -4px rgba(0,0,0,0.55), 0 0 0 1px rgba(255,255,255,0.06)` | Hovered card, search bar |
| `--shadow-lg` | `0 16px 36px -10px rgba(15, 23, 42, 0.14)` | `inset 0 1px 0 rgba(255,255,255,0.09), 0 20px 44px -10px rgba(0,0,0,0.72), 0 0 0 1px rgba(255,255,255,0.12)` | Modals, dropdowns, toasts, drawers |
| `--focus-ring` | `#0F2A6B` | `#60A5FA` | `:focus-visible` outline (`3px solid`, `2px` offset) |
| `--focus-ring-soft` | `rgba(15, 42, 107, 0.20)` | `rgba(96, 165, 250, 0.28)` | Input focus halo (`0 0 0 3px`) |

> **Deterministic Avatars (`.um-avatar-0..3`):** Name-hashed soft muted tones (Slate, Teal, Indigo, Amber) with guaranteed AA/AAA contrast in both Light and Dark themes.
> **Hero Ambient Depth (`.um-hero-ambient`):** Subtle 5–9% radial ambient glow behind the Hero headline for tactile depth without visual clutter.

### Tailwind v4 Integration (`src/index.css`)
```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *, [data-theme="dark"], [data-theme="dark"] *));

:root {
  color-scheme: light;
  /* ...Light tokens from table above... */
}

[data-theme="dark"], .dark {
  color-scheme: dark;
  /* ...Dark tokens from table above... */
}

html, body {
  background-color: var(--bg-canvas);
  color: var(--text-primary);
  overflow-x: clip; /* Preserves position: sticky on header & sidebar */
}

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}

@media (forced-colors: active) {
  .um-card {
    border: 1px solid CanvasText;
  }
}
```
> Declaring `color-scheme: light` / `dark` ensures native `<select>` popups, scrollbars, and inputs always match the active theme.

---

## 3. Dual-Theme Architecture & FOUC Prevention

### 3.1 Rules & Persistence
- **Storage key:** `unimarket_theme` in `localStorage` (parallels `unimarket_lang`).
- **Modes (`ThemeMode`):** `'light' | 'dark' | 'system'` (default: `'system'`).
- **Resolved Theme (`ResolvedTheme`):** `'light' | 'dark'`.
- **DOM targets:** `document.documentElement.dataset.theme`, `.dark` class, and `<meta name="theme-color">` (`#F2F5FC` Light / `#080E1E` Dark).
- **Live Sync:** Subscribes to `matchMedia('(prefers-color-scheme: dark)')` when `mode === 'system'` and `window.addEventListener('storage', ...)` for cross-tab sync.

### 3.2 Synchronous Inline `<script>` in `index.html` `<head>`
Runs before stylesheets and React mount so zero flash of the wrong theme ever occurs:
```html
<script>
  (function () {
    try {
      var saved = localStorage.getItem('unimarket_theme');
      var mode = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
      var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
      var resolved = mode === 'system' ? (prefersDark ? 'dark' : 'light') : mode;
      var root = document.documentElement;
      root.setAttribute('data-theme', resolved);
      root.classList.toggle('dark', resolved === 'dark');
    } catch (e) {}
  })();
</script>
```
Remove hardcoded `bg-[#F2F5FC] text-[#0D2765]` from `<body>` so CSS variables govern immediately.

### 3.3 `ThemeContext` Contract (`src/contexts/ThemeContext.tsx`)
```ts
export type ThemeMode = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeContextValue {
  mode: ThemeMode;
  resolvedTheme: ResolvedTheme;
  setMode: (mode: ThemeMode) => void;
  cycleMode: () => void; // light -> dark -> system
}
```

---

## 4. Foundations: Typography, Spacing, Radii, Elevation & Icons

### 4.1 Typography Scale
- **Headings:** `Poppins` (`600` semibold / `700` bold, tight tracking `-0.02em`) — avoids heavy `extrabold` (800).
- **Body & UI:** `Inter` (`400` / `500` / `600`).
- **Azerbaijani diacritics:** Keep `subset=latin,latin-ext` loaded so `ə, ğ, ı, ö, ş, ü, ç` (`Ə, Ğ, İ, Ö, Ş, Ü, Ç`) render crisply across all weights.
- **Numbers:** Apply `tabular-nums` on every AZN price, fee breakdown, counter, and badge.

| Role | Font | Mobile / Desktop Size | Weight | Line Height | Tracking |
|---|---|---|---|---|---|
| Hero H1 | Poppins | `30px` / `44px` | `700` | `1.14` | `-0.025em` |
| Page Title H1 | Poppins | `24px` / `30px` | `700` | `1.20` | `-0.02em` |
| Section H2 | Poppins | `20px` / `24px` | `600` | `1.25` | `-0.015em` |
| Card / Modal H3 | Poppins | `16px` / `18px` | `600` | `1.30` | `-0.01em` |
| Detail Price | Poppins | `28px`–`30px` | `700` | `1.10` | `-0.02em` (`tabular-nums`) |
| Card Price | Poppins | `16px` / `18px` | `700` | `1.20` | `-0.01em` (`tabular-nums`) |
| Body | Inter | `14px` / `15px` | `400` | `1.60` | `0` |
| UI Control / Nav | Inter | `14px` | `600` | `1.25` | `0` |
| Label / Metadata | Inter | `12px` | `600` / `500` | `1.35` | `0` |
| Badge / Micro | Inter | `11px` | `600`–`700` | `1.15` | `0.01em` |

### 4.2 Spacing & Layout Grid
- **Base unit:** `4px`.
- **Container widths:**
  - App shell, Listings, Home, Admin, Profile: `max-w-7xl` (`1280px`), `px-4 sm:px-6`.
  - Listing Detail, Messages: `max-w-6xl` (`1152px`).
  - Forms (`Sell`, `Verify`) & Static Articles: `max-w-3xl` (`768px`).
  - Auth & Confirm Modals: `max-w-md` (`448px`).
- **Grid:** `grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5`.
- **Section rhythm:** `space-y-10 sm:space-y-14`; page vertical padding `py-6 sm:py-8`.
- **Mobile bottom clearance:** Single `calc(5.25rem + env(safe-area-inset-bottom, 0px))` on `<main>` below `768px`.

### 4.3 Border-Radius & Elevation
| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | `8px` (`rounded-lg`) | Inline tags, checkboxes, small thumbs |
| `--radius-md` | `12px` (`rounded-xl`) | Inputs, selects, textareas, dropdowns, segmented toggles |
| `--radius-lg` | `16px` (`rounded-2xl`) | Icon wells, status banners, toasts, gallery thumbnails |
| `--radius-card` | `20px` (`rounded-[20px]`) | `.um-card`, modals, filter rail, CTA container |
| `--radius-pill` | `9999px` (`rounded-full`) | Primary buttons, nav items, badges, avatars, search bar |

**Minimalist Elevation Rule:** Default cards use `1px solid var(--border-default)` + `--shadow-xs`. Elevate to `--shadow-sm` + `--border-interactive` on hover. Reserve `--shadow-lg` exclusively for floating layers (Modals, Dropdowns, Toasts, Drawers).

### 4.4 Lucide Icon Sizing
| Context | Class | Stroke |
|---|---|---|
| Inline metadata / badges | `w-3.5 h-3.5` | `2` |
| Buttons, inputs, desktop nav | `w-4 h-4` | `2` |
| Mobile bottom nav, modal close, theme toggle, categories | `w-5 h-5` | `2` (`2.3` active tab) |
| Feature/Empty/Error icon wells (`w-12 h-12`–`w-14 h-14`) | `w-6 h-6`–`w-7 h-7` | `1.75` |

All decorative icons MUST include `aria-hidden="true"`.

---

## 5. Reusable Component Inventory (All 18 Primitives)

| # | Primitive | Location | Key Specs & Accessibility |
|---|---|---|---|
| 1 | **`Button`** | `ui/Button.tsx` | Variants: `primary` (`--accent-primary`), `brand` (`--brand-action`), `secondary` (`--bg-subtle`), `outline`, `ghost`, `danger`, `danger-outline`. Sizes: `sm`, `md` (`h-10`), `lg` (`h-12`), `icon` (`min 40px` mobile hit target). Built-in `loading` spinner + `aria-busy`. |
| 2 | **`Input`** | `ui/FormField.tsx` | `h-11 rounded-xl border-[var(--border-strong)] bg-[var(--bg-surface)]`, explicit `<label>`, `helperText`, inline `error` (`role="alert"`), optional left/right icon (incl. password toggle). |
| 3 | **`Select`** | `ui/FormField.tsx` | Matches `Input` geometry, custom `ChevronDown` right icon, inherits theme `color-scheme`. |
| 4 | **`Textarea`** | `ui/FormField.tsx` | `min-h-[112px] py-3 rounded-xl`, optional live character counter (`tabular-nums`). |
| 5 | **`SearchField`** | `ui/SearchField.tsx` | `hero` (pill with optional university quick-select) and `toolbar` variants; parent `focus-within:ring-2 focus-within:ring-[var(--focus-ring)]`, clear (`X`) button, `sr-only` label. |
| 6 | **`ListingCard`** | `features/listings/ListingCard.tsx` | `<article className="relative um-card um-card-hover">` (NO nested button-in-link); `Link` stretched via `after:inset-0`; heart button sibling `z-10` with `>=40px` tap area; badge stack with `right-12` clearance; `aspect-[4/3]` inset media with `loading="lazy" decoding="async"`; `React.memo`. |
| 7 | **`Navigation`** | `layout/{Header,MobileBottomNav}.tsx` | Desktop `h-16` sticky header (`bg-[var(--bg-glass)]`, hairline border, `ThemeToggle`, `AZ/EN`, `Sell`, Profile/Login, Skip-to-Content link). Mobile 5-tab fixed bottom nav (`Home`, `Search`, `Sell`, `Messages` + badge, `Profile`) with `aria-current="page"` and `safe-area-inset-bottom`. |
| 8 | **`Dropdown`** | `ui/Dropdown.tsx` | `bg-[var(--bg-elevated)] shadow-[var(--shadow-lg)] rounded-2xl p-1.5`; `aria-expanded`, `aria-haspopup="menu"`, `Escape` closes & restores focus, arrow-key nav. |
| 9 | **`Modal` & `ConfirmDialog`** | `ui/{Modal,ConfirmDialog}.tsx` | `useId()` title link, `role="dialog" aria-modal="true"`, **focus trap**, auto-focus first interactive element, restore focus on close, `Escape` close. `ConfirmDialog` replaces all `window.confirm()` calls and unconfirmed Admin deletes. |
| 10 | **`Toast`** | `ui/Toast.tsx` + `ToastContext.tsx` | Top-right desktop / bottom-center mobile (above bottom nav); max 3 stacked; 4s auto-dismiss (pause on hover); `role="status"` (`assertive` for errors). |
| 11 | **`Badge`** | `ui/Badge.tsx` | `sale`, `rent`, `demo`, `reserved`, `verified`, `success`, `danger`, `neutral`, `counter` (`tabular-nums`). |
| 12 | **`Tabs` & `SegmentedControl`** | `ui/Tabs.tsx` | `segmented` (rounded-xl track with elevated active pill) and `underline` (scrollable border-b active bar). Full `role="tablist"`, `role="tab"`, `aria-selected`, `role="tabpanel"`. |
| 13 | **`Breadcrumbs`** | `ui/Breadcrumbs.tsx` | `<nav aria-label="Breadcrumb">` with `ChevronRight` separators and `aria-current="page"` on final item. |
| 14 | **`Pagination`** | `ui/Pagination.tsx` | `Load More` button (with remaining count) for `ListingsPage` + numbered variant for Admin tables. |
| 15 | **`Skeleton` / `LoadingGrid` / `PageLoader`** | `ui/StateViews.tsx` | Uses `bg-[var(--bg-subtle)]` pulse (never harsh white flash in Dark Mode); `aria-busy="true"` and `role="status"`. |
| 16 | **`EmptyState`** | `ui/StateViews.tsx` | Clean `.um-card`, semantic icon well, heading level prop (`as="h2" | "h3"`), description, optional CTA. |
| 17 | **`ErrorState`** | `ui/StateViews.tsx` | `role="alert"`, `--status-danger-bg` icon well, clear message, retry `Button (brand)`. |
| 18 | **`Alert` / `Avatar`** | `ui/{Alert,Avatar}.tsx` | `Alert` (`info | success | warning | danger`) with `role="status" | "alert"`. `Avatar` (`sm | md | lg | xl`) with image/initial fallback and optional persistent touch-friendly upload badge. |

---

## 6. Key Page Surface Adaptations (Light & Dark Mode)

- **Home Hero (`HomePage.tsx`):** Clean elevated surface (`bg-[var(--bg-surface)] border-b border-[var(--border-default)]`) — **no heavy 3-stop gradient, no `blur-3xl` blobs, no duplicate `<Logo />`**. Contains subtle `Verified students only` badge, crisp `Poppins 700` headline, command-style search bar with university selector, and minimal category links.
- **How It Works:** 3-column horizontal grid with hairline dividers and subtle icons (no oversized watermark numbers or rainbow icon boxes).
- **Bottom CTA Banner:** Clean high-contrast brand card (`#0D2765` in Light / `#132248` with `--border-strong` in Dark) with one crisp primary action button.
- **Listing Detail (`ListingDetailPage.tsx`):** Breadcrumbs → Gallery with prev/next arrows, `1/5` counter & click-to-zoom lightbox → Mobile-first ordering (Price, Title, Seller & CTA immediately below gallery before Description) → Clean spec grid including `Category`.
- **Logo (`Logo.tsx`):** Renders optimized `public/logo.png` (from root `UniMarket_Logo.png`, zero 404 requests). Wordmark: `Uni` (`--text-primary`) + `Market` (`--brand-logo-accent`).
