import {
  ChangeDetectionStrategy,
  Component,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { formatDuration } from '../core/format';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { FOCUS_PATH } from '../core/navigation';
import { Dialog } from '../ui/dialog';
import { SegmentOption, Segmented } from '../ui/segmented';
import { FocusSessionService } from './focus-session.service';
import { BREAK_MINUTES, BreakMinutes } from './session';

/**
 * "Session complete" popup, shown on any page (and in immersive mode) the moment a session or a
 * break runs out, with the next step at hand. It closes by itself when the session moves on,
 * including from another tab.
 */
@Component({
  selector: 'app-completion-popup',
  imports: [Dialog, Icon, Segmented],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'contents' },
  template: `
    @let t = i18n.t();
    @let f = t.focus;
    <app-dialog #dialog size="sm" (closed)="dismiss()">
      @if (session(); as s) {
        @let quick = s.kind === 'focus' && s.mode === 'quick';
        <div class="flex flex-col items-center text-center">
          <span
            class="flex size-12 items-center justify-center rounded-full bg-primary text-on-primary"
          >
            <svg appIcon="check" class="size-5"></svg>
          </span>
          @if (s.kind === 'break') {
            <p class="mt-4 text-label-sm text-secondary">
              {{ f.breakComplete }} · {{ duration(focus.elapsedMs()) }}
            </p>
            <h2 [id]="dialog.titleId" class="mt-1 text-headline-lg">{{ f.readyToFocus }}</h2>
          } @else {
            <h2 [id]="dialog.titleId" class="mt-4 text-headline-lg">
              {{ quick ? f.started : f.complete }}
            </h2>
            <p class="mt-2 max-w-full break-words text-body-md text-secondary">
              @if (quick) {
                {{ f.keepGoing }}
              } @else {
                {{ s.intention ? s.intention + ' · ' : '' }}{{ duration(focus.elapsedMs()) }}
              }
            </p>
          }

          <div class="mt-6 flex w-full flex-col gap-2">
            @if (s.kind === 'break') {
              <button type="button" autofocus (click)="act(focus.start)" class="btn-primary">
                <svg appIcon="play" class="size-4"></svg>{{ f.start }}
              </button>
            } @else if (quick) {
              <button type="button" autofocus (click)="act(focus.keepGoing)" class="btn-primary">
                {{ f.keepFocusing }}
              </button>
            } @else {
              <app-segmented
                class="mb-1"
                variant="chips"
                [options]="breakOptions"
                [value]="focus.breakMinutes()"
                (valueChange)="focus.setBreakMinutes($event)"
                [label]="f.breakLength"
                [fill]="true"
              />
              <button type="button" autofocus (click)="startBreak()" class="btn-primary">
                {{ f.startBreak }}
              </button>
              @if (s.mode === 'timer') {
                <button type="button" (click)="act(focus.again)" class="btn-secondary">
                  {{ f.keepFocusing }}
                </button>
              }
            }
            <button type="button" (click)="doneForNow()" class="btn-quiet">
              {{ f.doneForNow }}
            </button>
          </div>
        </div>
      }
    </app-dialog>
  `,
})
export class CompletionPopup {
  private readonly router = inject(Router);
  private readonly dialog = viewChild.required<Dialog>('dialog');
  private readonly injector = inject(Injector);
  protected readonly i18n = inject(LanguageService);
  protected readonly focus = inject(FocusSessionService);
  protected readonly duration = formatDuration;
  protected readonly breakOptions: readonly SegmentOption<BreakMinutes>[] = BREAK_MINUTES.map(
    (minutes) => ({ value: minutes, label: `${minutes} min` }),
  );

  /** The finished session while it is still the current one and not yet acted on. */
  protected readonly session = computed(() => {
    const session = this.focus.session();
    const finished = this.focus.finished();
    return session && session.id === finished && session.status === 'completed' ? session : null;
  });

  constructor() {
    effect(() => {
      const show = this.session() !== null;
      untracked(() => {
        const dialog = this.dialog();
        // Open once the content is rendered, so the dialog focuses its first (autofocus) button.
        if (show && !dialog.isOpen()) {
          afterNextRender(() => this.session() && !dialog.isOpen() && dialog.open(), {
            injector: this.injector,
          });
        }
        if (!show && dialog.isOpen()) dialog.close();
      });
    });
  }

  /** Runs the next step and shows the Focus page, where its timer lives. */
  protected act(step: () => void): void {
    step.call(this.focus);
    this.focus.finished.set(null);
    if (this.router.url !== FOCUS_PATH) void this.router.navigateByUrl(FOCUS_PATH);
  }

  protected startBreak(): void {
    this.act(() => this.focus.startBreak());
  }

  protected doneForNow(): void {
    this.focus.done();
    this.focus.finished.set(null);
  }

  protected dismiss(): void {
    this.focus.finished.set(null);
  }
}
