import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import reactPlugin from "eslint-plugin-react";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["app/**/*.{ts,tsx}", "components/**/*.{ts,tsx}"],
    ignores: ["app/dev/**", "app/opengraph-image.tsx"],
    plugins: {
      react: reactPlugin,
    },
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["*demo_fixtures*", "*demo-fixtures*"],
              message: "Production UI modules must never import demo fixtures directly.",
            },
          ],
        },
      ],
      "react/jsx-no-literals": [
        "warn",
        {
          noStrings: true,
          ignoreProps: true,
          allowedStrings: [
            "ClearAir",
            "AI",
            "CPCB",
            "US EPA",
            "WHO",
            "PM2.5",
            "PM10",
            "NO₂",
            "O₃",
            "SO₂",
            "CO",
            "µg/m³",
            "°C",
            "km/h",
            "km",
            "kg CO₂e",
            "kg",
            "CFM",
            "ACH",
            "cu ft",
            "HEPA",
            "HEPA CADR",
            "2D",
            "3D",
            "7D",
            "30D",
            "0",
            "500",
            "Cmd+K",
            "Esc",
            "|",
            "·",
            "/",
            "+",
            "+1",
            "-",
            ":",
            "(",
            ")",
            "· AQI",
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "public/maplibre-gl-worker.mjs",
  ]),
]);

export default eslintConfig;
