import { ApplicationConfig, isDevMode, provideBrowserGlobalErrorListeners } from '@angular/core';
import {
  TitleStrategy,
  provideRouter,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { routes } from './app.routes';
import { reloadIfMissingFile } from './core/missing-file';
import { AxisTitleStrategy } from './core/title-strategy';

const shared: ApplicationConfig['providers'] = [
  provideBrowserGlobalErrorListeners(),
  // PWA: caches the app and its fonts so it installs and works offline. A new deploy downloads
  // in the background and is used the next time the app opens.
  provideServiceWorker('ngsw-worker.js', {
    enabled: !isDevMode(),
    registrationStrategy: 'registerWhenStable:30000',
  }),
];

export const appConfig: ApplicationConfig = {
  providers: [
    ...shared,
    provideRouter(
      routes,
      withInMemoryScrolling({ scrollPositionRestoration: 'top' }),
      // A page that cannot be downloaded right after publishing: reload and go to it.
      withNavigationErrorHandler(({ error, url }) => reloadIfMissingFile(error, url)),
    ),
    { provide: TitleStrategy, useClass: AxisTitleStrategy },
  ],
};

/** The landing is one page on its own: no router. */
export const landingConfig: ApplicationConfig = { providers: [...shared] };
