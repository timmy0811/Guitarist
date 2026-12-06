import { create } from 'zustand';

export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: number;
  message: string;
  action?: ToastAction;
  durationMs: number;
}

interface ToastState {
  toasts: ToastItem[];
  show: (t: { message: string; action?: ToastAction; durationMs?: number }) => number;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  show: ({ message, action, durationMs = 5000 }) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { id, message, action, durationMs }] }));
    return id;
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Returns a function that shows a toast: `toast({ message, action })`. */
export function useToast() {
  return useToastStore((s) => s.show);
}
