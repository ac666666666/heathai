/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#0891B2',
          50: '#ECFEFF',
          100: '#CFFAFE',
          200: '#A5F3FC',
          300: '#67E8F9',
          400: '#22D3EE',
          500: '#06B6D4',
          600: '#0891B2',
          700: '#0E7490',
          800: '#155E75',
          900: '#164E63',
          950: '#0B3D4D',
        },
        teal: {
          50: '#F0FDFA',
          100: '#CCFBF1',
          200: '#99F6E4',
          500: '#14B8A6',
          700: '#0F766E',
          800: '#115E59',
          900: '#134E4A',
          950: '#0A2F2D',
        },
        accent: {
          DEFAULT: '#059669',
          50: '#ECFDF5',
          100: '#D1FAE5',
          200: '#A7F3D0',
          500: '#10B981',
          600: '#059669',
          700: '#047857',
        },
        slate: {
          50: '#F8FAFC',
          100: '#F1F5F9',
          200: '#E2E8F0',
          300: '#CBD5E1',
          400: '#94A3B8',
          500: '#64748B',
          600: '#475569',
          700: '#334155',
          800: '#1E293B',
          900: '#0F172A',
        },
        surface: {
          DEFAULT: '#FFFFFF',
          muted: '#F1F7F9',
          background: '#F0FBFC',
          elevated: '#FAFEFE',
        },
        foreground: {
          DEFAULT: '#0E3A47',
          muted: '#64748B',
          subtle: '#94A3B8',
        },
        border: {
          DEFAULT: '#D5EEF2',
          strong: '#A5F3FC',
          subtle: '#E6F4F6',
        },
      },
      fontFamily: {
        heading: ['Figtree', 'Inter', 'sans-serif'],
        body: ['"Noto Sans"', 'Inter', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.6875rem', { lineHeight: '1.25' }],
      },
      letterSpacing: {
        tightest: '-0.04em',
      },
      borderRadius: {
        'xl': '0.75rem',
        '2xl': '1rem',
        '3xl': '1.5rem',
        '4xl': '2rem',
      },
      boxShadow: {
        'hairline': 'inset 0 0 0 1px rgba(8, 145, 178, 0.08)',
        'card': '0 1px 2px rgba(15, 23, 42, 0.04), 0 4px 12px -2px rgba(8, 145, 178, 0.06)',
        'card-hover': '0 4px 12px rgba(8, 145, 178, 0.10), 0 12px 24px -8px rgba(15, 23, 42, 0.08)',
        'elevated': '0 10px 30px -6px rgba(8, 145, 178, 0.18), 0 4px 12px rgba(15, 23, 42, 0.06)',
        'glow-primary': '0 0 0 1px rgba(8, 145, 178, 0.25), 0 8px 24px -4px rgba(8, 145, 178, 0.25)',
        'inset-soft': 'inset 0 1px 0 rgba(255, 255, 255, 0.65)',
      },
      backgroundImage: {
        'gradient-medical': 'linear-gradient(180deg, #F0FBFC 0%, #E2F4F7 100%)',
        'gradient-hero': 'radial-gradient(1200px 600px at 80% -10%, rgba(34, 211, 238, 0.18), transparent 60%), radial-gradient(800px 400px at 0% 100%, rgba(20, 184, 166, 0.12), transparent 60%)',
        'gradient-primary': 'linear-gradient(135deg, #0891B2 0%, #0E7490 60%, #134E4A 100%)',
        'gradient-accent': 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
        'grid-fade': 'linear-gradient(to bottom, transparent, rgba(240, 251, 252, 1))',
      },
      animation: {
        'fade-in': 'fadeIn 0.45s cubic-bezier(0.22, 0.61, 0.36, 1)',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.22, 0.61, 0.36, 1)',
        'pulse-soft': 'pulseSoft 2.4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'shimmer': 'shimmer 2.4s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(14px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseSoft: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.55' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
