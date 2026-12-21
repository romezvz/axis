import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { version } from '../../../package.json';
import { AmbientService } from '../ambient/ambient.service';
import { FocusSessionService } from '../focus/focus-session.service';
import { HistoryService } from '../history/history.service';
import { LANGS, LANG_NAMES, Lang } from '../core/i18n';
import { Icon } from '../core/icon';
import { InstallService } from '../core/install.service';
import { LanguageService } from '../core/language.service';
import { AudioService } from '../core/audio.service';
import { NotificationService } from '../core/notification.service';
import { PreferencesService } from '../core/preferences.service';
import { ThemePreference, ThemeService } from '../core/theme.service';
import {
  BREAK_MINUTES,
  BreakMinutes,
  FOCUS_MODES,
  FocusMode,
  TIMER_MINUTES,
  TimerMinutes,
} from '../focus/session';
import { ThoughtsService } from '../thoughts/thoughts.service';
import { Dialog } from '../ui/dialog';
import { SegmentOption, Segmented } from '../ui/segmented';

/** Minimal settings. Every change is saved at once; there is no save button. */
@Component({
  selector: 'app-settings-page',
  imports: [Segmented, Icon, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  template: `
    @let t = i18n.t();
    @let s = t.settings;
    @let prefs = preferences.value();
    <section class="mx-auto w-full max-w-2xl px-gutter py-8 md:px-6 md:py-12">
      <h1 class="text-headline-lg">{{ s.title }}</h1>
      <p class="mt-1 text-body-md text-secondary">{{ s.subtitle }}</p>

      <div class="mt-8 flex flex-col gap-6">
        <section class="card p-4 md:p-6" aria-labelledby="appearance">
          <h2 id="appearance" class="text-headline-md">{{ s.appearance }}</h2>
          <div class="mt-4 flex flex-col gap-4">
            <div class="flex flex-col gap-2">
              <span class="text-label-lg" id="theme-label">{{ s.theme }}</span>
              <app-segmented
                [options]="themeOptions()"
                [value]="theme.preference()"
                (valueChange)="theme.setPreference($event)"
                [label]="s.theme"
                [fill]="true"
                [onSurface]="true"
              />
            </div>
            <div class="flex flex-col gap-2">
              <span class="text-label-lg">{{ s.language }}</span>
              <app-segmented
                [options]="langOptions"
                [value]="i18n.lang()"
                (valueChange)="i18n.set($event)"
                [label]="s.language"
                [fill]="true"
                [onSurface]="true"
              />
            </div>
          </div>
        </section>

        <section class="card p-4 md:p-6" aria-labelledby="focus-prefs">
          <h2 id="focus-prefs" class="text-headline-md">{{ s.focus }}</h2>
          <div class="mt-2 divide-y divide-border">
            <div class="flex flex-col gap-2 py-4 md:flex-row md:items-center md:justify-between">
              <span class="text-label-lg">{{ s.defaultMode }}</span>
              <app-segmented
                [options]="modeOptions()"
                [value]="prefs.defaultMode"
                (valueChange)="setMode($event)"
                [label]="s.defaultMode"
                [fill]="true"
                [onSurface]="true"
              />
            </div>
            <div class="flex flex-col gap-2 py-4 md:flex-row md:items-center md:justify-between">
              <span class="text-label-lg">{{ s.defaultDuration }}</span>
              <app-segmented
                [options]="durationOptions"
                [value]="prefs.defaultMinutes"
                (valueChange)="setMinutes($event)"
                [label]="s.defaultDuration"
                [fill]="true"
                [onSurface]="true"
              />
            </div>
            <div class="flex flex-col gap-2 pt-4 md:flex-row md:items-center md:justify-between">
              <span class="text-label-lg">{{ s.defaultBreak }}</span>
              <app-segmented
                [options]="breakOptions"
                [value]="prefs.defaultBreakMinutes"
                (valueChange)="setBreak($event)"
                [label]="s.defaultBreak"
                [fill]="true"
                [onSurface]="true"
              />
            </div>
          </div>
        </section>

        <section class="card p-4 md:p-6" aria-labelledby="sound">
          <h2 id="sound" class="text-headline-md">{{ s.sound }}</h2>
          <label class="mt-4 flex cursor-pointer items-center justify-between gap-4">
            <span>
              <span class="block text-label-lg">{{ s.completionSound }}</span>
              <span class="mt-0.5 block text-body-sm text-secondary">{{
                s.completionSoundHint
              }}</span>
            </span>
            <input
              type="checkbox"
              role="switch"
              [checked]="prefs.completionSound"
              (change)="setSound($event)"
              class="switch"
            />
          </label>
          <button type="button" (click)="audio.preview()" class="btn-utility mt-3 bg-background">
            <svg appIcon="play" class="size-4"></svg>{{ s.testSound }}
          </button>
          @let permission = notifications.permission();
          <div class="mt-4 border-t border-border pt-4">
            <label
              class="flex items-center justify-between gap-4"
              [class.cursor-pointer]="permission !== 'unsupported'"
            >
              <span>
                <span class="block text-label-lg">{{ s.notifications }}</span>
                <span class="mt-0.5 block text-body-sm text-secondary">{{
                  s.notificationsHint
                }}</span>
              </span>
              <input
                type="checkbox"
                role="switch"
                [checked]="prefs.notifications && permission === 'granted'"
                [disabled]="permission === 'unsupported'"
                (change)="setNotifications($event)"
                class="switch disabled:cursor-not-allowed disabled:opacity-50"
              />
            </label>
            @if (prefs.notifications && permission === 'granted') {
              <button
                type="button"
                (click)="testNotification()"
                class="btn-utility mt-3 bg-background"
              >
                <svg appIcon="check" class="size-4"></svg>{{ s.testNotification }}
              </button>
            }
            @if (permission === 'denied') {
              <p class="mt-2 text-body-sm text-secondary" role="status">
                {{ s.notificationsDenied }}
              </p>
            } @else if (permission === 'unsupported') {
              <p class="mt-2 text-body-sm text-secondary">{{ s.notificationsUnsupported }}</p>
            }
          </div>
        </section>

        <section class="card p-4 md:p-6" aria-labelledby="data">
          <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 id="data" class="text-headline-md">{{ s.data }}</h2>
              <p class="mt-1 text-body-sm text-secondary">{{ s.dataBody }}</p>
            </div>
            <button
              type="button"
              (click)="clearDialog.open()"
              class="btn-secondary shrink-0 bg-background"
            >
              <svg appIcon="trash-2" class="size-4"></svg>{{ s.clearAll }}
            </button>
          </div>
        </section>

        @if (install.available() || install.iosHint()) {
          <section class="card p-4 md:p-6" aria-labelledby="install">
            <div class="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 id="install" class="text-headline-md">{{ s.installTitle }}</h2>
                <p class="mt-1 text-body-sm text-secondary">{{ s.installBody }}</p>
                @if (!install.available()) {
                  <p class="mt-2 text-body-sm">{{ s.installIos }}</p>
                }
              </div>
              @if (install.available()) {
                <button type="button" (click)="install.install()" class="btn-primary shrink-0">
                  <svg appIcon="smartphone" class="size-4"></svg>{{ s.install }}
                </button>
              }
            </div>
          </section>
        }

        <!-- About: a quiet signature at the end of Settings. -->
        <section class="flex flex-col items-center pb-2 pt-6 text-center" aria-labelledby="about">
          <h2 id="about" class="sr-only">{{ s.about }}</h2>
          <img
            src="/assets/axis-symbol-dark.svg"
            alt=""
            width="48"
            height="48"
            class="size-12 rounded-md dark:hidden"
          />
          <img
            src="/assets/axis-symbol-light.svg"
            alt=""
            width="48"
            height="48"
            class="hidden size-12 rounded-md dark:block"
          />
          <p class="mt-3 text-label-lg font-semibold">AXIS</p>
          <p class="text-body-sm text-secondary tabular-nums">{{ s.version(version) }}</p>
          <p class="mt-3 text-body-md">{{ t.tagline }}</p>
          <p class="text-body-sm text-secondary">{{ t.philosophy }}</p>
          <button type="button" (click)="creditsDialog.open()" class="btn-quiet mt-2">
            {{ s.credits }}
          </button>
        </section>
      </div>
    </section>

    <app-dialog #clearDialog size="md">
      <div class="flex items-center gap-3">
        <span
          class="flex size-10 shrink-0 items-center justify-center rounded border border-border bg-surface"
        >
          <svg appIcon="triangle-alert" class="size-4"></svg>
        </span>
        <h2 [id]="clearDialog.titleId" class="text-headline-md">{{ s.clearTitle }}</h2>
      </div>
      <p class="mt-4 text-body-md text-secondary">{{ s.clearBody }}</p>
      <p class="mt-2 text-body-sm text-secondary">{{ s.cannotUndo }}</p>
      <div class="mt-6 flex flex-col-reverse gap-2 md:flex-row md:justify-end">
        <button type="button" autofocus (click)="clearDialog.close()" class="btn-secondary">
          {{ t.common.cancel }}
        </button>
        <button type="button" (click)="clearAll()" class="btn-primary">
          <svg appIcon="trash-2" class="size-4"></svg>{{ s.clearAll }}
        </button>
      </div>
    </app-dialog>

    <app-dialog #creditsDialog size="md">
      <div class="flex items-center justify-between gap-4">
        <h2 [id]="creditsDialog.titleId" class="text-headline-md">{{ s.credits }}</h2>
        <button
          type="button"
          (click)="creditsDialog.close()"
          [attr.aria-label]="t.common.close"
          class="icon-button -mr-2 border-transparent bg-transparent"
        >
          <svg appIcon="x" class="size-4"></svg>
        </button>
      </div>
      <ul class="mt-4 divide-y divide-border">
        @for (item of s.creditsItems; track item.name) {
          <li class="py-3">
            <p class="text-label-lg">{{ item.name }}</p>
            <p class="text-body-sm text-secondary">{{ item.detail }}</p>
          </li>
        }
      </ul>
    </app-dialog>
  `,
})
export class SettingsPage {
  private readonly clearDialog = viewChild.required<Dialog>('clearDialog');
  protected readonly i18n = inject(LanguageService);
  protected readonly theme = inject(ThemeService);
  protected readonly preferences = inject(PreferencesService);
  protected readonly notifications = inject(NotificationService);
  protected readonly audio = inject(AudioService);
  protected readonly install = inject(InstallService);
  private readonly focus = inject(FocusSessionService);
  private readonly history = inject(HistoryService);
  private readonly thoughts = inject(ThoughtsService);
  private readonly ambient = inject(AmbientService);

  protected readonly version = version;

  protected readonly themeOptions = computed<readonly SegmentOption<ThemePreference>[]>(() => {
    const themes = this.i18n.t().settings.themes;
    return [
      { value: 'light', label: themes.light, icon: 'sun' },
      { value: 'dark', label: themes.dark, icon: 'moon' },
      { value: 'system', label: themes.system, icon: 'monitor' },
    ];
  });
  protected readonly langOptions: readonly SegmentOption<Lang>[] = LANGS.map((lang) => ({
    value: lang,
    label: LANG_NAMES[lang],
  }));
  protected readonly modeOptions = computed<readonly SegmentOption<FocusMode>[]>(() => {
    const modes = this.i18n.t().modes;
    return FOCUS_MODES.map((mode) => ({ value: mode, label: modes[mode] }));
  });
  protected readonly durationOptions: readonly SegmentOption<TimerMinutes>[] = TIMER_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes}m` }),
  );
  protected readonly breakOptions: readonly SegmentOption<BreakMinutes>[] = BREAK_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes}m` }),
  );

  protected setMode(mode: FocusMode): void {
    this.preferences.set('defaultMode', mode);
  }

  protected setMinutes(minutes: TimerMinutes): void {
    this.preferences.set('defaultMinutes', minutes);
  }

  protected setBreak(minutes: BreakMinutes): void {
    this.preferences.set('defaultBreakMinutes', minutes);
  }

  protected async setNotifications(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    // Turning it on asks the browser for permission first; a refusal leaves the switch off.
    const enabled = input.checked && (await this.notifications.request());
    input.checked = enabled;
    this.preferences.set('notifications', enabled);
  }

  protected testNotification(): void {
    const n = this.i18n.t().notify;
    void this.notifications.show(n.testTitle, n.testBody);
  }

  protected setSound(event: Event): void {
    this.preferences.set('completionSound', (event.target as HTMLInputElement).checked);
  }

  /** History, thoughts, the current session, focus and ambient preferences, and the theme. */
  protected clearAll(): void {
    // Preferences first: the focus form falls back to them.
    this.preferences.reset();
    this.focus.reset();
    this.history.reset();
    this.thoughts.reset();
    this.ambient.reset();
    this.theme.reset();
    this.clearDialog().close();
  }
}
