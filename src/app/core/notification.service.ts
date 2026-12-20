import { DOCUMENT } from '@angular/common';
import { Injectable, inject, signal } from '@angular/core';
import { FOCUS_PATH } from './navigation';

export type NotificationPermissionState = NotificationPermission | 'unsupported';

/**
 * System notifications, shown from the page (no push server). They arrive while AXIS is open in
 * a tab or window, even in the background; a phone that suspends the app cannot run the timer, so
 * there the notification only shows when the app wakes up.
 */
@Injectable({ providedIn: 'root' })
export class NotificationService {
  private readonly view = inject(DOCUMENT).defaultView;
  private readonly api = this.view && 'Notification' in this.view ? this.view.Notification : null;

  readonly permission = signal<NotificationPermissionState>(this.api?.permission ?? 'unsupported');

  constructor() {
    // The user can change the permission from the browser's site settings at any time.
    const status = this.view?.navigator.permissions?.query({ name: 'notifications' });
    status
      ?.then((result) => {
        result.onchange = () => this.refresh();
      })
      .catch(() => undefined);
  }

  /** Asks for permission when it was never decided. Resolves true when notifications may show. */
  async request(): Promise<boolean> {
    if (!this.api) return false;
    if (this.api.permission === 'default') await this.api.requestPermission();
    this.refresh();
    return this.api.permission === 'granted';
  }

  async show(title: string, body: string): Promise<void> {
    if (!this.api || this.api.permission !== 'granted') return;
    const options: NotificationOptions & { renotify?: boolean } = {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-maskable-192.png',
      // One notification per session end, even with AXIS open in several tabs.
      tag: 'axis-session',
      renotify: true,
      // Read by Angular's service worker: a click focuses AXIS or opens it.
      data: {
        onActionClick: { default: { operation: 'focusLastFocusedOrOpen', url: FOCUS_PATH } },
      },
    };
    try {
      // Android only shows notifications through a service worker registration.
      const registration = await this.view?.navigator.serviceWorker?.getRegistration();
      if (registration?.active) {
        await registration.showNotification(title, options);
        return;
      }
      const notification = new this.api(title, options);
      notification.onclick = () => {
        this.view?.focus();
        notification.close();
      };
    } catch {
      // Blocked by the browser: the in-app completion screen and chime still apply.
    }
  }

  private refresh(): void {
    if (this.api) this.permission.set(this.api.permission);
  }
}
