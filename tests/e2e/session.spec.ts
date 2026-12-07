import { expect, test, type Page } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __GUITARIST_FAKE_METRONOME__: boolean }).__GUITARIST_FAKE_METRONOME__ =
      true;
  });
});

async function createSet(
  page: Page,
  opts: { manual?: boolean; hide?: boolean; countIn?: boolean; capo?: number } = {},
) {
  await page.goto('/#/practice');
  await page
    .getByRole('region', { name: 'Chords' })
    .getByRole('button', { name: 'New set' })
    .click();
  await page.getByLabel('Title').fill('Test set');
  await page.getByRole('button', { name: 'Add chords' }).click();
  const picker = page.getByRole('dialog', { name: 'Add chords to the set' });
  await picker.getByRole('switch', { name: 'Only my chords' }).click();
  const lib = picker.getByRole('region', { name: 'Library' });
  for (const n of ['D', 'A', 'E']) await lib.getByRole('button', { name: n, exact: true }).click();
  await picker.getByRole('button', { name: 'Add 3 chords' }).click();
  if (opts.manual) await page.getByRole('radio', { name: 'Manual' }).click();
  if (opts.hide) await page.getByRole('switch', { name: 'Hide current diagram' }).click();
  // Count-in is on by default; most tests count beats from the first chord.
  if (!opts.countIn) await page.getByRole('switch', { name: 'Count-in (one bar)' }).click();
  for (let i = 0; i < (opts.capo ?? 0); i++)
    await page.getByRole('button', { name: 'Increase Capo', exact: true }).click();
  await page.getByRole('button', { name: 'Start' }).first().click();
  await expect(page).toHaveURL(/#\/practice\/session/);
}

const beat = (page: Page, n = 1) =>
  page.evaluate((count) => {
    const w = window as unknown as { __guitaristBeat: () => boolean };
    for (let i = 0; i < count; i++) w.__guitaristBeat();
  }, n);

const current = (page: Page) => page.getByTestId('current-name');

test('auto mode advances every bar', async ({ page }) => {
  await createSet(page);
  // Before the start only the first chord is shown (large, in the centre).
  await expect(current(page)).toHaveText('D');
  await expect(page.getByTestId('next-name')).toHaveCount(0);
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('next-name')).toHaveText('A');
  await beat(page, 4);
  await expect(current(page)).toHaveText('D');
  await beat(page, 1);
  await expect(current(page)).toHaveText('A');
  await expect(page.getByRole('img', { name: 'Beat 1 of 4' })).toBeVisible();
  await beat(page, 4);
  await expect(current(page)).toHaveText('E');
});

test('manual mode advances on Space only', async ({ page }) => {
  await createSet(page, { manual: true });
  await page.keyboard.press('Space'); // start
  await beat(page, 12);
  await expect(current(page)).toHaveText('D');
  await page.keyboard.press('Space');
  await expect(current(page)).toHaveText('A');
  await page.keyboard.press('ArrowLeft');
  await expect(current(page)).toHaveText('D');
  await page.keyboard.press('PageDown');
  await expect(current(page)).toHaveText('A');
});

test('hidden diagrams show names only, R reveals', async ({ page }) => {
  await createSet(page, { hide: true });
  await expect(current(page)).toHaveText('D');
  await expect(page.getByRole('img', { name: /^D major:/ })).toHaveCount(0);
  await page.keyboard.press('r');
  await expect(page.getByRole('img', { name: /^D major:/ })).toBeVisible();
  await page.getByRole('button', { name: 'Start' }).click();
  await expect(page.getByTestId('next-name')).toHaveText('A');
  await expect(page.getByRole('img', { name: /^A major:/ })).toHaveCount(0);
  await page.keyboard.press('h');
  await expect(page.getByRole('img', { name: /^A major:/ })).toBeVisible();
});

test('Esc ends the session and writes a log entry', async ({ page }) => {
  await createSet(page);
  await page.getByRole('button', { name: 'Start' }).click();
  await beat(page, 9);
  await expect(current(page)).toHaveText('E');
  await page.keyboard.press('ArrowUp');
  await expect(page.getByText('61 BPM')).toBeVisible();
  await page.keyboard.press('Escape');
  const summary = page.getByRole('dialog', { name: 'Session finished' });
  await expect(summary).toContainText('Chord changes');
  await summary.getByRole('radio', { name: 'Good' }).click();
  await summary.getByRole('button', { name: 'Done' }).click();
  await expect(page).toHaveURL(/#\/practice$/);
  await expect(page.getByRole('button', { name: 'Practice again: Test set' })).toBeVisible();
  await page.waitForTimeout(500);
  const doc = await page.evaluate(
    () =>
      new Promise<{ practiceLog: Array<{ changes: number; bpm: number; rating?: number }> }>(
        (resolve, reject) => {
          const req = indexedDB.open('guitarist');
          req.onerror = () => reject(req.error);
          req.onsuccess = () => {
            const get = req.result.transaction('kv').objectStore('kv').get('doc');
            get.onsuccess = () => resolve(get.result);
          };
        },
      ),
  );
  expect(doc.practiceLog).toHaveLength(1);
  expect(doc.practiceLog[0]).toMatchObject({ changes: 2, bpm: 61, rating: 3 });
});

test('count-in bar and capo line', async ({ page }) => {
  await createSet(page, { countIn: true, capo: 2 });
  await expect(page.getByTestId('capo').first()).toHaveText('Capo 2 · sounds E');
  // The first chord is visible under the count-in from the start, so the hands can prepare.
  await expect(page.getByTestId('count-in')).toBeVisible();
  await expect(current(page)).toHaveText('D');
  await page.getByRole('button', { name: 'Start' }).click();
  await beat(page, 1);
  await expect(page.getByTestId('count-in')).toBeVisible();
  await expect(current(page)).toHaveText('D');
  await expect(page.getByTestId('next-name')).toHaveCount(0);
  // The count-in stays through beat 4 and ends on the downbeat of the next bar.
  await beat(page, 3);
  await expect(page.getByTestId('count-in')).toBeVisible();
  await beat(page, 1);
  await expect(page.getByTestId('count-in')).toHaveCount(0);
  await expect(current(page)).toHaveText('D');
  await expect(page.getByTestId('next-name')).toHaveText('A');
});

test('tempo trainer raises the BPM; change warning marks the next chord', async ({ page }) => {
  await page.goto('/#/practice');
  await page
    .getByRole('region', { name: 'Chords' })
    .getByRole('button', { name: 'New set' })
    .click();
  await page.getByLabel('Title').fill('Trainer');
  await page.getByRole('button', { name: 'Add chords' }).click();
  const picker = page.getByRole('dialog', { name: 'Add chords to the set' });
  await picker.getByRole('switch', { name: 'Only my chords' }).click();
  const lib = picker.getByRole('region', { name: 'Library' });
  for (const n of ['D', 'A']) await lib.getByRole('button', { name: n, exact: true }).click();
  await picker.getByRole('button', { name: 'Add 2 chords' }).click();
  await page.getByRole('switch', { name: 'Count-in (one bar)' }).click();
  await page.getByRole('switch', { name: 'Tempo trainer' }).click();
  for (let i = 0; i < 3; i++)
    await page.getByRole('button', { name: 'Decrease Every', exact: true }).click();
  await page.getByRole('switch', { name: 'Warn before a change' }).click();
  await page.getByRole('button', { name: 'Start' }).first().click();
  await expect(page).toHaveURL(/#\/practice\/session/);

  await expect(page.getByTestId('bpm')).toHaveText('60 BPM → 100');
  await page.getByRole('button', { name: 'Start' }).click();
  await beat(page, 3);
  await expect(page.getByRole('region', { name: 'Next' })).not.toHaveAttribute('data-warn');
  await beat(page, 1);
  await expect(page.getByRole('region', { name: 'Next' })).toHaveAttribute('data-warn', 'true');
  await beat(page, 1); // bar 2 → +5
  await expect(current(page)).toHaveText('A');
  await expect(page.getByTestId('bpm')).toHaveText('65 BPM → 100');
  await expect(page.getByRole('region', { name: 'Next' })).not.toHaveAttribute('data-warn');
});

test('strumming pattern follows the beat', async ({ page }) => {
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Settings for All chords random' }).click();
  const settings = page.getByRole('dialog', { name: 'All chords random' });
  await settings.getByLabel('Strumming pattern').selectOption({ label: 'Custom…' });
  await settings.getByRole('textbox', { name: 'Pattern' }).fill('D-DU');
  await expect(settings.getByText('Use 8 strokes per bar (1–4 bars).')).toBeVisible();
  await settings.getByRole('textbox', { name: 'Pattern' }).fill('d-du-udu');
  await settings.getByRole('switch', { name: 'Count-in (one bar)' }).click();
  await settings.getByRole('button', { name: 'Close' }).last().click();

  await page.goto('/#/chords');
  await page.getByRole('button', { name: 'Add beginner chords' }).click();
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Start All chords random' }).click();
  const strum = page.getByTestId('strum');
  await expect(strum).toHaveAttribute(
    'aria-label',
    'Strumming pattern: down, pause, down, up, pause, up, down, up',
  );
  await page.getByRole('button', { name: 'Start' }).click();
  await beat(page, 1);
  await expect(strum.locator('[data-active]')).toHaveText(/↓\s*1/);
  await beat(page, 1);
  await expect(strum.locator('[data-active]')).toHaveText(/↓\s*2/);
  await expect(strum.locator('[data-active]')).toHaveText(/↑\s*&/); // half a beat later
});
