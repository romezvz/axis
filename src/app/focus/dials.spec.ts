import { DICTIONARIES } from '../core/i18n';
import { minutesToMs } from '../core/format';
import { drawDial } from '../ui/dial';
import { breakDials, breakMinutesOf, dialKey, focusChoice, focusDials } from './dials';
import { continueOpenEnded, createSession } from './session';

describe('dials', () => {
  const modes = DICTIONARIES.es.modes;

  it('offers every length in one row, Quick Start first and Flow last', () => {
    expect(focusDials(modes).map((dial) => dial.key)).toEqual(['quick', '15', '25', '45', 'flow']);
    expect(focusDials(modes)[0].label).toBe('Inicio rápido, 5 min');
  });

  it('turns a dial into a mode and its minutes, and back from a session', () => {
    expect(focusChoice('quick')).toEqual({ mode: 'quick' });
    expect(focusChoice('45')).toEqual({ mode: 'timer', minutes: 45 });
    expect(breakDials().map((dial) => breakMinutesOf(dial.key))).toEqual([5, 10, 15]);
    expect(breakMinutesOf('15')).toBeUndefined();
    const quick = createSession('focus', 'quick', '', minutesToMs(5), 0);
    expect(dialKey(quick)).toBe('quick');
    expect(dialKey(continueOpenEnded(quick, 0))).toBe('flow');
    expect(dialKey(createSession('focus', 'timer', '', minutesToMs(25), 0))).toBe('25');
    expect(dialKey(createSession('break', 'timer', '', minutesToMs(10), 0))).toBe('break-10');
  });

  it('draws nothing lit at zero and the whole hour split between lit and waiting', () => {
    for (const style of ['line', 'ticks', 'arc', 'blocks', 'dots'] as const) {
      expect(drawDial(0, style).lit).toBe('');
      expect(drawDial(12.5, style).lit).not.toBe('');
    }
    const pieces = (path: string) => path.split('M').length - 1;
    const ticks = drawDial(15, 'ticks');
    expect([pieces(ticks.lit), pieces(ticks.track)]).toEqual([15, 45]);
    const blocks = drawDial(5, 'blocks');
    expect([pieces(blocks.lit), pieces(blocks.track)]).toEqual([1, 11]);
  });
});
