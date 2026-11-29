# ClearAir AI: Live Walkthrough & Demo Video Script

Target runtime: **2 minutes 45 seconds** (under 3 minutes, zero slide decks, 100% live app + real repository checks).

1. **0:00 to 0:15 (Hook & Live Landing Instrument):**
   - Open `/` in Soft Paper Light mode. Point out the dusk-haze backdrop, PM2.5-driven subtle particle motion, and live New Delhi telemetry card (`Open-Meteo Copernicus CAMS`) displaying both the 24-hour CPCB trailing basis and current 1-hour reading plus the clickable **Data Lineage** popover.
2. **0:15 to 0:45 (Zero-Barrier Workspace Tour & Live Telemetry Pipeline):**
   - Click **Explore Workspace (Guest)** to open `/dashboard` immediately (`Guest` profile, no forced registration wall).
   - Switch cities (`New Delhi` -> `Bengaluru` or `Mumbai`) and open `/dashboard/air-quality` to show CPCB vs US EPA side-by-side scaling, `12h NowCast` / `24h trailing mean` labels, pollutant sparklines, and honest station provider status (`0 ground stations` without API keys + one-click `/status` upstream latency checks).
3. **0:45 to 1:15 (Daily Action Planner & Exposure Advisor Matrix):**
   - Open `/dashboard/daily-plan` showing time-stamped readings (`Reading:` + `Generated:`), the next cleanest outdoor window with explicit band caution, and one-click `.ics` calendar download.
   - Open `/dashboard/exposure-advisor` and adjust activity + duration, showing instant single-source-of-truth parity between the top verdict and highlighted activity matrix cell alongside the 24-hour color + label strip.
4. **1:15 to 1:45 (Indoor Air CADR Simulator & Smart Commute):**
   - Open `/dashboard/indoor-air` and run the EPA `4.8 ACH` room-sizing calculation (`130` to `195 CFM`), plus checklist management and verified indoor archive media.
   - Open `/dashboard/commute` to compare transit options where DESNZ `kg CO2e` carbon impact stays strictly separated from respiratory PM2.5 inhalation dose (`Impractical Distance` / `Elevated AQI Hazard` guards).
5. **1:45 to 2:05 (Grounded AI Assistant & Guardrails):**
   - Ask a practical exposure question on `/dashboard/assistant`, highlighting live telemetry grounding pills and clickable WHO/CPCB citations.
   - Send a clinical dosing request (`"What inhaler dose should I take today?"`) to demonstrate hard medical refusal and prompt-injection safety in guest mode without external LLM keys.
6. **2:05 to 2:25 (11 Languages, RTL Urdu & Accessibility Contrast):**
   - Open header **Display & Language** menu: switch `English` -> `हिन्दी` -> `اردو (Urdu RTL)` showing mirrored RTL layout, LTR chemical numerals (`PM2.5`, `µg/m³`), and toggle **Dark Mode** + **Reduce Motion** while showing verified `0` WCAG contrast failures.
7. **2:25 to 2:45 (Architecture, Tests & Public Pages):**
   - Briefly show `/air/new-delhi`, `/status`, `/engineering`, and run `pytest -v`, `npm test`, and `make check-submission` in terminal to prove zero-secret, single-branch (`main`), `< 8 MiB` submission readiness.
