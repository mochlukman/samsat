/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'] },
      colors: {
        blue: { 50: '#eef5ff', 100: '#daeaff', 600: '#115cc5', 700: '#104da7', 800: '#103e83' },
      },
    }
  },
  plugins: []
};
