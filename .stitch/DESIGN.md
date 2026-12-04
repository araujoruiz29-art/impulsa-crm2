---
name: Impulsa CRM
colors:
  surface: '#f7f8fc'
  surface-dim: '#eef1fa'
  surface-bright: '#ffffff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f8fafc'
  surface-container: '#f1f5f9'
  surface-container-high: '#e2e8f0'
  surface-container-highest: '#cbd5e1'
  on-surface: '#111827'
  on-surface-variant: '#475569'
  inverse-surface: '#140a33'
  inverse-on-surface: '#f8fafc'
  outline: '#94a3b8'
  outline-variant: '#e2e8f0'
  surface-tint: '#22115d'
  primary: '#22115d'
  on-primary: '#ffffff'
  primary-container: '#f1eefb'
  on-primary-container: '#140a33'
  inverse-primary: '#c4b5fd'
  secondary: '#1254ff'
  on-secondary: '#ffffff'
  secondary-container: '#eff6ff'
  on-secondary-container: '#1e3a8a'
  tertiary: '#0070c0'
  on-tertiary: '#ffffff'
  tertiary-container: '#e0f2fe'
  on-tertiary-container: '#0c4a6e'
  accent-gold: '#c8b595'
  stay-surface: '#0f172a'
  stay-on-surface: '#f8fafc'
  success: '#059669'
  on-success: '#ffffff'
  success-container: '#ecfdf5'
  warning: '#d97706'
  on-warning: '#ffffff'
  warning-container: '#fffbeb'
  error: '#dc2626'
  on-error: '#ffffff'
  error-container: '#fef2f2'
  background: '#f7f8fc'
  on-background: '#111827'
  surface-variant: '#f1f5f9'
typography:
  display-lg:
    fontFamily: Plus Jakarta Sans
    fontSize: 32px
    fontWeight: '800'
    lineHeight: 38px
    letterSpacing: -0.025em
  headline-md:
    fontFamily: Plus Jakarta Sans
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
    letterSpacing: -0.015em
  title-sm:
    fontFamily: Plus Jakarta Sans
    fontSize: 16px
    fontWeight: '700'
    lineHeight: 22px
    letterSpacing: -0.01em
  body-base:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 21px
    letterSpacing: '0'
  body-bold:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '600'
    lineHeight: 21px
    letterSpacing: '0'
  label-caps:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 16px
    letterSpacing: 0.08em
  stat-lg:
    fontFamily: JetBrains Mono
    fontSize: 26px
    fontWeight: '700'
    lineHeight: 32px
    letterSpacing: -0.02em
rounded:
  sm: 0.5rem
  DEFAULT: 0.75rem
  md: 1rem
  lg: 1.25rem
  xl: 1.5rem
  full: 9999px
spacing:
  unit: 4px
  xs: 4px
  sm: 8px
  md: 16px
  lg: 24px
  xl: 32px
  gutter: 16px
  margin-mobile: 16px
  margin-desktop: 24px
---

# Design System: Impulsa CRM

## 1. Visual Theme & Atmosphere

Impulsa CRM pairs **operational clarity** with **executive confidence**. The primary SaaS workspace sits on a cool, barely-tinted alabaster canvas (`#F7F8FC`) framed by crisp white cards, hairline slate borders, and deep royal-indigo brand anchors (`#22115D`). The density is calibrated for commercial teams working across WhatsApp, email, Kanban pipelines, and electronic invoicing: compact enough to scan dozens of leads and proformas without scrolling fatigue, yet structured with generous rounded containers (`16px`–`24px`) and unmistakable visual hierarchy so every action feels deliberate.

The platform also supports two purposeful dark-surface modes that share the same geometric grammar: the **SaaS Platform Console** (`#140A33` Midnight Indigo header with warm amber badges for zero-access platform governance) and **StaySuite Hospitality Mode** (`#0F172A` Obsidian Slate with `#C8B595` Champagne Gold accents and emerald live indicators for 24/7 hotel direct-booking operations).

## 2. Color Palette & Roles

### Primary Foundation
- **Alabaster Cloud (`#F7F8FC`)** — Primary application canvas; reduces eye strain compared to stark pure white while keeping white cards clearly separated.
- **Pure Paper (`#FFFFFF`)** — Elevated card containers, modals, sidebar shell, and form surfaces.
- **Mist Slate (`#F1F5F9` / `#F8FAFC`)** — Secondary fills, segmented tab wells, input backgrounds, and subtle table hover states.
- **Hairline Silver (`#E2E8F0`)** — Default `1px` card, divider, and input borders.
- **Obsidian Slate (`#0F172A`)** — StaySuite dark-mode navigation shell and high-contrast softphone call overlay.
- **Midnight Indigo (`#140A33`)** — Superadmin / Platform Admin console header and deep brand anchor.

### Accent & Interactive
- **Royal Impulsa Indigo (`#22115D`)** — Primary brand color, primary CTAs (`.btn-brand`), active navigation pills, and brand wordmark.
- **Soft Lavender Tint (`#F1EEFB`)** — Subtle brand highlight background for selected states, callouts, and brand badges.
- **Electric Cobalt (`#1254FF`)** — Secondary interactive accent, focus highlights, and data visualizations.
- **Cerulean Action (`#0070C0`)** — Proforma PDF accents, public booking/storefront primary buttons, and active sync indicators.
- **Champagne Gold (`#C8B595`)** — StaySuite hospitality accent for "0% Comisión OTA" highlights and luxury tier badges.

### Typography & Text Hierarchy
- **Ink Charcoal (`#111827`)** — Primary body copy, table cell values, and KPI figures.
- **Slate Graphite (`#475569`)** — Secondary descriptions, form labels, and metadata subtitles.
- **Muted Pewter (`#94A3B8`)** — Placeholders, timestamps, section headers, and inactive icons.

### Functional States
- **Emerald Verified (`#059669` on `#ECFDF5`)** — Won deals, connected WhatsApp/AI channels, active workspaces, and live 24/7 status dots.
- **Amber Caution (`#D97706` on `#FFFBEB`)** — Pending approvals, trial expiration notices, SLA warnings, and SaaS Console badges.
- **Crimson Alert (`#DC2626` on `#FEF2F2`)** — Overdue SLA tickets, failed webhook/fiscal submissions, suspended accounts, and destructive actions.

## 3. Typography Rules

Impulsa CRM uses a three-font system loaded via `next/font/google` (self-hosted at build time for zero layout shift and strict CSP compliance):

- **Display & Headings — `Plus Jakarta Sans` (`--font-display`)**: Geometric humanist sans-serif with crisp terminals and confident proportions, used for page titles, KPI headers, modal headings, and brand lockups.
- **UI & Body — `Inter` (`--font-sans`)**: High x-height sans-serif optimized for dense tables, chat threads, navigation items, and multi-field CRM forms.
- **Monospace & Data — `JetBrains Mono` (`--font-mono`)**: Used with `tabular-nums` for proforma numbers, Hacienda 4.4 fiscal keys (50-digit claves), currency totals, and API tokens.

### Hierarchy & Weights
- **Page Title (`H1`)**: `24px–32px`, weight `700–800`, tight tracking (`-0.02em`), `Plus Jakarta Sans`.
- **Section / Card Title (`H2`/`H3`)**: `16px–20px`, weight `700`, tracking `-0.01em`, `Plus Jakarta Sans`.
- **Body & Table Copy**: `13px–14px`, weight `400–500`, `line-height: 1.5`, `Inter`.
- **Sidebar Group Labels & Badges**: `10px–11px`, weight `700`, uppercase, wide tracking (`0.06em–0.08em`).
- **Financial & KPI Figures**: `22px–28px`, weight `700–800`, `font-variant-numeric: tabular-nums`.

### Spacing Principles
- Strict `4px` base grid (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`).
- Dense operational tables use `12px` vertical cell padding; executive cards use `20px–24px` internal padding (`p-5` / `p-6`).

## 4. Component Stylings

### Buttons
- **Primary Brand CTA (`.btn-brand`)**: `#22115D` fill, `#FFFFFF` text, `rounded-xl` (`12px`), `font-semibold`, subtle brightness lift on hover (`brightness(1.12)`).
- **Secondary / Outline**: `#FFFFFF` or `#F8FAFC` background, `1px solid #E2E8F0` border, `#111827` text, `rounded-xl`, `hover:bg-slate-50`.
- **Segmented Tabs**: `bg-slate-100 p-1 rounded-2xl` wrapper with active pill `bg-white text-[#22115D] shadow-xs rounded-xl`.

### Cards & Containers
- **Standard Card**: `bg-white rounded-2xl border border-slate-200/80 shadow-xs` with `20px–24px` padding.
- **Auth / Focus Surface**: `rounded-3xl border border-slate-200/90 shadow-xl p-8`.
- **Print-Safe Surfaces**: `@media print` strips sidebars/headers and forces pure `#FFFFFF` background with `#0F172A` ink and `break-inside: avoid` for proformas.

### Navigation
- **Left Sidebar (`256px` / `w-64`)**: Fixed drawer on mobile (`lg:static`), brand lockup at top, global search input, grouped uppercase section headers (`TU ESPACIO`, `CATÁLOGO Y PROFORMAS`, `IA Y AUTOMATIZACIÓN`), and unread badge counters.
- **Top Utility Bar**: Workspace Switcher dropdown with tenant logo/color dot and contact count, sound alert toggle, quick-create actions, and session controls.

### Inputs & Forms
- **Text / Select Inputs**: `rounded-xl`, `bg-slate-50` or `bg-white`, `border-slate-200`, clear `12px` bold labels above every field, and soft focus rings (`focus:ring-2 focus:ring-indigo-900/15`).

### Domain-Specific Components
- **Ember AI Assistant**: Floating bottom-right pill (`rounded-full`, high-contrast gradient, expands smoothly on hover) opening a contextual AI guidance panel.
- **WhatsApp Softphone Overlay**: High-contrast `bg-slate-950 text-white rounded-3xl border-2 border-emerald-400` floating card for active voice calls and AI call summarization.

## 5. Layout Principles

### Grid & Structure
- **App Shell**: Persistent `256px` left sidebar + fluid main content area (`max-w-7xl` / `max-w-6xl` for focused admin/config views).
- **KPI Rows**: Responsive CSS Grid (`grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4`).
- **Split Workspaces (Inbox / Kanban)**: Full-viewport flex columns with independent subtle custom scrollbars (`7px` rounded slate thumbs).

### Whitespace & Responsive Behavior
- **Mobile-First Breakpoints**: `sm (640px)`, `md (768px)`, `lg (1024px)` (sidebar docks permanently at `lg`), `xl (1280px)`.
- **Motion Accessibility**: Honors `prefers-reduced-motion: reduce` by disabling decorative pulse/bounce animations and slowing persistent spinners rather than snapping durations to `0.01ms`.

## 6. Design System Notes for Stitch Generation

### Language to Use
Describe screens as *"a crisp, executive multi-tenant SaaS CRM on a cool alabaster canvas (`#F7F8FC`) with white `rounded-2xl` cards, hairline `#E2E8F0` borders, Royal Indigo (`#22115D`) primary actions, Plus Jakarta Sans display titles, Inter UI copy, and tabular monospace KPI metrics."*

### Color References
- Canvas: Alabaster Cloud `#F7F8FC`
- Cards: Pure Paper `#FFFFFF` with Hairline Silver `#E2E8F0` border
- Primary CTA & Active Nav: Royal Impulsa Indigo `#22115D` (soft tint `#F1EEFB`)
- Secondary Action: Electric Cobalt `#1254FF` / Cerulean `#0070C0`
- Hospitality Dark Mode: Obsidian Slate `#0F172A` with Champagne Gold `#C8B595`
- Status: Emerald `#059669`, Amber `#D97706`, Crimson `#DC2626`

### Component Prompts
- **Executive Dashboard**: *"Design a responsive CRM dashboard with a 256px white left sidebar, Royal Indigo (`#22115D`) active item, top workspace switcher, a 4-column row of white `rounded-2xl` KPI cards with tabular JetBrains Mono figures and emerald trend pills, and a 2-column bottom grid showing recent proformas and unread WhatsApp conversations."*
- **StaySuite Hospitality View**: *"Design a dark-mode hotel direct-booking view using Obsidian Slate (`#0F172A`) surfaces, Champagne Gold (`#C8B595`) badges for 0% OTA commission savings, emerald live-assistant indicators, and crisp room cards with 16:9 photography."*

### Incremental Iteration
Keep Royal Indigo `#22115D` reserved for primary actions and brand anchors so status badges (Emerald, Amber, Crimson) retain immediate visual salience across dense tables and Kanban boards.
