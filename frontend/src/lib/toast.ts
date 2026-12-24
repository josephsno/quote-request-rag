/**
 * Short messages after an action ("Air Compressor 100 deleted."). Call toast() from anywhere;
 * <Toaster/> shows them. A tiny store rather than a context, so code outside React can use it.
 */

export interface ToastMessage {
  id: number;
  message: string;
}

/** How long a toast stays: long enough to read two short sentences. */
export const TOAST_MS = 5000;

let toasts: ToastMessage[] = [];
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function toast(message: string): void {
  const id = nextId++;
  toasts = [...toasts, { id, message }];
  emit();
  setTimeout(() => dismissToast(id), TOAST_MS);
}

export function dismissToast(id: number): void {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
}

/** For useSyncExternalStore. */
export function subscribeToToasts(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getToasts(): ToastMessage[] {
  return toasts;
}

/** Removes every toast at once. Tests call it between tests. */
export function clearToasts(): void {
  toasts = [];
  emit();
}
