import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  let systemDark: boolean;
  let systemListener: ((event: MediaQueryListEvent) => void) | undefined;

  function createService(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }

  beforeEach(() => {
    systemDark = false;
    systemListener = undefined;
    localStorage.clear();
    document.documentElement.classList.remove('dark');
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: systemDark,
      media: query,
      addEventListener: (_: string, listener: (event: MediaQueryListEvent) => void) =>
        (systemListener = listener),
      removeEventListener: () => undefined,
    }));
  });

  afterEach(() => vi.unstubAllGlobals());

  it('follows the system theme by default', () => {
    systemDark = true;
    const service = createService();

    expect(service.preference()).toBe('system');
    expect(service.dark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('reacts to system changes while on system', () => {
    const service = createService();
    systemListener?.({ matches: true } as MediaQueryListEvent);
    TestBed.tick();

    expect(service.dark()).toBe(true);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('restores a saved preference over the system theme', () => {
    systemDark = true;
    localStorage.setItem(THEME_STORAGE_KEY, 'light');

    expect(createService().dark()).toBe(false);
  });

  it('ignores an unknown saved value', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'sepia');

    expect(createService().preference()).toBe('system');
  });

  it('toggles to the opposite of the visible theme and saves it', () => {
    systemDark = true;
    const service = createService();
    service.toggle();
    TestBed.tick();

    expect(service.preference()).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });
});
