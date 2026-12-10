import { test, expect } from '@playwright/test';

const adminEmail = process.env.ADMIN_EMAIL || 'e2e-admin@marketpulse.test';
const adminPassword = process.env.ADMIN_PASSWORD || 'E2E-Admin-Password-2026!';

test('Admin can sign in, access protected workspace navigation and sign out', async ({ page }) => {
  await page.goto('/admin');

  await expect(page.getByRole('heading', { name: 'Administrator sign in' })).toBeVisible();
  await page.getByLabel('Work email').fill(adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accounts' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Users' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Campaigns' })).toBeVisible();

  await page.getByTitle('Sign out').click();
  await expect(page.getByRole('heading', { name: 'Administrator sign in' })).toBeVisible();
});

test('invalid credentials do not open the protected workspace', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Work email').fill('missing-user@marketpulse.test');
  await page.getByLabel('Password', { exact: true }).fill('Wrong-Password-123!');
  await page.getByRole('button', { name: 'Sign in' }).click();

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Sign in to your workspace' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Users' })).toHaveCount(0);
});

test('Admin login through the team portal revokes the rejected server session', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Work email').fill(adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  const logoutResponsePromise = page.waitForResponse((response) =>
    response.url().endsWith('/auth/logout') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Sign in' }).click();

  const logoutResponse = await logoutResponsePromise;
  expect(logoutResponse.status()).toBe(200);
  await expect(page.getByRole('alert')).toContainText('Administrator accounts must use the admin portal.');
  expect(await page.evaluate(() => sessionStorage.getItem('mp_access_token'))).toBeNull();
});
