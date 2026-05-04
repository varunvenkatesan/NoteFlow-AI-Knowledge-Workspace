/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#4648d4',
          container: '#6063ee',
          on: '#ffffff',
          'on-container': '#fffbff',
          fixed: '#e1e0ff',
          'fixed-dim': '#c0c1ff',
        },
        secondary: {
          DEFAULT: '#575992',
          container: '#bdbefe',
          on: '#ffffff',
        },
        tertiary: {
          DEFAULT: '#904900',
          container: '#b55d00',
          on: '#ffffff',
        },
        surface: {
          DEFAULT: 'var(--surface)',
          on: 'var(--on-surface)',
          dim: 'var(--surface-dim)',
          bright: 'var(--surface-bright)',
          container: 'var(--surface-container)',
          'container-low': 'var(--surface-container-low)',
          'container-lowest': 'var(--surface-container-lowest)',
          'container-high': 'var(--surface-container-high)',
          'container-highest': 'var(--surface-container-highest)',
          variant: 'var(--surface-variant)',
          tint: 'var(--surface-tint)',
        },
        'on-surface': {
          DEFAULT: 'var(--on-surface)',
          variant: 'var(--on-surface-variant)',
        },
        outline: {
          DEFAULT: 'var(--outline)',
          variant: 'var(--outline-variant)',
        },
        error: {
          DEFAULT: '#ba1a1a',
          on: '#ffffff',
          container: '#ffdad6',
        },
        inverse: {
          surface: 'var(--inverse-surface)',
          'on-surface': 'var(--inverse-on-surface)',
          primary: 'var(--inverse-primary)',
        },
      },
      fontFamily: {
        display: ['Manrope', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
      },
      fontSize: {
        'display-lg': ['3.5rem', { lineHeight: '1.1', fontWeight: '700', letterSpacing: '-0.02em' }],
        'headline-md': ['1.75rem', { lineHeight: '1.2', fontWeight: '600', letterSpacing: '-0.01em' }],
        'title-md': ['1.125rem', { lineHeight: '1.4', fontWeight: '500' }],
        'body-lg': ['1rem', { lineHeight: '1.6', fontWeight: '400' }],
        'label-md': ['0.75rem', { lineHeight: '1.4', fontWeight: '600', letterSpacing: '0.02em' }],
      },
      backgroundImage: {
        'signature-gradient': 'linear-gradient(135deg, #4648d4 0%, #6063ee 100%)',
        'hero-glow': 'radial-gradient(ellipse at 50% 0%, rgba(96, 99, 238, 0.15) 0%, transparent 60%)',
      },
      boxShadow: {
        'ghost-lift': '0 20px 40px rgba(20, 27, 43, 0.05)',
        'ambient': '0 8px 24px rgba(20, 27, 43, 0.08)',
        'elevated': '0 12px 48px rgba(20, 27, 43, 0.12)',
        'glow-primary': '0 0 32px rgba(70, 72, 212, 0.2)',
      },
      borderRadius: {
        'xl': '16px',
        '2xl': '24px',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out',
        'slide-up': 'slideUp 0.5s ease-out',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.3s ease-out',
        'pulse-slow': 'pulseSlow 2s ease-in-out infinite',
        'float': 'float 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        slideUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        slideDown: {
          '0%': { opacity: '0', transform: 'translateY(-8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        pulseSlow: {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.6' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '128': '32rem',
      },
    },
  },
  plugins: [],
}
