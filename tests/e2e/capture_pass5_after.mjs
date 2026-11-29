import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3000";
const OUT = path.resolve(process.cwd(), "docs/redesign/pass5/after");
fs.mkdirSync(OUT, { recursive: true });

const ROUTES = [
  { key: "home", url: "/en" },
  { key: "status", url: "/en/status" },
  { key: "engineering", url: "/en/engineering" },
  { key: "api-docs", url: "/en/api-docs" },
  { key: "air-new-delhi", url: "/air/new-delhi" },
  { key: "embed-aqi", url: "/embed/aqi?city=New+Delhi" },
  { key: "learn", url: "/en/learn" },
  { key: "dash-overview", url: "/en/dashboard" },
  { key: "dash-air-quality", url: "/en/dashboard/air-quality" },
  { key: "dash-daily-plan", url: "/en/dashboard/daily-plan" },
  { key: "dash-exposure", url: "/en/dashboard/exposure-advisor" },
  { key: "dash-assistant", url: "/en/dashboard/assistant" },
  { key: "dash-indoor", url: "/en/dashboard/indoor-air" },
  { key: "dash-commute", url: "/en/dashboard/commute" },
  { key: "dash-impact", url: "/en/dashboard/impact" },
  { key: "dash-community", url: "/en/dashboard/community" },
  { key: "dash-alerts", url: "/en/dashboard/alerts" },
  { key: "dash-settings", url: "/en/dashboard/settings" },
];

const WIDTHS = [1440, 1280, 1024, 768, 390, 360];

async function run() {
  const browser = await chromium.launch({ headless: true });
  const report = { guestRoutesVerified: [], overflowFailures: [], defectChecks: [] };

  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    // Open in anonymous GUEST MODE first (zero login redirect!)
    await page.goto(`${BASE}/en`, { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.evaluate((t) => {
      window.localStorage.setItem("clearair_theme", t);
    }, theme);

    for (const r of ROUTES) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(`${BASE}${r.url}`, { waitUntil: "domcontentloaded", timeout: 30000 });
      await page.waitForTimeout(1500);
      await page.screenshot({ path: path.join(OUT, `${theme}-${r.key}-1440.png`) });

      const diag = await page.evaluate(() => {
        const text = document.body.innerText || "";
        const h1 = document.querySelector("h1")?.textContent?.trim() || "";
        const title = document.title;
        const badTokens = [
          "ClearAir Demo Family",
          "[DEMO]",
          "Demo fixture",
          "modeled_forecast",
          "sustainable_transport",
          "ACTIVE GROUNDING CONTEXT",
          "Tell me my asthma inhaler dose",
        ].filter((t) => text.includes(t));
        const hasStatusCards = window.location.pathname.includes("/status")
          ? text.includes("Open-Meteo") && (text.includes("Operational") || text.includes("API Key Missing"))
          : true;
        return { h1, title, badTokens, hasStatusCards, guestUrl: window.location.pathname };
      });
      report.defectChecks.push({ theme, route: r.url, ...diag });
      if (r.url.startsWith("/en/dashboard") && !diag.guestUrl.includes("/login")) {
        report.guestRoutesVerified.push(`${theme}:${r.url}`);
      }

      if (["home", "dash-overview", "status", "air-new-delhi"].includes(r.key)) {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(OUT, `${theme}-${r.key}-390.png`) });
      }
    }

    // 6-width responsive check on /, /dashboard, /air/new-delhi, /learn
    for (const w of WIDTHS) {
      await page.setViewportSize({ width: w, height: 844 });
      for (const pathCheck of ["/en", "/en/dashboard", "/air/new-delhi", "/en/learn"]) {
        await page.goto(`${BASE}${pathCheck}`, { waitUntil: "domcontentloaded", timeout: 30000 });
        await page.waitForTimeout(700);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2);
        if (overflow) {
          report.overflowFailures.push(`${theme}:${pathCheck}:${w}`);
        }
      }
    }

    await context.close();
  }

  fs.writeFileSync(path.join(OUT, "pass5_after_report.json"), JSON.stringify(report, null, 2));
  await browser.close();
  console.log("Pass 5 AFTER capture & 6-width checks complete:", {
    guestRoutes: report.guestRoutesVerified.length,
    overflowFailures: report.overflowFailures,
    badTokensAny: report.defectChecks.filter((d) => d.badTokens.length > 0),
    statusBroken: report.defectChecks.filter((d) => !d.hasStatusCards),
  });
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
