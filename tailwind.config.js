/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{ts,tsx,js,jsx}',
    './components/**/*.{ts,tsx,js,jsx}',
    './pages/**/*.{ts,tsx,js,jsx}',
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        glow: {
          50: '#f8fbff',
          100: '#eef7ff',
          500: '#7dd3fc',
        },
        accent: {
          DEFAULT: '#7dd3fc'
        },
        'muted-foreground': '#94a3b8',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-8px)' },
        },
        fadeIn: {
          '0%': { opacity: 0, transform: 'translateY(6px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        },
        sweep: {
          '0%': { transform: 'translateY(20px)', opacity: 0 },
          '100%': { transform: 'translateY(0)', opacity: 1 },
        },
      },
      animation: {
        float: 'float 4s ease-in-out infinite',
        fadeIn: 'fadeIn 600ms ease both',
        sweep: 'sweep 700ms cubic-bezier(.2,.9,.3,1) both',
      },
    },
  },
  plugins: [],
};
