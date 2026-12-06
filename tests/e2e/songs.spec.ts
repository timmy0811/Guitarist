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
  await expect(page.getByRole('cell', { name: 'Em · G · D' })).toBeVisible();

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
