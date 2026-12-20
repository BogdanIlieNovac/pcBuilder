import { useSyncExternalStore } from 'react';

/**
 * A small store kept in localStorage and shared across tabs. Every storage
 * access is wrapped: in private windows or sandboxed iframes it can throw, and
 * the store then just lives in memory. `parse` re-validates what's read back.
 */
export function createPersistentStore<T>(key: string, fallback: T, parse: (raw: unknown) => T = (raw) => raw as T) {
  const read = (): T => {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : parse(JSON.parse(raw));
    } catch {
      return fallback;
    }
  };
  let value = read();
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  try {
    window.addEventListener('storage', (e) => {
      if (e.key !== key) return;
      value = read();
      emit();
    });
  } catch {
    // no window (tests)
  }

  const store = {
    get: () => value,
    set(next: T | ((prev: T) => T)) {
      value = typeof next === 'function' ? (next as (prev: T) => T)(value) : next;
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // memory only
      }
      emit();
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    use: () => useSyncExternalStore(store.subscribe, store.get, store.get),
  };
  return store;
}
