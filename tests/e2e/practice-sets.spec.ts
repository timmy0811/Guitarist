import { expect, test } from '@playwright/test';

test('create set Grade 1, reorder by keyboard, settings persist', async ({ page }) => {
  await page.goto('/#/practice');
  const chords = page.getByRole('region', { name: 'Chords' });
  await chords.getByRole('button', { name: 'New set' }).click();
  await expect(page).toHaveURL(/#\/practice\/sets\//);

  await page.getByLabel('Title').fill('Grade 1');
  await page.getByRole('button', { name: 'Add chords' }).click();
  const picker = page.getByRole('dialog', { name: 'Add chords to the set' });
  const only = picker.getByRole('switch', { name: 'Only my chords' });
  await expect(only).toBeChecked();
  await only.click();
  const lib = picker.getByRole('region', { name: 'Library' });
  for (const n of ['D', 'A', 'E']) await lib.getByRole('button', { name: n, exact: true }).click();
  await picker.getByRole('button', { name: 'Add 3 chords' }).click();

  const list = page.getByRole('list', { name: 'Chords in this set' });
  await expect(list.getByRole('listitem')).toHaveText([/D/, /A/, /E/]);

  // Move E up to the first position with the keyboard
  await page.getByRole('button', { name: 'Move E', exact: true }).focus();
  for (const key of ['Space', 'ArrowUp', 'ArrowUp', 'Space']) {
    await page.keyboard.press(key);
    await page.waitForTimeout(150); // dnd-kit measures between moves
  }
  await expect(list.getByRole('listitem')).toHaveText([/E/, /D/, /A/]);

  await page.getByRole('radio', { name: 'Shuffle' }).click();
  await page.getByRole('spinbutton', { name: 'BPM' }).fill('72');
  await page.getByRole('spinbutton', { name: 'BPM' }).press('Enter');
  await page.getByRole('radio', { name: 'Manual' }).click();

  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByLabel('Title')).toHaveValue('Grade 1');
  await expect(page.getByRole('radio', { name: 'Shuffle' })).toBeChecked();
  await expect(page.getByRole('spinbutton', { name: 'BPM' })).toHaveValue('72');
  await expect(page.getByRole('radio', { name: 'Manual' })).toBeChecked();
  await expect(list.getByRole('listitem')).toHaveText([/E/, /D/, /A/]);

  await page.getByRole('link', { name: 'Practice' }).click();
  await expect(chords.getByText('Grade 1')).toBeVisible();
  await expect(chords.getByText('3 chords · Shuffle')).toBeVisible();
});

test('tuning dialog lists the six strings', async ({ page }) => {
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Tuning' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tuning' });
  await expect(dialog.getByRole('group', { name: 'Strings' }).getByRole('button')).toHaveText([
    'E6',
    'A5',
    'D4',
    'G3',
    'B2',
    'E1',
  ]);
  await dialog.getByRole('button', { name: 'String 5, A' }).click();
  await expect(dialog.getByRole('button', { name: 'String 5, A' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});

test('weak chords: practises the chords with the lowest status', async ({ page }) => {
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await page.goto('/#/practice');
  const weak = page.getByTestId('weak-chords');
  await expect(weak).toContainText('settings of All chords random');
  await page.getByRole('button', { name: 'Start Weak chords' }).click();
  await expect(page).toHaveURL(/source=weak-chords/);
  await expect(page.getByText('Weak chords', { exact: true })).toBeVisible();
});
