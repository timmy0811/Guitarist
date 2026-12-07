import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('grid and compact views of My Chords', async ({ page }) => {
  await page.goto('/#/chords');
  await expect(page.getByText('No chords yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Add chord' }).first().click();
  await page.getByRole('button', { name: /From library/ }).click();
  const picker = page.getByRole('dialog', { name: 'Add chords to My Chords' });
  for (const name of ['C', 'Cmaj7', 'Am', 'Em']) {
    await picker
      .getByRole('region', { name: 'Library' })
      .getByRole('button', { name, exact: true })
      .click();
  }
  await picker.getByRole('button', { name: 'Add 4 chords' }).click();

  const grid = page.getByRole('table', { name: 'My Chords by root and type' });
  await expect(grid.getByRole('rowheader')).toHaveText(['E', 'A', 'C']);
  await expect(grid.getByRole('columnheader')).toHaveText(['Root', 'Major', 'm', 'maj7']);
  const rowC = grid.getByRole('row').filter({ has: page.getByRole('rowheader', { name: 'C' }) });
  await expect(rowC.getByRole('cell').nth(0).getByRole('link')).toHaveAccessibleName(/^C :/);
  await expect(rowC.getByRole('cell').nth(2).getByRole('link')).toHaveAccessibleName(/^Cmaj7 :/);

  await page.getByRole('switch', { name: 'Hide empty rows' }).click();
  await expect(grid.getByRole('rowheader')).toHaveCount(12);
  await page.getByRole('switch', { name: 'Hide empty rows' }).click();
  await page.getByRole('switch', { name: 'Hide empty columns' }).click();
  await expect(grid.getByRole('columnheader')).toHaveCount(17);
  await page.getByRole('switch', { name: 'Hide empty columns' }).click();

  await page.getByRole('radio', { name: 'Compact' }).click();
  const compact = page.getByRole('list', { name: 'My Chords by root' });
  await expect(compact.getByRole('listitem')).toHaveCount(3);
  await expect(compact.getByRole('listitem', { name: 'C' }).getByRole('link')).toHaveCount(2);
  await expect(compact.getByRole('link')).toHaveCount(4);

  // View settings persist
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByRole('list', { name: 'My Chords by root' })).toBeVisible();
});

test('chord detail shows info and removes from My Chords', async ({ page }) => {
  await page.goto('/#/chords/lib%3AC-maj');
  await expect(page.getByRole('heading', { name: 'C', level: 1 })).toBeVisible();
  await expect(page.getByText('x 3 2 0 1 0')).toBeVisible();
  await page.getByRole('button', { name: 'Add to My Chords' }).click();
  await page.getByRole('button', { name: 'Remove from My Chords' }).click();
  await expect(page.getByRole('button', { name: 'Add to My Chords' })).toBeVisible();
});

test('learning status: set in detail and via context menu, filter grid', async ({ page }) => {
  await page.goto('/#/chords/lib%3AC-maj');
  await page.getByRole('button', { name: 'Add to My Chords' }).click();
  await expect(page.getByRole('radio', { name: 'Learning' })).toBeChecked();
  await page.getByRole('radio', { name: 'Mastered' }).click();
  await page.goto('/#/chords/lib%3AG-maj');
  await page.getByRole('button', { name: 'Add to My Chords' }).click();

  await page.goto('/#/chords');
  const grid = page.getByRole('table', { name: 'My Chords by root and type' });
  await expect(grid.getByRole('link', { name: /^C :.*Mastered/ })).toBeVisible();
  await expect(grid.getByRole('link', { name: /^G :.*Learning/ })).toBeVisible();

  // Right-click opens the status chooser.
  await grid.getByRole('link', { name: /^G :/ }).click({ button: 'right' });
  await page
    .getByRole('dialog', { name: 'Status of G' })
    .getByRole('button', { name: 'Comfortable' })
    .click();
  await expect(grid.getByRole('link', { name: /^G :.*Comfortable/ })).toBeVisible();

  // Filter
  const filter = page.getByRole('group', { name: 'Status' });
  await filter.getByRole('button', { name: 'Mastered' }).click();
  await expect(grid.getByRole('link')).toHaveCount(1);
  await filter.getByRole('button', { name: 'Learning' }).click();
  await expect(page.getByText('No chords with this status.')).toHaveCount(0);
  await filter.getByRole('button', { name: 'Mastered' }).click();
  await expect(page.getByText('No chords with this status.')).toBeVisible();
  await page.getByRole('button', { name: 'Show all' }).click();
  await expect(grid.getByRole('link')).toHaveCount(2);
});

test('chord diagram can be saved as SVG and PNG (light colours, with title)', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/#/chords/lib%3AC-maj');
  const [svgDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'SVG' }).click(),
  ]);
  expect(svgDl.suggestedFilename()).toBe('chord-C.svg');
  const svg = await readFile(await svgDl.path(), 'utf8');
  expect(svg).toContain('<svg');
  expect(svg).toContain('>C</text>');
  expect(svg).toContain('fill="#ffffff"');
  expect(svg).toContain('rgb(27, 27, 29)'); // light theme text colour even in dark mode
  expect(svg).not.toContain('class=');

  const [pngDl] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'PNG' }).click(),
  ]);
  expect(pngDl.suggestedFilename()).toBe('chord-C.png');
  const png = await readFile(await pngDl.path());
  expect(png.subarray(1, 4).toString()).toBe('PNG');
  expect(png.length).toBeGreaterThan(1000);
});

test('summary line, editable learned date and the By date view', async ({ page }) => {
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await expect(page.getByTestId('my-chords-summary')).toHaveText('8 chords · 0 mastered');

  await page.goto('/#/chords/lib%3AD-maj');
  await page.getByRole('radio', { name: 'Mastered' }).click();
  await page.getByLabel('Learned on').fill('2025-03-15');
  await page.goto('/#/chords');
  await expect(page.getByTestId('my-chords-summary')).toHaveText('8 chords · 1 mastered');

  await page.getByRole('radio', { name: 'By date' }).click();
  const march = page.getByRole('region', { name: 'March 2025' });
  await expect(march.getByRole('link')).toHaveCount(1);
  await expect(march.getByRole('link').first()).toHaveAccessibleName(/^D/);
});
