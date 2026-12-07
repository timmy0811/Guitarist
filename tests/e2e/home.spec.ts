import { expect, test } from '@playwright/test';
import { importFixture } from './helpers';

test('home shows empty states on a fresh start', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  await expect(page.getByTestId('home-summary')).toContainText('0 sessions');
  await expect(page.getByText('No sessions yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start All chords random' })).toBeDisabled();
});

test('home starts routines and filters My Chords by status', async ({ page }) => {
  await importFixture(page, 'small');
  await page.goto('/#/');
  await page.getByRole('button', { name: 'Start Weak chords' }).click();
  await expect(page).toHaveURL(/source=weak-chords/);

  await page.goto('/#/');
  await page.getByRole('button', { name: /^Mastered \d+$/ }).click();
  await expect(page).toHaveURL(/#\/chords$/);
  await expect(page.getByRole('button', { name: 'Mastered', pressed: true })).toBeVisible();
});
