import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY, ThemeService } from './theme.service';

describe('ThemeService', () => {
  function createService(): ThemeService {
    const service = TestBed.inject(ThemeService);
    TestBed.tick();
    return service;
  }
  const onScreen = () => document.documentElement.classList.contains('dark');

  beforeEach(() => {
    localStorage.clear();
    document.documentElement.classList.remove('dark');
  });

  it('is light by default and saves nothing', () => {
    expect(createService().dark()).toBe(false);
    expect(onScreen()).toBe(false);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();
  });

  it('restores a saved dark theme', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(createService().dark()).toBe(true);
    expect(onScreen()).toBe(true);
  });

  it('takes any other saved value, such as the old "system", as the default', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'system');
    expect(createService().dark()).toBe(false);
  });

  it('toggles and saves the choice', () => {
    const service = createService();
    service.toggle();
    TestBed.tick();
    expect(onScreen()).toBe(true);
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });
});
