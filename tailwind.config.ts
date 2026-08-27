import type { Config } from 'tailwindcss'

const themed =
  (name: string) =>
    ({ opacityValue }: { opacityValue?: string } = {}): string =>
      opacityValue === undefined
        ? `var(--tx-${name})`
        : `color-mix(in srgb, var(--tx-${name}) calc(${opacityValue} * 100%), transparent)`

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Driven by CSS variables so themes can swap them at runtime.
        bg: themed('bg'),
        surface: themed('surface'),
        'surface-2': themed('surface-2'),
        border: themed('border'),
        accent: themed('accent'),
        'accent-muted': themed('accent-muted'),
        text: themed('text'),
        muted: themed('muted'),
        success: themed('success'),
        warning: themed('warning'),
        danger: themed('danger')
      },
      fontFamily: {
        mono: 'var(--tx-font-mono)',
        ui: 'var(--tx-font-ui)'
      },
      borderRadius: {
        input: '6px',
        panel: '8px'
      },
      transitionDuration: {
        DEFAULT: '150ms'
      }
    }
  },
  plugins: []
} satisfies Config
