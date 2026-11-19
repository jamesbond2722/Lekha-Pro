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
        mono: ['"Consolas"', '"Courier New"', 'monospace'],
        sans: ['"Segoe UI"', '-apple-system', 'BlinkMacSystemFont', 'Roboto', 'sans-serif']
      }
    },
  },
  plugins: [],
}
