// Ion: Tailwind preset (Tailwind v3.4+). Rules: see AGENTS.md. Values mirror tokens.json.
// Usage: tailwind.config.js -> presets: [require('./ion/tailwind.preset.js')]
// Also load ion-mode.js (in <head>) and ion.css: they define the CSS variables
// for BOTH color modes, so every color below follows light/dark automatically. The `dark:`
// variant is only needed for the rare non-color difference between modes.
const plugin = require('tailwindcss/plugin');

module.exports = {
  // dark: matches <html data-theme="dark">, or the OS preference when no override is set (ion-mode.js)
  darkMode: ['variant', [
    '&:where([data-theme="dark"], [data-theme="dark"] *)',
    '@media (prefers-color-scheme: dark) { &:where(:root:not([data-theme]) *) }',
  ]],
  theme: {
    extend: {
      colors: {
        hero: 'var(--color-hero)', // PENDING: placeholder until supplied
        bg: 'var(--color-bg)',
        card: 'var(--color-card)',
        surface: 'var(--color-surface)',
        muted: 'var(--color-muted)',
        border: 'var(--color-border)',
        text: {
          DEFAULT: 'var(--color-text)',
          2: 'var(--color-text-2)',
          muted: 'var(--color-text-muted)',
          3: 'var(--color-text-3)',
          soft: 'var(--color-text-soft)',
        },
        primary: { DEFAULT: 'var(--color-primary)', fg: 'var(--color-primary-fg)' },
        accent: 'var(--color-accent-text)',
        success: 'var(--color-success)',
        danger: 'var(--color-danger)',
        hover: 'var(--color-hover)',
        glow: { from: 'var(--glow-from)', to: 'var(--glow-to)' },
      },
      fontFamily: {
        sans: ['Archivo', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['Geist Mono', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      letterSpacing: {
        heading: '-0.02em',
        subheading: '-0.035em',
        'subheading-bold': '-0.05em',
        label: '0.2em',
      },
      borderRadius: { sm: '6px', md: '12px', lg: '16px', xl: '24px' },
      transitionTimingFunction: { spring: 'var(--ease-spring)', 'out-soft': 'var(--ease-out)' },
      transitionDuration: { 1: '150ms', 2: '250ms', 3: '420ms' },
    },
  },
  plugins: [
    plugin(({ addUtilities }) => {
      addUtilities({
        '.font-wide': { 'font-stretch': '115%' },
        '.font-normal-width': { 'font-stretch': '100%' },
        '.text-outline': { color: 'transparent', '-webkit-text-stroke': '1px var(--color-heading-stroke)' },
        '.text-outline-lg': { color: 'transparent', '-webkit-text-stroke': '1.5px var(--color-heading-stroke)' },
      });
    }),
  ],
};
