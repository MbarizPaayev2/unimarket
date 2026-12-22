import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Report } from '../../../lib/api';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Badge } from '../../ui/Badge';
import { Button } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/StateViews';

export function ReportsTab({
  items,
  onHideAndResolve,
  onDismiss,
}: {
  items: Report[];
  onHideAndResolve: (report: Report) => Promise<void>;
  onDismiss: (id: string) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [busyId, setBusyId] = useState<string | null>(null);

  if (items.length === 0) return <EmptyState title={t.admin.noItems} />;

  return (
    <div className="space-y-3">
      {items.map((r) => {
        const statusLabel =
          r.status === 'reviewed'
            ? t.admin.statusReviewed
            : r.status === 'dismissed'
              ? t.admin.statusDismissed
              : t.admin.statusOpen;
        const badgeVariant =
          r.status === 'reviewed' ? 'success' : r.status === 'dismissed' ? 'neutral' : 'warning';
        return (
          <Card
            key={r.id}
            padding="sm"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          >
            <div className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`/listings/${r.listing_id}`}
                  className="font-semibold text-[var(--text-primary)] hover:underline truncate"
                >
                  {r.listing_title || r.listing_id}
                </Link>
                <Badge variant={badgeVariant}>{statusLabel}</Badge>
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                {r.reporter_name} · {r.reason}
              </div>
              {r.details && (
                <p className="text-xs text-[var(--text-secondary)]">{r.details}</p>
              )}
            </div>
            {r.status === 'open' && (
              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busyId === r.id}
                  onClick={async () => {
                    setBusyId(r.id);
                    try {
                      await onHideAndResolve(r);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                >
                  {t.admin.hide}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  loading={busyId === r.id}
                  onClick={async () => {
                    setBusyId(r.id);
                    try {
                      await onDismiss(r.id);
                    } finally {
                      setBusyId(null);
                    }
                  }}
                >
                  {t.admin.dismiss}
                </Button>
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
