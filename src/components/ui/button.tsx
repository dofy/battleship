import { cva, type VariantProps } from 'class-variance-authority'
import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export const buttonVariants = cva(
  'inline-flex min-h-11 items-center justify-center gap-2 whitespace-nowrap rounded-sm text-base font-semibold transition-[color,background-color,border-color,box-shadow,transform] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brass focus-visible:ring-offset-2 focus-visible:ring-offset-zinc-950 disabled:pointer-events-none disabled:opacity-50 active:translate-y-px',
  {
    variants: {
      variant: {
        default: 'bg-brass text-black metal hover:brightness-110',
        secondary: 'border border-slate-500/60 bg-slate-700/60 text-zinc-100 metal hover:bg-slate-600/80',
        outline: 'border border-slate-500/65 bg-black/30 text-zinc-200 hover:border-brass hover:bg-slate-800',
        ghost: 'text-slate-300 hover:bg-slate-800 hover:text-zinc-100',
        destructive: 'border border-red-800 bg-red-950 text-red-300 hover:bg-red-900 hover:text-red-100',
        tactical: 'border border-brass bg-brass/15 text-brass hover:bg-brass/25',
      },
      size: {
        default: 'px-3 py-2',
        sm: 'min-h-9 px-3 py-1 text-sm',
        lg: 'min-h-12 px-6 py-3',
        icon: 'size-11 p-0',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

export interface ButtonProps
  extends ComponentProps<'button'>, VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, type = 'button', ...props }: ButtonProps) {
  return <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
}
