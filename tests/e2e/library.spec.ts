import { expect, test } from '@playwright/test';

test('search and add a library chord', async ({ page }) => {
  await page.goto('/#/library');
  await page.getByLabel('Search').fill('am');
  const lib = page.getByRole('region', { name: 'Library' });
  await expect(lib.getByRole('link', { name: /^Am :/ })).toBeVisible();
  await expect(lib.getByRole('link', { name: /^Am7 :/ })).toBeVisible();
  await expect(lib.getByRole('link', { name: /^C :/ })).toHaveCount(0);

  await lib.getByRole('button', { name: 'Add Am to My Chords' }).click();
  const card = lib.locator('div', { has: page.getByRole('link', { name: /^Am :/ }) }).last();
  await expect(card.getByText('In My Chords')).toBeVisible();
  await expect(card.getByRole('button', { name: 'Added' })).toBeDisabled();
});
