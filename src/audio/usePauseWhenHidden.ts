import { useEffect, useRef } from 'react';

/** Calls `onHide` when the page becomes hidden (other tab/app). Q5: the metronome must not keep running. */
export function usePauseWhenHidden(onHide: () => void) {
  const ref = useRef(onHide);
  ref.current = onHide;
  useEffect(() => {
    const handler = () => {
      if (document.visibilityState === 'hidden') ref.current();
    };
    document.addEventListener('visibilitychange', handler);
    return () => document.removeEventListener('visibilitychange', handler);
  }, []);
}
