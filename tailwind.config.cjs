/**** Tailwind config — Artintex ****/
module.exports = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        at: {
          dark: '#1a1a1a',
          primary: '#1a4d7a',
          'primary-hover': '#153d61',
          accent: '#c41e3a',
          'accent-hover': '#a31830',
          green: '#25d366',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Montserrat', 'Inter', 'system-ui', 'sans-serif'],
      },
      keyframes: {
        'slide-in-from-right': {
          '0%': { transform: 'translateX(100%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        'slide-in-from-top': {
          '0%': { transform: 'translateY(-100%)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
      },
      animation: {
        'slide-in-from-right': 'slide-in-from-right 0.3s ease-out',
        'slide-in-from-top': 'slide-in-from-top 0.25s ease-out',
      },
    },
  },
  plugins: [],
};
