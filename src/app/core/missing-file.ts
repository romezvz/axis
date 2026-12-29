/** Function of index.html that reloads the page, a few times at most. */
type ReloadWindow = Window & { reloadSoon?: (url?: string) => boolean };

/** What each browser says when a part of the app cannot be downloaded: Chromium, Firefox, Safari. */
const MISSING_FILE =
  /dynamically imported module|importing a module script failed|not a valid javascript mime type/i;

export const isMissingFile = (error: unknown): boolean =>
  error instanceof Error && MISSING_FILE.test(error.message);

/**
 * While a new version is being published, a server may not have its files yet and answer with
 * something else. Reloading fixes it, going to `url` when the person was on the way there.
 */
export function reloadIfMissingFile(error: unknown, url?: string): void {
  if (isMissingFile(error)) (window as ReloadWindow).reloadSoon?.(url);
}
