/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        accent: {
          DEFAULT: '#6258D3',
          hover: '#554BBF',
          subtle: '#F0EFFD',
          muted: '#5146B9',
          strong: '#3F378F',
        },
        ink: {
          50: '#F6F7F9',
          100: '#E4E7EC',
          400: '#667085',
          500: '#667085',
          600: '#475467',
          950: '#101828',
        },
        success: { DEFAULT: '#16805D', bg: '#ECFDF3' },
        warning: { DEFAULT: '#B54708', bg: '#FFFAEB' },
        danger:  { DEFAULT: '#D92D20', bg: '#FEF3F2' },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '8px',
        card: '10px',
        lg: '12px',
      },
      boxShadow: {
        focus: '0 0 0 3px rgba(98,88,211,.16)',
      },
    },
  },
  plugins: [],
};
