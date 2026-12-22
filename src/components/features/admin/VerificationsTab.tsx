import { useState } from 'react';
import { Check, X } from 'lucide-react';
import type { VerificationRequest } from '../../../lib/api';
import { formatShortDate } from '../../../lib/formatters';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/StateViews';

export function VerificationsTab({
  items,
  onReview,
}: {
  items: VerificationRequest[];
  onReview: (id: string, decision: 'approved' | 'rejected') => Promise<void>;
}) {
  const { lang, t } = useLanguage();
  const [busyId, setBusyId] = useState<string | null>(null);

  const handle = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    try {
      await onReview(id, decision);
    } finally {
      setBusyId(null);
    }
  };

  if (items.length === 0) {
    return <EmptyState title={t.admin.noItems} />;
  }

  return (
    <div className="space-y-3">
      {items.map((vr) => {
        const statusLabel =
          vr.status === 'approved'
            ? t.admin.statusApproved
            : vr.status === 'rejected'
              ? t.admin.statusRejected
              : t.admin.statusPending;
        const badgeVariant =
          vr.status === 'approved' ? 'success' : vr.status === 'rejected' ? 'danger' : 'warning';
        return (
          <Card
            key={vr.id}
            padding="sm"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-[var(--text-primary)]">{vr.first_name}</span>
                {vr.uni_short && <Badge variant="neutral">{vr.uni_short}</Badge>}
                <Badge variant={badgeVariant}>{statusLabel}</Badge>
                <Badge variant="neutral">
                  {vr.method === 'email' ? t.verify.methodEmail : t.verify.methodManual}
                </Badge>
              </div>
              {vr.email && <div className="text-xs text-[var(--text-muted)]">{vr.email}</div>}
              {vr.note && (
                <p className="text-xs text-[var(--text-secondary)] whitespace-pre-line">
                  {vr.note}
                </p>
              )}
              <div className="text-[11px] text-[var(--text-muted)]">
                {formatShortDate(vr.created_at, lang)}
              </div>
            </div>
            {vr.status === 'pending' && (
              <div className="flex gap-2 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  loading={busyId === vr.id}
                  onClick={() => handle(vr.id, 'approved')}
                  leftIcon={<Check className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  {t.admin.approve}
                </Button>
                <Button
                  variant="danger-outline"
                  size="sm"
                  loading={busyId === vr.id}
                  onClick={() => handle(vr.id, 'rejected')}
                  leftIcon={<X className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  {t.admin.reject}
                </Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
