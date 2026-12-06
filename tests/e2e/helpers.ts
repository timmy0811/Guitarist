import { expect, type Page } from '@playwright/test';

/** Adds a song through the Songs page. */
export async function addSong(
  page: Page,
  title: string,
  url = 'example.com/song',
  chords: string[] = [],
) {
  await page.getByRole('link', { name: 'Songs' }).click();
  await page.getByRole('button', { name: 'Add song' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Add song' });
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByLabel('URL').fill(url);
  if (chords.length) {
    await dialog.getByRole('button', { name: 'Add chords' }).click();
    const picker = page.getByRole('dialog', { name: 'Chords in this song' });
    for (const c of chords)
      await picker
        .getByRole('region', { name: 'Library' })
        .getByRole('button', { name: c, exact: true })
        .click();
    await picker.getByRole('button', { name: /^Add \d+ chord/ }).click();
  }
  await page
    .getByRole('dialog', { name: 'Add song' })
    .getByRole('button', { name: 'Save' })
    .click();
  await expect(page.getByRole('link', { name: new RegExp(`^${title}`) })).toBeVisible();
}

/** Imports a fixture through Settings → Import → Replace. */
export async function importFixture(page: Page, name: 'small' | 'large') {
  await page.goto('/#/settings');
  await page.getByTestId('import-input').setInputFiles(`tests/fixtures/${name}.json`);
  await page
    .getByRole('dialog', { name: 'Import data' })
    .getByRole('button', { name: 'Replace' })
    .click();
  await expect(page.getByRole('dialog', { name: 'Import data' })).toHaveCount(0);
}
