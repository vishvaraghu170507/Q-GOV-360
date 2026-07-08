/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        gov: {
          primary: '#1e3a5f',
          secondary: '#2563eb',
          accent: '#059669',
          warning: '#d97706',
          danger: '#dc2626',
        },
      },
    },
  },
  plugins: [],
};
