/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        void: {
          950: '#06080F',
          900: '#0C1120',
          800: '#141D30',
          700: '#1C2A42',
          600: '#263754',
        },
        cyber: {
          300: '#C084FC',
          400: '#A855F7',
          500: '#9333EA',
          600: '#7C3AED',
        },
        neon: {
          300: '#67E8F9',
          400: '#22D3EE',
          500: '#06B6D4',
        },
        gold: {
          300: '#FDE68A',
          400: '#FBBF24',
          500: '#F59E0B',
          600: '#D97706',
        },
        slate: {
          400: '#94A3B8',
          500: '#64748B',
        },
      },
      fontFamily: {
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
        sans: ['Inter', 'ui-sans-serif', 'system-ui'],
      },
      boxShadow: {
        'cyber-glow': '0 0 0 1px rgba(168,85,247,0.3), 0 0 20px -4px rgba(168,85,247,0.4)',
        'neon-glow': '0 0 0 1px rgba(34,211,238,0.3), 0 0 20px -4px rgba(34,211,238,0.4)',
        'gold-glow': '0 0 0 1px rgba(251,191,36,0.3), 0 0 20px -4px rgba(251,191,36,0.4)',
        'card': '0 4px 24px -2px rgba(0,0,0,0.5)',
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeInScale: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseSlow: {
          '0%, 100%': { opacity: '0.5' },
          '50%': { opacity: '1' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-6px)' },
        },
      },
      animation: {
        shimmer: 'shimmer 2s linear infinite',
        fadeIn: 'fadeIn 0.4s ease-out both',
        fadeInScale: 'fadeInScale 0.3s ease-out both',
        pulseSlow: 'pulseSlow 2.4s ease-in-out infinite',
        float: 'float 3s ease-in-out infinite',
      },
    },
  },
  plugins: [],
}
