import { Dictionary } from './i18n';
import { IconName } from './icon';

/** Where the app starts; / is the landing. */
export const FOCUS_PATH = '/focus';

export interface NavItem {
  readonly path: string;
  readonly label: keyof Dictionary['nav'];
  readonly icon: IconName;
}

/** Primary sections, shared by the top navigation (tablet and desktop) and the bottom one (mobile). */
export const NAV_ITEMS: readonly NavItem[] = [
  { path: FOCUS_PATH, label: 'focus', icon: 'target' },
  { path: '/history', label: 'history', icon: 'clock' },
  { path: '/settings', label: 'settings', icon: 'sliders-horizontal' },
];
