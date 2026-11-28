import { chromium } from "playwright";
import fs from "node:fs/promises";
import path from "node:path";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://127.0.0.1:3000";
const PASS4_AFTER = "/Users/harsh/Desktop/Promptwars/docs/redesign/pass4/after";
const I18N_SCREENS = "/Users/harsh/Desktop/Promptwars/docs/i18n/screens";

const ALLOWLIST_ENGLISH = new Set([
  "clearair", "ai", "cpcb", "naqi", "us", "epa", "who", "open", "meteo", "copernicus",
  "cams", "cc", "by", "pm2.5", "pm10", "no2", "o3", "so2", "co", "co2", "co2e",
  "ug", "m3", "cfm", "ach", "hepa", "cadr", "uk", "desnz", "defra", "openaq",
  "purpleair", "pydantic", "rag", "sse", "csv", "ics", "png", "gps", "n", "e",
  "km", "h", "min", "ft", "sq", "cu", "beta", "cmd", "k", "esc", "aqi", "in",
  "uk", "jp", "d", "lpg", "hvac", "ac", "ev", "wfh", "maplibre", "carto", "gl",
  "openstreetmap", "data", "gov", "support", "local", "new", "delhi", "mumbai",
  "bengaluru", "ahmedabad", "london", "tokyo", "india", "standard", "medium", "premium",
  "mean", "avif", "webp", "merv", "merv-13", "corsi", "rosenthal", "n95", "ffp2",
  "h13", "api", "en", "hi", "gu", "mr", "bn", "ta", "te", "kn", "ml", "pa", "ur", "xx",
  "bedroom", "aqi", "status", "ok", "ms", "v3", "utc", "lt", "gt", "ppm",
  "mode", "model", "wifi", "online", "offline", "display", "video", "still", "off",
]);

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

function srgbToRelLum(r, g, b) {
  const conv = (v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

function contrastRatio(rgb1, rgb2) {
  const l1 = srgbToRelLum(...rgb1);
  const l2 = srgbToRelLum(...rgb2);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function parseRgb(str) {
  const m = str.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return null;
  return { rgb: [Number(m[1]), Number(m[2]), Number(m[3])], a: m[4] !== undefined ? Number(m[4]) : 1 };
}

async function auditContrast(page) {
  const samples = await page.evaluate(() => {
    const out = [];
    const els = document.querySelectorAll("h1, h2, h3, p, button, a, label, th, td, span");
    for (const el of Array.from(els).slice(0, 120)) {
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const text = (el.innerText || "").trim();
      if (!text || text.length > 90) continue;

      let bgNode = el;
      let bgStr = "rgba(0, 0, 0, 0)";
      while (bgNode && bgNode instanceof HTMLElement) {
        const c = getComputedStyle(bgNode).backgroundColor;
        if (c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") {
          bgStr = c;
          break;
        }
        bgNode = bgNode.parentElement;
      }
      if (bgStr === "rgba(0, 0, 0, 0)" || bgStr === "transparent") {
        bgStr = getComputedStyle(document.body).backgroundColor;
      }
      out.push({
        tag: el.tagName.toLowerCase(),
        text: text.slice(0, 32),
        fg: style.color,
        bg: bgStr,
        fontSize: parseFloat(style.fontSize),
        fontWeight: parseInt(style.fontWeight, 10) || 400,
      });
    }
    return out;
  });

  let checked = 0;
  let minRatio = 99;
  const failures = [];
  for (const s of samples) {
    const fg = parseRgb(s.fg);
    const bg = parseRgb(s.bg);
    if (!fg || !bg || bg.a < 0.85 || fg.a < 0.85) continue;
    const ratio = contrastRatio(fg.rgb, bg.rgb);
    const isLarge = s.fontSize >= 24 || (s.fontSize >= 18.66 && s.fontWeight >= 700);
    const threshold = isLarge ? 3.0 : 4.5;
    checked += 1;
    if (ratio < minRatio) minRatio = ratio;
    if (ratio < threshold) {
      failures.push({ ...s, ratio: Number(ratio.toFixed(2)) });
    }
  }
  return { checked, minRatio: Number(minRatio.toFixed(2)), failures };
}

async function measureVitals(page, url) {
  await page.goto(url, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  return await page.evaluate(() => {
    const nav = performance.getEntriesByType("navigation")[0];
    const fcpEntry = performance.getEntriesByName("first-contentful-paint")[0];
    const paints = performance.getEntriesByType("paint");
    let cls = 0;
    const layoutShifts = performance.getEntriesByType("layout-shift");
    for (const s of layoutShifts) {
      if (!s.hadRecentInput) cls += s.value || 0;
    }
    return {
      fcpMs: fcpEntry ? Math.round(fcpEntry.startTime) : paints[0] ? Math.round(paints[0].startTime) : null,
      domInteractiveMs: nav ? Math.round(nav.domInteractive) : null,
      loadEventMs: nav ? Math.round(nav.loadEventEnd) : null,
      cls: Number(cls.toFixed(4)),
    };
  });
}

async function findEnglishLeaks(page, locale) {
  if (locale === "en" || locale === "xx") return [];
  const rawText = await page.evaluate(() => document.body.innerText || "");
  const words = rawText.match(/[A-Za-z][A-Za-z0-9._-]{2,}/g) || [];
  const leaks = [];
  for (const w of words) {
    const norm = w.toLowerCase().replace(/[^a-z0-9.-]/g, "");
    if (!norm || norm.length < 4) continue;
    if (ALLOWLIST_ENGLISH.has(norm)) continue;
    // Also skip coordinates, timestamps, email domains
    if (/^\d/.test(norm) || norm.includes(".local") || norm.includes("example.com")) continue;
    leaks.push(w);
  }
  return Array.from(new Set(leaks)).slice(0, 12);
}

async function main() {
  for (const loc of ["en", "hi", "ur"]) {
    await fs.mkdir(path.join(PASS4_AFTER, loc), { recursive: true });
  }
  for (const loc of ["en", "hi", "gu", "ur", "xx"]) {
    await fs.mkdir(path.join(I18N_SCREENS, loc), { recursive: true });
  }

  const browser = await chromium.launch({ headless: true });
  const results = {
    locales: {},
    widthsChecked: [],
    contrastAudits: {},
    vitalsMobile: {},
    errors: [],
  };

  // 1. Check /methodology, /status, /dev/palette first + Light/Dark contrast
  {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await ctx.newPage();

    await page.goto(`${FRONTEND_URL}/methodology`, { waitUntil: "networkidle" });
    assert((await page.locator("h1").innerText()).length > 5, "/methodology empty H1");
    await page.goto(`${FRONTEND_URL}/status`, { waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    assert((await page.locator("h1").innerText()).length > 5, "/status empty H1");

    await page.goto(`${FRONTEND_URL}/dev/palette`, { waitUntil: "networkidle" });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(PASS4_AFTER, "dev-palette-light-1440.png") });
    results.contrastAudits.paletteLight = await auditContrast(page);
    await page.getByRole("button", { name: /Preview Mode/i }).click();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(PASS4_AFTER, "dev-palette-dark-1440.png") });
    results.contrastAudits.paletteDark = await auditContrast(page);

    // Check Accept-Language banner suggestion on clean browser context with Accept-Language: hi-IN
    const hiCtx = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      locale: "hi-IN",
      extraHTTPHeaders: { "Accept-Language": "hi-IN,hi;q=0.9,en;q=0.8" },
    });
    const hiPage = await hiCtx.newPage();
    await hiPage.goto(`${FRONTEND_URL}/`, { waitUntil: "networkidle" });
    const bannerVisible = await hiPage.locator("text=हिन्दी").first().isVisible();
    results.acceptLanguageBannerSeen = bannerVisible;
    await hiCtx.close();
    await ctx.close();
  }

  // 2. Authenticate once via interactive demo session (or live register) for dashboard captures
  const authContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const authPage = await authContext.newPage();
  authPage.on("pageerror", (e) => results.errors.push(String(e)));

  await authPage.goto(`${FRONTEND_URL}/register`, { waitUntil: "networkidle" });
  const email = `qa-pass4-${Date.now()}@example.com`;
  await authPage.fill("#reg-name", "Pass4 QA Family");
  await authPage.fill("#reg-email", email);
  await authPage.fill("#reg-password", "ClearAirPass!2026");
  await authPage.check('input[type="checkbox"]');
  await authPage.click('button[type="submit"]');
  await authPage.waitForTimeout(1500);
  if (authPage.url().includes("/register")) {
    const verifyBtn = authPage.locator("button", { hasText: /Verify|Continue/i }).first();
    if (await verifyBtn.isVisible()) await verifyBtn.click();
  }
  await authPage.waitForURL("**/dashboard**", { timeout: 15000 });
  await authPage.waitForTimeout(800);

  // Save storage state so all locale contexts are cleanly authenticated
  const storageState = await authContext.storageState();
  await authContext.close();

  // 3. Responsive 6-width sweep on default Light EN + Dark EN
  for (const themeMode of ["light", "dark"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState });
    const page = await ctx.newPage();
    if (themeMode === "dark") {
      await page.addInitScript(() => window.localStorage.setItem("clearair_theme", "dark"));
    }
    for (const rPath of ["/", "/dashboard", "/dashboard/daily-plan", "/learn"]) {
      for (const vp of [
        { w: 1440, h: 900 },
        { w: 1280, h: 800 },
        { w: 1024, h: 768 },
        { w: 768, h: 1024 },
        { w: 390, h: 844 },
        { w: 360, h: 780 },
      ]) {
        await page.setViewportSize({ width: vp.w, height: vp.h });
        await page.goto(`${FRONTEND_URL}${rPath}`, { waitUntil: "networkidle" });
        await page.waitForTimeout(350);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth + 2
        );
        assert(!overflow, `Overflow at ${vp.w}px on ${rPath} (${themeMode})`);
        if (vp.w === 1440 && rPath === "/dashboard") {
          results.contrastAudits[`dash_${themeMode}`] = await auditContrast(page);
        }
        if (vp.w === 1440 || vp.w === 390) {
          results.widthsChecked.push(`${themeMode}:${rPath}:${vp.w}`);
        }
      }
    }
    await ctx.close();
  }

  // 4. Multi-locale sweep across en, hi, gu, ur (RTL!), xx (pseudo)
  const LOCALE_ROUTES = [
    { slug: "home", path: "" },
    { slug: "features", path: "/features" },
    { slug: "learn", path: "/learn" },
    { slug: "login", path: "/login" },
    { slug: "dash-overview", path: "/dashboard" },
    { slug: "dash-air-quality", path: "/dashboard/air-quality" },
    { slug: "dash-daily-plan", path: "/dashboard/daily-plan" },
    { slug: "dash-exposure", path: "/dashboard/exposure-advisor" },
    { slug: "dash-indoor", path: "/dashboard/indoor-air" },
    { slug: "dash-assistant", path: "/dashboard/assistant" },
    { slug: "dash-settings", path: "/dashboard/settings" },
  ];

  for (const loc of ["en", "hi", "gu", "ur", "xx"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, storageState });
    const page = await ctx.newPage();
    const leaksAll = {};
    let htmlLangSeen = "";
    let htmlDirSeen = "";
    let hreflangCount = 0;

    for (const rt of LOCALE_ROUTES) {
      const targetUrl = `${FRONTEND_URL}/${loc}${rt.path}`;
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.goto(targetUrl, { waitUntil: "networkidle" });
      await page.waitForTimeout(450);

      const meta = await page.evaluate(() => ({
        lang: document.documentElement.lang,
        dir: document.documentElement.dir,
        hreflangs: document.querySelectorAll('link[rel="alternate"][hreflang]').length,
        overflow: document.documentElement.scrollWidth > window.innerWidth + 2,
        bodyLen: (document.body.innerText || "").trim().length,
      }));
      htmlLangSeen = meta.lang;
      htmlDirSeen = meta.dir;
      hreflangCount = meta.hreflangs;

      assert(meta.bodyLen > 40, `Blank body on ${targetUrl}`);
      assert(!meta.overflow, `Horizontal overflow on ${targetUrl} (1440px)`);
      if (loc === "ur") {
        assert(meta.dir === "rtl", `Expected dir=rtl on ${targetUrl}, got ${meta.dir}`);
      } else {
        assert(meta.dir === "ltr", `Expected dir=ltr on ${targetUrl}, got ${meta.dir}`);
      }

      // Trigger exposure assessment or daily plan sample view so server key strings are checked too
      if (rt.slug === "dash-exposure") {
        const submitBtn = page.locator('button[type="submit"]');
        if (await submitBtn.isVisible()) {
          await submitBtn.click();
          await page.waitForTimeout(900);
        }
      }

      const rawCheck = await page.evaluate(() => {
        const text = document.body.innerText || "";
        return (
          text.includes("serverKeys.") ||
          text.includes("aqiBands.") ||
          text.includes("undefined")
        );
      });
      assert(!rawCheck, `Raw translation key or undefined leaked on ${targetUrl}`);

      const leaks = await findEnglishLeaks(page, loc);
      if (leaks.length > 0) leaksAll[rt.slug] = leaks;

      await page.screenshot({
        path: path.join(I18N_SCREENS, loc, `${rt.slug}-1440.png`),
      });
      if (loc === "en" || loc === "hi" || loc === "ur") {
        await page.screenshot({
          path: path.join(PASS4_AFTER, loc, `${rt.slug}-1440.png`),
        });
      }

      // Check 390px mobile
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(250);
      const mobileOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 2
      );
      assert(!mobileOverflow, `Mobile 390px overflow on ${targetUrl}`);
      await page.screenshot({
        path: path.join(I18N_SCREENS, loc, `${rt.slug}-390.png`),
      });
      if ((loc === "en" || loc === "hi" || loc === "ur") && (rt.slug === "home" || rt.slug === "dash-overview")) {
        await page.screenshot({
          path: path.join(PASS4_AFTER, loc, `${rt.slug}-390.png`),
        });
      }
    }

    results.locales[loc] = {
      lang: htmlLangSeen,
      dir: htmlDirSeen,
      hreflangCount,
      routesTested: LOCALE_ROUTES.length,
      leaksByRoute: leaksAll,
    };
    await ctx.close();
  }

  // 5. Web Vitals Mobile Benchmarks (en, hi, ur - Background ON vs Background OFF)
  for (const loc of ["en", "hi", "ur"]) {
    const ctxOn = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
    });
    const pOn = await ctxOn.newPage();
    const vitalsOn = await measureVitals(pOn, `${FRONTEND_URL}/${loc}`);
    await ctxOn.close();

    const ctxOff = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
    });
    await ctxOff.addInitScript(() => window.localStorage.setItem("clearair_bg_mode", "off"));
    const pOff = await ctxOff.newPage();
    const vitalsOff = await measureVitals(pOff, `${FRONTEND_URL}/${loc}`);
    await ctxOff.close();

    results.vitalsMobile[loc] = { backgroundOn: vitalsOn, backgroundOff: vitalsOff };
  }

  await browser.close();
  await fs.writeFile(
    "/Users/harsh/Desktop/Promptwars/docs/redesign/pass4/qa_results.json",
    JSON.stringify(results, null, 2),
    "utf8"
  );
  console.log("PASS 4 QA SUITE COMPLETED:", JSON.stringify(results, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
