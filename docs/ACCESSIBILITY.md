# Accessibility Audit & Compliance

## Standards & Measures

- **Color Contrast (WCAG 2.1 AA):**
  - Soft Paper Light theme uses `--bg-page: #E9E6DF`, `--bg-surface: #F3F1EC`, `--bg-raised: #F8F6F1`, `--text-primary: #1B1F23`, `--text-secondary: #545C66`, `--text-muted: #58606B`, and primary accent `--accent: #1F5F8B` paired with `--on-accent: #F8F6F1`.
  - Measured across `287` DOM samples in `docs/redesign/pass4/qa_results.json`: Light palette (`68` checked, min `4.90:1`, `0` fail), Dark palette (`68` checked, min `5.14:1`, `0` fail), Light dashboard (`76` checked, min `4.90:1`, `0` fail), Dark dashboard (`75` checked, min `4.90:1`, `0` fail).
- **No Color-Only Risk Communication:** Every AQI category badge, pollutant tile, exposure matrix cell, and 24-hour exposure strip cell includes explicit category text and units.
- **Motion & Canvas Fallbacks:** `prefers-reduced-motion` and explicit Reduce Motion toggle disable particle animation, autoplay video, and 3D continuous rotation; Three.js scenes provide SVG/text equivalents (`WebGLSceneWrapper.tsx`).
- **Multilingual & RTL:** 11 languages including right-to-left (`dir="rtl"`) Urdu, `ltr-num` numeral classes on chemical/numeric metrics, and script-specific Noto typography.
