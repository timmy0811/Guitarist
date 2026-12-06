import { expect, test } from '@playwright/test';
import { importFixture } from './helpers';

test('large data: startup < 2 s, grid renders and scrolls', async ({ page }) => {
  test.slow();
  await importFixture(page, 'large');
  await page.waitForTimeout(500); // autosave

  const t0 = Date.now();
  await page.goto('/#/chords');
  await expect(page.getByRole('table', { name: 'My Chords by root and type' })).toBeVisible();
  const startup = Date.now() - t0;
  console.log(`startup with 200 chords: ${startup} ms`);
  expect(startup).toBeLessThan(2000);

  const tiles = await page.getByRole('table').getByRole('link').count();
  expect(tiles).toBe(200);

  // Scroll the page in steps and measure frame times. The suite runs in parallel, so a single
  // slow frame is mostly CPU contention: check the median, and keep a loose cap on the worst.
  const frames = await page.evaluate(async () => {
    const times: number[] = [];
    let last = performance.now();
    for (let i = 0; i < 60; i++) {
      window.scrollBy(0, 120);
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      times.push(now - last);
      last = now;
    }
    return times.sort((a, b) => a - b);
  });
  const median = frames[Math.floor(frames.length / 2)]!;
  const worst = frames[frames.length - 1]!;
  console.log(`scrolling: median frame ${median.toFixed(1)} ms, worst ${worst.toFixed(1)} ms`);
  expect(median).toBeLessThan(34);
  expect(worst).toBeLessThan(250);

  await page.goto('/#/songs');
  await expect(page.getByRole('table', { name: 'Songs' }).getByRole('row')).toHaveCount(101);
  await page.goto('/#/practice');
  await expect(page.getByText('Set 50', { exact: true })).toBeVisible();
});
