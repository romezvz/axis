import { DOCUMENT } from '@angular/common';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { runsInstalled } from './install.service';

/** Longest wait: if something fails to load, the app shows anyway. */
const LIMIT_MS = 5000;

/**
 * Whether this page load plays the opening: only the installed app, when it opens on its first
 * screen. Never in the browser, on a reload or with reduced motion.
 */
export function opensApp(view: Window | null): boolean {
  if (!view || !runsInstalled(view)) return false;
  const [entry] = view.performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  return (
    entry?.type === 'navigate' &&
    /^\/(create|focus|home)?\/?$/.test(view.location.pathname) &&
    !view.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * The two-second opening of the installed app. The same file in PROOF, AXIS and LORE; what moves is
 * in ui/opening.ts. A cover hides the screen while it loads; the movement starts when it is ready.
 */
@Injectable({ providedIn: 'root' })
export class OpeningService {
  /** The cover is on screen. */
  readonly playing = signal(opensApp(inject(DOCUMENT).defaultView));
  /** The screen under it is ready, so the movement can run. */
  readonly ready = signal(false);

  constructor() {
    if (!this.playing()) return;
    const limit = setTimeout(() => this.end(), LIMIT_MS);
    inject(DestroyRef).onDestroy(() => clearTimeout(limit));
  }

  /** Finished, or skipped with a tap or a key. */
  end(): void {
    this.playing.set(false);
  }
}
