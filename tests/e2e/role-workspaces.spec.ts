import { expect, test, type Page } from '@playwright/test';
import { loginAsTestUser } from './support/auth';
import { assertNoAxeViolations } from './support/axe';

const heading = 'Hospital Operations Command Center';

const firstTaskPages = ['/dashboard', '/operations/room-status', '/operations/cases', '/rtdc/bed-tracking', '/rtdc/unit-huddle',
  '/rtdc/predictions/discharge', '/improvement/bottlenecks', '/improvement/pdsa/create', '/analytics/or-utilization'];

async function openCommand(page: Page, query = '') {
  await page.goto(`/dashboard${query}`, { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: heading })).toBeVisible();
}

async function signOut(page: Page) {
  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('menuitem', { name: 'Logout' }).click();
  await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();
}

test.describe('Role-aware workspaces', () => {
  test('each role gets its own first task and only the tools it may open', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 800 });
    await loginAsTestUser(page, 'e2e_ed_nurse');
    await expect(page.locator('.z-desk-actions').getByRole('link').first()).toHaveAttribute('href', '/ed/operations/triage');
    await page.getByRole('button', { name: 'Workspaces' }).click();
    await expect(page.getByRole('tab').first()).toHaveAccessibleName(/Emergency/);
    await expect(page.getByRole('link', { name: 'Integrations' })).toHaveCount(0);
    for (const denied of ['/integrations', '/admin']) {
      expect((await page.request.get(denied)).status(), denied).toBe(403);
    }
    await page.keyboard.press('Escape');

    // The same browser, handed to the next person.
    await signOut(page);
    await loginAsTestUser(page, 'e2e_house_supervisor');
    await expect(page.locator('.z-desk-actions').getByRole('link').first()).toHaveAttribute('href', '/rtdc/bed-tracking');
  });

  test('a duty chosen by one account does not reach the next', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 800 });
    await loginAsTestUser(page);
    await page.evaluate(() => {
      sessionStorage.setItem('leak-check', 'kept');
    });
    await signOut(page);
    await loginAsTestUser(page, 'e2e_ed_nurse');
    const stored = await page.evaluate(() => ({
      tab: sessionStorage.getItem('leak-check'),
      duty: sessionStorage.getItem('zephyrus.duty'),
    }));
    expect(stored.tab).toBe('kept');
    expect(stored.duty === null || JSON.parse(stored.duty).state?.role == null).toBe(true);
    await expect(page.locator('.z-desk-actions').getByRole('link').first()).toHaveAttribute('href', '/ed/operations/triage');
  });
});

test.describe('Command center resilience', () => {
  test('a failed refresh turns stale, keeps the last figures and recovers', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 900 });
    await loginAsTestUser(page);
    await page.clock.install();
    await openCommand(page);
    const panels = page.locator('.z-overview .z-domain');
    await expect(panels.first()).toBeVisible();
    const before = await panels.first().innerText();

    await page.route('**/api/cockpit/snapshot', (route) => route.fulfill({ status: 503, body: '{}' }));
    await page.clock.fastForward('03:00');
    const alert = page.getByRole('alert').filter({ hasText: 'Live updates interrupted' });
    await expect(alert).toBeVisible();
    expect(await panels.first().innerText()).toBe(before);

    // Recover with the real payload, stamped by the advanced browser clock.
    const now = await page.evaluate(() => new Date().toISOString());
    await page.unroute('**/api/cockpit/snapshot');
    await page.route('**/api/cockpit/snapshot', async (route) => {
      const response = await route.fetch({ headers: { ...route.request().headers(), 'if-none-match': '' } });
      const body = await response.json();
      await route.fulfill({ response, json: { ...body, asOf: now, generatedAtIso: now } });
    });
    await alert.getByRole('button').click();
    await expect(alert).toHaveCount(0);
  });

  test('the full brief is the one composed on the command center', async ({ page }) => {
    await loginAsTestUser(page);
    await openCommand(page);
    await page.getByRole('button', { name: 'Cockpit' }).click();
    await page.getByRole('tab', { name: 'Executive' }).click();
    await page.keyboard.press('Escape');
    const panel = page.getByTestId('cockpit-executive-brief');
    await panel.getByRole('button', { name: 'Compose brief' }).click();
    const link = panel.getByRole('link', { name: /full brief/i });
    await expect(link).toHaveAttribute('href', /\?run=\d+$/);
    const headline = await panel.locator('p').first().innerText();

    const composed: string[] = [];
    page.on('request', (request) => { if (request.url().endsWith('/executive-briefing/run')) composed.push(request.url()); });
    await link.click();
    await expect(page.getByRole('heading', { level: 1, name: 'Executive Operations Brief' })).toBeVisible();
    await expect(page.getByText(headline, { exact: true })).toBeVisible();
    expect(composed).toEqual([]);
  });

  test('a drill link survives scrolling and Back closes it', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 700 });
    await loginAsTestUser(page);
    await openCommand(page);
    await page.locator('.z-overview .z-domain > button').first().click();
    await expect(page).toHaveURL(/drill=/);
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.mouse.move(683, 350);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(600);
    await expect(page).toHaveURL(/drill=/);
    await page.goBack();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page).not.toHaveURL(/drill=/);
  });

  test('the shared wall ignores drill and patient links and offers no controls', async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1080 });
    await loginAsTestUser(page);
    await openCommand(page, '?display=wall&drill=ed&patient=ptok_abcdef1234567890abcdef12');
    // Inertia writes the address into history after mount, so look again later.
    await page.waitForTimeout(1_000);
    expect(new URL(page.url()).search).toBe('?display=wall');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('navigation')).toHaveCount(0);
    await expect(page.locator('.z-desk-actions')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'User menu' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });
});

test.describe('Display preferences', () => {
  test('fits at 200% and 400% zoom and stays opaque in forced colors', async ({ page }) => {
    await loginAsTestUser(page);
    // A 1280 px window zoomed to 200% and 400% lays out at 640 and 320 px.
    for (const [width, height] of [[640, 400], [320, 256]] as const) {
      await page.setViewportSize({ width, height });
      await openCommand(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `${width}px`).toBeLessThanOrEqual(0);
    }

    await page.setViewportSize({ width: 1366, height: 800 });
    await page.emulateMedia({ forcedColors: 'active' });
    await openCommand(page);
    expect(await page.locator('.z-glass-nav').first().evaluate((node) => getComputedStyle(node).backdropFilter)).toBe('none');
    await page.keyboard.press('Control+k');
    const search = page.getByRole('dialog').getByRole('combobox');
    await expect(search).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(search).toHaveCount(0);
  });

  test('the interrupted-updates banner is readable in both themes', async ({ page }) => {
    await loginAsTestUser(page);
    await page.clock.install();
    for (const dark of [true, false]) {
      await page.evaluate((value) => localStorage.setItem('darkMode', String(value)), dark);
      await openCommand(page);
      await page.route('**/api/cockpit/snapshot', (route) => route.fulfill({ status: 503, body: '{}' }));
      await page.clock.fastForward('03:00');
      await expect(page.getByRole('alert').filter({ hasText: 'Live updates interrupted' })).toBeVisible();
      await assertNoAxeViolations(page, `/dashboard interrupted (${dark ? 'dark' : 'light'})`);
      await page.unroute('**/api/cockpit/snapshot');
    }
  });

  test('first-task pages fit at 200% zoom, on a landscape tablet and at 1920 px', async ({ page }) => {
    test.setTimeout(180_000);
    await loginAsTestUser(page);
    for (const path of [...firstTaskPages, '/rtdc/predictions/risk', '/admin/cockpit/thresholds']) {
      await page.goto(path, { waitUntil: 'networkidle' });
      for (const [width, height] of [[640, 400], [1024, 768], [1920, 1080]] as const) {
        await page.setViewportSize({ width, height });
        await expect.soft(page.getByRole('heading', { level: 1 }), `${path} at ${width}px`).toHaveCount(1);
        await expect.soft.poll(() => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), { message: `${path} at ${width}px` }).toBeLessThanOrEqual(0);
      }
    }
  });

  for (const theme of ['dark', 'light'] as const) {
    test(`first-task pages have no detectable WCAG 2.2 AA violations (${theme})`, async ({ page }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: 1366, height: 900 });
      await page.addInitScript((dark) => localStorage.setItem('darkMode', String(dark)), theme === 'dark');
      await loginAsTestUser(page);
      for (const path of firstTaskPages) {
        await test.step(path, async () => {
          await page.goto(path, { waitUntil: 'networkidle' });
          await expect.soft(assertNoAxeViolations(page, `${path} (${theme})`)).resolves.toBeUndefined();
        });
      }
    });
  }
});
