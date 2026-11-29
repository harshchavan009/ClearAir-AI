import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

const BASE = process.env.FRONTEND_URL || "http://127.0.0.1:3000";
const ROUTES = [
  "/en",
  "/en/methodology",
  "/en/status",
  "/en/engineering",
  "/en/air/new-delhi",
  "/en/dashboard",
  "/en/dashboard/air-quality",
  "/en/dashboard/daily-plan",
  "/en/dashboard/exposure-advisor",
  "/en/dashboard/indoor-air",
  "/en/dashboard/commute",
  "/en/dashboard/alerts",
  "/en/dashboard/assistant",
  "/en/dashboard/learn",
];

async function run() {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const httpErrors = [];
  const pageErrors = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push({ url: page.url(), text: msg.text() });
  });
  page.on("response", (resp) => {
    if (resp.status() >= 400 && !resp.url().includes("nonexistent")) {
      httpErrors.push({ status: resp.status(), url: resp.url() });
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push({ url: page.url(), message: err.message });
  });

  const axeSummary = [];
  let totalCriticalOrSerious = 0;

  for (const route of ROUTES) {
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 25000 });
    await page.waitForTimeout(450);

    // Check keyboard skip link presence on dashboard routes
    let hasSkipLink = true;
    if (route.startsWith("/en/dashboard")) {
      const skipCount = await page.locator("a[href='#main-content']").count();
      hasSkipLink = skipCount > 0;
    }

    const axe = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();

    const seriousOrCritical = axe.violations.filter(
      (v) => v.impact === "critical" || v.impact === "serious"
    );
    totalCriticalOrSerious += seriousOrCritical.length;
    axeSummary.push({
      route,
      passes: axe.passes.length,
      violations: axe.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
        help: v.help,
      })),
      seriousOrCriticalCount: seriousOrCritical.length,
      hasSkipLink,
    });
  }

  // Test dark mode axe check on /en and /en/dashboard
  await page.evaluate(() => document.documentElement.classList.add("dark"));
  for (const route of ["/en", "/en/dashboard"]) {
    await page.goto(`${BASE}${route}`, { waitUntil: "networkidle", timeout: 25000 });
    await page.evaluate(() => {
      document.documentElement.classList.add("dark");
      document.documentElement.dataset.theme = "dark";
    });
    await page.waitForTimeout(300);
    const axeDark = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      .analyze();
    const sc = axeDark.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    totalCriticalOrSerious += sc.length;
    axeSummary.push({
      route: `${route} (dark)`,
      passes: axeDark.passes.length,
      violations: axeDark.violations.map((v) => ({
        id: v.id,
        impact: v.impact,
        nodes: v.nodes.length,
        help: v.help,
      })),
      seriousOrCriticalCount: sc.length,
      hasSkipLink: true,
    });
  }

  await browser.close();

  const report = {
    routesAudited: axeSummary.length,
    totalCriticalOrSerious,
    consoleErrors,
    httpErrors,
    pageErrors,
    axeSummary,
  };
  console.log(JSON.stringify(report, null, 2));
  if (consoleErrors.length > 0 || httpErrors.length > 0 || pageErrors.length > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
