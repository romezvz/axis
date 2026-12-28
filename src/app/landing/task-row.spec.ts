import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { TaskRow } from './task-row';

describe('TaskRow', () => {
  let fixture: ComponentFixture<TaskRow>;
  const realMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = realMatchMedia;
  });

  function create(): HTMLElement {
    fixture = TestBed.createComponent(TaskRow);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  function after(ms: number) {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    return {
      task: root.querySelector('[data-task]')!.textContent,
      current: [...root.querySelectorAll('.current [data-clock]')].map((e) => e.textContent),
    };
  }

  it('opens with a task and its time', () => {
    create();
    expect(after(0)).toEqual({ task: 'Escribir el informe', current: ['25:00'] });
  });

  it('goes through the lengths AXIS offers, one at a time, and starts over', () => {
    create();
    const seen: string[] = [];
    for (let i = 0; i < 300; i++) {
      const { current } = after(100);
      expect(current).toHaveLength(1);
      if (seen.at(-1) !== current[0]) seen.push(current[0]!);
    }
    expect(seen.slice(0, 5)).toEqual(['25:00', '15:00', '45:00', '05:00', '25:00']);
    expect(localStorage.length).toBe(0);
  });

  it('pauses, resumes where it was, and leaves no timer behind', () => {
    const root = create();
    after(1000);
    const button = root.querySelector('button')!;
    button.click();
    expect(after(60_000)).toEqual({ task: 'Escribir el informe', current: ['25:00'] });
    button.click();
    expect(after(5000).current).toEqual(['15:00']);
    fixture.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rests at its first task with reduced motion, with nothing to pause', () => {
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia;
    const root = create();
    expect(after(20_000)).toEqual({ task: 'Escribir el informe', current: ['25:00'] });
    expect(root.querySelector('button')).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
