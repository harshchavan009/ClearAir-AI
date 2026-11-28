# ClearAir AI Frontend UI/UX Audit (Before Redesign)

**Audit Date:** November 28, 2026  
**Audited Build:** Production build running locally at `http://127.0.0.1:3000` paired with FastAPI backend on `http://127.0.0.1:8001`.  
**Screenshots Captured:** 46 before-redesign screenshots across all 23 routes (`1440x900` desktop and `390x844` mobile) stored in `docs/redesign/before/`, plus automated DOM audit metrics in `docs/redesign/before/audit-metrics.json`.

---

## 1. Visual and Layout Problems Observed

1. **Flat Surface Hierarchy (Zero Elevation Separation):**
   - Across `dash-overview-1440.png`, `dash-air-quality-1440.png`, `dash-indoor-air-1440.png`, and `home-1440.png`, every card uses identical `#FFFFFF` fill, `1px solid #E5EBE6` border, and `0 1px 2px` shadow. There is no perceptual distinction between primary instruments, secondary metrics, and contextual panels.
2. **Hero Lacks Environmental Atmosphere and Imagery:**
   - The `/` landing hero presents left text and a single static-feeling card on plain white (`#FFFFFF`). There is no real city-haze video/photography backdrop and no data-driven 3D particle motion responding to wind speed, wind direction, and PM2.5 concentration.
3. **Short Columns and Blank Wide-Screen Space:**
   - `dash-settings-1440.png` restricts content to `max-w-4xl` (`896px`) inside a `1200px` main canvas, leaving ~300px of empty canvas on the right.
   - `dash-exposure-1440.png`, `dash-daily-plan-1440.png`, `dash-assistant-1440.png`, `dash-commute-1440.png`, and `dash-impact-1440.png` display sparse plain-text empty states spanning huge vertical voids before user interaction.
4. **Repeated Three-Card SaaS Grids:**
   - `dash-sustainable-1440.png` and `dash-community-1440.png` render three identical rounded rectangular cards in a row with uniform height, badge placement, and full-width dark green CTA buttons.
   - `dash-community-1440.png` reads `"0 / 500"` across all three cards with no visual structure, featured campaign treatment, or progress breakdown.
5. **Thin Unannotated Charts and Basic AQI Readout:**
   - `dash-overview-1440.png` and `dash-air-quality-1440.png` show two thin Recharts lines without AQI category band shading, peak callouts, crosshair guides, or outdoor-window highlights.
   - The AQI indicator (`346 Very Poor`) uses a plain thin horizontal bar rather than a precision radial atmospheric instrument.
6. **2D Map Only:**
   - `/dashboard/air-quality` uses Leaflet 2D circle markers rather than a tilted MapLibre GL 3D station column view with height encoding measured concentration.

---

## 2. Copy, Labeling, and Consistency Bugs Found

1. **Raw Internal Enum Strings Shown in UI (`audit-metrics.json` & screenshots):**
   - `dash-settings-1440.png`: Work Routine renders `"standard_day"` and School Schedule renders `"none"` inside free-text `<input>` fields instead of proper human-labeled `<select>` controls.
   - `dash-alerts-1440.png`: Badge renders raw `"demo_fixture"` on every alert item.
   - `dash-air-quality-1440.png` (`station` / provenance): Raw `"modeled_forecast"` and `"demo_fixture"` tokens appear in labels.
   - `dash-sustainable-1440.png`: Raw lowercase tier tokens (`"affordable"`, `"free"`) and `dash-community-1440.png` (`"active"`).
   - `dash-assistant-1440.png`: Subheader shows raw `"Standard: CPCB_INDIA"`.
2. **Duplicate CPCB Cards & Incorrect "Official" Label in Demo Mode (`dash-air-quality-1440.png`):**
   - Air Quality displays two identical `346 Very Poor` cards side by side (`Official CPCB India NAQI (Station 24h)` and `CPCB India NAQI (Official)`).
   - Demo mode fixtures must NOT be labeled `"Official"`; they must read `"Demo fixture, CPCB scale"`.
3. **Inconsistent Labeling Vocabulary Across Pages:**
   - Landing page hero says `"CPCB Scale Equivalent"`, Overview says `"CPCB Scale"`, and Air Quality says `"Official CPCB India NAQI"`. Every view must share one unified provenance taxonomy: `Measured`, `Model estimate`, `User entered`, or `Demo fixture`.
4. **Timestamp Mismatch Between Demo Header and Demo Alerts (`dash-alerts-1440.png` vs `dash-overview-1440.png`):**
   - Overview freshness header displays `Updated 56m ago (28 Nov 2026, 9:30 pm)` while Alert cards display `Observed: 28 Nov 2026, 4:00 pm` (an unaligned UTC/local display discrepancy and stale threshold timestamp). All timestamps must derive from one synchronized UTC source formatted consistently in local time.
5. **Demo Banner Button Contrast (`dash-overview-1440.png` & dark mode risk):**
   - In light mode the button is readable, but in dark mode (`dark:bg-[#1C2824]`) alongside dark brown/amber text (`dark:text-[#F5C56B]`) or inherited color styles, contrast is inconsistent and looks like a raw alert box rather than a calm status bar. Must enforce WCAG AA contrast in both themes.
