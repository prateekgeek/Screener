/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx}',
    './components/**/*.{js,jsx}',
  ],
  theme: {
    extend: {
      colors: {
        panel: {
          950: '#0A0C10',
          900: '#12151B',
          800: '#181C24',
          700: '#1F2430',
        },
        ink: {
          100: '#E6E9EF',
          400: '#8A93A6',
          600: '#565F72',
        },
        amber: {
          400: '#F5A524',
          500: '#DD8E12',
        },
        gain: {
          soft: '#86EFAC',
          DEFAULT: '#22C55E',
          bright: '#4ADE80',
        },
        loss: {
          DEFAULT: '#EF4444',
          soft: '#7F1D1D',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        glow: '0 0 12px 2px rgba(74, 222, 128, 0.35)',
        'glow-amber': '0 0 10px 1px rgba(245, 165, 36, 0.4)',
      },
      keyframes: {
        pulse-dot: {
          '0%, 100%': { opacity: 1, transform: 'scale(1)' },
          '50%': { opacity: 0.4, transform: 'scale(0.75)' },
        },
        'flash-row': {
          '0%': { backgroundColor: 'rgba(245, 165, 36, 0.28)' },
          '100%': { backgroundColor: 'transparent' },
        },
        ticker: {
          '0%': { transform: 'translateX(0%)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        'pulse-dot': 'pulse-dot 1.6s ease-in-out infinite',
        'flash-row': 'flash-row 2.2s ease-out',
        ticker: 'ticker 30s linear infinite',
      },
    },
  },
  plugins: [],
};
