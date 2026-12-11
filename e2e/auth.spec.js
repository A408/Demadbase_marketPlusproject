import { test, expect } from '@playwright/test';

const adminEmail = process.env.ADMIN_EMAIL || 'e2e-admin@marketpulse.test';
const adminPassword = process.env.ADMIN_PASSWORD || 'E2E-Admin-Password-2026!';
const workerEmail = process.env.WORKER_EMAIL || 'e2e-worker@marketpulse.test';
const workerPassword = process.env.WORKER_PASSWORD || adminPassword;
const updatedWorkerPassword = `${workerPassword}-updated`;

test('Admin can sign in, access protected workspace navigation and sign out', async ({ page }) => {
  await page.goto('/admin');

  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.getByLabel('Email address').fill(adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Accounts' }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Users', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Campaigns' }).first()).toBeVisible();

  await page.getByTitle('Sign out').click();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
});

test('invalid credentials do not open the protected workspace', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email address').fill('missing-user@marketpulse.test');
  await page.getByLabel('Password', { exact: true }).fill('Wrong-Password-123!');
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Users', exact: true })).toHaveCount(0);
});

test('Admin login through the team portal revokes the rejected server session', async ({ page }) => {
  await page.goto('/login');

  await page.getByLabel('Email address').fill(adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  const logoutResponsePromise = page.waitForResponse((response) =>
    response.url().endsWith('/auth/logout') && response.request().method() === 'POST'
  );
  await page.getByRole('button', { name: 'Sign In' }).click();

  const logoutResponse = await logoutResponsePromise;
  expect(logoutResponse.status()).toBe(200);
  await expect(page.getByRole('alert')).toContainText('Administrator accounts must use the admin portal.');
  expect(await page.evaluate(() => sessionStorage.getItem('mp_access_token'))).toBeNull();
});


test('Admin can create a team account from the admin workspace', async ({ page }) => {
  await page.goto('/admin');
  await page.getByLabel('Email address').fill(adminEmail);
  await page.getByLabel('Password', { exact: true }).fill(adminPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await page.getByRole('button', { name: 'Users', exact: true }).click();

  await page.getByRole('button', { name: 'Add user' }).click();
  await page.getByLabel('Full name').fill('Created From Admin E2E');
  await page.getByLabel('Work email').fill('created-from-admin@marketpulse.test');
  await page.getByLabel('Temporary password').fill(workerPassword);
  await page.getByLabel('Role').first().selectOption('Sales Representative');
  await page.getByRole('button', { name: 'Create user' }).click();

  await expect(page.getByText('created-from-admin@marketpulse.test')).toBeVisible();
});

test('Landing page includes registration and team members can request an account, but it stays inactive until admin approval', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.getByLabel('Full name').fill('Pending E2E Member');
  await page.getByLabel('Work email').fill('pending-e2e@marketpulse.test');
  await page.getByLabel('Password', { exact: true }).fill(workerPassword);
  await page.getByLabel('Confirm password').fill(workerPassword);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('status')).toContainText('administrator must approve');
  await page.goto('/login');
  await page.getByLabel('Email address').fill('pending-e2e@marketpulse.test');
  await page.getByLabel('Password', { exact: true }).fill(workerPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('alert')).toContainText('Email or password is incorrect');
});

test('Worker can sign in and change their own password from Settings', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(workerEmail);
  await page.getByLabel('Password', { exact: true }).fill(workerPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
  await page.getByRole('button', { name: 'Settings' }).click();
  await expect(page.getByRole('heading', { name: 'Settings', level: 2 })).toBeVisible();
  await page.getByLabel('Current password').fill(workerPassword);
  await page.locator('input[autocomplete="new-password"]').nth(0).fill(updatedWorkerPassword);
  await page.locator('input[autocomplete="new-password"]').nth(1).fill(updatedWorkerPassword);
  await page.getByRole('button', { name: 'Update password' }).click();

  await expect(page.getByRole('heading', { name: 'Log in' })).toBeVisible();
  await page.getByLabel('Email address').fill(workerEmail);
  await page.getByLabel('Password', { exact: true }).fill(updatedWorkerPassword);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page.getByRole('heading', { name: /Good morning/ })).toBeVisible();
});
