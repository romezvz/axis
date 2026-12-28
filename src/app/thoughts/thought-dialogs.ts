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
    <!-- Closing keeps what was typed: only saving clears it. -->
    <app-dialog #quick size="md">
      <form (submit)="save($event)">
        <div class="flex items-center justify-between gap-4">
          <h2 [id]="quick.titleId" class="text-label-lg">{{ t.quick }}</h2>
          <button
            type="button"
            (click)="quick.close()"
            [attr.aria-label]="i18n.t().common.close"
            class="icon-button -my-2 -mr-3 border-transparent bg-transparent"
          >
            <svg appIcon="x" class="size-4"></svg>
          </button>
        </div>
        <!-- Written like the task: large and with no box. -->
        <label class="mt-5 block flat:mt-2">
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
            [class]="draft().length > 90 ? 'text-[18px]' : 'text-[26px]'"
            class="block w-full resize-none border-0 bg-transparent p-0 font-medium leading-[1.2] tracking-[-0.03em] outline-none placeholder:text-muted placeholder:opacity-100 focus:ring-0"
          ></textarea>
        </label>
        <div class="mt-4 flex items-center justify-between gap-3">
          <button type="button" (click)="openList()" class="btn-quiet -ml-3 text-left">
            {{ t.captured(thoughts.openCount()) }}
          </button>
          <button
            type="submit"
            [disabled]="!draft().trim()"
            [title]="t.shortcut(shortcutKeys)"
            class="btn-primary min-h-[52px] shrink-0 px-8"
          >
            {{ t.save }}
          </button>
        </div>
      </form>
    </app-dialog>

    <app-dialog #list size="lg" (closed)="thoughts.removed.set([])">
      <div
        class="sticky top-0 z-10 -mx-6 -mt-6 flex items-center justify-between gap-4 bg-background px-6 pb-3 pt-6 flat:-mt-4 flat:pt-4"
      >
        <h2 [id]="list.titleId" tabindex="-1" autofocus class="text-headline-lg outline-none">
          {{ t.title }}
        </h2>
        <button
          type="button"
          (click)="list.close()"
          [attr.aria-label]="i18n.t().common.close"
          class="icon-button -my-2 -mr-3 border-transparent bg-transparent"
        >
          <svg appIcon="x" class="size-4"></svg>
        </button>
      </div>

      @if (thoughts.thoughts().length === 0) {
        <div class="pb-10 pt-6 flat:pb-1 flat:pt-0">
          <p
            class="text-balance text-[26px] font-medium leading-[1.2] tracking-[-0.03em] text-muted"
          >
            {{ t.emptyTitle }}
          </p>
          <p class="mt-3 max-w-sm text-body-lg text-secondary">{{ t.emptyBody }}</p>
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
                  class="focus-ring mt-0.5 size-[22px] shrink-0 cursor-pointer rounded-full border-border-strong bg-background text-primary"
                />
                <span class="min-w-0 flex-1">
                  <span
                    class="block break-words text-body-lg"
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
        class="sticky bottom-0 z-10 before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-8 before:bg-gradient-to-t before:from-background before:to-transparent before:content-[''] -mx-6 -mb-[max(1.5rem,env(safe-area-inset-bottom))] bg-background px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4 md:-mb-6 md:pb-6"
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
            <button
              type="button"
              (click)="thoughts.clearDone()"
              class="btn-quiet -ml-3 mr-auto text-left"
            >
              {{ t.clearCompleted }}
            </button>
          }
          <button
            type="button"
            (click)="newThought()"
            class="btn-primary min-h-[52px] shrink-0 px-6"
          >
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
