import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:3000';
const OUT_DIR = process.env.REDESIGN_OUT_DIR || '/Users/harsh/Desktop/Promptwars/docs/redesign/after';
const SIX_WIDTHS = [1440, 1280, 1024, 768, 390, 360];

const PUBLIC_ROUTES = [
  { slug: 'home', path: '/' },
  { slug: 'features', path: '/features' },
  { slug: 'how-it-works', path: '/how-it-works' },
  { slug: 'learn-public', path: '/learn' },
  { slug: 'about', path: '/about' },
  { slug: 'credits', path: '/credits' },
  { slug: 'contact', path: '/contact' },
  { slug: 'login', path: '/login' },
  { slug: 'register', path: '/register' },
  { slug: 'privacy', path: '/privacy' },
  { slug: 'terms', path: '/terms' },
];

const DASHBOARD_ROUTES = [
  { slug: 'dash-overview', path: '/dashboard' },
  { slug: 'dash-air-quality', path: '/dashboard/air-quality' },
  { slug: 'dash-daily-plan', path: '/dashboard/daily-plan' },
  { slug: 'dash-indoor-air', path: '/dashboard/indoor-air' },
  { slug: 'dash-sustainable', path: '/dashboard/sustainable-living' },
  { slug: 'dash-commute', path: '/dashboard/commute' },
  { slug: 'dash-exposure', path: '/dashboard/exposure-advisor' },
  { slug: 'dash-assistant', path: '/dashboard/assistant' },
  { slug: 'dash-impact', path: '/dashboard/impact' },
  { slug: 'dash-community', path: '/dashboard/community' },
  { slug: 'dash-learn', path: '/dashboard/learn' },
  { slug: 'dash-alerts', path: '/dashboard/alerts' },
  { slug: 'dash-settings', path: '/dashboard/settings' },
];

function relLuminance(rgbStr) {
  const m = rgbStr.match(/\d+(\.\d+)?/g);
  if (!m || m.length < 3) return null;
  const [r, g, b] = [Number(m[0]) / 255, Number(m[1]) / 255, Number(m[2]) / 255].map((c) =>
    c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg, bg) {
  const l1 = relLuminance(fg);
  const l2 = relLuminance(bg);
  if (l1 === null || l2 === null) return null;
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return Number(((hi + 0.05) / (lo + 0.05)).toFixed(2));
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));

  const results = { routes: [], axe: [], checks: {} };

  for (const r of PUBLIC_ROUTES) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'load' });
    await page.waitForTimeout(r.path === '/' ? 1500 : 800);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-1440.png`), fullPage: false });

    const stats = await page.evaluate(() => {
      const txt = document.body.innerText || '';
      const hasEmDash = txt.includes('\u2014');
      const pills = Array.from(document.querySelectorAll('button, a')).filter((el) => {
        const br = getComputedStyle(el).borderRadius;
        return br === '9999px' || br === '50%';
      }).length;
      return {
        fontFamily: getComputedStyle(document.body).fontFamily,
        hasEmDash,
        pills,
        overflow1440: document.documentElement.scrollWidth > window.innerWidth + 2,
      };
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-390.png`), fullPage: false });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
    results.routes.push({ route: r.path, ...stats, overflow390 });
  }

  // Run 6-width check on landing page + axe check
  await page.goto(`${BASE_URL}/`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const landingWidths = {};
  for (const w of SIX_WIDTHS) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(200);
    landingWidths[w] = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
  }
  results.checks.landingSixWidthsNoOverflow = landingWidths;

  await page.setViewportSize({ width: 1440, height: 900 });
  const axeHome = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  results.axe.push({ route: '/', violations: axeHome.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })) });

  // Login to Demo Session
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'load' });
  await page.click('button:has-text("Launch Instant Demo Mode Session")');
  await page.waitForURL('**/dashboard', { timeout: 15000 });
  await page.waitForTimeout(1200);

  // Verify Demo banner button WCAG AA contrast
  const demoBtnContrast = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button'));
    const target = btns.find((b) => b.innerText.includes('Switch to Live Providers'));
    if (!target) return null;
    const cs = getComputedStyle(target);
    return { color: cs.color, bg: cs.backgroundColor };
  });
  results.checks.demoBannerContrast = demoBtnContrast
    ? { ...demoBtnContrast, ratio: contrastRatio(demoBtnContrast.color, demoBtnContrast.bg) }
    : null;

  // Capture all 13 dashboard routes in Light mode & check raw enum leaks
  for (const r of DASHBOARD_ROUTES) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-1440.png`), fullPage: false });

    const stats = await page.evaluate(() => {
      const mainText = document.querySelector('main')?.innerText || '';
      const rawTokens = ['standard_day', 'demo_fixture', 'CPCB_INDIA', 'modeled_forecast', 'station_measurement']
        .filter((tok) => mainText.includes(tok));
      const officialInDemo = mainText.includes('Official CPCB India NAQI') || mainText.includes('CPCB India NAQI (Official)');
      const hasEmDash = mainText.includes('\u2014');
      return {
        rawTokens,
        officialInDemo,
        hasEmDash,
        overflow1440: document.documentElement.scrollWidth > window.innerWidth + 2,
      };
    });

    const sixWidthsOk = {};
    if (['/dashboard', '/dashboard/air-quality', '/dashboard/settings'].includes(r.path)) {
      for (const w of SIX_WIDTHS) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(180);
        sixWidthsOk[w] = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 2);
      }
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-390.png`), fullPage: false });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);

    results.routes.push({ route: r.path, ...stats, sixWidthsOk, overflow390 });
  }

  // Dark Mode spot-check screenshots + Axe check on /dashboard
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const axeDash = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  results.axe.push({ route: '/dashboard', violations: axeDash.violations.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.length })) });

  await page.click('button[aria-label="Set theme to dark"]');
  await page.waitForTimeout(700);
  await page.screenshot({ path: path.join(OUT_DIR, 'dash-overview-dark-1440.png'), fullPage: false });
  await page.goto(`${BASE_URL}/dashboard/air-quality`, { waitUntil: 'load' });
  await page.waitForTimeout(1200);
  await page.screenshot({ path: path.join(OUT_DIR, 'dash-air-quality-dark-1440.png'), fullPage: false });
  await page.click('button[aria-label="Set theme to light"]');

  await browser.close();
  results.checks.consoleErrorCount = consoleErrors.length;
  results.checks.pageErrorCount = pageErrors.length;
  results.checks.consoleErrors = consoleErrors;
  results.checks.pageErrors = pageErrors;

  await fs.writeFile(path.join(OUT_DIR, 'audit-metrics.json'), JSON.stringify(results, null, 2));
  console.log('Verification complete:', JSON.stringify(results.checks, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
