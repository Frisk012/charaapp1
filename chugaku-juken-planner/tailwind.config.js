/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Hiragino Maru Gothic ProN"', '"BIZ UDPGothic"', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
