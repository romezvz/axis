import { opensApp } from './opening.service';

const view = (path: string, { standalone = true, type = 'navigate', reduced = false } = {}) =>
  ({
    navigator: { standalone },
    location: { pathname: path },
    performance: { getEntriesByType: () => [{ type }] },
    matchMedia: (query: string) => ({ matches: query.includes('reduced-motion') && reduced }),
  }) as unknown as Window;

describe('opening', () => {
  it('plays when the installed app opens', () => {
    expect(['/', '/create', '/focus', '/home'].every((path) => opensApp(view(path)))).toBe(true);
  });

  it('does not play in the browser, on a reload, on other pages or with reduced motion', () => {
    expect(opensApp(null)).toBe(false);
    expect(opensApp(view('/', { standalone: false }))).toBe(false);
    expect(opensApp(view('/', { type: 'reload' }))).toBe(false);
    expect(opensApp(view('/feel'))).toBe(false);
    expect(opensApp(view('/', { reduced: true }))).toBe(false);
  });
});
