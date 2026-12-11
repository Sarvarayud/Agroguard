/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'brand-green': '#2ecc71',
        'brand-dark': '#27ae60',
      }
    },
  },
  plugins: [],
}
