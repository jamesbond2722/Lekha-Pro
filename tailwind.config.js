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
        // Stop 500+ font-mono labels looking like a DOS terminal; use clean sans by default
        mono: ['"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif'],
        sans: ['"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif'],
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
