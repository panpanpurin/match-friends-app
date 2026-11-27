const variants = {
  primary: 'bg-brand text-white shadow-lg shadow-brand/25 hover:bg-brand-dark active:bg-brand-dark',
  secondary: 'border border-ink-700 bg-ink-800 text-ink-100 hover:border-ink-600 hover:bg-ink-700',
  ghost: 'text-ink-300 hover:bg-ink-800 hover:text-white',
  danger: 'border border-red-400/25 bg-red-500/10 text-red-300 hover:bg-red-500/20',
} as const;

const sizes = {
  md: 'h-10 px-4 text-sm',
  sm: 'h-8 px-3 text-xs',
} as const;

export type ButtonVariant = keyof typeof variants;
export type ButtonSize = keyof typeof sizes;

/** Shared by buttons and by links that look like buttons. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md'): string {
  return `inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-light disabled:pointer-events-none disabled:opacity-50 ${variants[variant]} ${sizes[size]}`;
}
