import { test, expect } from '@playwright/test';

test.describe('WheelDesk smoke', () => {
  test('login and view dashboard', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@wheeldesk.app');
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: 'Sign in' }).click();

    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  });

  test('settings page loads when authenticated', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('demo@wheeldesk.app');
    await page.getByLabel('Password').fill('password123');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.goto('/settings');
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByText('Appearance')).toBeVisible();
  });
});
