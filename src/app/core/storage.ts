import { DOCUMENT } from '@angular/common';
import { DestroyRef, Signal, inject, signal } from '@angular/core';

/** Every key the app writes starts with this prefix, so "Clear all data" can find them all. */
export const STORAGE_PREFIX = 'axis-';

export interface StoredSignal<T> {
  readonly value: Signal<T>;
  set(value: T): void;
  update(fn: (value: T) => T): void;
  /** Back to the default and removed from storage. */
  reset(): void;
}

/** localStorage, or undefined when the browser blocks it (some private modes and embedded views). */
export function browserStorage(view: Window | null): Storage | undefined {
  try {
    return view?.localStorage ?? undefined;
  } catch {
    return undefined;
  }
}

/**
 * A signal mirrored as JSON in localStorage under `axis-<name>`. Writes from other tabs arrive
 * through the `storage` event, so every open tab shows the same data. Missing, corrupt or invalid
 * data falls back to the default. Create it in an injection context (a service field).
 */
export function storedSignal<T>(
  name: string,
  fallback: () => T,
  parse: (raw: unknown) => T | null,
): StoredSignal<T> {
  const key = STORAGE_PREFIX + name;
  const view = inject(DOCUMENT).defaultView;
  const storage = browserStorage(view);

  const read = (): T => {
    try {
      const raw = storage?.getItem(key);
      return raw == null ? fallback() : (parse(JSON.parse(raw)) ?? fallback());
    } catch {
      return fallback();
    }
  };

  const state = signal<T>(read());
  const onStorage = (event: StorageEvent) => {
    if (event.key === key || event.key === null) state.set(read());
  };
  view?.addEventListener('storage', onStorage);
  inject(DestroyRef).onDestroy(() => view?.removeEventListener('storage', onStorage));

  const write = (value: T) => {
    state.set(value);
    try {
      storage?.setItem(key, JSON.stringify(value));
    } catch {
      // Blocked or full: the value lives in memory for this page view.
    }
  };

  return {
    value: state.asReadonly(),
    set: write,
    update: (fn) => write(fn(state())),
    reset: () => {
      state.set(fallback());
      try {
        storage?.removeItem(key);
      } catch {
        // Blocked: nothing was stored.
      }
    },
  };
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function oneOf<T extends string | number>(
  value: unknown,
  allowed: readonly T[],
): value is T {
  return allowed.includes(value as T);
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Unique id; `randomUUID` needs a secure context, so plain-http LAN testing gets a fallback. */
export function createId(): string {
  return (
    globalThis.crypto?.randomUUID?.() ??
    `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
  );
}
