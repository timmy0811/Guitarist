import { expect, test } from '@playwright/test';

test('theme applies instantly and persists', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/#/settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('radio', { name: 'Dark' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(24, 24, 37)');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'Dark' })).toBeChecked();
  await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible();
});

test('practice defaults apply to a new set', async ({ page }) => {
  await page.goto('/#/settings');
  const defaults = page.getByRole('region', { name: 'Practice defaults' });
  await defaults.getByRole('spinbutton', { name: 'BPM' }).fill('85');
  await defaults.getByRole('spinbutton', { name: 'BPM' }).press('Enter');
  await defaults.getByRole('radio', { name: 'Manual' }).click();
  await page.getByRole('link', { name: 'Practice' }).click();
  await page
    .getByRole('region', { name: 'Chords' })
    .getByRole('button', { name: 'New set' })
    .click();
  await expect(page.getByRole('spinbutton', { name: 'BPM' })).toHaveValue('85');
  await expect(page.getByRole('radio', { name: 'Manual' })).toBeChecked();
});
