# ClearAir AI Localization Status

This document tracks the verification state of every supported language catalog in `frontend/messages/`.

## Locale Catalogs

| Locale | Native Name | English Name | Direction | Script | Status | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| `en` | English | English | LTR | Latin | Source | Primary source catalog (`en-IN` / `US EPA` + `CPCB NAQI`) |
| `hi` | हिन्दी | Hindi | LTR | Devanagari | Draft | Machine/engineer drafted; marked Beta in switcher |
| `gu` | ગુજરાતી | Gujarati | LTR | Gujarati | Draft | Machine/engineer drafted; marked Beta in switcher |
| `mr` | मराठी | Marathi | LTR | Devanagari | Draft | Machine/engineer drafted; marked Beta in switcher |
| `bn` | বাংলা | Bengali | LTR | Bengali | Draft | Machine/engineer drafted; marked Beta in switcher |
| `ta` | தமிழ் | Tamil | LTR | Tamil | Draft | Machine/engineer drafted; marked Beta in switcher |
| `te` | తెలుగు | Telugu | LTR | Telugu | Draft | Machine/engineer drafted; marked Beta in switcher |
| `kn` | ಕನ್ನಡ | Kannada | LTR | Kannada | Draft | Machine/engineer drafted; marked Beta in switcher |
| `ml` | മലയാളം | Malayalam | LTR | Malayalam | Draft | Machine/engineer drafted; marked Beta in switcher |
| `pa` | ਪੰਜਾਬੀ | Punjabi | LTR | Gurmukhi | Draft | Machine/engineer drafted; marked Beta in switcher |
| `ur` | اردو | Urdu | RTL | Nastaliq / Arabic | Draft | Full RTL layout + `Noto Naskh Arabic`; marked Beta in switcher |
| `xx` | Pseudo (QA) | Pseudo-Locale | LTR | Extended Latin | QA Only | Automated ~35% text expansion for layout truncation testing; accessible only via `/xx/...` |

## Automated Checks

1. `node frontend/scripts/check_i18n.mjs` (also runs via `npm run check:i18n`) validates:
   - 100% key parity against `en.json`
   - 100% ICU `{variable}` placeholder parity
   - Zero empty translations
   - Zero forbidden em dashes (`\u2014`)
2. `npx next-intl` / TypeScript compilation verifies typed translation keys.
3. ESLint (`react/jsx-no-literals` + attribute checks) blocks unlocalized JSX UI strings in `app/` and `components/`.
4. Scientific units (`µg/m³`, `CO₂e`, `PM₂.₅`, `PM2.5`, `PM10`, `NO₂`, `O₃`, `SO₂`, `CADR`, `HEPA`) and numeric AQI values are kept intact across all translations.
