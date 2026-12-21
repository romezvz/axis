import { TestBed } from '@angular/core/testing';
import { InstallService, isIos } from './install.service';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 Safari';
const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari';

describe('install', () => {
  it('tells iPhone and iPad from a Mac', () => {
    expect(isIos(IPHONE, 5)).toBe(true);
    expect(isIos(MAC, 5)).toBe(true);
    expect(isIos(MAC, 0)).toBe(false);
  });

  it('is not offered inside Instagram or Facebook', () => {
    expect(isIos(IPHONE + ' Instagram 300.0', 5)).toBe(false);
    expect(isIos(IPHONE + ' [FBAN/FBIOS]', 5)).toBe(false);
  });

  it('offers nothing when the browser cannot install', () => {
    expect(TestBed.inject(InstallService).method()).toBeNull();
  });
});
