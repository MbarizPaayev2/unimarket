import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { cn } from '../../lib/cn';

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: string;
}

export function Checkbox({
  label,
  description,
  id,
  className,
  checked,
  disabled,
  ...rest
}: CheckboxProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'inline-flex items-start gap-2.5 min-h-[40px] py-1.5 cursor-pointer select-none',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      <span className="relative flex items-center justify-center mt-0.5 shrink-0">
        <input
          id={inputId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          className="peer sr-only"
          {...rest}
        />
        <span
          className={cn(
            'w-5 h-5 rounded-md border flex items-center justify-center transition-colors',
            'border-[var(--border-strong)] bg-[var(--bg-surface)]',
            'peer-checked:bg-[var(--accent-primary)] peer-checked:border-[var(--accent-primary)] peer-checked:text-[var(--accent-text-on)]',
            'peer-focus-visible:outline-3 peer-focus-visible:outline-[var(--focus-ring)] peer-focus-visible:outline-offset-2'
          )}
        >
          {checked && <Check className="w-3.5 h-3.5" strokeWidth={2.75} aria-hidden="true" />}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--text-primary)] leading-snug">
          {label}
        </span>
        {description && (
          <span className="block text-xs text-[var(--text-muted)] mt-0.5">{description}</span>
        )}
      </span>
    </label>
  );
}

export interface RadioProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  description?: string;
}

export function Radio({
  label,
  description,
  id,
  className,
  checked,
  disabled,
  ...rest
}: RadioProps) {
  const autoId = useId();
  const inputId = id ?? autoId;

  return (
    <label
      htmlFor={inputId}
      className={cn(
        'inline-flex items-start gap-2.5 min-h-[40px] py-1.5 cursor-pointer select-none',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      <span className="relative flex items-center justify-center mt-0.5 shrink-0">
        <input
          id={inputId}
          type="radio"
          checked={checked}
          disabled={disabled}
          className="peer sr-only"
          {...rest}
        />
        <span
          className={cn(
            'w-5 h-5 rounded-full border flex items-center justify-center transition-colors',
            'border-[var(--border-strong)] bg-[var(--bg-surface)]',
            'peer-checked:border-[var(--accent-primary)] peer-checked:border-2',
            'peer-focus-visible:outline-3 peer-focus-visible:outline-[var(--focus-ring)] peer-focus-visible:outline-offset-2'
          )}
        >
          {checked && (
            <span className="w-2.5 h-2.5 rounded-full bg-[var(--accent-primary)]" />
          )}
        </span>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-[var(--text-primary)] leading-snug">
          {label}
        </span>
        {description && (
          <span className="block text-xs text-[var(--text-muted)] mt-0.5">{description}</span>
        )}
      </span>
    </label>
  );
}

export interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  className?: string;
}

export function Switch({
  checked,
  onChange,
  label,
  description,
  disabled = false,
  className,
}: SwitchProps) {
  const id = useId();
  return (
    <div className={cn('inline-flex items-center gap-3', className)}>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border transition-colors cursor-pointer',
          'disabled:opacity-50 disabled:cursor-not-allowed',
          checked
            ? 'bg-[var(--accent-primary)] border-[var(--accent-primary)]'
            : 'bg-[var(--bg-subtle)] border-[var(--border-strong)]'
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 rounded-full bg-[var(--switch-knob)] shadow-xs transition-transform duration-150',
            checked ? 'translate-x-6' : 'translate-x-1'
          )}
        />
      </button>
      {(label || description) && (
        <label htmlFor={id} className="cursor-pointer select-none min-w-0">
          {label && (
            <span className="block text-sm font-medium text-[var(--text-primary)] leading-snug">
              {label}
            </span>
          )}
          {description && (
            <span className="block text-xs text-[var(--text-muted)]">{description}</span>
          )}
        </label>
      )}
    </div>
  );
}
