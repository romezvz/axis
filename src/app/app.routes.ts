import { Routes } from '@angular/router';
import { TitleKey } from './core/title-strategy';

/** `title` holds a key of `Dictionary['titles']`; AxisTitleStrategy translates it. */
export const routes: Routes = [
  {
    path: '',
    title: 'focus' satisfies TitleKey,
    loadComponent: () => import('./focus/focus-page').then((m) => m.FocusPage),
  },
  {
    path: 'history',
    title: 'history' satisfies TitleKey,
    loadComponent: () => import('./history/history-page').then((m) => m.HistoryPage),
  },
  {
    path: 'settings',
    title: 'settings' satisfies TitleKey,
    loadComponent: () => import('./settings/settings-page').then((m) => m.SettingsPage),
  },
  {
    path: '**',
    title: 'notFound' satisfies TitleKey,
    loadComponent: () => import('./not-found/not-found-page').then((m) => m.NotFoundPage),
  },
];
