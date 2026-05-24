import { test, expect } from '@playwright/test';

async function login(page: import('@playwright/test').Page) {
  await page.goto('/login');
  await page.getByLabel('Email').fill('demo@wheeldesk.app');
  await page.getByLabel('Password').fill('password123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/dashboard/);
}

test.describe('Wheel flow', () => {
  test('trade ledger shows seeded trades', async ({ page }) => {
    await login(page);
    await page.goto('/trades');
    await expect(page.getByRole('heading', { name: 'Trade ledger' })).toBeVisible();
    await expect(page.getByText('AAPL').first()).toBeVisible();
  });

  test('create wheel and view on dashboard', async ({ page }) => {
    await login(page);
    await page.goto('/wheels');
    await page.getByRole('button', { name: 'Start New Wheel' }).click();
    await page.getByPlaceholder('AAPL').fill('SOFI');
    await page.locator('select').first().selectOption({ index: 1 });
    await page.getByRole('button', { name: 'Create' }).click();
    await expect(page.getByText('SOFI').first()).toBeVisible({ timeout: 10_000 });
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('import preview step loads', async ({ page }) => {
    await login(page);
    await page.goto('/trades/import');
    await expect(page.getByRole('heading', { name: 'Import Trades' })).toBeVisible();
    await expect(page.getByText('Upload')).toBeVisible();
  });
});
