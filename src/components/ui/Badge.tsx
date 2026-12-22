import React from 'react';
import { cn } from '../../lib/cn';

export type BadgeVariant =
  | 'sale'
  | 'rent'
  | 'demo'
  | 'reserved'
  | 'verified'
  | 'success'
  | 'warning'
  | 'danger'
  | 'neutral'
  | 'counter';

const BADGE_CLASSES: Record<BadgeVariant, string> = {
  sale: 'bg-[var(--brand-action)] text-white',
  rent: 'bg-[var(--status-rent-solid)] text-white',
  demo: 'bg-[var(--status-warning-solid)] text-[var(--brand-navy-ink)]',
  reserved: 'bg-[var(--status-warning-solid)] text-[var(--brand-navy-ink)]',
  verified: 'bg-[var(--status-verified-bg)] text-[var(--status-verified)]',
  success: 'bg-[var(--status-success-bg)] text-[var(--status-success)]',
  warning: 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  danger: 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
  neutral: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  counter:
    'min-w-5 h-5 px-1.5 bg-[var(--status-danger-solid)] text-white text-[10px] tabular-nums justify-center',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  icon?: React.ReactNode;
}

export function Badge({
  variant = 'neutral',
  icon,
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full font-bold leading-tight whitespace-nowrap',
        variant !== 'counter' && 'px-2.5 py-0.5 text-[11px]',
        BADGE_CLASSES[variant],
        className
      )}
      {...rest}
    >
      {icon}
      {children}
    </span>
  );
}
