import { expect, test } from '@playwright/test';

test('data survives a reload', async ({ page }) => {
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Add test song' }).click();
  await expect(page.getByText('Test song 1')).toBeVisible();
  await page.waitForTimeout(500); // autosave debounce
  await page.reload();
  await expect(page.getByText('Test song 1')).toBeVisible();
});
