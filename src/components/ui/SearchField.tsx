import React, { useId } from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useLanguage } from '../../contexts/LanguageContext';

export interface SearchFieldProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit?: () => void;
  placeholder: string;
  submitLabel?: string;
  variant?: 'hero' | 'toolbar';
  className?: string;
  id?: string;
}

export function SearchField({
  value,
  onChange,
  onSubmit,
  placeholder,
  submitLabel,
  variant = 'toolbar',
  className,
  id,
}: SearchFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const { t } = useLanguage();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  return (
    <form
      onSubmit={handleSubmit}
      className={cn(
        'flex items-center gap-2 bg-[var(--bg-surface)] border border-[var(--border-strong)] transition-shadow duration-150',
        'focus-within:border-[var(--focus-ring)] focus-within:shadow-[0_0_0_3px_var(--focus-ring-soft)]',
        variant === 'hero'
          ? 'rounded-full p-1.5 sm:p-2 shadow-[var(--shadow-sm)]'
          : 'rounded-xl h-11 px-3 shadow-[var(--shadow-xs)]',
        className
      )}
    >
      <Search
        aria-hidden="true"
        className={cn(
          'text-[var(--text-muted)] shrink-0',
          variant === 'hero' ? 'w-5 h-5 ml-2.5' : 'w-4 h-4'
        )}
      />
      <label htmlFor={inputId} className="sr-only">
        {placeholder}
      </label>
      <input
        id={inputId}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={cn(
          'flex-1 min-w-0 bg-transparent text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none',
          variant === 'hero' ? 'text-sm sm:text-base py-2' : 'text-sm py-1.5'
        )}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={t.common.clear}
          className="w-7 h-7 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0 cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
      {submitLabel && (
        <button
          type="submit"
          className={cn(
            'rounded-full bg-[var(--accent-primary)] text-[var(--accent-text-on)] hover:bg-[var(--accent-hover)] font-semibold transition-colors shrink-0 cursor-pointer',
            variant === 'hero'
              ? 'px-4 sm:px-6 h-10 sm:h-11 text-sm'
              : 'px-3.5 h-8 text-xs'
          )}
        >
          {submitLabel}
        </button>
      )}
    </form>
  );
}
