import { useEffect, useRef, useState } from 'react';
import { resumeAudio } from './audioContext';
import { detectPitch, PitchSmoother, type NoteReading } from './pitch';

export type MicError = 'unsupported' | 'denied' | 'failed';

const FRAME_SIZE = 4096;
const INTERVAL_MS = 50;

export function isMicrophoneSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Opens the microphone and reports smoothed note readings every 50 ms. Returns a stop function
 * that releases the microphone. Echo cancellation and noise suppression are off: they distort a
 * sustained instrument tone.
 */
export async function listenForPitch(
  onReading: (reading: NoteReading | null, stableFrames: number) => void,
): Promise<() => void> {
  if (!isMicrophoneSupported()) throw new Error('unsupported');
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const ctx = await resumeAudio();
  const source = ctx.createMediaStreamSource(stream);
  const analyser = ctx.createAnalyser();
  analyser.fftSize = FRAME_SIZE;
  source.connect(analyser);
  const buf = new Float32Array(FRAME_SIZE);
  const smoother = new PitchSmoother();
  const id = window.setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    const reading = smoother.push(detectPitch(buf, { sampleRate: ctx.sampleRate }));
    onReading(reading, smoother.stableFrames);
  }, INTERVAL_MS);
  return () => {
    window.clearInterval(id);
    source.disconnect();
    stream.getTracks().forEach((t) => t.stop());
  };
}

export interface PitchListener {
  reading: NoteReading | null;
  /** Consecutive frames on the current note (about 50 ms each). */
  stableFrames: number;
  error: MicError | null;
  listening: boolean;
}

/** React hook: listens while `active` is true (FR-TUN-01, FR-NT-11). */
export function usePitchListener(active: boolean): PitchListener {
  const [state, setState] = useState<PitchListener>({
    reading: null,
    stableFrames: 0,
    error: null,
    listening: false,
  });
  const stopRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    if (!isMicrophoneSupported()) {
      setState((s) => ({ ...s, error: 'unsupported' }));
      return;
    }
    listenForPitch((reading, stableFrames) => {
      if (!cancelled) setState({ reading, stableFrames, error: null, listening: true });
    })
      .then((stop) => {
        if (cancelled) stop();
        else {
          stopRef.current = stop;
          setState((s) => ({ ...s, error: null, listening: true }));
        }
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        const denied = e instanceof DOMException && e.name === 'NotAllowedError';
        setState((s) => ({ ...s, listening: false, error: denied ? 'denied' : 'failed' }));
      });
    return () => {
      cancelled = true;
      stopRef.current?.();
      stopRef.current = null;
      setState({ reading: null, stableFrames: 0, error: null, listening: false });
    };
  }, [active]);

  return state;
}

export function micErrorText(error: MicError): string {
  if (error === 'unsupported')
    return "This browser can't use the microphone here (it needs HTTPS).";
  if (error === 'denied') return 'Microphone access was blocked. Allow it in the browser settings.';
  return "The microphone couldn't be started.";
}
