// Design tokens from the Stitch design system (03_TECHNICAL/STITCH/axis_design_system.md).
// Colours resolve to the CSS variables in src/styles.css, so one class works in both themes.
// Spacing uses Tailwind's default 4 px scale, which matches the design system (space-4 = p-4 = 16px).
const color = (name) => `rgb(var(--color-${name}) / <alpha-value>)`;

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{html,ts}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        background: color('background'),
        'on-background': color('on-background'),
        surface: color('surface'),
        'on-surface': color('on-surface'),
        'surface-elevated': color('surface-elevated'),
        'on-surface-elevated': color('on-surface-elevated'),
        primary: color('primary'),
        'on-primary': color('on-primary'),
        secondary: color('secondary'),
        'on-secondary': color('on-secondary'),
        muted: color('muted'),
        border: color('border'),
        'border-strong': color('border-strong'),
      },
      // Page margin on mobile, the same as the landing: 16 px at 320 to 24 px from 360.
      spacing: { gutter: 'clamp(16px, calc(20vw - 48px), 24px)' },
      borderRadius: {
        sm: '8px',
        DEFAULT: '10px',
        md: '10px',
        lg: '12px',
        full: '9999px',
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
      fontSize: {
        'timer-immersive': [
          '160px',
          { lineHeight: '160px', letterSpacing: '-6px', fontWeight: '400' },
        ],
        'timer-immersive-mobile': [
          '88px',
          { lineHeight: '92px', letterSpacing: '-3px', fontWeight: '400' },
        ],
        'timer-lg': ['116px', { lineHeight: '116px', letterSpacing: '-4px', fontWeight: '400' }],
        'timer-lg-mobile': [
          '64px',
          { lineHeight: '68px', letterSpacing: '-2px', fontWeight: '400' },
        ],
        'headline-lg': ['24px', { lineHeight: '32px', letterSpacing: '-0.4px', fontWeight: '500' }],
        'headline-md': ['18px', { lineHeight: '24px', letterSpacing: '-0.2px', fontWeight: '500' }],
        'body-lg': ['16px', { lineHeight: '24px', letterSpacing: '-0.1px', fontWeight: '400' }],
        'body-md': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '400' }],
        'body-sm': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '400' }],
        'label-lg': ['14px', { lineHeight: '20px', letterSpacing: '0px', fontWeight: '500' }],
        'label-md': ['13px', { lineHeight: '18px', letterSpacing: '0px', fontWeight: '500' }],
        'label-sm': ['12px', { lineHeight: '16px', letterSpacing: '0.2px', fontWeight: '500' }],
      },
      transitionDuration: {
        'state-change': '120ms',
        'surface-enter': '200ms',
        'surface-exit': '150ms',
      },
      transitionTimingFunction: {
        'state-change': 'ease-out',
        'surface-enter': 'cubic-bezier(0.2, 0, 0, 1)',
        'surface-exit': 'cubic-bezier(0.3, 0, 1, 1)',
      },
      animation: {
        'surface-enter': 'surface-enter 200ms cubic-bezier(0.2, 0, 0, 1)',
      },
    },
  },
  plugins: [
    require('@tailwindcss/forms'),
    // Compact controls only where there is a mouse: on touch screens they keep their 44 px.
    ({ addVariant }) => addVariant('mouse', '@media (min-width: 768px) and (pointer: fine)'),
    // Phones held sideways (and very low windows): two columns, so the actions stay on screen.
    ({ addVariant }) =>
      addVariant(
        'flat',
        '@media (orientation: landscape) and (max-height: 500px) and (min-width: 560px)',
      ),
    // Where the footer shows (not on low desktop windows nor on phones held sideways), and the low
    // phones where it takes less room.
    ({ addVariant }) =>
      addVariant('foot', [
        '@media (min-height: 701px), (max-width: 1023px) and (min-height: 501px)',
      ]),
    ({ addVariant }) =>
      addVariant(
        'low',
        '@media (max-width: 1023px) and (min-height: 501px) and (max-height: 700px)',
      ),
  ],
};
