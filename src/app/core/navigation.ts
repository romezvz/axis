import { Dictionary } from './i18n';
import { IconName } from './icon';

export interface NavItem {
  readonly path: string;
  readonly label: keyof Dictionary['nav'];
  readonly icon: IconName;
  /** Active only on an exact URL match (the root route would otherwise match every page). */
  readonly exact: boolean;
}

/** Primary sections, shared by the top navigation (tablet and desktop) and the bottom one (mobile). */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: '/', label: 'focus', icon: 'target', exact: true },
  { path: '/history', label: 'history', icon: 'clock', exact: false },
  { path: '/settings', label: 'settings', icon: 'sliders-horizontal', exact: false },
];
