import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { appConfig, landingConfig } from './app/app.config';
import { reloadIfMissingFile } from './app/core/missing-file';

// The landing lives at /, in its own chunk and without the router or any session service, so it
// cannot touch a real session. Everything else is the app, which starts at /focus.
// The app also takes / when AXIS is installed (older copies start there) or a session is running.
const installed =
  matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

function sessionRunning(): boolean {
  try {
    const saved = JSON.parse(localStorage.getItem('axis-focus') ?? 'null');
    return ['active', 'paused'].includes(saved?.session?.status);
  } catch {
    return false;
  }
}

const start =
  location.pathname === '/' && !installed && !sessionRunning()
    ? import('./app/landing/landing').then((m) => bootstrapApplication(m.Landing, landingConfig))
    : bootstrapApplication(App, appConfig);

start.catch((error: unknown) => {
  console.error(error);
  reloadIfMissingFile(error);
});
