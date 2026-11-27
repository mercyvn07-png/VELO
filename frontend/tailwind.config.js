/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        navy: {
          950: '#070B16',
          900: '#0B1120',
          800: '#111A2E',
          700: '#1B2742',
        },
        violet: {
          500: '#7C3AED',
          600: '#6D28D9',
          700: '#5B21B6',
        },
        lavender: {
          100: '#F3EEFF',
          200: '#DDD6FE',
          300: '#C4B5FD',
        },
        crimson: {
          500: '#F43F5E',
          600: '#E11D48',
          700: '#BE123C',
        },
      },
      fontFamily: {
        sans: ['Inter', 'Noto Sans Tamil', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'Noto Sans Tamil', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
