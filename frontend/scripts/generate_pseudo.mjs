import fs from "node:fs";
import path from "node:path";

const MESSAGES_DIR = path.resolve(process.cwd(), "frontend/messages");
const ACTUAL_DIR = fs.existsSync(MESSAGES_DIR)
  ? MESSAGES_DIR
  : path.resolve(process.cwd(), "messages");

const ACCENT_MAP = {
  a: "å", e: "ë", i: "ï", o: "ø", u: "ü",
  A: "Å", E: "Ë", I: "Ï", O: "Ø", U: "Ü",
};

const SCIENTIFIC_TOKENS = /(\b(?:PM2\.5|PM10|PM₂\.₅|PM₁₀|NO2|NO₂|SO2|SO₂|O3|O₃|CO|CO2e|CO₂e|AQI|NAQI|US EPA|EPA|CPCB|WHO|CADR|HEPA|ACH|ACHR|OpenAQ|Open-Meteo|PurpleAir|GPS|ICS|CSV|PNG|UTC|RTL|LTR|ClearAir|AI|CFM|µg\/m³|m³|m²)\b)/g;

function pseudoSegment(text) {
  // Protect {...} placeholders completely, transform segments around them, restore scientific tokens
  const parts = [];
  let i = 0;
  let buf = "";
  while (i < text.length) {
    if (text[i] === "{") {
      if (buf) parts.push({ kind: "text", val: buf });
      buf = "";
      let depth = 1;
      let j = i + 1;
      while (j < text.length && depth > 0) {
        if (text[j] === "{") depth += 1;
        else if (text[j] === "}") depth -= 1;
        j += 1;
      }
      parts.push({ kind: "icu", val: text.slice(i, j) });
      i = j;
    } else {
      buf += text[i];
      i += 1;
    }
  }
  if (buf) parts.push({ kind: "text", val: buf });

  const transformed = parts
    .map((part) => {
      if (part.kind === "icu") return part.val;
      return part.val.replace(SCIENTIFIC_TOKENS, (tok) => `@@SCI:${tok}@@`)
        .split("")
        .map((c) => ACCENT_MAP[c] || c)
        .join("")
        .replace(/@@SCI:(.*?)@@/g, "$1");
    })
    .join("");

  const visibleLen = text.replace(/\{[^}]+\}/g, "").length;
  const padLen = Math.max(2, Math.ceil(visibleLen * 0.35));
  const padding = "x".repeat(Math.min(18, Math.max(2, Math.round(padLen / 2))));
  return `[${transformed} · ${padding}]`;
}

function walk(obj) {
  if (typeof obj === "string") {
    return pseudoSegment(obj);
  }
  if (obj && typeof obj === "object" && !Array.isArray(obj)) {
    const res = {};
    for (const [k, v] of Object.entries(obj)) {
      res[k] = walk(v);
    }
    return res;
  }
  return obj;
}

const en = JSON.parse(fs.readFileSync(path.join(ACTUAL_DIR, "en.json"), "utf8"));
const xx = walk(en);
fs.writeFileSync(path.join(ACTUAL_DIR, "xx.json"), JSON.stringify(xx, null, 2) + "\n", "utf8");
console.log("Generated xx.json pseudo-locale catalog.");
