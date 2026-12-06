import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { usePauseWhenHidden } from './usePauseWhenHidden';

describe('usePauseWhenHidden', () => {
  it('calls onHide when the document is hidden', () => {
    const onHide = vi.fn();
    const { unmount } = renderHook(() => usePauseWhenHidden(onHide));
    const set = (v: string) =>
      Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    set('visible');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onHide).not.toHaveBeenCalled();
    set('hidden');
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onHide).toHaveBeenCalledTimes(1);
    unmount();
    document.dispatchEvent(new Event('visibilitychange'));
    expect(onHide).toHaveBeenCalledTimes(1);
    set('visible');
  });
});
