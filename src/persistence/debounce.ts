export interface Debounced {
  (): void;
  flush: () => void;
  cancel: () => void;
  pending: () => boolean;
}

export function debounce(fn: () => void, ms: number): Debounced {
  let timer: ReturnType<typeof setTimeout> | null = null;
  const run = () => {
    timer = null;
    fn();
  };
  const d = (() => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(run, ms);
  }) as Debounced;
  d.flush = () => {
    if (timer) {
      clearTimeout(timer);
      run();
    }
  };
  d.cancel = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };
  d.pending = () => timer !== null;
  return d;
}
