import { expect, test, type Page } from '@playwright/test';
import { loginAsTestUser, type StaffAccount } from './support/auth';
import { assertNoAxeViolations } from './support/axe';

/**
 * The five roles the redesign was walked as. Each one signs in, lands on the
 * command center, follows its own first shortcut and then opens the pages it
 * works from, in both themes. The Patient Flow 4D Navigator is dark-only by
 * ruling and is not part of these paths.
 */
const walkthroughs: ReadonlyArray<{ role: string; account: StaffAccount; pages: readonly string[]; refused?: string }> = [
  {
    role: 'charge nurse',
    account: 'e2e_charge_nurse',
    pages: ['/rtdc/bed-tracking', '/rtdc/unit-huddle', '/rtdc/bed-placement', '/rtdc/predictions/discharge', '/rtdc/virtual-rounds'],
    refused: '/admin',
  },
  {
    role: 'bed manager',
    account: 'e2e_bed_manager',
    pages: ['/rtdc/bed-tracking', '/rtdc/bed-placement', '/rtdc/global-huddle', '/rtdc/service-huddle', '/transport/requests'],
    refused: '/admin',
  },
  {
    role: 'perioperative manager',
    account: 'e2e_periop_manager',
    pages: ['/operations/room-status', '/operations/cases', '/operations/block-schedule', '/predictions/forecast', '/analytics/or-utilization'],
    refused: '/admin',
  },
  {
    role: 'executive',
    account: 'e2e_executive',
    pages: ['/ops/executive-brief', '/ops/agent-inbox', '/analytics', '/rtdc/analytics/trends'],
    refused: '/admin',
  },
  {
    role: 'administrator',
    account: 'e2e_administrator',
    pages: ['/admin', '/users', '/admin/branding', '/admin/roles-capabilities', '/admin/access-reviews', '/admin/cockpit/thresholds'],
  },
];

/** What every page on a walkthrough must hold to, whatever it shows. */
async function expectUsablePage(page: Page, path: string, label: string) {
  const response = await page.goto(path, { waitUntil: 'domcontentloaded' });
  expect.soft(response?.status(), `${label}: ${path} opens`).toBe(200);
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
  await expect.soft(page.getByRole('heading', { level: 1 }), `${label}: ${path} has one page heading`).toHaveCount(1);
  await expect.soft(page.getByRole('main'), `${label}: ${path} has one main region`).toHaveCount(1);
  const layout = await page.evaluate(() => {
    const main = document.querySelector('main') ?? document.body;
    const small = [...main.querySelectorAll('*')].filter((el) => el.childElementCount === 0
      && (el.textContent ?? '').trim() !== ''
      && el.getClientRects().length > 0
      && parseFloat(getComputedStyle(el).fontSize) < 12);
    return {
      overflow: document.documentElement.scrollWidth - window.innerWidth,
      smallText: small.slice(0, 3).map((el) => (el.textContent ?? '').trim().slice(0, 40)),
    };
  });
  expect.soft(layout.overflow, `${label}: ${path} does not scroll sideways`).toBeLessThanOrEqual(0);
  expect.soft(layout.smallText, `${label}: ${path} has no text under 12px`).toEqual([]);
}

for (const { role, account, pages, refused } of walkthroughs) {
  for (const theme of ['dark', 'light'] as const) {
    test(`${role} walkthrough (${theme})`, async ({ page }) => {
      test.setTimeout(180_000);
      const label = `${role}, ${theme}`;
      const scriptErrors: string[] = [];
      page.on('pageerror', (error) => scriptErrors.push(`${page.url()}: ${String(error).slice(0, 200)}`));

      await page.setViewportSize({ width: 1600, height: 1000 });
      await page.addInitScript((dark) => localStorage.setItem('darkMode', String(dark)), theme === 'dark');
      await loginAsTestUser(page, account);

      // Lands on the command center, in the theme chosen.
      await expect(page.getByRole('heading', { level: 1, name: 'Hospital Operations Command Center' })).toBeVisible();
      await expect(page.locator('html')).toHaveClass(theme === 'dark' ? /(^|\s)dark(\s|$)/ : /^(?!.*(^|\s)dark(\s|$))/);
      await expect.soft(assertNoAxeViolations(page, `/dashboard (${label})`)).resolves.toBeUndefined();

      // The desk's first shortcut, where the role has one, is a page it may open.
      const shortcut = page.locator('.z-desk-actions').getByRole('link').first();
      if (await shortcut.count() > 0) {
        await expectUsablePage(page, (await shortcut.getAttribute('href')) as string, label);
      }

      for (const path of pages) {
        await test.step(path, async () => {
          await expectUsablePage(page, path, label);
        });
      }
      await expect.soft(assertNoAxeViolations(page, `${pages[pages.length - 1]} (${label})`)).resolves.toBeUndefined();

      if (refused) {
        expect.soft((await page.request.get(refused)).status(), `${label}: ${refused} is refused`).toBe(403);
      }
      expect.soft(scriptErrors, `${label}: no script errors`).toEqual([]);
    });
  }
}
