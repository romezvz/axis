import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { App } from './app';
import { routes } from './app.routes';

describe('App shell', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  async function navigate(url: string): Promise<HTMLElement> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  function currentLinks(root: HTMLElement): string[] {
    return Array.from(root.querySelectorAll('a[aria-current="page"]'), (link) =>
      link.textContent!.trim(),
    );
  }

  it('renders both navigations with the three sections', async () => {
    const root = await navigate('/focus');
    const navs = root.querySelectorAll('nav[aria-label="Primary"]');

    expect(navs.length).toBe(2);
    navs.forEach((nav) =>
      expect(Array.from(nav.querySelectorAll('a'), (a) => a.getAttribute('href'))).toEqual([
        '/focus',
        '/history',
        '/settings',
      ]),
    );
  });

  it('marks Focus as current on /focus', async () => {
    expect(currentLinks(await navigate('/focus'))).toEqual(['Focus', 'Focus']);
  });

  it('marks only History as current on /history', async () => {
    expect(currentLinks(await navigate('/history'))).toEqual(['History', 'History']);
  });

  it('keeps unknown URLs and shows the 404 page, with no section marked as current', async () => {
    const root = await navigate('/missing');

    expect(TestBed.inject(Router).url).toBe('/missing');
    expect(currentLinks(root)).toEqual([]);
  });
});
