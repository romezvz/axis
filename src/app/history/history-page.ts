import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { addDays, formatClock, formatDuration, startOfDay, startOfWeek } from '../core/format';
import { Icon, IconName } from '../core/icon';
import { LanguageService } from '../core/language.service';
import { FocusSessionService } from '../focus/focus-session.service';
import { FocusMode } from '../focus/session';
import { Dialog } from '../ui/dialog';
import { SegmentOption, Segmented } from '../ui/segmented';
import { HistoryEntry, HistoryService, totalsOf } from './history.service';

type Period = 'today' | 'week' | 'all';

const MODE_ICONS: Record<FocusMode, IconName> = { quick: 'zap', timer: 'timer', flow: 'infinity' };
const HOUR = 3_600_000;

interface DayGroup {
  readonly label: string;
  readonly entries: readonly HistoryEntry[];
}

interface DayBar {
  readonly short: string;
  readonly narrow: string;
  readonly full: string;
  readonly focusedMs: number;
  readonly isToday: boolean;
}

/** Basic history: totals for a period, this week's activity and the sessions grouped by day. */
@Component({
  selector: 'app-history-page',
  imports: [RouterLink, Segmented, Icon, Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex flex-1 flex-col' },
  template: `
    @let t = i18n.t();
    @let h = t.history;
    @let live = focus.session();
    @let running =
      live?.kind === 'focus' && (live?.status === 'active' || live?.status === 'paused');
    @if (live && running) {
      <!-- The running session is recorded when it ends; show it meanwhile so History never looks stale. -->
      <div class="mx-auto w-full max-w-3xl px-gutter pt-6 md:px-6 md:pt-10">
        <a
          routerLink="/focus"
          class="card focus-ring flex items-center justify-between gap-4 p-4 transition-colors duration-state-change hover:border-border-strong"
        >
          <span class="flex min-w-0 items-center gap-3">
            <span
              aria-hidden="true"
              class="size-2 shrink-0 rounded-full"
              [class]="
                live.status === 'active' ? 'bg-primary motion-safe:animate-pulse' : 'bg-secondary'
              "
            ></span>
            <span class="min-w-0">
              <span class="block text-label-md">{{
                live.status === 'active' ? t.focus.inProgress : t.focus.paused
              }}</span>
              <span class="block truncate text-body-sm text-secondary">{{
                live.intention || h.noIntention
              }}</span>
            </span>
          </span>
          <span class="shrink-0 text-body-lg tabular-nums">{{ clock(focus.elapsedMs()) }}</span>
        </a>
      </div>
    }
    @if (history.entries().length === 0) {
      <section
        class="flex flex-1 flex-col items-center justify-center gap-3 px-gutter py-12 text-center"
      >
        <span
          class="flex size-12 items-center justify-center rounded border border-border bg-surface text-secondary"
        >
          <svg appIcon="history" class="size-5"></svg>
        </span>
        <h1 class="mt-3 text-headline-lg">{{ h.emptyTitle }}</h1>
        <p class="max-w-sm text-body-md text-secondary">
          {{ running ? h.runningBody : h.emptyBody }}
        </p>
        @if (!running) {
          <a routerLink="/focus" class="btn-primary mt-2">
            <svg appIcon="play" class="size-4"></svg>{{ h.startFocusing }}
          </a>
        }
      </section>
    } @else {
      <section class="mx-auto w-full max-w-3xl px-gutter py-8 md:px-6 md:py-12">
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 class="text-headline-lg">{{ h.title }}</h1>
            <p class="mt-1 text-body-md text-secondary">{{ h.subtitle }}</p>
          </div>
          <app-segmented
            class="shrink-0"
            [options]="periodOptions()"
            [value]="period()"
            (valueChange)="period.set($event)"
            [label]="h.period"
          />
        </div>

        <dl class="mt-8 grid grid-cols-2 gap-3 md:gap-4">
          <div class="card p-4 md:p-5">
            <dt class="text-label-md text-secondary">{{ h.total }}</dt>
            <dd class="mt-2 text-headline-lg tabular-nums">{{ duration(totals().focusedMs) }}</dd>
          </div>
          <div class="card p-4 md:p-5">
            <dt class="text-label-md text-secondary">{{ h.sessions }}</dt>
            <dd class="mt-2 text-headline-lg tabular-nums">{{ totals().sessions }}</dd>
          </div>
        </dl>

        <figure class="card mt-6 p-4 md:p-6">
          <figcaption class="flex items-baseline justify-between gap-4">
            <span class="text-headline-md">{{ h.activity }}</span>
            <span class="text-label-md text-secondary">{{ h.weekRange }}</span>
          </figcaption>
          <div class="mt-6 grid grid-cols-[auto_1fr] gap-x-3" aria-hidden="true">
            <div
              class="flex h-32 flex-col justify-between text-right text-label-sm text-secondary tabular-nums md:h-36"
            >
              <span class="-mt-2">{{ duration(scaleMs()) }}</span>
              <span>{{ duration(scaleMs() / 2) }}</span>
              <span class="-mb-2">0m</span>
            </div>
            <div class="relative h-32 md:h-36">
              <div class="absolute inset-0 flex flex-col justify-between">
                <span class="border-t border-border"></span>
                <span class="border-t border-border"></span>
                <span class="border-t border-border"></span>
              </div>
              <div class="relative grid h-full grid-cols-7 items-end gap-2 md:gap-4">
                @for (day of week(); track day.full) {
                  <span
                    class="mx-auto w-full max-w-10 rounded-sm"
                    [class]="day.isToday ? 'bg-primary' : 'bg-border-strong'"
                    [style.height.%]="(day.focusedMs / scaleMs()) * 100"
                  ></span>
                }
              </div>
            </div>
            <span></span>
            <div class="mt-2 grid grid-cols-7 gap-2 text-center text-label-sm md:gap-4">
              @for (day of week(); track day.full) {
                <span [class]="day.isToday ? 'text-on-surface' : 'text-secondary'">
                  <span class="md:hidden">{{ day.narrow }}</span>
                  <span class="hidden md:inline">{{ day.short }}</span>
                </span>
              }
            </div>
          </div>
          <ul class="sr-only">
            @for (day of week(); track day.full) {
              <li>{{ day.full }}: {{ duration(day.focusedMs) }}</li>
            }
          </ul>
        </figure>

        <h2 class="mt-10 text-headline-md">{{ h.recent }}</h2>
        @for (group of groups(); track group.label) {
          <h3 class="mt-5 border-b border-border pb-2 text-label-md text-secondary">
            {{ group.label }}
          </h3>
          <ul class="divide-y divide-border border-b border-border">
            @for (entry of group.entries; track entry.id) {
              @let name = entry.intention || h.noIntention;
              <li class="flex items-center gap-3 py-3 md:gap-4">
                <svg [appIcon]="icons[entry.mode]" class="size-4 shrink-0 text-secondary"></svg>
                <div class="min-w-0 flex-1">
                  <p class="truncate text-body-lg" [class.text-secondary]="!entry.intention">
                    {{ name }}
                  </p>
                  <p class="text-body-sm text-secondary tabular-nums">
                    {{ t.modes[entry.mode] }} · {{ time(entry.startedAt) }}
                  </p>
                </div>
                <span class="text-label-lg tabular-nums">{{ duration(entry.focusedMs) }}</span>
                <button
                  type="button"
                  (click)="askDelete(entry)"
                  [attr.aria-label]="h.deleteLabel(name)"
                  class="icon-button shrink-0 border-transparent bg-transparent"
                >
                  <svg appIcon="trash-2" class="size-4"></svg>
                </button>
              </li>
            }
          </ul>
        } @empty {
          <p class="mt-4 text-body-md text-secondary">{{ h.periodEmpty }}</p>
        }
      </section>
    }

    <app-dialog #confirm size="sm" (closed)="pending.set(null)">
      <h2 [id]="confirm.titleId" class="text-headline-md">{{ h.deleteTitle }}</h2>
      @if (pending(); as entry) {
        <p class="mt-2 break-words text-body-md text-secondary">
          {{ entry.intention || h.noIntention }} · {{ duration(entry.focusedMs) }}
        </p>
      }
      <p class="mt-1 text-body-md text-secondary">{{ h.deleteBody }}</p>
      <div class="mt-6 flex justify-end gap-2">
        <button type="button" autofocus (click)="confirm.close()" class="btn-secondary">
          {{ t.common.cancel }}
        </button>
        <button type="button" (click)="confirmDelete()" class="btn-primary">
          <svg appIcon="trash-2" class="size-4"></svg>{{ t.common.delete }}
        </button>
      </div>
    </app-dialog>
  `,
})
export class HistoryPage {
  private readonly confirm = viewChild.required<Dialog>('confirm');
  protected readonly i18n = inject(LanguageService);
  protected readonly history = inject(HistoryService);
  protected readonly focus = inject(FocusSessionService);
  protected readonly clock = (ms: number) => formatClock(ms, false);

  protected readonly icons = MODE_ICONS;
  protected readonly duration = formatDuration;
  protected readonly period = signal<Period>('week');
  protected readonly pending = signal<HistoryEntry | null>(null);
  /** Reference time for "today" and "this week", fixed for the page view. */
  private readonly now = Date.now();

  protected readonly periodOptions = computed<readonly SegmentOption<Period>[]>(() => {
    const periods = this.i18n.t().history.periods;
    return (['today', 'week', 'all'] as const).map((value) => ({ value, label: periods[value] }));
  });

  private readonly periodEntries = computed(() => {
    const from = { today: startOfDay(this.now), week: startOfWeek(this.now), all: 0 }[
      this.period()
    ];
    return this.history.entries().filter((entry) => entry.startedAt >= from);
  });

  protected readonly totals = computed(() => totalsOf(this.periodEntries()));

  protected readonly week = computed<readonly DayBar[]>(() => {
    const locale = this.i18n.locale();
    const short = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const narrow = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
    const full = new Intl.DateTimeFormat(locale, { weekday: 'long' });
    const monday = startOfWeek(this.now);
    const today = startOfDay(this.now);
    return Array.from({ length: 7 }, (_, i) => {
      const from = addDays(monday, i);
      return {
        short: short.format(from),
        narrow: narrow.format(from),
        full: full.format(from),
        focusedMs: this.history.totals(from, addDays(from, 1)).focusedMs,
        isToday: from === today,
      };
    });
  });

  /** Chart ceiling: whole hours, at least one. */
  protected readonly scaleMs = computed(
    () =>
      Math.max(1, Math.ceil(Math.max(...this.week().map((day) => day.focusedMs)) / HOUR)) * HOUR,
  );

  protected readonly groups = computed<readonly DayGroup[]>(() => {
    const h = this.i18n.t().history;
    const locale = this.i18n.locale();
    const thisYear = new Date(this.now).getFullYear();
    const today = startOfDay(this.now);
    const yesterday = addDays(today, -1);
    const groups = new Map<number, HistoryEntry[]>();
    for (const entry of this.periodEntries()) {
      const day = startOfDay(entry.startedAt);
      groups.set(day, [...(groups.get(day) ?? []), entry]);
    }
    return [...groups.entries()].map(([day, entries]) => {
      const date = new Intl.DateTimeFormat(locale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: new Date(day).getFullYear() === thisYear ? undefined : 'numeric',
      }).format(day);
      const relative = day === today ? h.today : day === yesterday ? h.yesterday : null;
      return { label: relative ? `${relative} · ${date}` : date, entries };
    });
  });

  private readonly timeFormat = computed(
    () => new Intl.DateTimeFormat(this.i18n.locale(), { hour: 'numeric', minute: '2-digit' }),
  );

  protected time(at: number): string {
    return this.timeFormat().format(at);
  }

  protected askDelete(entry: HistoryEntry): void {
    this.pending.set(entry);
    this.confirm().open();
  }

  protected confirmDelete(): void {
    const entry = this.pending();
    if (entry) this.history.remove(entry.id);
    this.confirm().close();
  }
}
