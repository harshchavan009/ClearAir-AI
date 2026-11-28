import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const OUT_DIR = '/Users/harsh/Desktop/Promptwars/docs/screenshots/reference';
const REPORT_JSON = '/Users/harsh/Desktop/Promptwars/docs/screenshots/reference/metrics.json';

const SITES = [
  { slug: 'stripe', name: 'Stripe', url: 'https://stripe.com/' },
  { slug: 'linear', name: 'Linear', url: 'https://linear.app/' },
  { slug: 'iqair', name: 'IQAir', url: 'https://www.iqair.com/' },
  { slug: 'plumelabs', name: 'Plume Labs', url: 'https://plumelabs.com/air/' },
  { slug: 'purpleair', name: 'PurpleAir', url: 'https://www.purpleair.com/' },
  { slug: 'airnow', name: 'AirNow', url: 'https://www.airnow.gov/' },
  { slug: 'vercel', name: 'Vercel', url: 'https://vercel.com/' },
];

async function inspectViewport(context, site, viewport, label) {
  const page = await context.newPage();
  await page.setViewportSize(viewport);
  const result = {
    slug: site.slug,
    label,
    viewport,
    url: site.url,
    status: null,
    finalUrl: null,
    title: null,
    error: null,
    metrics: null,
  };
  try {
    const resp = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    result.status = resp ? resp.status() : null;
    await page.waitForTimeout(2500);
    result.finalUrl = page.url();
    result.title = await page.title();

    const screenshotPath = path.join(OUT_DIR, `${site.slug}-${label}.png`);
    await page.screenshot({ path: screenshotPath, fullPage: false });

    if (label === 'desktop') {
      const fullPath = path.join(OUT_DIR, `${site.slug}-desktop-mid.png`);
      await page.evaluate(() => window.scrollTo(0, Math.min(900, document.body.scrollHeight * 0.35)));
      await page.waitForTimeout(700);
      await page.screenshot({ path: fullPath, fullPage: false });
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.waitForTimeout(300);
    }

    result.metrics = await page.evaluate(() => {
      const pickStyle = (el) => {
        if (!el) return null;
        const s = getComputedStyle(el);
        const r = el.getBoundingClientRect();
        return {
          text: (el.innerText || '').trim().slice(0, 120),
          fontFamily: s.fontFamily,
          fontSize: s.fontSize,
          fontWeight: s.fontWeight,
          lineHeight: s.lineHeight,
          letterSpacing: s.letterSpacing,
          color: s.color,
          backgroundColor: s.backgroundColor,
          padding: `${s.paddingTop} ${s.paddingRight} ${s.paddingBottom} ${s.paddingLeft}`,
          borderRadius: s.borderRadius,
          width: Math.round(r.width),
          height: Math.round(r.height),
        };
      };

      const h1 = document.querySelector('h1');
      const h2 = document.querySelector('h2');
      const header = document.querySelector('header, nav');
      const main = document.querySelector('main') || document.body;
      const primaryBtn = document.querySelector('a[href], button');
      const buttons = Array.from(document.querySelectorAll('a, button'))
        .filter((el) => {
          const s = getComputedStyle(el);
          const bg = s.backgroundColor;
          return bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent' && el.getBoundingClientRect().height > 28;
        })
        .slice(0, 5)
        .map(pickStyle);

      const sections = Array.from(document.querySelectorAll('section')).slice(0, 6).map((sec) => {
        const s = getComputedStyle(sec);
        return {
          paddingTop: s.paddingTop,
          paddingBottom: s.paddingBottom,
          backgroundColor: s.backgroundColor,
          height: Math.round(sec.getBoundingClientRect().height),
        };
      });

      const bodyStyle = getComputedStyle(document.body);
      const navLinks = Array.from(document.querySelectorAll('header a, nav a'))
        .slice(0, 10)
        .map((a) => (a.innerText || '').trim())
        .filter(Boolean);

      const animationsCount = document.getAnimations ? document.getAnimations().length : 0;
      const svgCount = document.querySelectorAll('svg').length;
      const canvasCount = document.querySelectorAll('canvas').length;
      const horizOverflow = document.documentElement.scrollWidth > window.innerWidth;

      return {
        body: {
          fontFamily: bodyStyle.fontFamily,
          fontSize: bodyStyle.fontSize,
          lineHeight: bodyStyle.lineHeight,
          color: bodyStyle.color,
          backgroundColor: bodyStyle.backgroundColor,
        },
        h1: pickStyle(h1),
        h2: pickStyle(h2),
        header: header ? {
          height: Math.round(header.getBoundingClientRect().height),
          position: getComputedStyle(header).position,
          backgroundColor: getComputedStyle(header).backgroundColor,
          navLinks,
        } : null,
        buttons,
        sections,
        mainMaxWidth: getComputedStyle(main).maxWidth,
        svgCount,
        canvasCount,
        animationsCount,
        horizOverflow,
        scrollHeight: document.documentElement.scrollHeight,
      };
    });
  } catch (err) {
    result.error = String(err?.message || err);
  } finally {
    await page.close();
  }
  return result;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  });
  const results = [];
  for (const site of SITES) {
    console.log(`Inspecting ${site.name} (${site.url})...`);
    const desktop = await inspectViewport(context, site, { width: 1440, height: 900 }, 'desktop');
    const mobile = await inspectViewport(context, site, { width: 390, height: 844 }, 'mobile');
    results.push({ site: site.name, slug: site.slug, url: site.url, desktop, mobile });
  }
  await browser.close();
  await fs.writeFile(REPORT_JSON, JSON.stringify(results, null, 2));
  console.log('Done. Wrote', REPORT_JSON);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
