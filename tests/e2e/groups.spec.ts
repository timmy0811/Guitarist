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

test('suggested group is added and shown as substitutes in practice', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __GUITARIST_FAKE_METRONOME__: boolean }).__GUITARIST_FAKE_METRONOME__ =
      true;
  });
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add chord' }).first().click();
  await page.getByRole('button', { name: /From library/ }).click();
  const lib = page.getByRole('dialog').getByRole('region', { name: 'Library' });
  for (const n of ['C', 'Cmaj7', 'G'])
    await lib.getByRole('button', { name: n, exact: true }).click();
  await page.getByRole('button', { name: 'Add 3 chords' }).click();

  await page.getByRole('button', { name: 'Groups' }).click();
  const dialog = page.getByRole('dialog', { name: 'Groups' });
  const suggested = dialog.getByRole('region', { name: 'Suggested groups' });
  // Only C family has two of my chords; only my chords are used by default.
  await expect(suggested.getByRole('listitem')).toHaveCount(1);
  await expect(suggested).toContainText('C · Cmaj7');
  await suggested.getByRole('button', { name: 'Add C family' }).click();
  await expect(dialog.getByRole('region', { name: 'Suggested groups' })).toHaveCount(0);
  await expect(dialog).toContainText('C · Cmaj7');
  await dialog.getByRole('button', { name: 'Close' }).last().click();

  // Substitution mode in "All chords random"
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Settings for All chords random' }).click();
  const settings = page.getByRole('dialog', { name: 'All chords random' });
  await settings.getByRole('switch', { name: 'Show substitutes (from groups)' }).click();
  await settings.getByRole('button', { name: 'Start' }).click();
  const current = (await page.getByTestId('current-name').textContent())!.trim();
  const subs = page.getByTestId('substitutes');
  if (current === 'G') await expect(subs).toHaveCount(0);
  else await expect(subs).toContainText(current === 'C' ? 'Or: Cmaj7' : 'Or: C');
});
