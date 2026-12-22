import React, { useId, useState } from 'react';
import { ChevronDown, Eye, EyeOff } from 'lucide-react';
import { cn } from '../../lib/cn';
import { useLanguage } from '../../contexts/LanguageContext';

export interface FormFieldProps {
  label?: string;
  htmlFor?: string;
  error?: string | null;
  helperText?: string;
  required?: boolean;
  rightLabel?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function FormField({
  label,
  htmlFor,
  error,
  helperText,
  required,
  rightLabel,
  className,
  children,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {(label || rightLabel) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label
              htmlFor={htmlFor}
              className="block text-xs font-semibold text-[var(--text-primary)]"
            >
              {label}
              {required && (
                <span aria-hidden="true" className="ml-0.5 text-[var(--status-danger)]">
                  *
                </span>
              )}
            </label>
          )}
          {rightLabel}
        </div>
      )}
      {children}
      {error ? (
        <p role="alert" className="text-xs font-medium text-[var(--status-danger)]">
          {error}
        </p>
      ) : helperText ? (
        <p className="text-xs text-[var(--text-muted)]">{helperText}</p>
      ) : null}
    </div>
  );
}

const CONTROL_BASE =
  'w-full rounded-xl border bg-[var(--bg-surface)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition-colors duration-150 focus:outline-none focus:border-[var(--focus-ring)] focus:shadow-[0_0_0_3px_var(--focus-ring-soft)] disabled:bg-[var(--bg-subtle)] disabled:opacity-60 disabled:cursor-not-allowed';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string | null;
  helperText?: string;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerClassName?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    error,
    helperText,
    leftIcon,
    rightElement,
    containerClassName,
    type = 'text',
    id,
    required,
    className,
    ...rest
  },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const { t } = useLanguage();
  const [showPassword, setShowPassword] = useState(false);

  const isPassword = type === 'password';
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type;

  return (
    <FormField
      label={label}
      htmlFor={inputId}
      error={error}
      helperText={helperText}
      required={required}
      className={containerClassName}
    >
      <div className="relative flex items-center">
        {leftIcon && (
          <span
            aria-hidden="true"
            className="absolute left-3.5 text-[var(--text-muted)] pointer-events-none flex items-center"
          >
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          type={effectiveType}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            CONTROL_BASE,
            'h-11 px-3.5',
            error ? 'border-[var(--status-danger)]' : 'border-[var(--border-strong)]',
            Boolean(leftIcon) && 'pl-10',
            (Boolean(rightElement) || isPassword) && 'pr-11',
            className
          )}
          {...rest}
        />
        {isPassword ? (
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? t.common.hidePassword : t.common.showPassword}
            className="absolute right-2 w-8 h-8 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)] transition-colors cursor-pointer"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Eye className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        ) : rightElement ? (
          <span className="absolute right-3 flex items-center">{rightElement}</span>
        ) : null}
      </div>
    </FormField>
  );
});

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string | null;
  helperText?: string;
  containerClassName?: string;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, helperText, containerClassName, id, required, className, children, ...rest },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;

  return (
    <FormField
      label={label}
      htmlFor={selectId}
      error={error}
      helperText={helperText}
      required={required}
      className={containerClassName}
    >
      <div className="relative flex items-center min-w-0">
        <select
          ref={ref}
          id={selectId}
          required={required}
          aria-invalid={Boolean(error) || undefined}
          className={cn(
            CONTROL_BASE,
            'um-select min-w-0 h-11 pl-3.5 pr-9 appearance-none cursor-pointer',
            error ? 'border-[var(--status-danger)]' : 'border-[var(--border-strong)]',
            className
          )}
          {...rest}
        >
          {children}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="w-4 h-4 text-[var(--text-muted)] pointer-events-none absolute right-3"
        />
      </div>
    </FormField>
  );
});

export interface TextareaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string | null;
  helperText?: string;
  showCount?: boolean;
  containerClassName?: string;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    label,
    error,
    helperText,
    showCount = false,
    containerClassName,
    id,
    required,
    maxLength,
    value,
    className,
    ...rest
  },
  ref
) {
  const autoId = useId();
  const textareaId = id ?? autoId;
  const count = typeof value === 'string' ? value.length : 0;

  return (
    <FormField
      label={label}
      htmlFor={textareaId}
      error={error}
      helperText={helperText}
      required={required}
      className={containerClassName}
      rightLabel={
        showCount && maxLength ? (
          <span className="text-[11px] font-medium text-[var(--text-muted)] tabular-nums">
            {count}/{maxLength}
          </span>
        ) : undefined
      }
    >
      <textarea
        ref={ref}
        id={textareaId}
        required={required}
        maxLength={maxLength}
        value={value}
        aria-invalid={Boolean(error) || undefined}
        className={cn(
          CONTROL_BASE,
          'min-h-[112px] px-3.5 py-3 resize-y leading-relaxed',
          error ? 'border-[var(--status-danger)]' : 'border-[var(--border-strong)]',
          className
        )}
        {...rest}
      />
    </FormField>
  );
});
