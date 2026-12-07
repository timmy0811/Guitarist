import type { ClickSound } from '@/model/types';

/**
 * Renders a short metronome click as raw samples (~30–45 ms). Pure, so it can be unit-tested
 * and copied into an AudioBuffer. Deterministic noise (LCG) so renders are identical.
 */
export function renderClick(sound: ClickSound, accent: boolean, sampleRate: number): Float32Array {
  const duration = sound === 'beep' ? 0.045 : 0.03;
  const n = Math.round(duration * sampleRate);
  const out = new Float32Array(n);
  const gain = accent ? 1 : 0.6;
  let seed = 12345;
  const noise = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return (seed / 0x7fffffff) * 2 - 1;
  };
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    let s: number;
    if (sound === 'click') {
      const f = accent ? 2400 : 1800;
      s = (0.55 * Math.sin(2 * Math.PI * f * t) + 0.45 * noise()) * Math.exp(-t * 180);
    } else if (sound === 'wood') {
      const f = accent ? 1250 : 950;
      s =
        (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 2.7 * t)) *
        Math.exp(-t * 120);
    } else {
      const f = accent ? 1320 : 880;
      const attack = Math.min(1, t / 0.002);
      const release = Math.min(1, (duration - t) / 0.01);
      s = Math.sin(2 * Math.PI * f * t) * attack * release * 0.7;
    }
    out[i] = s * gain;
  }
  return out;
}

const cache = new Map<string, AudioBuffer>();

export function clickBuffer(
  ctx: BaseAudioContext,
  sound: ClickSound,
  accent: boolean,
): AudioBuffer {
  const key = `${sound}:${accent}:${ctx.sampleRate}`;
  let buf = cache.get(key);
  if (!buf) {
    const samples = renderClick(sound, accent, ctx.sampleRate);
    buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    cache.set(key, buf);
  }
  return buf;
}

/**
 * FR-PS-14: the last beat before a chord change. A short two-tone "ding" that is clearly different
 * from every click sound, at the same loudness as an accent.
 */
export function renderWarning(sampleRate: number): Float32Array {
  const duration = 0.06;
  const n = Math.round(duration * sampleRate);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.002);
    const env = attack * Math.exp(-t * 45);
    out[i] =
      0.5 * env * (Math.sin(2 * Math.PI * 1760 * t) + 0.6 * Math.sin(2 * Math.PI * 2640 * t));
  }
  return out;
}

export function warningBuffer(ctx: BaseAudioContext): AudioBuffer {
  const key = `warning:${ctx.sampleRate}`;
  let buf = cache.get(key);
  if (!buf) {
    const samples = renderWarning(ctx.sampleRate);
    buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buf.copyToChannel(samples as Float32Array<ArrayBuffer>, 0);
    cache.set(key, buf);
  }
  return buf;
}
