import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { importFixture } from './helpers';

const PAGES = [
  ['Home', '/#/'],
  ['My Chords', '/#/chords'],
  ['Chord detail', '/#/chords/lib%3AC-maj'],
  ['Library', '/#/library'],
  ['Editor', '/#/editor/new?from=lib%3AF-maj'],
  ['Practice', '/#/practice'],
  ['Practice log', '/#/practice/log'],
  ['Set editor', '/#/practice/sets/set-0'],
  ['Session', '/#/practice/session?source=set%3Aset-0'],
  ['Notes', '/#/notes'],
  ['Songs', '/#/songs'],
  ['Settings', '/#/settings'],
] as const;

for (const scheme of ['light', 'dark'] as const) {
  test(`accessibility and console – ${scheme}`, async ({ page }) => {
    test.slow();
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    const errors: string[] = [];
    page.on('console', (m) => {
      if (m.type() === 'error' || m.type() === 'warning') errors.push(`${m.type()}: ${m.text()}`);
    });
    page.on('pageerror', (e) => errors.push(String(e)));
    await importFixture(page, 'small');
    for (const [name, url] of PAGES) {
      await page.goto(url);
      await expect(
        page.getByRole('heading', { level: 1 }).or(page.getByTestId('current-name')),
      ).toBeVisible();
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
        .analyze();
      const summary = results.violations.map(
        (v) =>
          `${name}: ${v.id} (${v.impact}) – ${v.nodes
            .map((n) => n.target.join(' '))
            .slice(0, 3)
            .join(' | ')}`,
      );
      expect(summary, `${scheme}`).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
}

for (const width of [375, 768, 1280, 1920]) {
  test(`no horizontal page scroll at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await importFixture(page, 'small');
    for (const [name, url] of PAGES) {
      await page.goto(url);
      await expect(
        page.getByRole('heading', { level: 1 }).or(page.getByTestId('current-name')),
      ).toBeVisible();
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, `${name} at ${width}px`).toBeLessThanOrEqual(0);
    }
  });
}
