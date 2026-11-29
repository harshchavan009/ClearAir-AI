import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_ROOT = path.resolve(import.meta.dirname, "..");
const MESSAGES_DIR = path.join(FRONTEND_ROOT, "messages");

function flattenKeys(obj, prefix = "") {
  const keys = [];
  for (const [k, v] of Object.entries(obj)) {
    const full = prefix ? `${prefix}.${k}` : k;
    if (v !== null && typeof v === "object" && !Array.isArray(v)) {
      keys.push(...flattenKeys(v, full));
    } else {
      keys.push([full, v]);
    }
  }
  return keys;
}

function walkFiles(dir, exts, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name === ".next") continue;
      walkFiles(full, exts, out);
    } else if (exts.some((ext) => entry.name.endsWith(ext))) {
      out.push(full);
    }
  }
  return out;
}

test("all locale catalogs match English key parity and contain zero em dashes", () => {
  const en = JSON.parse(fs.readFileSync(path.join(MESSAGES_DIR, "en.json"), "utf8"));
  const enEntries = flattenKeys(en);
  const enKeySet = new Set(enEntries.map(([k]) => k));
  assert.ok(enKeySet.size >= 700, `Expected >= 700 keys in en.json, got ${enKeySet.size}`);

  const files = fs
    .readdirSync(MESSAGES_DIR)
    .filter((f) => f.endsWith(".json"));
  assert.equal(files.length, 12, "Expected 12 locale JSON catalogs (11 production + xx)");

  for (const file of files) {
    const data = JSON.parse(fs.readFileSync(path.join(MESSAGES_DIR, file), "utf8"));
    const entries = flattenKeys(data);
    assert.equal(entries.length, enEntries.length, `${file} key count mismatch`);
    for (const [k, val] of entries) {
      assert.ok(enKeySet.has(k), `Unexpected key ${k} in ${file}`);
      if (typeof val === "string") {
        assert.ok(!val.includes("\u2014"), `Em dash found in ${file} (${k})`);
      }
    }
  }
});

test("media-manifest entries are location_verified, depict-annotated, and backed by existing compressed files", () => {
  const manifestPath = path.join(FRONTEND_ROOT, "lib", "media-manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  const entries = Object.entries(manifest);
  assert.ok(entries.length >= 6, "Expected verified media entries in media-manifest.json");

  for (const [key, item] of entries) {
    assert.equal(typeof item.depicts, "string", `${key} missing depicts string`);
    assert.ok(item.depicts.trim().length > 10, `${key} depicts string too short`);
    assert.equal(typeof item.location_verified, "boolean", `${key} missing location_verified boolean`);
    assert.ok(item.license && item.creator && item.sourceUrl, `${key} missing license, creator, or sourceUrl`);
    for (const field of ["webp", "avif"]) {
      if (item[field]) {
        const assetPath = path.join(FRONTEND_ROOT, "public", item[field].replace(/^\/+/, ""));
        assert.ok(fs.existsSync(assetPath), `Missing public media asset: ${assetPath}`);
        const sizeBytes = fs.statSync(assetPath).size;
        assert.ok(sizeBytes <= 180 * 1024, `${assetPath} exceeds 180 KB (${sizeBytes} B)`);
      }
    }
  }
});

test("frontend TypeScript sources contain zero em dashes and zero purple gradient literals", () => {
  const dirs = [
    path.join(FRONTEND_ROOT, "app"),
    path.join(FRONTEND_ROOT, "components"),
    path.join(FRONTEND_ROOT, "lib"),
  ];
  const files = dirs.flatMap((d) => walkFiles(d, [".ts", ".tsx", ".css"]));
  assert.ok(files.length > 20, "Expected frontend source files");

  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    assert.ok(!content.includes("\u2014"), `Em dash found in ${path.relative(FRONTEND_ROOT, file)}`);
    assert.ok(
      !/linear-gradient\([^)]*(?:#7c3aed|#8b5cf6|#9333ea|#a855f7|124,\s*58,\s*237)/i.test(content),
      `Disallowed purple gradient literal found in ${path.relative(FRONTEND_ROOT, file)}`
    );
  }
});
