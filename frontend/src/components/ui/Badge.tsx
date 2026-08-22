import React from 'react'

interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'critical' | 'high' | 'medium' | 'low' | 'success' | 'warning' | 'info' | 'neutral'
}

export const Badge: React.FC<BadgeProps> = ({ 
  className, 
  variant = 'default', 
  ...props 
}) => {
  const variants = {
    default: 'bg-secondary/80 text-secondary-foreground ring-1 ring-inset ring-border/80',
    critical: 'bg-red-500/12 text-red-300 ring-1 ring-inset ring-red-500/35',
    high: 'bg-orange-500/12 text-orange-300 ring-1 ring-inset ring-orange-500/35',
    medium: 'bg-amber-500/12 text-amber-200 ring-1 ring-inset ring-amber-500/35',
    low: 'bg-emerald-500/12 text-emerald-300 ring-1 ring-inset ring-emerald-500/35',
    success: 'bg-emerald-500/12 text-emerald-300 ring-1 ring-inset ring-emerald-500/35',
    warning: 'bg-amber-500/12 text-amber-200 ring-1 ring-inset ring-amber-500/35',
    info: 'bg-sky-500/12 text-sky-300 ring-1 ring-inset ring-sky-500/35',
    neutral: 'bg-slate-500/12 text-slate-200 ring-1 ring-inset ring-slate-500/35',
  }
  
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${
        variants[variant] || variants.default
      } ${className}`}
      {...props}
    />
  )
}
