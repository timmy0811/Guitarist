import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __GUITARIST_FAKE_METRONOME__: boolean }).__GUITARIST_FAKE_METRONOME__ =
      true;
  });
});

// Natural notes on string 6, frets 0–12
const FRETS: Record<string, number[]> = {
  E: [0, 12],
  F: [1],
  G: [3],
  A: [5],
  B: [7],
  C: [8],
  D: [10],
};

test('quick select naturals on string 6 and practice "find the note"', async ({ page }) => {
  await page.goto('/#/notes');
  await expect(page.getByText('0 positions known')).toBeVisible();
  await page.getByRole('button', { name: 'Quick select…' }).click();
  const dialog = page.getByRole('dialog', { name: 'Quick select' });
  await expect(dialog.getByRole('button', { name: 'String 6 (E)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await dialog.getByRole('button', { name: 'Add 8 positions' }).click();
  await expect(page.getByText('8 positions known')).toBeVisible();
  await expect(page.getByRole('button', { name: 'String 6, fret 3, G' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // Toggle one by click and back
  await page.getByRole('button', { name: 'String 5, fret 2, B' }).click();
  await expect(page.getByText('9 positions known')).toBeVisible();
  await page.getByRole('button', { name: 'String 5, fret 2, B' }).click();
  await expect(page.getByText('8 positions known')).toBeVisible();

  await page.getByRole('link', { name: 'Practice' }).click();
  const notes = page.getByRole('region', { name: 'Notes' });
  await expect(notes.getByText(/7 items from your known notes · Find the note/)).toBeVisible();
  // Without count-in, so the first prompt can be answered right away.
  await notes.getByRole('button', { name: 'Settings for All notes random' }).click();
  const settings = page.getByRole('dialog', { name: 'All notes random' });
  await settings.getByRole('switch', { name: 'Count-in (one bar)' }).click();
  await settings.getByRole('button', { name: 'Close' }).last().click();
  await notes.getByRole('button', { name: 'Start All notes random' }).click();
  await expect(page).toHaveURL(/session/);
  await page.getByRole('button', { name: 'Start', exact: true }).click();

  for (let i = 0; i < 3; i++) {
    const prompt = (await page.getByTestId('current-name').textContent())!.trim();
    expect(Object.keys(FRETS)).toContain(prompt);
    await expect(page.getByRole('img', { name: 'Fretboard, answer hidden' })).toBeVisible();
    await page.keyboard.press('r');
    const expected = FRETS[prompt]!.map((f) => `string 6 fret ${f}`).join(', ');
    await expect(page.getByRole('img', { name: `Answer: ${prompt} – ${expected}` })).toBeVisible();
    await page.keyboard.press('ArrowRight');
  }
});
