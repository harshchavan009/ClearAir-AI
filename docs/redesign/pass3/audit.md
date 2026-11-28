# ClearAir AI: Pass 3 Pre-Upgrade Browser Audit

**Date:** 2026-11-28  
**Screenshots:** Saved in `docs/redesign/pass3/before/`.

## Observed Gaps & Defects

1. **Background & Visual Depth:**
   - Landing page hero displays a small `h-28` video card tucked at the bottom-left rather than a full-bleed multi-layer atmospheric background.
   - Dashboard workspace and auth pages sit on a static gradient wash (`atmosphere-backdrop`) without environmental footage or subtle depth behind cards.
   - `ParticleAtmosphere3D` is confined to a `190px` card displaying ~180 flat points instead of acting as a volumetric multi-depth 3D atmospheric field responding to wind direction, wind speed, and PM2.5 density.

2. **Hero Chrome & Density:**
   - The landing right column stacks `FreshnessBanner`, `RadialAqiInstrument`, and `ParticleAtmosphere3D` separately, while the left column carries the separate video card and chrome. Consolidating into one full-bleed backdrop + calm single instrument panel + concise data-source line reduces vertical clutter.

3. **Imagery Relevance & Captions:**
   - `indoor-living` (modern dining space) and `indoor-bedroom` (living room overlooking a lake and outdoor spa) do not depict air purifiers or clean-air interventions.
   - Hero stock clip `city-fog-loop.mp4` shows San Francisco coastal night fog (`mountairyfilms`); captions and metadata must truthfully identify its origin (`Evening coastal fog stock loop`) and avoid mixing regional context claims.
   - `tree-lined-street` shows a UK countryside footpath; replace with Indian urban green avenue / transit imagery when licensed sources are available.

4. **Default Live Experience & Onboarding:**
   - Public `/` loads Live Open-Meteo data, yet `"Try Interactive Demo"` funnels visitors directly into `ClearAir Demo Family` and displays a prominent yellow `"DEMO MODE ACTIVE"` banner across every dashboard screen.
   - Live Mode must be the default entry state everywhere (for visitors, new accounts, and unauthenticated API reads), with a compact single-line status chip (`Live: Open-Meteo model estimate, updated X min ago`) and an optional `"Try Interactive Demo"` link kept isolated.
   - Workspace setup uses a collapsible top banner instead of a 3-step optional onboarding wizard (`Location`, `Household Basics`, `Notification Preferences`).

5. **Underused / Empty Pages & Copy Bugs:**
   - `/dashboard`: Routine progress renders `0/0` before a plan is created.
   - `/dashboard/daily-plan`: Shows an empty state waiting for `"Generate Updated Plan"` on first load rather than auto-generating smoothly with a skeleton.
   - `/dashboard/indoor-air`: `RoomVolume3D` displays `0.0 ACH` when no HEPA purifier is checked without explaining `"No purifier recorded"`.
   - `/dashboard/impact`: `ImpactMode3D` shows hardcoded illustrative numbers (`9.4 kg`, `5.8 kg`, `3.2 kg`, `4.5 kg`) when logged records are empty; empty state should display ghosted zero-figure bars/placeholders with a prompt to log real actions.
   - `/dashboard/exposure-advisor`, `/dashboard/commute`, and `/dashboard/assistant` show static prose boxes or open blank space prior to interaction.

6. **Missing Premium & Production Capabilities:**
   - Missing Multi-location family board (Home/School/Office + commute exposure strip), Compare Cities (up to 4 locations), Best-window planner with `.ics` export, Provider discrepancy view (station vs model gap explanation), Shareable daily clean-air card (no PII), Printable HEPA CADR report, Stored 7-day / 30-day real DB history analytics, Assistant thread search + optional Web Speech API mic input, Background selector (`Video | Still | Off`), Keyboard shortcuts modal, Accessibility toolbar (`Reduce Motion`, `High Contrast`, `Larger Text`, `Background Off`), and offline-first PWA service worker showing last stale cached observation.
   - Missing `docs/data-sources.md` (explicit Open-Meteo licensing audit) and `docs/GO-LIVE-CHECKLIST.md` separating automated setup vs manual launch actions.
