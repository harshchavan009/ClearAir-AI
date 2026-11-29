import fs from "node:fs";
import path from "node:path";

const root = path.resolve(process.cwd(), "..");
const outPath = path.resolve(process.cwd(), "lib/build-metrics.json");

function countLinesMatching(dir, pattern, exts) {
  let count = 0;
  if (!fs.existsSync(dir)) return 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      count += countLinesMatching(full, pattern, exts);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      const content = fs.readFileSync(full, "utf8");
      const matches = content.match(pattern);
      if (matches) count += matches.length;
    }
  }
  return count;
}

const backendProvidersDir = path.join(root, "backend/app/providers");
const backendRoutersDir = path.join(root, "backend/app/routers");

if (!fs.existsSync(backendProvidersDir) || !fs.existsSync(backendRoutersDir)) {
  if (fs.existsSync(outPath)) {
    console.log("Backend directory outside build context; preserving committed lib/build-metrics.json");
    process.exit(0);
  }
}

const apiEndpointCount = countLinesMatching(
  backendRoutersDir,
  /@router\.(get|post|put|delete|patch)\(/g,
  [".py"]
);

const backendTestCount = countLinesMatching(
  path.join(root, "backend/tests"),
  /^def test_/gm,
  [".py"]
);

const localeCount = fs
  .readdirSync(path.join(process.cwd(), "messages"))
  .filter((f) => f.endsWith(".json") && f !== "xx.json").length;

const providerFiles = fs.existsSync(backendProvidersDir)
  ? fs
      .readdirSync(backendProvidersDir)
      .filter((f) => f.endsWith(".py") && !["__init__.py", "base.py", "aggregator.py", "demo_fixtures.py"].includes(f)).length
  : 0;

let qaContrastChecks = null;
const qaFile = path.join(root, "docs/redesign/pass4/qa_results.json");
if (fs.existsSync(qaFile)) {
  try {
    const qa = JSON.parse(fs.readFileSync(qaFile, "utf8"));
    const audits = Object.values(qa.contrastAudits || {});
    const totalChecked = audits.reduce((acc, a) => acc + (a.checked || 0), 0);
    const totalFail = audits.reduce((acc, a) => acc + ((a.failures && a.failures.length) || 0), 0);
    qaContrastChecks = { totalChecked, totalFail };
  } catch {
    qaContrastChecks = null;
  }
}

const enCatalog = JSON.parse(fs.readFileSync(path.join(process.cwd(), "messages/en.json"), "utf8"));
function countKeys(obj) {
  let n = 0;
  for (const v of Object.values(obj)) {
    n += v && typeof v === "object" && !Array.isArray(v) ? countKeys(v) : 1;
  }
  return n;
}

const payload = {
  generatedAt: new Date().toISOString(),
  apiEndpointCount,
  backendTestCount,
  localeCount,
  translationKeyCount: countKeys(enCatalog),
  providerConnectorCount: providerFiles,
  qaContrastChecks,
};

fs.writeFileSync(outPath, `${JSON.stringify(payload, null, 2)}\n`);
console.log("Generated build metrics:", payload);
