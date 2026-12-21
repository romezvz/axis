import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App shell', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('is one screen: a header, a footer and no navigation', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/focus');
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('header')).not.toBeNull();
    expect(root.querySelector('nav')).toBeNull();
    expect(root.querySelector('app-site-footer')).not.toBeNull();
  });

  it('sends the old History and Settings addresses to Focus, and keeps unknown ones', async () => {
    const harness = await RouterTestingHarness.create();
    for (const [url, end] of [
      ['/history', '/focus'],
      ['/settings', '/focus'],
      ['/missing', '/missing'],
    ]) {
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Router).url).toBe(end);
    }
  });
});
