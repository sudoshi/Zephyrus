import { expect, test } from '@playwright/test';
import { loginAsTestUser } from './support/auth';

test('Back after logout asks for sign-in instead of showing the last page', async ({ page }) => {
  await loginAsTestUser(page);
  await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Hospital Operations Command Center' })).toBeVisible();
  await page.evaluate(() => new Promise((resolve) => { setTimeout(resolve, 500); }));

  await page.getByRole('button', { name: 'User menu' }).click();
  await page.getByRole('menuitem', { name: 'Logout' }).click();
  await expect(page.getByRole('button', { name: /sign in/i })).toBeVisible();

  await page.goBack();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Hospital Operations Command Center' })).toHaveCount(0);
});
