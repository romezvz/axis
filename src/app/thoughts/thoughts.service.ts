import { Injectable, computed, signal } from '@angular/core';
import { createId, isFiniteNumber, isRecord, storedSignal } from '../core/storage';

export interface Thought {
  readonly id: string;
  readonly text: string;
  readonly createdAt: number;
  readonly done: boolean;
}

export const MAX_THOUGHT_LENGTH = 500;

/** Distractions captured during a session, newest first. A list to come back to, not a task manager. */
@Injectable({ providedIn: 'root' })
export class ThoughtsService {
  private readonly store = storedSignal<readonly Thought[]>('thoughts', () => [], parseThoughts);

  readonly thoughts = this.store.value;
  readonly openCount = computed(() => this.thoughts().filter((thought) => !thought.done).length);
  readonly hasDone = computed(() => this.thoughts().some((thought) => thought.done));

  /** What was last deleted, so it can be brought back; forgotten when the list closes. */
  readonly removed = signal<readonly Thought[]>([]);

  add(text: string): boolean {
    const clean = text.trim().slice(0, MAX_THOUGHT_LENGTH);
    if (!clean) return false;
    this.store.update((thoughts) => [
      { id: createId(), text: clean, createdAt: Date.now(), done: false },
      ...thoughts,
    ]);
    return true;
  }

  toggle(id: string): void {
    this.store.update((thoughts) =>
      thoughts.map((thought) =>
        thought.id === id ? { ...thought, done: !thought.done } : thought,
      ),
    );
  }

  remove(id: string): void {
    this.drop((thought) => thought.id === id);
  }

  clearDone(): void {
    this.drop((thought) => thought.done);
  }

  /** Brings back what was last deleted, each in its place (newest first). */
  undo(): void {
    const back = this.removed();
    this.removed.set([]);
    this.store.update((thoughts) =>
      [...thoughts, ...back].sort((a, b) => b.createdAt - a.createdAt),
    );
  }

  private drop(gone: (thought: Thought) => boolean): void {
    this.removed.set(this.thoughts().filter(gone));
    this.store.update((thoughts) => thoughts.filter((thought) => !gone(thought)));
  }

  reset(): void {
    this.store.reset();
  }
}

function parseThoughts(raw: unknown): readonly Thought[] | null {
  if (!Array.isArray(raw)) return null;
  return raw.filter(
    (thought): thought is Thought =>
      isRecord(thought) &&
      typeof thought['id'] === 'string' &&
      typeof thought['text'] === 'string' &&
      isFiniteNumber(thought['createdAt']) &&
      typeof thought['done'] === 'boolean',
  );
}
