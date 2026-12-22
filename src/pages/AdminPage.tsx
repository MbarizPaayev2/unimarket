import { useCallback, useEffect, useState } from 'react';
import { ShieldCheck, Trash2 } from 'lucide-react';
import {
  api,
  type AdminUserSummary,
  type Category,
  type DomainAuditLog,
  type Listing,
  type Report,
  type University,
  type UniversityDomain,
  type VerificationRequest,
} from '../lib/api';
import { invalidateCatalog } from '../hooks/useCatalog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { VerificationsTab } from '../components/features/admin/VerificationsTab';
import { DomainsTab } from '../components/features/admin/DomainsTab';
import { ReportsTab } from '../components/features/admin/ReportsTab';
import { ListingsTab } from '../components/features/admin/ListingsTab';
import { CategoriesTab } from '../components/features/admin/CategoriesTab';
import { UsersTab } from '../components/features/admin/UsersTab';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorState, PageLoader } from '../components/ui/StateViews';
import { Tabs } from '../components/ui/Tabs';

type AdminTab = 'verifications' | 'domains' | 'reports' | 'listings' | 'users' | 'categories';

export function AdminPage() {
  const { t, format } = useLanguage();
  const { isAdmin, loading: authLoading } = useAuth();
  const { toast } = useToast();
  useDocumentTitle(t.admin.title);

  const [tab, setTab] = useState<AdminTab>('verifications');
  const [verifications, setVerifications] = useState<VerificationRequest[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [universities, setUniversities] = useState<University[]>([]);
  const [domains, setDomains] = useState<UniversityDomain[]>([]);
  const [auditLogs, setAuditLogs] = useState<DomainAuditLog[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [deletingDemos, setDeletingDemos] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [v, r, l, u, d, a, c, us] = await Promise.all([
        api.adminGetVerifications(),
        api.adminGetReports(),
        api.adminGetListings(),
        api.getUniversities(true),
        api.adminGetDomains(),
        api.adminGetDomainAuditLogs(),
        api.getCategories(),
        api.adminGetUsers(),
      ]);
      setVerifications(v);
      setReports(r);
      setListings(l);
      setUniversities(u);
      setDomains(d);
      setAuditLogs(a);
      setCategories(c);
      setUsers(us);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setLoading(false);
    }
  }, [t.common.errorDesc]);

  useEffect(() => {
    if (!authLoading && isAdmin) void loadAll();
  }, [authLoading, isAdmin, loadAll]);

  if (authLoading) return <PageLoader />;
  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <ErrorState as="h2" message={t.admin.denied} />
      </div>
    );
  }

  const pendingVerifications = verifications.filter((v) => v.status === 'pending').length;
  const openReports = reports.filter((r) => r.status === 'open').length;
  const demoCount = listings.filter((l) => l.is_demo).length;

  const runMutation = async (fn: () => Promise<void>, successMsg?: string) => {
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded-2xl bg-[var(--status-rent-bg)] text-[var(--status-rent)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
            {t.admin.title}
          </h1>
        </div>

        {demoCount > 0 && (
          <Button
            variant="danger"
            onClick={() => setDemoDialogOpen(true)}
            leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
          >
            {t.admin.deleteDemoBtn} ({demoCount})
          </Button>
        )}
      </div>

      {/* Real Data Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          { label: t.admin.metricsPending, value: pendingVerifications },
          { label: t.admin.metricsReports, value: openReports },
          { label: t.admin.metricsListings, value: listings.length },
          { label: t.admin.metricsUniversities, value: universities.length },
        ].map((m) => (
          <Card key={m.label} padding="sm">
            <div className="text-xs text-[var(--text-muted)]">{m.label}</div>
            <div className="text-2xl font-bold font-heading text-[var(--text-primary)] tabular-nums mt-1">
              {m.value}
            </div>
          </Card>
        ))}
      </div>

      <Tabs
        ariaLabel={t.admin.title}
        value={tab}
        onChange={setTab}
        items={[
          { key: 'verifications', label: t.admin.tabVerifications, badge: pendingVerifications },
          { key: 'domains', label: t.admin.tabDomains, badge: domains.length },
          { key: 'reports', label: t.admin.tabReports, badge: openReports },
          { key: 'listings', label: t.admin.tabListings },
          { key: 'users', label: t.admin.tabUsers },
          { key: 'categories', label: t.admin.tabCategories },
        ]}
      />

      {loading ? (
        <PageLoader />
      ) : error ? (
        <ErrorState as="h2" message={error} onRetry={loadAll} />
      ) : tab === 'verifications' ? (
        <VerificationsTab
          items={verifications}
          onReview={(id, decision) =>
            runMutation(() => api.adminReviewVerification(id, decision), t.admin.saved)
          }
        />
      ) : tab === 'domains' ? (
        <DomainsTab
          universities={universities}
          domains={domains}
          auditLogs={auditLogs}
          onAddUniversity={async (data) => {
            await api.adminSaveUniversity({ ...data, email_domains: [], is_active: true });
            invalidateCatalog();
            await loadAll();
          }}
          onCreateDomain={async (data) => {
            await api.adminCreateDomain(data);
            invalidateCatalog();
            await loadAll();
          }}
          onUpdateDomain={async (id, data) => {
            await api.adminUpdateDomain(id, data);
            invalidateCatalog();
            await loadAll();
          }}
          onDeleteDomain={async (id) => {
            await api.adminDeleteDomain(id);
            invalidateCatalog();
            await loadAll();
          }}
        />
      ) : tab === 'reports' ? (
        <ReportsTab
          items={reports}
          onHideAndResolve={(r) =>
            runMutation(async () => {
              await api.adminSetListingStatus(r.listing_id, 'hidden');
              await api.adminUpdateReport(r.id, 'reviewed');
            }, t.admin.saved)
          }
          onDismiss={(id) =>
            runMutation(() => api.adminUpdateReport(id, 'dismissed'), t.admin.saved)
          }
        />
      ) : tab === 'listings' ? (
        <ListingsTab
          items={listings}
          onToggleHide={(l) =>
            runMutation(
              () => api.adminSetListingStatus(l.id, l.status === 'hidden' ? 'active' : 'hidden'),
              t.admin.saved
            )
          }
          onDelete={(id) => runMutation(() => api.adminDeleteListing(id), t.listing.deletedToast)}
        />
      ) : tab === 'users' ? (
        <UsersTab items={users} />
      ) : (
        <CategoriesTab
          items={categories}
          onAdd={(data) =>
            runMutation(async () => {
              await api.adminSaveCategory(data);
              invalidateCatalog();
            }, t.admin.catAdded)
          }
        />
      )}

      <ConfirmDialog
        open={demoDialogOpen}
        onClose={() => setDemoDialogOpen(false)}
        onConfirm={async () => {
          setDeletingDemos(true);
          try {
            const count = await api.adminDeleteDemoListings();
            toast.success(format(t.admin.demoDeleted, { count }));
            setDemoDialogOpen(false);
            await loadAll();
          } catch (err) {
            toast.error(err instanceof Error ? err.message : t.common.errorDesc);
          } finally {
            setDeletingDemos(false);
          }
        }}
        title={t.admin.deleteDemoBtn}
        description={t.admin.deleteDemoConfirm}
        variant="danger"
        loading={deletingDemos}
      />
    </div>
  );
}
