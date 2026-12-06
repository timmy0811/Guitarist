import { expect, test } from '@playwright/test';

test('create group C / Cmaj7 and see it on the detail page', async ({ page }) => {
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add chord' }).first().click();
  await page.getByRole('button', { name: /From library/ }).click();
  const lib = page.getByRole('dialog').getByRole('region', { name: 'Library' });
  await lib.getByRole('button', { name: 'C', exact: true }).click();
  await lib.getByRole('button', { name: 'Cmaj7', exact: true }).click();
  await page.getByRole('button', { name: 'Add 2 chords' }).click();

  await page.getByRole('button', { name: 'Groups' }).click();
  await page.getByRole('button', { name: 'New group' }).click();
  await page.getByLabel('Name').fill('C family');
  await page.getByRole('button', { name: 'Add chords' }).click();
  const picker = page.getByRole('dialog', { name: 'Add chords to the group' });
  await expect(picker.getByRole('switch', { name: 'Only my chords' })).toBeChecked();
  await picker.getByRole('button', { name: 'C', exact: true }).last().click();
  await picker.getByRole('button', { name: 'Cmaj7', exact: true }).click();
  await picker.getByRole('button', { name: 'Add 2 chords' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  const list = page.getByRole('dialog', { name: 'Groups' });
  await expect(list).toContainText('C · Cmaj7');
  await list.getByRole('button', { name: 'Close' }).last().click();

  // Markers on tiles
  await expect(page.getByRole('table').getByText('C family')).toHaveCount(2);

  await page.goto('/#/chords/lib%3AC-maj');
  await expect(page.getByText('Can be replaced by')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Cmaj7' })).toBeVisible();
});
