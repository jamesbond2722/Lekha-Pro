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
        app: 'color-mix(in srgb, var(--app-bg) calc(<alpha-value> * 100%), transparent)',
        surface: {
          DEFAULT: 'color-mix(in srgb, var(--surface) calc(<alpha-value> * 100%), transparent)',
          alt: 'color-mix(in srgb, var(--surface-alt) calc(<alpha-value> * 100%), transparent)',
          subtle: 'color-mix(in srgb, var(--surface-subtle) calc(<alpha-value> * 100%), transparent)',
          raised: 'color-mix(in srgb, var(--surface-raised) calc(<alpha-value> * 100%), transparent)'
        },
        row: {
          hover: 'var(--row-hover)',
          selected: 'var(--row-selected)'
        },
        selection: 'color-mix(in srgb, var(--selection) calc(<alpha-value> * 100%), transparent)',
        mark: {
          1: 'var(--mark-1)',
          '1-soft': 'var(--mark-1-soft)',
          2: 'var(--mark-2)',
          '2-soft': 'var(--mark-2-soft)',
          3: 'var(--mark-3)',
          '3-soft': 'var(--mark-3-soft)',
          4: 'var(--mark-4)',
          '4-soft': 'var(--mark-4-soft)'
        },
        fg: {
          DEFAULT: 'color-mix(in srgb, var(--fg) calc(<alpha-value> * 100%), transparent)',
          secondary: 'color-mix(in srgb, var(--fg-secondary) calc(<alpha-value> * 100%), transparent)',
          muted: 'color-mix(in srgb, var(--fg-muted) calc(<alpha-value> * 100%), transparent)'
        },
        accent: {
          DEFAULT: 'color-mix(in srgb, var(--accent) calc(<alpha-value> * 100%), transparent)',
          fg: 'color-mix(in srgb, var(--on-accent) calc(<alpha-value> * 100%), transparent)',
          soft: 'color-mix(in srgb, var(--accent-soft) calc(<alpha-value> * 100%), transparent)'
        },
        'on-accent': 'color-mix(in srgb, var(--on-accent) calc(<alpha-value> * 100%), transparent)',
        line: {
          DEFAULT: 'color-mix(in srgb, var(--line) calc(<alpha-value> * 100%), transparent)',
          strong: 'color-mix(in srgb, var(--line-strong) calc(<alpha-value> * 100%), transparent)'
        },
        success: 'color-mix(in srgb, var(--success) calc(<alpha-value> * 100%), transparent)',
        danger: 'color-mix(in srgb, var(--danger) calc(<alpha-value> * 100%), transparent)',
        warning: 'color-mix(in srgb, var(--warning) calc(<alpha-value> * 100%), transparent)',
        info: 'color-mix(in srgb, var(--info) calc(<alpha-value> * 100%), transparent)',
        debit: {
          DEFAULT: 'color-mix(in srgb, var(--debit) calc(<alpha-value> * 100%), transparent)',
          soft: 'color-mix(in srgb, var(--debit-soft) calc(<alpha-value> * 100%), transparent)'
        },
        credit: {
          DEFAULT: 'color-mix(in srgb, var(--credit) calc(<alpha-value> * 100%), transparent)',
          soft: 'color-mix(in srgb, var(--credit-soft) calc(<alpha-value> * 100%), transparent)'
        },
        chart: {
          1: 'var(--chart-1)',
          2: 'var(--chart-2)',
          3: 'var(--chart-3)',
          4: 'var(--chart-4)',
          5: 'var(--chart-5)',
          6: 'var(--chart-6)'
        },
        pill: {
          sales: 'var(--pill-sales)',
          purchase: 'var(--pill-purchase)',
          receipt: 'var(--pill-receipt)',
          payment: 'var(--pill-payment)',
          journal: 'var(--pill-journal)',
          contra: 'var(--pill-contra)'
        }
      },
      fontFamily: {
        mono: ['"Inter Variable"', 'var(--ui-font-family)', '"Segoe UI"', 'monospace'],
        sans: ['var(--ui-font-family)', '"Inter Variable"', '"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif'],
        num: ['"Inter Variable"', 'var(--ui-font-family)', '"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif']
      },
      fontSize: {
        '2xs': ['var(--text-xs, 13px)', { lineHeight: '1.25rem' }],
        'xs': ['var(--text-xs, 13px)', { lineHeight: '1.25rem' }],
        'sm': ['var(--text-sm, 14px)', { lineHeight: '1.375rem' }],
        'base': ['var(--text-base, 15px)', { lineHeight: '1.5rem' }],
        'lg': ['var(--text-lg, 17px)', { lineHeight: '1.625rem' }],
        'xl': ['var(--text-xl, 20px)', { lineHeight: '1.75rem' }],
        '2xl': ['var(--text-2xl, 26px)', { lineHeight: '2.125rem' }]
      },
      boxShadow: {
        floating: 'var(--shadow-floating)',
        modal: 'var(--shadow-modal)'
      }
    },
  },
  plugins: [],
}
