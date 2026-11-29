import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3000";
const OUT = path.resolve(process.cwd(), "docs/redesign/pass5/before");
fs.mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { key: "home", url: "/en", auth: false },
  { key: "features", url: "/en/features", auth: false },
  { key: "learn", url: "/en/learn", auth: false },
  { key: "status", url: "/en/status", auth: false },
  { key: "methodology", url: "/en/methodology", auth: false },
  { key: "dash-overview", url: "/en/dashboard", auth: true },
  { key: "dash-air-quality", url: "/en/dashboard/air-quality", auth: true },
  { key: "dash-daily-plan", url: "/en/dashboard/daily-plan", auth: true },
  { key: "dash-exposure", url: "/en/dashboard/exposure-advisor", auth: true },
  { key: "dash-assistant", url: "/en/dashboard/assistant", auth: true },
  { key: "dash-indoor", url: "/en/dashboard/indoor-air", auth: true },
  { key: "dash-sustainable", url: "/en/dashboard/sustainable-living", auth: true },
  { key: "dash-commute", url: "/en/dashboard/commute", auth: true },
  { key: "dash-impact", url: "/en/dashboard/impact", auth: true },
  { key: "dash-community", url: "/en/dashboard/community", auth: true },
  { key: "dash-alerts", url: "/en/dashboard/alerts", auth: true },
  { key: "dash-settings", url: "/en/dashboard/settings", auth: true },
];

async function run() {
  const browser = await chromium.launch({ headless: true });
  const findings = [];

  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    const email = `audit-${theme}-${Date.now()}@clearair.local`;
    await page.goto(`${BASE}/en/register`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.locator("form input").nth(0).waitFor({ timeout: 15000 });
    await page.locator("form input").nth(0).fill("Pass5 Audit User");
    await page.locator("form input").nth(1).fill(email);
    await page.locator("form input").nth(2).fill("ClearAirAudit2026!");
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL("**/dashboard**", { timeout: 20000 }).catch(() => {});
    await page.evaluate((t) => {
      window.localStorage.setItem("clearair_theme", t);
    }, theme);

    for (const r of ROUTES) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${BASE}${r.url}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1600);
      await page.screenshot({ path: path.join(OUT, `${theme}-${r.key}-1440.png`) });

      const diag = await page.evaluate(() => {
        const text = document.body.innerText || "";
        const h1 = document.querySelector("h1")?.textContent?.trim() || "";
        const bg = getComputedStyle(document.body).backgroundColor;
        const rawTokens = ["modeled_forecast", "CPCB_INDIA", "sustainable_transport", "[DEMO]", "Demo fixture", "N/A", "-- µg/m³", "ug/m3", "ug/m³", "ClearAir Demo Family", "(0)"].filter((tok) => text.includes(tok));
        return { h1, bg, rawTokens, textLen: text.length };
      });
      findings.push({ theme, route: r.url, ...diag });

      if (["home", "dash-overview", "dash-daily-plan", "status"].includes(r.key)) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(600);
        await page.screenshot({ path: path.join(OUT, `${theme}-${r.key}-390.png`) });
      }
    }
    await context.close();
  }

  fs.writeFileSync(path.join(OUT, "audit_findings.json"), JSON.stringify(findings, null, 2));
  await browser.close();
  console.log("Captured Pass 5 BEFORE screenshots & diagnostics for", findings.length, "views");
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
