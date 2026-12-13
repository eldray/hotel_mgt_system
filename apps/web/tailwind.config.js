/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // The whole theme lives here: change a value and every screen follows.
        night: '#13233f', // navigation
        brand: { 50: '#edf2fd', DEFAULT: '#2456c8', dark: '#1b429c' }, // actions and links
        gold: '#e8ab30', // highlights on navy
        page: '#f4f6fb', // app background
        ink: '#172033', // text
      },
    },
  },
  plugins: [],
};
