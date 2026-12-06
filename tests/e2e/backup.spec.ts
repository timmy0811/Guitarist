import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('export → reset → import restores data', async ({ page }) => {
  await page.goto('/#/songs');
  await page.getByRole('button', { name: 'Add test song' }).click();
  await page.getByRole('button', { name: 'Add test song' }).click();
  await expect(page.getByText('Test song 2')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^guitarist-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await download.path();
  const json = JSON.parse(await readFile(path, 'utf8'));
  expect(json.songs).toHaveLength(2);

  await page.getByRole('button', { name: 'Reset all data' }).click();
  const dialog = page.getByRole('dialog', { name: 'Reset all data?' });
  await expect(dialog.getByRole('button', { name: 'Reset all data' })).toBeDisabled();
  await dialog.getByLabel('Type "reset" to confirm').fill('reset');
  await dialog.getByRole('button', { name: 'Reset all data' }).click();

  await page.getByRole('link', { name: 'Songs' }).click();
  await expect(page.getByText('No songs yet.')).toBeVisible();

  await page.getByRole('link', { name: 'Settings' }).click();
  await page.getByTestId('import-input').setInputFiles(path);
  const importDialog = page.getByRole('dialog', { name: 'Import data' });
  await expect(importDialog).toContainText('2 songs');
  await importDialog.getByRole('button', { name: 'Replace' }).click();

  await page.getByRole('link', { name: 'Songs' }).click();
  await expect(page.getByText('Test song 2')).toBeVisible();
});

test('invalid import shows an error', async ({ page }) => {
  await page.goto('/#/settings');
  await page.getByTestId('import-input').setInputFiles({
    name: 'bad.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"songs": 5}'),
  });
  await expect(page.getByRole('dialog', { name: "Couldn't import" })).toBeVisible();
});
