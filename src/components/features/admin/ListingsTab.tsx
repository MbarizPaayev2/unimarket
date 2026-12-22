import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff, Trash2 } from 'lucide-react';
import type { Listing } from '../../../lib/api';
import { formatPriceLabel, listingStatusMeta } from '../../../lib/formatters';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Badge } from '../../ui/Badge';
import { Button, IconButton } from '../../ui/Button';
import { Card } from '../../ui/Card';
import { ConfirmDialog } from '../../ui/ConfirmDialog';
import { SearchField } from '../../ui/SearchField';
import { EmptyState } from '../../ui/StateViews';

export function ListingsTab({
  items,
  onToggleHide,
  onDelete,
}: {
  items: Listing[];
  onToggleHide: (listing: Listing) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        (l.university?.short_name || '').toLowerCase().includes(q)
    );
  }, [items, search]);

  return (
    <div className="space-y-4">
      <SearchField
        id="admin-listings-search"
        value={search}
        onChange={setSearch}
        placeholder={t.admin.searchListings}
        variant="toolbar"
      />

      {filtered.length === 0 ? (
        <EmptyState title={t.admin.noItems} />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((l) => {
            const st = listingStatusMeta(l.status, t);
            return (
              <Card
                key={l.id}
                padding="sm"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/listings/${l.id}`}
                      className="font-semibold text-sm text-[var(--text-primary)] hover:underline truncate"
                    >
                      {l.title}
                    </Link>
                    {l.is_demo && <Badge variant="demo">{t.listing.demoBadge}</Badge>}
                    <Badge variant={st.tone}>{st.label}</Badge>
                  </div>
                  <div className="text-xs text-[var(--text-muted)] mt-0.5 tabular-nums">
                    {formatPriceLabel(l, t)} · {l.university?.short_name} ·{' '}
                    {l.seller?.first_name || t.listing.demoSeller}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    loading={busyId === l.id}
                    onClick={async () => {
                      setBusyId(l.id);
                      try {
                        await onToggleHide(l);
                      } finally {
                        setBusyId(null);
                      }
                    }}
                    leftIcon={
                      l.status === 'hidden' ? (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      )
                    }
                  >
                    {l.status === 'hidden' ? t.admin.unhide : t.admin.hide}
                  </Button>
                  <IconButton
                    label={t.listing.delete}
                    variant="danger-outline"
                    size="sm"
                    onClick={() => setDeleteTarget(l)}
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </IconButton>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          setDeleting(true);
          try {
            await onDelete(deleteTarget.id);
            setDeleteTarget(null);
          } finally {
            setDeleting(false);
          }
        }}
        title={t.listing.confirmDeleteTitle}
        description={t.admin.deleteListingConfirm}
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
