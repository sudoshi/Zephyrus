import { expect, test, type Page } from '@playwright/test';
import { loginAsTestUser } from './support/auth';
import { assertNoAxeViolations } from './support/axe';

/**
 * ADM-IA — Automated WCAG 2.2 AA gate over every Admin surface that ships in
 * this branch. This asserts the machine-checkable subset of WCAG 2.2 AA
 * (contrast, name/role/value, form labelling, landmark/heading structure,
 * non-text status affordances). A full manual screen-reader / keyboard-task
 * audit remains a separate, human deliverable.
 */

async function selectDeterministicScope(page: Page): Promise<void> {
  await page.getByLabel('Active organization').selectOption({ label: 'E2E Health System' });
  await page.getByLabel('Active facility').selectOption({ label: 'E2E Medical Center' });
  await page.getByLabel('Active integration source').selectOption({ label: 'E2E FHIR Source' });
  await page.getByRole('button', { name: 'Apply' }).click();
}

test.describe('Admin surfaces meet automated WCAG 2.2 AA', () => {
  test('every Admin page renders without axe-detectable WCAG 2.2 AA violations', async ({ page }) => {
    await loginAsTestUser(page);

    // Establishing an explicit enterprise scope on the dashboard persists it
    // server-side, so scope-gated content is exercised on the pages that need it.
    await page.goto('/admin', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Zephyrus Administration' })).toBeVisible();
    await assertNoAxeViolations(page, '/admin (unscoped dashboard)');

    await selectDeterministicScope(page);
    await expect(page).toHaveURL(/\/admin\?.*organization_id=\d+/);
    await assertNoAxeViolations(page, '/admin (scoped dashboard)');

    await page.goto('/admin/system-health', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'System Health' })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/system-health');

    await page.goto('/admin/auth-providers', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/auth-providers');

    await page.goto('/admin/roles-capabilities', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Roles & Capabilities' })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/roles-capabilities');

    await page.goto('/admin/access-reviews', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/access-reviews');

    // Data Protection renders a minimum-necessary control plane unscoped, and
    // an additional governed-lifecycle surface once an exact source is selected.
    await page.goto('/admin/data-protection', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1, name: 'Data Protection' })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/data-protection (unscoped)');

    await selectDeterministicScope(page);
    await expect(page).toHaveURL(/\/admin\/data-protection\?.*source_id=\d+/);
    await assertNoAxeViolations(page, '/admin/data-protection (scoped)');

    await page.goto('/admin/cockpit/thresholds', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/cockpit/thresholds');

    await page.goto('/admin/ai-providers', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/ai-providers');

    await page.goto('/admin/enterprise-setup', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/admin/enterprise-setup (Enterprise Setup / Deployment console)');

    await page.goto('/users', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/users (index)');

    const editLink = page.getByRole('link', { name: /^Edit / }).first();
    await editLink.click();
    await expect(page).toHaveURL(/\/users\/\d+\/edit/);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await assertNoAxeViolations(page, '/users/{id}/edit');
  });
});
