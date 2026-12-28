import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon, IconName } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { Dialog } from '../ui/dialog';
import { AMBIENT_SOUNDS, AmbientService, AmbientSound } from './ambient.service';
import { SOUND_GROUPS } from './synth';

const SOUND_ICONS: Record<AmbientSound, IconName> = {
  off: 'volume-x',
  lofi: 'music',
  calm: 'sparkles',
  rain: 'cloud-rain',
  ocean: 'waves',
  forest: 'trees',
  fire: 'flame',
  white: 'audio-lines',
  brown: 'activity',
};

/** "Ambient: Rain" button and its menu: a panel above the button on desktop, a sheet on mobile. */
@Component({
  selector: 'app-ambient-button',
  imports: [Dialog, Icon, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @let t = i18n.t().ambient;
    @let current = ambient.settings();
    <button
      #trigger
      type="button"
      (click)="menu.open(trigger)"
      aria-haspopup="dialog"
      [class]="'btn-utility ' + (ambient.sounding() ? 'text-on-surface' : '')"
    >
      <svg
        [appIcon]="current.sound === 'off' ? 'volume-x' : 'volume-2'"
        class="size-4 shrink-0"
      ></svg>
      <span class="truncate"
        ><span class="max-[359px]:sr-only">{{ t.label }}: </span>{{ t.sounds[current.sound] }}</span
      >
    </button>

    <app-dialog #menu size="sm" (closed)="ambient.stopPreview()">
      <div
        [class]="
          menu.anchored()
            ? ''
            : 'flex items-center justify-between gap-4 border-b border-border pb-4 mb-2'
        "
      >
        <h2 [id]="menu.titleId" [class]="menu.anchored() ? 'sr-only' : 'text-headline-md'">
          {{ t.title }}
        </h2>
        @if (!menu.anchored()) {
          <button
            type="button"
            (click)="menu.close()"
            [attr.aria-label]="i18n.t().common.close"
            class="icon-button -mr-2 border-transparent bg-transparent"
          >
            <svg appIcon="x" class="size-4"></svg>
          </button>
        }
      </div>
      <div
        role="radiogroup"
        [attr.aria-label]="t.title"
        class="flex flex-col gap-1"
        (keydown)="onKeydown($event)"
      >
        <ng-container *ngTemplateOutlet="option; context: { $implicit: 'off' }" />
        @for (group of groups; track group.id) {
          <div
            role="group"
            [attr.aria-labelledby]="'ambient-' + group.id"
            class="flex flex-col gap-1"
          >
            <p
              [id]="'ambient-' + group.id"
              class="mt-2 px-3 text-left text-label-sm uppercase tracking-wide text-secondary"
            >
              {{ t.groups[group.id] }}
            </p>
            @for (sound of group.sounds; track sound) {
              <ng-container *ngTemplateOutlet="option; context: { $implicit: sound }" />
            }
          </div>
        }
      </div>
      <label class="mt-2 flex items-center gap-3 border-t border-border px-3 pt-3 pb-1">
        <svg appIcon="volume-2" class="size-4 shrink-0 text-secondary"></svg>
        <span class="sr-only">{{ t.volume }}</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          [value]="current.volume"
          (input)="setVolume($event)"
          class="-my-2 h-11 flex-1 cursor-pointer mouse:my-0 mouse:h-1 accent-[rgb(var(--color-primary))]"
        />
        <span class="w-10 text-right text-label-sm text-secondary tabular-nums"
          >{{ current.volume }}%</span
        >
      </label>
    </app-dialog>

    <ng-template #option let-value>
      @let sound = asSound(value);
      @let selected = sound === current.sound;
      <button
        type="button"
        role="radio"
        [attr.aria-checked]="selected"
        [tabIndex]="selected ? 0 : -1"
        [attr.autofocus]="selected ? '' : null"
        (click)="ambient.select(sound)"
        [class]="
          'focus-ring flex min-h-11 w-full items-center gap-3 rounded-sm px-3 text-left text-label-md transition-colors duration-state-change mouse:min-h-10 ' +
          (selected
            ? 'bg-surface-elevated text-on-surface'
            : 'text-secondary hover:text-on-surface')
        "
      >
        <svg [appIcon]="icons[sound]" class="size-4 shrink-0"></svg>
        <span class="flex-1">{{ t.sounds[sound] }}</span>
        @if (selected) {
          <svg appIcon="check" class="size-4 shrink-0"></svg>
        }
      </button>
    </ng-template>
  `,
})
export class AmbientButton {
  protected readonly i18n = inject(LanguageService);
  protected readonly ambient = inject(AmbientService);
  protected readonly sounds = AMBIENT_SOUNDS;
  protected readonly groups = (Object.keys(SOUND_GROUPS) as (keyof typeof SOUND_GROUPS)[]).map(
    (id) => ({ id, sounds: SOUND_GROUPS[id] }),
  );
  protected readonly icons = SOUND_ICONS;

  /** Template contexts are untyped: every value passed to #option is a sound id. */
  protected asSound(value: unknown): AmbientSound {
    return value as AmbientSound;
  }

  protected setVolume(event: Event): void {
    this.ambient.setVolume(Number((event.target as HTMLInputElement).value));
  }

  /** Arrow keys move through the sounds, selecting as they go (radio group). */
  protected onKeydown(event: KeyboardEvent): void {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const index = this.sounds.indexOf(this.ambient.settings().sound);
    const next = this.sounds[(index + step + this.sounds.length) % this.sounds.length];
    this.ambient.select(next);
    const options = (event.currentTarget as HTMLElement).querySelectorAll('button');
    options[this.sounds.indexOf(next)]?.focus();
  }
}
