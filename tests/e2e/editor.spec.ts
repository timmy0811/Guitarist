import { expect, test, type Page } from '@playwright/test';

async function setString(
  page: Page,
  n: number,
  state: 'x' | 'o' | 'fret',
  fret?: number,
  finger?: string,
) {
  const row = page.getByRole('group', { name: `String ${n}`, exact: true });
  await row.getByRole('radio', { name: state }).click();
  if (fret !== undefined) await row.getByLabel(`String ${n} fret`).fill(String(fret));
  if (finger !== undefined) await row.getByLabel(`String ${n} finger`).selectOption(finger);
}

test('create D7sus4 and add it to My Chords', async ({ page }) => {
  await page.goto('/#/library');
  await page.getByRole('button', { name: 'Create chord' }).first().click();
  await expect(page).toHaveURL(/#\/editor\/new$/);

  await page.getByLabel('Title').fill('D7sus4');
  await expect(page.getByLabel('Root')).toHaveValue('2');
  await expect(page.getByLabel('Type')).toHaveValue('7sus4');

  await setString(page, 6, 'x');
  await setString(page, 5, 'x');
  await setString(page, 4, 'o');
  await setString(page, 3, 'fret', 2, '2');
  // String 2 via a click on the diagram, finger via keyboard shortcut
  await page.getByTestId('fret-4-1').click();
  await page
    .getByRole('group', { name: 'String 2', exact: true })
    .getByRole('radio', { name: 'fret' })
    .focus();
  await page.keyboard.press('1');
  await setString(page, 1, 'fret', 3, '3');

  await expect(page.getByRole('img', { name: 'D 7sus4: x x 0 2 1 3' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Save' }).click();

  await expect(page).toHaveURL(/#\/library$/);
  const toast = page.getByRole('status').filter({ hasText: 'Chord saved.' });
  await expect(toast).toBeVisible();
  const own = page.getByRole('region', { name: 'My creations' });
  await expect(own.getByRole('link', { name: 'D7sus4 : x x 0 2 1 3' })).toBeVisible();
  await toast.getByRole('button', { name: 'Add to My Chords' }).click();
  await expect(own.getByText('In My Chords')).toBeVisible();

  await page.getByRole('link', { name: 'My Chords' }).click();
  const grid = page.getByRole('table', { name: 'My Chords by root and type' });
  await expect(grid.getByRole('rowheader')).toHaveText(['D']);
  await expect(grid.getByRole('columnheader')).toHaveText(['Root', '7sus4']);
  await expect(grid.getByRole('cell').getByRole('link')).toHaveAccessibleName(
    'D7sus4 : x x 0 2 1 3 Learning',
  );
});

test('title is required', async ({ page }) => {
  await page.goto('/#/editor/new');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Enter a title.')).toBeVisible();
});

test('two voicings, hints, details, and pinning a voicing in My Chords', async ({ page }) => {
  await page.goto('/#/editor/new');
  await page.getByLabel('Title').fill('Gx');
  // Voicing 1: 3 2 0 0 0 3 without fingers → hint
  await setString(page, 6, 'fret', 3);
  await expect(page.getByText('No finger set for string 6.')).toBeVisible();
  await page.getByLabel('String 6 finger').selectOption('2');
  await setString(page, 5, 'fret', 2, '1');
  await setString(page, 1, 'fret', 3, '3');
  await expect(page.getByRole('status').filter({ hasText: 'Check' })).toHaveCount(0);

  // Voicing 2 (empty start), make it the default
  await page.getByRole('button', { name: 'Add voicing' }).click();
  const tabs = page.getByRole('group', { name: 'Voicings' });
  await expect(tabs.getByRole('button', { name: /^Voicing 2/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await setString(page, 1, 'fret', 7, '4');
  await setString(page, 6, 'fret', 1, '1');
  await expect(page.getByText('Spans 7 frets – hard to reach.')).toBeVisible();
  await page.getByRole('button', { name: 'Make default' }).click();
  await expect(tabs.getByRole('button', { name: 'Voicing 2 (default)' })).toBeVisible();

  await page.getByLabel('Notes and tips').fill('Keep the thumb low');
  await page.getByLabel('Difficulty').selectOption('2');
  await page.getByLabel('Tags').fill('open, folk');
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('status').getByRole('button', { name: 'Add to My Chords' }).click();

  await page.goto('/#/chords');
  await page.getByRole('table').getByRole('link', { name: /^Gx :/ }).click();
  await expect(page.getByText('Keep the thumb low')).toBeVisible();
  await expect(page.getByText('2 of 5')).toBeVisible();
  await expect(page.getByText('open, folk')).toBeVisible();
  await expect(page.getByRole('radio', { name: '2 (default)' })).toBeChecked();
  await expect(page.getByText('Used in My Chords')).toBeVisible();
  await page.getByRole('radio', { name: '1', exact: true }).click();
  await expect(page.getByText('3 2 0 0 0 3')).toBeVisible();
  await page.getByRole('button', { name: 'Use in My Chords' }).click();
  await expect(page.getByText('Used in My Chords')).toBeVisible();

  await page.goto('/#/chords');
  await expect(
    page.getByRole('table').getByRole('link', { name: /^Gx : 3 2 0 0 0 3/ }),
  ).toBeVisible();
});
