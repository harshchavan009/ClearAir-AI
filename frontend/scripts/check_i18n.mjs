import fs from "node:fs";
import path from "node:path";

const MESSAGES_DIR = path.resolve(process.cwd(), "frontend/messages");
const ACTUAL_DIR = fs.existsSync(MESSAGES_DIR)
  ? MESSAGES_DIR
  : path.resolve(process.cwd(), "messages");

const LOCALES = ["en", "hi", "gu", "mr", "bn", "ta", "te", "kn", "ml", "pa", "ur", "xx"];

function flatten(obj, prefix = "") {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const next = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      Object.assign(out, flatten(v, next));
    } else {
      out[next] = String(v);
    }
  }
  return out;
}

function extractPlaceholders(str) {
  const matches = [];
  let depth = 0;
  let token = "";
  for (let i = 0; i < str.length; i += 1) {
    const ch = str[i];
    if (ch === "{") {
      if (depth === 0) token = "";
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0) {
        const name = token.split(",")[0].trim();
        if (name) matches.push(name);
      }
    } else if (depth === 1) {
      token += ch;
    }
  }
  return matches.sort().join("|");
}

const sourcePath = path.join(ACTUAL_DIR, "en.json");
if (!fs.existsSync(sourcePath)) {
  console.error(`Missing source catalog: ${sourcePath}`);
  process.exit(1);
}

const sourceJson = JSON.parse(fs.readFileSync(sourcePath, "utf8"));
const sourceFlat = flatten(sourceJson);
const sourceKeys = Object.keys(sourceFlat).sort();

let failed = false;

for (const locale of LOCALES) {
  const filePath = path.join(ACTUAL_DIR, `${locale}.json`);
  if (!fs.existsSync(filePath)) {
    console.error(`[FAIL] Missing locale file: ${locale}.json`);
    failed = true;
    continue;
  }

  let data;
  try {
    data = JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    console.error(`[FAIL] Invalid JSON in ${locale}.json:`, err.message);
    failed = true;
    continue;
  }

  const flat = flatten(data);
  const keys = Object.keys(flat).sort();

  const missing = sourceKeys.filter((k) => !(k in flat));
  const extra = keys.filter((k) => !(k in sourceFlat));

  if (missing.length > 0) {
    console.error(`[FAIL] ${locale}.json missing ${missing.length} keys: ${missing.slice(0, 8).join(", ")}`);
    failed = true;
  }
  if (extra.length > 0) {
    console.error(`[FAIL] ${locale}.json has ${extra.length} extra keys: ${extra.slice(0, 8).join(", ")}`);
    failed = true;
  }

  let icuMismatch = 0;
  let emDashCount = 0;
  let emptyCount = 0;

  for (const key of sourceKeys) {
    if (!(key in flat)) continue;
    const val = flat[key];
    if (!val.trim()) {
      emptyCount += 1;
      if (emptyCount <= 5) {
        console.error(`[FAIL] ${locale}.json empty string for key: ${key}`);
      }
      failed = true;
    }
    if (val.includes("\u2014")) {
      emDashCount += 1;
      if (emDashCount <= 5) {
        console.error(`[FAIL] ${locale}.json contains forbidden em dash in key: ${key}`);
      }
      failed = true;
    }
    const expectedVars = extractPlaceholders(sourceFlat[key]);
    const actualVars = extractPlaceholders(val);
    if (expectedVars !== actualVars) {
      icuMismatch += 1;
      if (icuMismatch <= 5) {
        console.error(
          `[FAIL] ${locale}.json ICU placeholder mismatch on ${key}: expected [${expectedVars}], got [${actualVars}]`
        );
      }
      failed = true;
    }
  }

  if (missing.length === 0 && extra.length === 0 && icuMismatch === 0 && emDashCount === 0 && emptyCount === 0) {
    console.log(`[PASS] ${locale}.json (${keys.length} keys verified, 0 mismatches, 0 em dashes)`);
  }
}

if (failed) {
  process.exit(1);
}
console.log(`\nAll ${LOCALES.length} locale catalogs passed (${sourceKeys.length} keys each).`);
