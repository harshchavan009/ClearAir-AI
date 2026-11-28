# Native Reviewer Checklist (`REVIEW-NEEDED.md`)

All 10 non-English user-facing locales (`hi`, `gu`, `mr`, `bn`, `ta`, `te`, `kn`, `ml`, `pa`, `ur`) are currently at **Draft** quality and display a `"Beta"` badge in the language selector until a native speaker completes domain review.

## Terminology Requiring Native Review Across Locales

Before marking any locale `Verified` in `frontend/i18n/locales.ts`, please verify natural phrasing and clinical accuracy for these technical terms:

1. **Air Quality Standards & Pollutant Bands:**
   - Official CPCB NAQI categories (`Good`, `Satisfactory`, `Moderate`, `Poor`, `Very Poor`, `Severe`) vs colloquial weather phrasing.
   - Scientific unit preservation (`µg/m³`, `ppm`, `CO₂e`, `PM2.5`, `NO2`, `O3`, `SO2`) without unintended script transliteration.
2. **Boundary-Layer & Meteorology Terms:**
   - `Thermal inversion`, `Atmospheric boundary layer`, `Ventilation window`, `Cross-ventilation`.
3. **Indoor Mitigation & Medical Advisory Terms:**
   - `True HEPA H13`, `CADR (Clean Air Delivery Rate)`, `Air changes per hour (ACH)`, `Sensitive groups`, `Asthma / pediatric sensitivity`, `Exhaust fan` vs `Purifier recirculation`.
4. **Right-to-Left (`ur`) Specific Review:**
   - Mixed LTR scientific spans (coordinates, numbers, `PM2.5`, `µg/m³`) inside Urdu RTL sentences.
   - Directional button ordering in forms, breadcrumbs, timelines, and command palette hints.
5. **Formality & Tone:**
   - Consistent calm, respectful scientific register (`आप` in Hindi, `આપ/તમે` in Gujarati, `آپ` in Urdu, etc.) without exclamation marks or alarmist phrasing.
