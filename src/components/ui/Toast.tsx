import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToast, type ToastTone } from '../../contexts/ToastContext';
import { useLanguage } from '../../contexts/LanguageContext';
import { cn } from '../../lib/cn';

const TONE_CONFIG: Record<
  ToastTone,
  { icon: typeof Info; iconClass: string; role: 'status' | 'alert'; ariaLive: 'polite' | 'assertive' }
> = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-[var(--status-success)]',
    role: 'status',
    ariaLive: 'polite',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-[var(--status-danger)]',
    role: 'alert',
    ariaLive: 'assertive',
  },
  warning: {
    icon: AlertTriangle,
    iconClass: 'text-[var(--status-warning)]',
    role: 'status',
    ariaLive: 'polite',
  },
  info: {
    icon: Info,
    iconClass: 'text-[var(--accent-primary)]',
    role: 'status',
    ariaLive: 'polite',
  },
};

export function Toaster() {
  const { toasts, dismissToast } = useToast();
  const { t } = useLanguage();

  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed z-50 bottom-20 inset-x-4 md:bottom-auto md:top-20 md:right-6 md:left-auto flex flex-col gap-2.5 md:w-full md:max-w-sm pointer-events-none"
      aria-label="Notifications"
    >
      {toasts.map((item) => {
        const cfg = TONE_CONFIG[item.tone];
        const Icon = cfg.icon;
        return (
          <div
            key={item.id}
            role={cfg.role}
            aria-live={cfg.ariaLive}
            className={cn(
              'pointer-events-auto rounded-2xl bg-[var(--bg-elevated)] border border-[var(--border-default)] shadow-[var(--shadow-lg)] px-4 py-3 flex items-start gap-3'
            )}
          >
            <Icon className={cn('w-5 h-5 shrink-0 mt-0.5', cfg.iconClass)} aria-hidden="true" />
            <p className="text-sm font-medium text-[var(--text-primary)] flex-1 min-w-0 leading-snug">
              {item.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(item.id)}
              aria-label={t.common.close}
              className="w-7 h-7 -mr-1.5 -mt-1 rounded-full flex items-center justify-center text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
