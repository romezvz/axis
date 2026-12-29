import { describe, expect, it } from 'vitest';
import { isMissingFile, reloadIfMissingFile } from './missing-file';

describe('missing file', () => {
  it('recognises the message of each browser', () => {
    for (const message of [
      'Failed to fetch dynamically imported module: https://example.com/chunk-A.js',
      'error loading dynamically imported module: https://example.com/chunk-A.js',
      'Importing a module script failed.',
      "'text/html' is not a valid JavaScript MIME type.",
    ]) {
      expect(isMissingFile(new TypeError(message))).toBe(true);
    }
    expect(isMissingFile(new TypeError('x is not a function'))).toBe(false);
    expect(isMissingFile(null)).toBe(false);
  });

  it('reloads towards the page being opened, and only for missing files', () => {
    const calls: (string | undefined)[] = [];
    const page = window as Window & { reloadSoon?: (url?: string) => boolean };
    page.reloadSoon = (url) => !!calls.push(url);
    reloadIfMissingFile(new Error('other'), '/about');
    reloadIfMissingFile(new TypeError('Importing a module script failed.'), '/drops');
    delete page.reloadSoon;
    expect(calls).toEqual(['/drops']);
  });
});
