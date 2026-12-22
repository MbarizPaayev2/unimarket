import type { AdminUserSummary } from '../../../lib/api';
import { formatShortDate, verificationStatusMeta } from '../../../lib/formatters';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Avatar } from '../../ui/Avatar';
import { Badge } from '../../ui/Badge';
import { Card } from '../../ui/Card';
import { EmptyState } from '../../ui/StateViews';

export function UsersTab({ items }: { items: AdminUserSummary[] }) {
  const { lang, t } = useLanguage();

  if (items.length === 0) return <EmptyState title={t.admin.noUsers} />;

  return (
    <div className="space-y-2.5">
      {items.map((u) => {
        const meta = verificationStatusMeta(u.verification_status, t);
        return (
          <Card
            key={u.id}
            padding="sm"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3 min-w-0">
              <Avatar name={u.first_name} size="md" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm text-[var(--text-primary)] truncate">
                    {u.first_name}
                  </span>
                  {u.role === 'admin' && <Badge variant="rent">admin</Badge>}
                  <Badge variant={meta.tone}>{meta.label}</Badge>
                </div>
                <div className="text-xs text-[var(--text-muted)] mt-0.5">
                  {u.uni_short || t.profile.notSelected} · {formatShortDate(u.created_at, lang)}
                  {u.listing_count !== undefined &&
                    ` · ${t.admin.listingsCountLabel}: ${u.listing_count}`}
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
