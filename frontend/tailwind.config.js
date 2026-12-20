/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        fs: {
          bg: '#07111F',
          secondary: '#0B1728',
          card: '#101F33',
          border: '#1B314E',
          blue: '#3B82F6',
          cyan: '#22D3EE',
          ice: '#A5F3FC',
          text: '#F8FAFC',
          muted: '#94A3B8',
          success: '#22C55E',
          warning: '#F59E0B',
          danger: '#EF4444',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        glass: '0 8px 32px rgba(3, 9, 20, 0.45)',
      },
    },
  },
  plugins: [],
}
