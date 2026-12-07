import { expect, test } from '@playwright/test';

test('first start: add beginner chords, then search with /', async ({ page }) => {
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  const grid = page.getByRole('table', { name: 'My Chords by root and type' });
  await expect(grid.getByRole('link')).toHaveCount(8);

  await page.keyboard.press('/');
  const dialog = page.getByRole('dialog', { name: 'Search chords' });
  await expect(dialog.getByRole('searchbox', { name: 'Chord name' })).toBeFocused();
  await page.keyboard.type('Am');
  await expect(
    dialog.getByRole('region', { name: 'My Chords' }).getByRole('button', { name: 'Am' }),
  ).toBeVisible();
  await expect(
    dialog.getByRole('region', { name: 'Library and my creations' }).getByRole('button', {
      name: 'Am7',
    }),
  ).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/chords\/lib%3AA-min$/);
  await expect(page.getByTestId('chord-stats')).toHaveText('Not yet');
});

test('one-minute changes: count, save, chart', async ({ page }) => {
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Open One-minute changes' }).click();
  await expect(page).toHaveURL(/one-minute/);
  await page.getByLabel('Chord 1').selectOption({ label: 'C' });
  await page.getByLabel('Chord 2').selectOption({ label: 'G' });

  await page.clock.install();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: '+1 change' }).click();
  await page.keyboard.press(' ');
  await page.keyboard.press(' ');
  await expect(page.getByTestId('omc-count')).toHaveText('3');
  await page.clock.runFor(61_000);
  await expect(page.getByText('Time is up.')).toBeVisible();
  await page.getByRole('button', { name: 'Increase Changes', exact: true }).click();
  await page.getByRole('button', { name: 'Save result' }).click();
  await expect(page.getByRole('img', { name: /^C and G: 4 changes/ })).toBeVisible();
  await expect(page.getByRole('region', { name: 'All pairs' })).toContainText('Best 4');
});

test('practice log lists finished sessions and chord stats count them', async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __GUITARIST_FAKE_METRONOME__: boolean }).__GUITARIST_FAKE_METRONOME__ =
      true;
  });
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Settings for All chords random' }).click();
  const settings = page.getByRole('dialog', { name: 'All chords random' });
  await settings.getByRole('switch', { name: 'Count-in (one bar)' }).click();
  await settings.getByRole('button', { name: 'Start' }).click();
  await page.getByRole('button', { name: 'Start' }).click();
  const first = (await page.getByTestId('current-name').textContent())!.trim();
  await page.keyboard.press('Escape');
  await page
    .getByRole('dialog', { name: 'Session finished' })
    .getByRole('button', { name: 'Done' })
    .click();

  await page.getByRole('button', { name: 'Open Practice log' }).click();
  const table = page.getByRole('table', { name: 'Practice sessions' });
  // Header, the day row and the session.
  await expect(table.getByRole('row')).toHaveCount(3);
  await expect(table).toContainText('All chords random');

  await page.keyboard.press('/');
  await page.keyboard.type(first);
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('chord-stats')).toContainText('1 session');
});

test('daily goal, calendar and streak text from one-minute changes', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByRole('switch', { name: 'Daily practice goal' }).click();
  for (let i = 0; i < 14; i++)
    await page.getByRole('button', { name: 'Decrease Minutes per day', exact: true }).click();
  await page.goto('/#/practice');
  await expect(page.getByTestId('today-summary')).toHaveText(/Today 0 of 1 min/);

  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await page.goto('/#/practice/one-minute');
  await page.getByLabel('Chord 1').selectOption({ label: 'C' });
  await page.getByLabel('Chord 2').selectOption({ label: 'G' });
  await page.clock.install();
  await page.getByRole('button', { name: 'Start' }).click();
  await page.keyboard.press(' ');
  await page.clock.runFor(61_000);
  await page.getByRole('button', { name: 'Save result' }).click();

  await page.goto('/#/practice');
  await expect(page.getByTestId('today-summary')).toHaveText(/Daily goal reached · 1 min today/);
  await page.goto('/#/practice/log');
  await expect(page.getByTestId('calendar-summary')).toHaveText(
    'Practised on 1 day in the last 4 weeks',
  );
});

test('backup reminder after N days without export; Later hides it', async ({ page, context }) => {
  await page.clock.install({ time: new Date('2026-12-01T10:00:00') });
  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await expect(page.getByRole('table', { name: 'My Chords by root and type' })).toBeVisible();
  await expect(page.getByTestId('backup-reminder')).toHaveCount(0);
  await page.close();

  // 35 days later, same browser profile.
  const later = await context.newPage();
  await later.clock.install({ time: new Date('2027-01-05T10:00:00') });
  await later.goto('/#/chords');
  const bar = later.getByTestId('backup-reminder');
  await expect(bar).toHaveText(/No backup exported yet\./);
  await bar.getByRole('button', { name: 'Later' }).click();
  await expect(bar).toHaveCount(0);
  await later.waitForTimeout(200); // let the snooze reach IndexedDB
  await later.reload();
  await expect(later.getByRole('table', { name: 'My Chords by root and type' })).toBeVisible();
  await expect(later.getByTestId('backup-reminder')).toHaveCount(0);
});
