# Accessibility Audit & Compliance

## Standards & Measures

- **Automated WCAG 2.1 AA Scan (`@axe-core/playwright`):**
  - Ran `node tests/e2e/axe_audit.mjs` across `16` public and dashboard routes (`/en`, `/en/methodology`, `/en/status`, `/en/engineering`, `/en/air/new-delhi`, `/en/dashboard`, `air-quality`, `daily-plan`, `exposure-advisor`, `indoor-air`, `commute`, `alerts`, `assistant`, `learn`, plus Dark Mode `/` and `/dashboard`).
  - Result: **0 critical/serious/minor violations** (`violations: []` across all `16` routes), `0` console/HTTP/page errors, and `<a href="#main-content">Skip to content</a>` confirmed on every dashboard screen.
  - Explicit form `htmlFor`/`id` bindings added across Exposure Advisor, Indoor Air Coach, Smart Commute, and Alerts preference controls.
- **Color Contrast (WCAG 2.1 AA):**
  - Soft Paper Light theme uses `--bg-page: #E9E6DF`, `--bg-surface: #F3F1EC`, `--bg-raised: #F8F6F1`, `--text-primary: #1B1F23`, `--text-secondary: #545C66`, `--text-muted: #58606B`, primary accent `--accent: #1F5F8B` paired with `--on-accent: #F8F6F1`, and `--alert: #962D27`.
  - Dark Graphite theme uses `--bg-page: #0E1114`, `--bg-surface: #151A1F`, `--text-primary: #ECEFF1`, `--accent: #6FA8D6`, `--on-accent: #0B1620`, and `--alert: #EE7A74`.
  - Measured across **288** DOM samples in `docs/redesign/pass4/qa_results.json`: Light palette (`68` checked, min `4.90:1`, `0` fail), Dark palette (`68` checked, min `5.14:1`, `0` fail), Light dashboard (`76` checked, min `4.90:1`, `0` fail), Dark dashboard (`76` checked, min `4.90:1`, `0` fail).
- **Keyboard, Landmarks & Focus:**
  - Dashboard shell includes a keyboard skip-to-content link targeting `#main-content`, `aria-current="page"` on active navigation items, `aria-expanded` on navigation toggles, hover/focus-visible tooltips on collapsed icon links, `Cmd/Ctrl + K` command palette, and `?` shortcuts modal.
- **No Color-Only Risk Communication:** Every AQI category badge, pollutant tile, exposure matrix cell, and 24-hour exposure strip cell pairs color with explicit category text, risk tiers, and units.
- **Motion & Canvas Fallbacks:** `prefers-reduced-motion` and explicit Reduce Motion toggle disable particle animation, autoplay video, and 3D continuous rotation; Three.js scenes provide SVG/text equivalents (`WebGLSceneWrapper.tsx`).
- **Multilingual & RTL:** 11 production languages including right-to-left (`dir="rtl"`) Urdu, `ltr-num` numeral classes on chemical/numeric metrics, and script-specific Noto typography.
