import type { ComponentProps } from 'react'
import { cn } from '@/lib/utils'

export function Input({ className, type = 'text', ...props }: ComponentProps<'input'>) {
  return (
    <input
      type={type}
      className={cn(
        'flex min-h-11 w-full min-w-0 rounded-sm border border-slate-500/65 bg-black/50 px-3 py-2.5 text-base text-zinc-100 shadow-inner shadow-black/10 outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 hover:border-slate-400 focus-visible:border-brass focus-visible:ring-2 focus-visible:ring-brass/20 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-red-600 aria-invalid:ring-2 aria-invalid:ring-red-600/20',
        className,
      )}
      {...props}
    />
  )
}
