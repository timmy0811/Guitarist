import { expect, test } from '@playwright/test';
import { addSong } from './helpers';

test('add a song with 3 chords, open link, delete', async ({ page }) => {
  await page.goto('/#/songs');
  await expect(page.getByText('No songs yet.')).toBeVisible();

  // Validation
  await page.getByRole('button', { name: 'Add song' }).click();
  const dialog = page.getByRole('dialog', { name: 'Add song' });
  await dialog.getByLabel('URL').fill('ftp://example.com');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(dialog.getByText('Enter a title.')).toBeVisible();
  await expect(dialog.getByText('Only http and https addresses are allowed.')).toBeVisible();
  await dialog.getByRole('button', { name: 'Cancel' }).click();

  await addSong(page, 'Wonderwall', 'tabs.example.com/wonderwall', ['Em', 'G', 'D']);
  const link = page.getByRole('link', { name: /^Wonderwall/ });
  await expect(link).toHaveAttribute('href', 'https://tabs.example.com/wonderwall');
  await expect(link).toHaveAttribute('target', '_blank');
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  // Nothing is in My Chords yet, so all three are marked as not learned.
  await expect(
    page.getByRole('cell', { name: 'Em (not learned) G (not learned) D (not learned)' }),
  ).toBeVisible();

  // Edit: rename the song.
  await page.getByRole('button', { name: 'Edit Wonderwall' }).click();
  const edit = page.getByRole('dialog', { name: 'Edit song' });
  await expect(edit.getByLabel('Title')).toHaveValue('Wonderwall');
  await edit.getByLabel('Title').fill('Wonderwall (Oasis)');
  await edit.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('link', { name: /^Wonderwall \(Oasis\)/ })).toBeVisible();
  await page.getByRole('button', { name: 'Edit Wonderwall (Oasis)' }).click();
  await page.getByRole('dialog', { name: 'Edit song' }).getByLabel('Title').fill('Wonderwall');
  await page
    .getByRole('dialog', { name: 'Edit song' })
    .getByRole('button', { name: 'Save' })
    .click();

  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.getByRole('link', { name: /^Wonderwall/ })).toBeVisible();

  // Delete without confirmation, undo from the toast, then delete for good.
  await page.getByRole('button', { name: 'Delete Wonderwall' }).click();
  await expect(page.getByText('No songs yet.')).toBeVisible();
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(page.getByRole('link', { name: /^Wonderwall/ })).toBeVisible();
  await page.getByRole('button', { name: 'Delete Wonderwall' }).click();
  await expect(page.getByText('No songs yet.')).toBeVisible();
});

test('search filters the song list by title', async ({ page }) => {
  await page.goto('/#/songs');
  await addSong(page, 'Wonderwall');
  await addSong(page, 'Knockin on Heavens Door');
  const search = page.getByRole('searchbox', { name: 'Search songs' });
  await search.fill('WONDER');
  const table = page.getByRole('table', { name: 'Songs' });
  await expect(table.getByRole('link', { name: /^Wonderwall/ })).toBeVisible();
  await expect(table.getByRole('link', { name: /^Knockin/ })).toHaveCount(0);
  await search.fill('xyz');
  await expect(page.getByText('No song matches “xyz”.')).toBeVisible();
});
