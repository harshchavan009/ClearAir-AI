import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const BASE_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:3000';
const OUT_DIR = process.env.OUT_DIR || '/Users/harsh/Desktop/Promptwars/docs/redesign/before';

const PUBLIC_ROUTES = [
  { slug: 'home', path: '/' },
  { slug: 'features', path: '/features' },
  { slug: 'how-it-works', path: '/how-it-works' },
  { slug: 'learn-public', path: '/learn' },
  { slug: 'about', path: '/about' },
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

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const auditFindings = [];

  for (const r of PUBLIC_ROUTES) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-1440.png`), fullPage: false });

    const stats = await page.evaluate(() => {
      const main = document.querySelector('main');
      const bodyStyle = getComputedStyle(document.body);
      const h1 = document.querySelector('h1');
      const h1Style = h1 ? getComputedStyle(h1) : null;
      return {
        fontFamily: bodyStyle.fontFamily,
        h1Font: h1Style ? `${h1Style.fontSize} / ${h1Style.fontWeight} / ${h1Style.letterSpacing}` : null,
        mainWidth: main ? Math.round(main.getBoundingClientRect().width) : null,
        overflow1440: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(250);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-390.png`), fullPage: false });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    auditFindings.push({ route: r.path, ...stats, overflow390 });
  }

  // Launch Demo session on /login to capture all 13 dashboard routes cleanly
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Launch Instant Demo Mode Session")');
  await page.waitForURL('**/dashboard', { timeout: 15000 });
  await page.waitForTimeout(1000);

  for (const r of DASHBOARD_ROUTES) {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-1440.png`), fullPage: false });

    const stats = await page.evaluate(() => {
      const main = document.querySelector('main');
      const cards = Array.from(document.querySelectorAll('main > div > div')).slice(0, 6);
      const mainText = (main?.innerText || '').slice(0, 2000);
      const rawTokensFound = ['standard_day', 'demo_fixture', 'CPCB_INDIA', 'affordable', 'free'].filter((t) =>
        mainText.includes(t)
      );
      return {
        mainWidth: main ? Math.round(main.getBoundingClientRect().width) : null,
        childWidthMax: cards.reduce((acc, el) => Math.max(acc, Math.round(el.getBoundingClientRect().width)), 0),
        rawTokensFound,
        overflow1440: document.documentElement.scrollWidth > window.innerWidth,
      };
    });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(OUT_DIR, `${r.slug}-390.png`), fullPage: false });
    const overflow390 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    auditFindings.push({ route: r.path, ...stats, overflow390 });
  }

  await browser.close();
  await fs.writeFile(path.join(OUT_DIR, 'audit-metrics.json'), JSON.stringify(auditFindings, null, 2));
  console.log('Captured', auditFindings.length, 'routes to', OUT_DIR);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
