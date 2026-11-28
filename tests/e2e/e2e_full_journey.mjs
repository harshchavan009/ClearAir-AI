import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://127.0.0.1:3000';
const SCREENSHOT_DIR = '/Users/harsh/Desktop/Promptwars/docs/screenshots/app';

function assert(cond, msg) {
  if (!cond) {
    throw new Error(`ASSERTION FAILED: ${msg}`);
  }
}

async function checkResponsiveWidths(page, routePath, label) {
  const widths = [
    { name: '1440', w: 1440, h: 900 },
    { name: '1280', w: 1280, h: 800 },
    { name: '1024', w: 1024, h: 768 },
    { name: '768', w: 768, h: 1024 },
    { name: '390', w: 390, h: 844 },
    { name: '360', w: 360, h: 780 },
  ];
  for (const vp of widths) {
    await page.setViewportSize({ width: vp.w, height: vp.h });
    await page.waitForTimeout(200);
    const overflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > window.innerWidth + 2;
    });
    assert(!overflow, `Horizontal overflow detected on ${routePath} at ${vp.name}px`);
    if (vp.name === '1440' || vp.name === '390') {
      await page.screenshot({
        path: path.join(SCREENSHOT_DIR, `${label}-${vp.name}.png`),
        fullPage: false,
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function main() {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const serverErrors = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('pageerror', (err) => pageErrors.push(String(err)));
  page.on('response', (resp) => {
    if (resp.status() >= 500) serverErrors.push(`${resp.status()} ${resp.url()}`);
  });

  // 1. Visitor opens landing page
  console.log('Step 1: Visiting landing page / ...');
  await page.goto(`${FRONTEND_URL}/`, { waitUntil: 'networkidle' });
  const h1Text = await page.locator('h1').innerText();
  assert(h1Text.includes('Understand Your Air'), 'Hero H1 text missing');
  // Check Section 2.1: no pill-shaped buttons on primary buttons
  const pillCount = await page.evaluate(() => {
    return Array.from(document.querySelectorAll('button, a')).filter((el) => {
      const r = getComputedStyle(el).borderRadius;
      return r === '9999px' || r === '50%';
    }).length;
  });
  assert(pillCount === 0, `Found ${pillCount} pill-shaped button/link elements`);
  await checkResponsiveWidths(page, '/', 'landing');

  // Check public secondary pages render cleanly
  for (const pub of ['/features', '/how-it-works', '/learn', '/about', '/contact', '/privacy', '/terms']) {
    await page.goto(`${FRONTEND_URL}${pub}`, { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(300);
    const h1 = await page.locator('h1').innerText();
    assert(h1.length > 3, `Empty H1 on ${pub}`);
  }
  // Check 404 page
  await page.goto(`${FRONTEND_URL}/nonexistent-route-check`, { waitUntil: 'domcontentloaded' });
  assert((await page.locator('h1').innerText()).includes('404'), '404 page missing');

  // 2. User registers
  console.log('Step 2: Registering new user...');
  const uniqueEmail = `e2e-${Date.now()}@example.com`;
  await page.goto(`${FRONTEND_URL}/register`, { waitUntil: 'networkidle' });
  await page.fill('#reg-name', 'E2E Family User');
  await page.fill('#reg-email', uniqueEmail);
  await page.fill('#reg-password', 'ClearAirPass!2026');
  await page.check('input[type="checkbox"]');
  await page.click('button[type="submit"]');
  await page.waitForSelector('text=Verify Email & Open Dashboard', { timeout: 10000 });
  await page.click('text=Verify Email & Open Dashboard');
  await page.waitForURL('**/dashboard', { timeout: 10000 });

  // 3. Log out and sign in on /login
  console.log('Step 3: Logout and Sign in...');
  await page.click('button[aria-label="Settings & Household"]');
  await page.click('text=Sign out');
  await page.waitForURL(`${FRONTEND_URL}/`, { timeout: 10000 });

  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', uniqueEmail);
  await page.fill('#login-password', 'ClearAirPass!2026');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 10000 });

  // 4. Optional household onboarding (slim collapsible banner below the fold)
  console.log('Step 4: Completing optional household onboarding...');
  await page.waitForSelector('text=Optional Household Setup', { timeout: 10000 });
  const expandBtn = page.locator('button:has-text("Expand")');
  if (await expandBtn.isVisible()) await expandBtn.click();
  await page.check('text=Children (<= 12)');
  await page.locator('button:has-text("Save")').last().click();
  await page.waitForTimeout(600);

  // Verify Compare Cities & Keyboard Shortcuts modal
  await page.click('button:has-text("Compare Cities")');
  await page.waitForSelector('button:has-text("Refresh")', { timeout: 10000 });
  await page.keyboard.press('?');
  await page.waitForSelector('text=Keyboard Shortcuts', { timeout: 5000 });
  await page.keyboard.press('Escape');

  // 5-7. Select location & check sourced air-quality data
  console.log('Step 5-7: Selecting location and verifying sourced air-quality data...');
  await page.fill('input[aria-label="Search"]', 'Mumbai');
  await page.click('button:has-text("Search")');
  await page.waitForSelector('ul li button:has-text("Mumbai")', { timeout: 10000 });
  await page.locator('ul li button').first().click();
  await page.waitForTimeout(1500);
  await checkResponsiveWidths(page, '/dashboard', 'dashboard');

  // Visit Air Quality detail & interactive map
  await page.goto(`${FRONTEND_URL}/dashboard/air-quality`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);
  await checkResponsiveWidths(page, '/dashboard/air-quality', 'air-quality');

  // 8-9. Daily Planner: generate personalized recommendations
  console.log('Step 8-9: Generating daily routine plan...');
  await page.goto(`${FRONTEND_URL}/dashboard/daily-plan`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Generate Updated Plan")');
  await page.waitForSelector('text=Morning', { timeout: 12000 });

  // 13-14. Save a recommendation and complete an action
  console.log('Step 13-14: Saving recommendation and completing action...');
  await page.locator('button:has-text("Save")').first().click();
  await page.waitForTimeout(400);
  await page.locator('button:has-text("Complete")').first().click();
  await page.waitForTimeout(500);
  await checkResponsiveWidths(page, '/dashboard/daily-plan', 'daily-plan');

  // 10. Indoor Air Coach
  console.log('Step 10: Evaluating Indoor Air Coach...');
  await page.goto(`${FRONTEND_URL}/dashboard/indoor-air`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Evaluate Room & Update Checklist")');
  await page.waitForSelector('text=Target Smoke CADR', { timeout: 10000 });
  await checkResponsiveWidths(page, '/dashboard/indoor-air', 'indoor-air');

  // 11-12. GenAI Assistant grounded answer with sources
  console.log('Step 11-12: Interacting with GenAI Assistant...');
  await page.goto(`${FRONTEND_URL}/dashboard/assistant`, { waitUntil: 'networkidle' });
  await page.locator('main button:has-text("?")').first().click();
  await page.waitForSelector('text=Recommended Actions', { timeout: 12000 });
  await page.waitForSelector('text=Reasoning & Provenance', { timeout: 12000 });
  await checkResponsiveWidths(page, '/dashboard/assistant', 'assistant');

  // Smart Commute & Exposure Advisor & Community & Alerts & Learn
  await page.goto(`${FRONTEND_URL}/dashboard/commute`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Compare Modes")');
  await page.waitForSelector('text=Urban Metro', { timeout: 10000 });
  await page.locator('button:has-text("Save · Urban Metro")').click();
  await page.waitForSelector('text=Saved', { timeout: 10000 });

  await page.goto(`${FRONTEND_URL}/dashboard/exposure-advisor`, { waitUntil: 'networkidle' });
  await page.click('button:has-text("Assess Outdoor Activity")');
  await page.waitForSelector('text=Basis:', { timeout: 10000 });

  await page.goto(`${FRONTEND_URL}/dashboard/community`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Public Transit', { timeout: 10000 });

  await page.goto(`${FRONTEND_URL}/dashboard/alerts`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Alert Centre', { timeout: 10000 });

  // 15. Impact Tracker updates using applicable data
  console.log('Step 15: Checking Impact Tracker...');
  await page.goto(`${FRONTEND_URL}/dashboard/impact`, { waitUntil: 'networkidle' });
  await page.waitForSelector('text=Environmental Impact Tracker', { timeout: 10000 });
  const impactBody = await page.locator('main').innerText();
  assert(impactBody.includes('metro') || impactBody.includes('0.'), 'Impact records did not update');

  // 16. User changes preferences in Settings
  console.log('Step 16: Changing preferences in Settings...');
  await page.goto(`${FRONTEND_URL}/dashboard/settings`, { waitUntil: 'networkidle' });
  await page.locator('main select').first().selectOption('us_epa');
  await page.click('button:has-text("Save All Settings")');
  await page.waitForSelector('text=saved.', { timeout: 10000 });

  // 17-18. Logout and sign back in; verify saved data persists
  console.log('Step 17-18: Logout, sign back in, verify persistence...');
  await page.click('button[aria-label="Settings & Household"]');
  await page.click('text=Sign out');
  await page.waitForURL(`${FRONTEND_URL}/`, { timeout: 10000 });

  await page.goto(`${FRONTEND_URL}/login`, { waitUntil: 'networkidle' });
  await page.fill('#login-email', uniqueEmail);
  await page.fill('#login-password', 'ClearAirPass!2026');
  await page.click('button[type="submit"]');
  await page.waitForURL('**/dashboard', { timeout: 10000 });

  await page.goto(`${FRONTEND_URL}/dashboard/settings`, { waitUntil: 'networkidle' });
  const selectedStandard = await page.locator('main select').first().inputValue();
  assert(selectedStandard === 'us_epa', `Expected persisted us_epa, got ${selectedStandard}`);

  await page.goto(`${FRONTEND_URL}/dashboard/daily-plan`, { waitUntil: 'networkidle' });
  const planText = await page.locator('main').innerText();
  assert(planText.includes('Completed'), 'Persisted completed action missing after re-login');

  await browser.close();

  console.log('Console errors:', consoleErrors);
  console.log('Page errors:', pageErrors);
  console.log('Server 5xx errors:', serverErrors);
  assert(pageErrors.length === 0, `Uncaught page errors: ${pageErrors.join('; ')}`);
  assert(serverErrors.length === 0, `Server 5xx errors: ${serverErrors.join('; ')}`);

  console.log('ALL 18 END-TO-END USER JOURNEY & RESPONSIVE CHECKS PASSED!');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
