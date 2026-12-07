import { expect, test, type Page } from '@playwright/test';

/** Replaces the microphone with an oscillator the test can tune: window.__tone(freq | null). */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __GUITARIST_FAKE_METRONOME__: boolean;
      __tone: (f: number | null) => void;
    };
    w.__GUITARIST_FAKE_METRONOME__ = true;
    let ctx: AudioContext | null = null;
    let osc: OscillatorNode | null = null;
    let gain: GainNode | null = null;
    const ensure = () => {
      if (!ctx) {
        ctx = new AudioContext();
        osc = ctx.createOscillator();
        gain = ctx.createGain();
        gain.gain.value = 0;
        osc.connect(gain);
        osc.start();
      }
      return { ctx, osc: osc!, gain: gain! };
    };
    w.__tone = (f) => {
      const { osc, gain } = ensure();
      if (f === null) gain.gain.value = 0;
      else {
        osc.frequency.value = f;
        gain.gain.value = 0.5;
      }
    };
    navigator.mediaDevices.getUserMedia = async () => {
      const { ctx, gain } = ensure();
      await ctx.resume();
      const dest = ctx.createMediaStreamDestination();
      gain.connect(dest);
      return dest.stream;
    };
  });
});

const tone = (page: Page, f: number | null) =>
  page.evaluate(
    (freq) => (window as unknown as { __tone: (f: number | null) => void }).__tone(freq),
    f,
  );

const freq = (midi: number) => 440 * 2 ** ((midi - 69) / 12);

test('tuner shows the note, the closest string and how far off it is', async ({ page }) => {
  await page.goto('/#/practice');
  await page.getByRole('button', { name: 'Tuning' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tuning' });
  await dialog.getByRole('switch', { name: 'Tuner (microphone)' }).click();
  await expect(dialog.getByText('Play one string')).toBeVisible();
  await tone(page, freq(45));
  await expect(dialog.getByText('String 5 (A)')).toBeVisible();
  await expect(dialog.getByRole('meter', { name: 'Tuning' })).toHaveAttribute(
    'aria-valuetext',
    'In tune',
  );
  await tone(page, freq(44.8)); // 20 cents flat
  await expect(dialog.getByText(/cents flat · tune up/)).toBeVisible();
  await dialog.getByRole('button', { name: 'Close' }).last().click();
});

test('note practice: playing the asked note is recognised and reveals the answer', async ({
  page,
}) => {
  await page.goto('/#/notes');
  await page.getByRole('button', { name: 'Quick select…' }).click();
  const quick = page.getByRole('dialog', { name: 'Quick select' });
  await quick.getByRole('button', { name: 'Add 8 positions' }).click();
  await page.getByRole('link', { name: 'Practice' }).click();
  const notes = page.getByRole('region', { name: 'Notes' });
  await notes.getByRole('button', { name: 'Settings for All notes random' }).click();
  const settings = page.getByRole('dialog', { name: 'All notes random' });
  await settings.getByRole('switch', { name: 'Count-in (one bar)' }).click();
  await settings.getByRole('radio', { name: 'Manual' }).click();
  await settings.getByRole('button', { name: 'Close' }).last().click();
  await notes.getByRole('button', { name: 'Start All notes random' }).click();
  await page.getByRole('button', { name: 'Listen' }).click();
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await expect(page.getByTestId('heard')).toHaveText('Listening…');

  const PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const prompt = (await page.getByTestId('current-name').textContent())!.trim();
  const wrong = 48 + ((PC[prompt]! + 2) % 12);
  await tone(page, freq(wrong));
  await expect(page.getByTestId('heard')).toHaveText(/^Heard /);
  await expect(page.getByRole('img', { name: 'Fretboard, answer hidden' })).toBeVisible();
  await tone(page, freq(48 + PC[prompt]!));
  await expect(page.getByTestId('heard')).toHaveText('Correct');
  await expect(page.getByRole('img', { name: new RegExp(`^Answer: ${prompt}`) })).toBeVisible();
});
