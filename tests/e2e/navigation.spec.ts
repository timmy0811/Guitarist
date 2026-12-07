import { expect, test } from '@playwright/test';

const TABS = [
  ['Home', '/'],
  ['My Chords', '/chords'],
  ['Library', '/library'],
  ['Practice', '/practice'],
  ['Notes', '/notes'],
  ['Songs', '/songs'],
  ['Settings', '/settings'],
] as const;

test('clicks through all tabs on desktop', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible();
  const nav = page.getByRole('navigation', { name: 'Main' });
  for (const [label, path] of TABS) {
    await nav.getByRole('link', { name: label }).click();
    await expect(page).toHaveURL(new RegExp(path === '/' ? '(#/?)?$' : `#${path}$`));
    await expect(nav.getByRole('link', { name: label })).toHaveAttribute('aria-current', 'page');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  }
});

test('keyboard navigation reaches the tabs', async ({ page }) => {
  await page.goto('/#/chords');
  await expect(page.getByRole('link', { name: 'My Chords' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Guitarist' })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /^Switch to (dark|light) mode$/ })).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: 'Search' })).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Library' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/library$/);
});

test('narrow screens show a bottom bar', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 700 });
  await page.goto('/#/chords');
  const nav = page.getByRole('navigation', { name: 'Main' });
  const box = await nav.boundingBox();
  expect(box?.y).toBeGreaterThan(600);
  await nav.getByRole('link', { name: 'Songs' }).click();
  await expect(page).toHaveURL(/#\/songs$/);
});
