/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Semantic names only. Each one reads a CSS variable set by the active
        // theme in src/theme/themes.css, so changing a theme never means
        // editing a screen. Use these instead of slate-*, emerald-* or #hex.
        app: 'var(--app-bg)',
        surface: 'var(--surface)',
        fg: {
          DEFAULT: 'var(--fg)',
          secondary: 'var(--fg-secondary)',
          muted: 'var(--fg-muted)'
        },
        accent: {
          DEFAULT: 'var(--accent)',
          fg: 'var(--on-accent)'
        },
        'on-accent': 'var(--on-accent)',
        line: 'var(--line)',
        success: 'var(--success)',
        danger: 'var(--danger)',
        warning: 'var(--warning)',
        tally: {
          navy: '#0A192F',
          dark: '#0f2744',
          header: '#1b3a5b',
          ribbon: '#163350',
          yellow: '#f7b500',
          gold: '#e5a50a',
          accent: '#008080',
          green: '#107c41',
          crimson: '#d83b01',
          border: '#2c4f76',
          rowHover: '#1c3e60',
          activeRow: '#234d75',
          panel: '#102840'
        }
      },
      fontFamily: {
        // Inter is bundled for offline use (Design D3.4); Segoe UI is the fallback.
        mono: ['"Inter Variable"', '"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif'],
        sans: ['"Inter Variable"', '"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif'],
        // Dedicated tabular numeral font for amounts & voucher grids
        num: ['"Cascadia Mono"', 'Consolas', 'monospace']
      },
      fontSize: {
        '2xs': ['0.75rem', { lineHeight: '1.1rem' }],   // 12px
        'xs': ['0.8125rem', { lineHeight: '1.25rem' }], // 13px (replaces 10-11px)
        'sm': ['0.9375rem', { lineHeight: '1.375rem' }], // 15px
        'base': ['1rem', { lineHeight: '1.5rem' }],      // 16px
        'lg': ['1.125rem', { lineHeight: '1.75rem' }],
        'xl': ['1.25rem', { lineHeight: '1.75rem' }],
        '2xl': ['1.5rem', { lineHeight: '2rem' }],
      }
    },
  },
  plugins: [],
}
