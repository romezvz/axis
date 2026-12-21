import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { LivingTimer } from './living-timer';

describe('LivingTimer', () => {
  let fixture: ComponentFixture<LivingTimer>;
  const realMatchMedia = window.matchMedia;

  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    window.matchMedia = realMatchMedia;
  });

  function create(): void {
    fixture = TestBed.createComponent(LivingTimer);
    fixture.detectChanges();
  }

  function after(ms: number) {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const transform = root.querySelector('[data-dot]')!.getAttribute('transform')!;
    return {
      clock: root.querySelector('[data-clock]')!.textContent!.trim(),
      /** Share of the ring that is drawn. */
      left: Number(root.querySelector('[data-ring]')!.getAttribute('stroke-dashoffset')) / 1500 - 1,
      angle: Number(/rotate\(([\d.]+)/.exec(transform)![1]),
    };
  }

  it('starts at 25:00 with a full ring', () => {
    create();
    expect(after(0)).toEqual({ clock: '25:00', left: 1, angle: 0 });
  });

  it('keeps digits, ring and dot on the same time', () => {
    create();
    expect(after(1000).clock).toBe('24:59');
    const half = after(749_000);
    expect(half.clock).toBe('12:30');
    expect(half.left).toBeCloseTo(0.5, 3);
    expect(half.angle).toBeCloseTo(180, 0);
  });

  it('starts over in silence after 25 minutes and writes nothing', () => {
    create();
    expect(after(1_499_000).clock).toBe('00:01');
    const restarted = after(1000);
    expect(restarted.clock).toBe('25:00');
    expect(restarted.left).toBeCloseTo(1, 3);
    expect(localStorage.length).toBe(0);
  });

  it('pauses, resumes where it was, and leaves no timer behind', () => {
    create();
    after(5000);
    const button = (fixture.nativeElement as HTMLElement).querySelector('button')!;
    button.click();
    expect(after(60_000).clock).toBe('24:55');
    button.click();
    expect(after(5000).clock).toBe('24:50');
    fixture.destroy();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('rests at 25:00 with reduced motion, with nothing to pause', () => {
    window.matchMedia = (() => ({ matches: true })) as unknown as typeof window.matchMedia;
    create();
    expect(after(10_000).clock).toBe('25:00');
    expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
  });
});
