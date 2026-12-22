import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../../lib/cn';
import { Button } from './Button';

export interface LoadMorePaginationProps {
  loaded: number;
  total: number;
  loading?: boolean;
  label: string;
  onLoadMore: () => void;
  className?: string;
}

export function LoadMorePagination({
  loaded,
  total,
  loading = false,
  label,
  onLoadMore,
  className,
}: LoadMorePaginationProps) {
  if (loaded >= total) return null;
  const remaining = total - loaded;

  return (
    <div className={cn('mt-8 flex justify-center', className)}>
      <Button variant="outline" size="lg" loading={loading} onClick={onLoadMore}>
        <span>{label}</span>
        <span className="text-xs text-[var(--text-muted)] tabular-nums">({remaining})</span>
      </Button>
    </div>
  );
}

export interface PaginationProps {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  className?: string;
}

export function Pagination({ page, totalPages, onChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1);

  return (
    <nav aria-label="Pagination" className={cn('flex items-center justify-center gap-1.5', className)}>
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onChange(page - 1)}
        aria-label="Previous page"
        className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
      >
        <ChevronLeft className="w-4 h-4" aria-hidden="true" />
      </button>
      {pages.map((p) => (
        <button
          key={p}
          type="button"
          onClick={() => onChange(p)}
          aria-current={p === page ? 'page' : undefined}
          className={cn(
            'w-9 h-9 rounded-full text-xs font-semibold tabular-nums transition-colors cursor-pointer',
            p === page
              ? 'bg-[var(--brand-action)] text-white'
              : 'border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          )}
        >
          {p}
        </button>
      ))}
      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onChange(page + 1)}
        aria-label="Next page"
        className="w-9 h-9 rounded-full flex items-center justify-center border border-[var(--border-default)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-40 cursor-pointer"
      >
        <ChevronRight className="w-4 h-4" aria-hidden="true" />
      </button>
    </nav>
  );
}
