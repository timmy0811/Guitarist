import { expect, test } from '@playwright/test';
import { addSong } from './helpers';

test('data survives a reload', async ({ page }) => {
  await page.goto('/#/songs');
  await addSong(page, 'Test song 1');
  await page.waitForTimeout(500); // autosave debounce
  await page.reload();
  await expect(page.getByRole('link', { name: /^Test song 1/ })).toBeVisible();
});
