import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { Icon } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { Dialog } from '../ui/dialog';
import { MAX_THOUGHT_LENGTH, ThoughtsService } from './thoughts.service';

/**
 * Quick thought (capture and close, the timer keeps running) and the captured thoughts list.
 * Both are dialogs on top of the Focus page, in normal and immersive mode alike.
 */
@Component({
  selector: 'app-thought-dialogs',
  imports: [Dialog, Icon],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @let t = i18n.t().thoughts;
    <!-- Closing keeps what was typed: only saving or cancelling clears it. -->
    <app-dialog #quick size="md">
      <form (submit)="save($event)" class="flex flex-col gap-4">
        <div class="flex items-start justify-between gap-4">
          <div>
            <h2 [id]="quick.titleId" class="text-headline-md">{{ t.quick }}</h2>
            <p class="mt-1 text-body-sm text-secondary">{{ t.hint }}</p>
          </div>
          <button
            type="button"
            (click)="quick.close()"
            [attr.aria-label]="i18n.t().common.close"
            class="icon-button -mr-2 -mt-2 border-transparent bg-transparent"
          >
            <svg appIcon="x" class="size-4"></svg>
          </button>
        </div>
        <label class="block">
          <span class="sr-only">{{ t.label }}</span>
          <textarea
            #input
            autofocus
            rows="3"
            [maxLength]="maxLength"
            [placeholder]="t.placeholder"
            [value]="draft()"
            (input)="draft.set(input.value)"
            (keydown)="onKeydown($event)"
            class="field resize-none"
          ></textarea>
        </label>
        <div class="flex items-center justify-between gap-4 text-label-sm text-secondary">
          <button type="button" (click)="openList()" class="btn-quiet -ml-3">
            <svg appIcon="inbox" class="size-4"></svg>
            {{ t.captured(thoughts.openCount()) }}
          </button>
          <span class="hidden mouse:inline" aria-hidden="true">{{ t.shortcut(shortcutKeys) }}</span>
        </div>
        <div class="flex justify-end gap-2 border-t border-border pt-4">
          <button type="button" (click)="cancel()" class="btn-secondary">
            {{ i18n.t().common.cancel }}
          </button>
          <button type="submit" [disabled]="!draft().trim()" class="btn-primary">
            {{ t.save }}
          </button>
        </div>
      </form>
    </app-dialog>

    <app-dialog #list size="lg" (closed)="thoughts.removed.set([])">
      <div
        class="sticky top-0 z-10 -mx-6 -mt-6 flex items-center justify-between gap-4 border-b border-border bg-background px-6 pb-4 pt-6"
      >
        <h2 [id]="list.titleId" class="text-headline-md">{{ t.title }}</h2>
        <button
          type="button"
          (click)="list.close()"
          [attr.aria-label]="i18n.t().common.close"
          class="icon-button -mr-2 border-transparent bg-transparent"
        >
          <svg appIcon="x" class="size-4"></svg>
        </button>
      </div>

      @if (thoughts.thoughts().length === 0) {
        <div class="flex flex-col items-center gap-3 py-10 text-center">
          <span
            class="flex size-10 items-center justify-center rounded-full border border-border bg-surface text-secondary"
          >
            <svg appIcon="inbox" class="size-4"></svg>
          </span>
          <p class="text-headline-md">{{ t.emptyTitle }}</p>
          <p class="max-w-xs text-body-sm text-secondary">{{ t.emptyBody }}</p>
        </div>
      } @else {
        <ul class="divide-y divide-border">
          @for (thought of thoughts.thoughts(); track thought.id) {
            <li class="flex items-start gap-3 py-3">
              <label class="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  [checked]="thought.done"
                  (change)="thoughts.toggle(thought.id)"
                  class="focus-ring mt-0.5 size-5 shrink-0 cursor-pointer rounded-full border-border-strong bg-background text-primary"
                />
                <span class="min-w-0 flex-1">
                  <span
                    class="block break-words text-body-md"
                    [class.line-through]="thought.done"
                    [class.text-secondary]="thought.done"
                    >{{ thought.text }}</span
                  >
                  <span class="mt-0.5 block text-body-sm text-secondary tabular-nums">{{
                    time(thought.createdAt)
                  }}</span>
                </span>
              </label>
              <button
                type="button"
                (click)="thoughts.remove(thought.id)"
                [attr.aria-label]="t.remove + ': ' + thought.text"
                class="icon-button -my-1 shrink-0 border-transparent bg-transparent"
              >
                <svg appIcon="trash-2" class="size-4"></svg>
              </button>
            </li>
          }
        </ul>
      }

      <!-- Always at hand, however long the list is. -->
      <div
        class="sticky bottom-0 z-10 -mx-6 -mb-[max(1.5rem,env(safe-area-inset-bottom))] border-t border-border bg-background px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 md:-mb-6 md:pb-6"
      >
        <div role="status">
          @if (thoughts.removed().length; as count) {
            <p
              class="-mt-2 mb-2 flex items-center justify-between gap-4 text-body-md text-secondary"
            >
              {{ t.removed(count) }}
              <button
                type="button"
                (click)="thoughts.undo()"
                class="btn-quiet -mr-3 text-on-surface"
              >
                {{ t.undo }}
              </button>
            </p>
          }
        </div>
        <div class="flex items-center justify-end gap-2">
          @if (thoughts.hasDone()) {
            <button type="button" (click)="thoughts.clearDone()" class="btn-quiet -ml-3 mr-auto">
              {{ t.clearCompleted }}
            </button>
          }
          <button type="button" (click)="newThought()" class="btn-secondary shrink-0 max-md:px-4">
            <svg appIcon="plus" class="size-4 max-[359px]:hidden"></svg>
            {{ t.newThought }}
          </button>
        </div>
      </div>
    </app-dialog>
  `,
})
export class ThoughtDialogs {
  private readonly quick = viewChild.required<Dialog>('quick');
  private readonly list = viewChild.required<Dialog>('list');
  protected readonly i18n = inject(LanguageService);
  protected readonly thoughts = inject(ThoughtsService);

  protected readonly draft = signal('');
  protected readonly maxLength = MAX_THOUGHT_LENGTH;
  protected readonly shortcutKeys = /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘↵' : 'Ctrl+↵';
  private readonly timeFormat = computed(
    () => new Intl.DateTimeFormat(this.i18n.locale(), { hour: 'numeric', minute: '2-digit' }),
  );
  private readonly dateFormat = computed(
    () =>
      new Intl.DateTimeFormat(this.i18n.locale(), {
        day: 'numeric',
        month: 'short',
        hour: 'numeric',
        minute: '2-digit',
      }),
  );

  openQuick(): void {
    this.quick().open();
  }

  openList(): void {
    this.quick().close();
    this.list().open();
  }

  /** The time for today's thoughts; the date too for older ones. */
  protected time(at: number): string {
    const today = new Date(at).toDateString() === new Date().toDateString();
    return (today ? this.timeFormat() : this.dateFormat()).format(at);
  }

  protected cancel(): void {
    this.draft.set('');
    this.quick().close();
  }

  protected save(event: Event): void {
    event.preventDefault();
    if (!this.thoughts.add(this.draft())) return;
    this.draft.set('');
    this.quick().close();
  }

  protected onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) this.save(event);
  }

  protected newThought(): void {
    this.list().close();
    this.openQuick();
  }
}
