
/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',

  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],

  theme: {
    extend: {
      colors: {
        navy: {
          900: '#0a0e21',
          800: '#0d1335',
          700: '#0f1949',
        },
        charcoal: {
          500: '#2c2f33',
          600: '#23272a',
        },
        accentBlue: {
          500: '#5b8def',
        },
        accentViolet: {
          500: '#9f7aea',
        },
      },

      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
      },
    },
  },

  plugins: [],
};


