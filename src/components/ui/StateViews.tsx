import React from 'react';
import { AlertCircle, Inbox, RefreshCw } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('rounded-xl bg-[var(--bg-subtle)] animate-pulse', className)}
    />
  );
}

export function LoadingGrid({ count = 4 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5"
      aria-busy="true"
    >
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="um-card overflow-hidden">
          <div className="aspect-[4/3] bg-[var(--bg-subtle)] animate-pulse" />
          <div className="p-3.5 sm:p-4 space-y-2.5">
            <Skeleton className="h-4 w-3/4 rounded-full" />
            <Skeleton className="h-5 w-1/2 rounded-full" />
            <Skeleton className="h-3 w-2/3 rounded-full" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function LoadingIndicator({ size = 'md' }: { size?: 'sm' | 'md' | 'lg' }) {
  const dims = size === 'sm' ? 'w-5 h-5 border-2' : size === 'lg' ? 'w-11 h-11 border-4' : 'w-8 h-8 border-3';
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-block rounded-full border-[var(--accent-soft)] border-t-[var(--accent-primary)] animate-spin',
        dims
      )}
    />
  );
}

export function PageLoader() {
  const { t } = useLanguage();
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center py-20 gap-3 text-[var(--text-muted)]"
    >
      <LoadingIndicator size="md" />
      <p className="text-sm font-medium">{t.common.loading}</p>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon,
  as = 'h3',
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
  as?: 'h2' | 'h3';
}) {
  const Heading = as;
  return (
    <div className="um-card p-8 sm:p-12 text-center flex flex-col items-center justify-center gap-3">
      <div className="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center">
        {icon ?? <Inbox className="w-7 h-7" aria-hidden="true" />}
      </div>
      <Heading className="font-heading text-lg font-bold text-[var(--text-primary)]">
        {title}
      </Heading>
      {description && (
        <p className="text-sm text-[var(--text-secondary)] max-w-md leading-relaxed">
          {description}
        </p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
  as = 'h3',
}: {
  message?: string;
  onRetry?: () => void;
  as?: 'h2' | 'h3';
}) {
  const { t } = useLanguage();
  const Heading = as;
  return (
    <div
      role="alert"
      className="um-card p-8 sm:p-10 text-center flex flex-col items-center justify-center gap-3 border-[var(--status-danger)]/30"
    >
      <div className="w-14 h-14 rounded-2xl bg-[var(--status-danger-bg)] text-[var(--status-danger)] flex items-center justify-center">
        <AlertCircle className="w-7 h-7" aria-hidden="true" />
      </div>
      <Heading className="font-heading text-lg font-bold text-[var(--text-primary)]">
        {t.common.errorTitle}
      </Heading>
      <p className="text-sm text-[var(--text-secondary)] max-w-md">
        {message || t.common.errorDesc}
      </p>
      {onRetry && (
        <Button
          variant="brand"
          onClick={onRetry}
          leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          className="mt-2"
        >
          {t.common.retry}
        </Button>
      )}
    </div>
  );
}
