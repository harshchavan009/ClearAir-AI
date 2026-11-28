# ClearAir AI Design Research & Reference Study

**Date:** November 28, 2026  
**Inspection Method:** Automated headless Chromium (Playwright v1.59) at desktop (`1440x900`, top and mid-scroll) and mobile (`390x844`) viewports.  
*(Note: The Antigravity host `chrome_devtools` MCP connection reported `DevToolsActivePort` missing because Chrome remote debugging was not active on the host, so the inspection was executed cleanly in Playwright headless Chromium and visually verified via captured PNG screenshots in `docs/screenshots/reference/`.)*

---

## 1. Site-by-Site Observations

### A. Stripe (`https://stripe.com/`) - Public Marketing Storytelling
- **Screenshots:** `docs/screenshots/reference/stripe-desktop.png`, `docs/screenshots/reference/stripe-desktop-mid.png`, `docs/screenshots/reference/stripe-mobile.png`
- **Type scale & weights:** `sohne-var`, hero H1 `48px` (`300` weight, `55.2px` line-height, `-0.96px` tracking on desktop; `34px`, `35.02px` line-height on mobile), section H2 `32px` (`-0.64px` tracking), body `16px`.
- **Spacing & grid:** Full-bleed architectural vertical hairline grid dividing the white canvas into clean asymmetric bento columns (e.g., 2-column 60/40 product demonstrations mid-page).
- **Hierarchy & buttons:** Live numeric ticker datum above the hero headline, crisp rectangular CTA buttons (`4px` radius, `40px` and `48px` height), zero pill shapes.
- **Takeaway for ClearAir AI:** Adopt the subtle structural grid framing, tight display tracking, rectangular `6px` to `8px` button radii, and mid-page asymmetrical bento demonstrations showing real product UI. **Reject:** Stripe's vibrant diagonal color wash/gradient behind hero typography and enterprise payment logos.

### B. Linear (`https://linear.app/`) - Authenticated Workspace Discipline
- **Screenshots:** `docs/screenshots/reference/linear-desktop.png`, `docs/screenshots/reference/linear-mobile.png`
- **Type scale & weights:** `Inter Variable`, desktop H1 `64px` (`510` weight, `64px` line-height, `-1.41px` tracking; `38px` on mobile), H2 `48px` (`-1.06px` tracking), body `16px / 24px`.
- **Navigation & app shell:** Fixed minimalist top bar (`73px`) on marketing, and inside the product showcase a tightly structured 3-pane workspace: narrow left sidebar (`Pulse`, `Inbox`, `My issues`, `Workspace` groups), central focused workspace canvas with hairline `1px` borders, and right-hand metadata/properties inspector.
- **Motion:** Subtle, restrained transitions (`84` active subtle motion elements observed without layout thrashing).
- **Takeaway for ClearAir AI:** Transpose Linear's compact workspace density, collapsible group sidebar, command-palette search, and right-side metadata inspector into ClearAir AI's light-first Warm White (`#F7F8F5`) and Forest Green (`#173D32`) palette. **Reject:** Linear's default dark surface and marketing pill buttons.

### C. IQAir (`https://www.iqair.com/`) - Environmental Data Presentation
- **Screenshots:** `docs/screenshots/reference/iqair-desktop.png`, `docs/screenshots/reference/iqair-desktop-mid.png`, `docs/screenshots/reference/iqair-mobile.png`
- **Type scale & weights:** `Inter Variable` headings (`20px` bold `-0.6px` tracking for city AQI block headers) over system sans body (`16px / 24px`).
- **Data hierarchy:** Immediate location search bar (`40px` height, `4px` radius) paired directly beside a color-coded regional map showing numeric AQI markers (`140`), and an adjacent indoor-vs-outdoor sensor comparison graphic mid-page.
- **Takeaway for ClearAir AI:** Pair city search directly with station map context and side-by-side indoor/outdoor comparisons. **Reject:** IQAir's promotional sale banner, store icons, heavy cookie modal, and `60px` rounded CTA pills.

### D. Plume Labs (`https://plumelabs.com/air/`) - Personalization & Daily Guidance
- **Screenshots:** `docs/screenshots/reference/plumelabs-desktop.png`, `docs/screenshots/reference/plumelabs-desktop-mid.png`, `docs/screenshots/reference/plumelabs-mobile.png`
- **Type scale & weights:** `Gilroy`, H1 `50px` (`700` weight, `55.5px` line-height on desktop; `46.4px` on mobile).
- **Chart & card patterns:** Compact city card pairing an AQI index ring + plain-English risk level + local timestamp with a slim 24-hour vertical bar sparkline (`4 AM`, `8 AM`, `12 PM`, `4 PM`, `8 PM`), 4-day forecast dots, and a contextual category action card (`Cycling: Now's a great time...`) overlaid on real urban photography.
- **Takeaway for ClearAir AI:** Adopt the timestamped hourly bar strip and activity-specific guidance cards paired with real city conditions. **Reject:** Plume Labs' oversized floating chat bubbles, `60px` pill CTAs, and marketing star-review carousel.

### E. PurpleAir (`https://www.purpleair.com/`) - Community Sensor Network
- **Screenshots:** `docs/screenshots/reference/purpleair-desktop.png`, `docs/screenshots/reference/purpleair-mobile.png`
- **Type scale & weights:** System UI, H1 `48px` bold (`36px` mobile), H2 `36px` bold (`28px` mobile).
- **Layout:** Landscape atmospheric banner with dual `8px` radius rectangular buttons (`Explore the Map` and `Shop Sensors`) followed by clean 4-column metric strip (`1160px` container).
- **Takeaway for ClearAir AI:** Use `8px` button radii and direct map entry points for community/station views. **Reject:** PurpleAir's purple header gradient and marketing network counters without live source tables.

### F. AirNow (`https://www.airnow.gov/`) - Public Health & Accessibility
- **Screenshots:** `docs/screenshots/reference/airnow-desktop.png`, `docs/screenshots/reference/airnow-mobile.png`
- **Type scale & weights:** `DroidSansFont`, compact `14px / 20px` body, `30px` location status header, high-contrast nav (`79px` desktop, `51px` mobile).
- **Functional patterns:** Centered location input with explicit geolocation icon button (`32px` to `44px` target), persistent `AQI Legend` drawer tab on viewport edge, explicit `"No Location Selected"` empty state, and clear agency attribution (`EPA and PARTNERS`).
- **Takeaway for ClearAir AI:** Always provide manual search alongside optional explicit geolocation, accessible category legends with text labels (never color alone), and honest empty states when no location or station covers an area.

### G. Vercel (`https://vercel.com/`) - Technical Minimalist Aesthetic
- **Screenshots:** `docs/screenshots/reference/vercel-desktop.png`, `docs/screenshots/reference/vercel-desktop-mid.png`, `docs/screenshots/reference/vercel-mobile.png`
- **Type scale & weights:** Self-hosted `GeistSans`, desktop H1 `64px` (`400` weight, `64px` line-height, `-3.84px` tight tracking; `48px` on mobile), H2 `56px` (`450` weight), body `16px / 24px` on `#FAFAFA` surface (`#171717` text).
- **Controls:** Crisp sticky `64px` header (`1px` subtle bottom divider), rectangular `6px` radius navigation buttons (`32px` height), and clean `8px` radius full-width interactive panels (`40px` height).
- **Takeaway for ClearAir AI:** Adopt `Geist` typography, neutral hairline borders, `6px` to `8px` rectangular button geometry, and calm light-neutral surfaces (`#F7F8F5` / `#FFFFFF`) that convey scientific engineering credibility. **Reject:** Vercel's mobile pill-radius hero CTAs.

---

## 2. Derived ClearAir AI Design System Decisions

1. **Theme & Surfaces (Light-First):** Warm White page canvas (`#F7F8F5`), pure White elevated surfaces (`#FFFFFF`), Soft Sage accents (`#DCE9E1`), Primary Forest Green (`#173D32`), Secondary Teal (`#2F7465`), Primary Text (`#17231F`), Secondary Text (`#69766F`), and `1px` Neutral Borders (`#E5EBE6`). Optional Dark Mode tokens stored cleanly under `.dark`.
2. **Typography:** Self-hosted `Geist` (`next/font/google` `Geist` and `Geist_Mono`) with `tabular-nums` enforced on every AQI number, pollutant concentration, timestamp countdown, and CO2e readout.
3. **Geometry & Buttons:** Card radius `12px` to `14px`; button radius strictly `6px` to `8px` (zero pills anywhere, including mobile). Minimum touch target `44px` on mobile controls.
4. **Data Integrity & Accessibility:** Every AQI indicator displays its methodology label (`CPCB India NAQI` vs `US EPA AQI` vs `Modeled Forecast`), textual status category, measurement/forecast timestamp, freshness indicator, and provider attribution.
5. **Layout Rhythm:** Asymmetric marketing sections on an 8-point grid (`max-w-[1200px]` public container with hairline dividers, zero repeated 3-card templates), and a Linear-inspired 3-zone authenticated shell (collapsible `240px` sidebar, `56px` utility topbar with location selector + `Cmd+K` search + live notifications, and structured workspace grid).
