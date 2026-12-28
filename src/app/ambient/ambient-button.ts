import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { Dialog } from '../ui/dialog';
import { AMBIENT_SOUNDS, AmbientService, AmbientSound } from './ambient.service';
import { SOUND_GROUPS } from './synth';

/** "Ambient: Rain" button and its sounds, in large type: a panel above the button on desktop, a sheet on mobile. */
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
      <div class="flex items-center justify-between gap-4">
        <h2 [id]="menu.titleId" class="text-label-lg">{{ t.title }}</h2>
        <button
          type="button"
          (click)="menu.close()"
          [attr.aria-label]="i18n.t().common.close"
          class="icon-button -my-2 -mr-3 border-transparent bg-transparent"
        >
          <svg appIcon="x" class="size-4"></svg>
        </button>
      </div>
      <!-- As in the row of dials: every sound in grey and only the chosen one in ink, with its dot. -->
      <div
        role="radiogroup"
        [attr.aria-label]="t.title"
        class="mt-3 text-left flat:mt-1"
        (keydown)="onKeydown($event)"
      >
        <ng-container *ngTemplateOutlet="option; context: { $implicit: 'off' }" />
        @for (group of groups; track group.id) {
          <div
            role="group"
            [attr.aria-labelledby]="'ambient-' + group.id"
            class="mt-3 flat:mt-0 flat:flex flat:items-center flat:gap-4"
          >
            <p
              [id]="'ambient-' + group.id"
              class="mb-0.5 text-body-sm text-secondary flat:w-20 flat:shrink-0"
            >
              {{ t.groups[group.id] }}
            </p>
            <div class="flex flex-wrap gap-x-5 max-[359px]:gap-x-4">
              @for (sound of group.sounds; track sound) {
                <ng-container *ngTemplateOutlet="option; context: { $implicit: sound }" />
              }
            </div>
          </div>
        }
      </div>
      <label class="mt-5 flex items-center gap-4 flat:mt-1">
        <span class="text-body-sm text-secondary">{{ t.volume }}</span>
        <input
          type="range"
          min="0"
          max="100"
          step="5"
          [value]="current.volume"
          [style.--value.%]="current.volume"
          (input)="setVolume($event)"
          class="line-range flex-1"
        />
        <span class="w-9 text-right text-body-sm text-secondary tabular-nums"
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
          'focus-ring relative inline-flex min-h-11 items-center rounded-sm text-[21px] max-[359px]:text-[18px] font-medium leading-none tracking-[-0.025em] transition-colors duration-state-change ' +
          (selected
            ? 'text-on-surface after:absolute after:bottom-1 after:left-1/2 after:size-[5px] after:-translate-x-1/2 after:rounded-full after:bg-primary'
            : 'text-muted hover:text-on-surface')
        "
      >
        {{ t.sounds[sound] }}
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
