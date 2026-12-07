import { expect, test } from '@playwright/test';

test('sun/moon button switches the theme and it persists', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/#/settings');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByRole('button', { name: 'Switch to dark mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(24, 24, 37)');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Switch to light mode' })).toBeVisible();
  await expect(page.getByText(/^Version \d+\.\d+\.\d+$/)).toBeVisible();
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
});

test('theme button is reachable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 800 });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Switch to light mode' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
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

test('diagram settings: note names, root highlight, left-handed', async ({ page }) => {
  await page.goto('/#/settings');
  const preview = page.getByRole('img', { name: /^Preview, C major/ });
  await expect(preview).toBeVisible();
  // Root highlight is on by default: C on strings 5 and 2 are squares.
  await expect(preview.locator('rect').first()).toBeVisible();
  await expect(preview.locator('text', { hasText: 'E' })).toHaveCount(0);
  await page.getByRole('switch', { name: 'Note names under the strings' }).click();
  await expect(preview.locator('text', { hasText: /^E$/ })).toHaveCount(2);
  await page.getByRole('switch', { name: 'Highlight root notes' }).click();
  await expect(preview.locator('rect')).toHaveCount(0);
  await page.getByRole('radio', { name: 'Left-handed' }).click();
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Left-handed' })).toBeChecked();
  await expect(page.getByRole('switch', { name: 'Note names under the strings' })).toBeChecked();
});
