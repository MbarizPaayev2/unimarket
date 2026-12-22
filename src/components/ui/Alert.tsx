import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';
import { cn } from '../../lib/cn';

export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

const TONE_MAP: Record<AlertTone, { classes: string; icon: typeof Info; role: 'status' | 'alert' }> = {
  info: {
    classes: 'bg-[var(--accent-soft)] border-[var(--border-interactive)] text-[var(--text-primary)]',
    icon: Info,
    role: 'status',
  },
  success: {
    classes: 'bg-[var(--status-success-bg)] border-[var(--status-success)]/30 text-[var(--status-success)]',
    icon: CheckCircle2,
    role: 'status',
  },
  warning: {
    classes: 'bg-[var(--status-warning-bg)] border-[var(--status-warning)]/35 text-[var(--status-warning)]',
    icon: AlertTriangle,
    role: 'status',
  },
  danger: {
    classes: 'bg-[var(--status-danger-bg)] border-[var(--status-danger)]/35 text-[var(--status-danger)]',
    icon: AlertCircle,
    role: 'alert',
  },
};

export interface AlertProps {
  tone?: AlertTone;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Alert({ tone = 'info', title, children, className }: AlertProps) {
  const cfg = TONE_MAP[tone];
  const Icon = cfg.icon;
  return (
    <div
      role={cfg.role}
      className={cn(
        'rounded-2xl border px-4 py-3 text-sm flex items-start gap-2.5 leading-relaxed',
        cfg.classes,
        className
      )}
    >
      <Icon className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <div className="font-semibold text-[var(--text-primary)]">{title}</div>}
        <div>{children}</div>
      </div>
    </div>
  );
}
