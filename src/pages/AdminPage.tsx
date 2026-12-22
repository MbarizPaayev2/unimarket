import { useCallback, useEffect, useState } from 'react';
import {
  BadgeCheck,
  Flag,
  Globe,
  Package,
  RefreshCw,
  ShieldCheck,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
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
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { ErrorState, PageLoader } from '../components/ui/StateViews';
import { cn } from '../lib/cn';

type AdminTab = 'verifications' | 'reports' | 'listings' | 'domains' | 'users' | 'categories';

interface NavEntry {
  key: AdminTab;
  label: string;
  desc: string;
  icon: typeof BadgeCheck;
  badge?: number;
  badgeTone?: 'warning' | 'danger' | 'neutral';
}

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
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [demoDialogOpen, setDemoDialogOpen] = useState(false);
  const [deletingDemos, setDeletingDemos] = useState(false);

  const loadAll = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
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
        setRefreshing(false);
      }
    },
    [t.common.errorDesc]
  );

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

  const moderationItems: NavEntry[] = [
    {
      key: 'verifications',
      label: t.admin.tabVerifications,
      desc: t.admin.sectionDescVerifications,
      icon: BadgeCheck,
      badge: pendingVerifications,
      badgeTone: pendingVerifications > 0 ? 'warning' : 'neutral',
    },
    {
      key: 'reports',
      label: t.admin.tabReports,
      desc: t.admin.sectionDescReports,
      icon: Flag,
      badge: openReports,
      badgeTone: openReports > 0 ? 'danger' : 'neutral',
    },
    {
      key: 'listings',
      label: t.admin.tabListings,
      desc: t.admin.sectionDescListings,
      icon: Package,
      badge: listings.length,
      badgeTone: 'neutral',
    },
  ];

  const platformItems: NavEntry[] = [
    {
      key: 'domains',
      label: t.admin.tabDomains,
      desc: t.admin.sectionDescDomains,
      icon: Globe,
      badge: domains.length,
      badgeTone: 'neutral',
    },
    {
      key: 'users',
      label: t.admin.tabUsers,
      desc: t.admin.sectionDescUsers,
      icon: Users,
      badge: users.length,
      badgeTone: 'neutral',
    },
    {
      key: 'categories',
      label: t.admin.tabCategories,
      desc: t.admin.sectionDescCategories,
      icon: Tag,
      badge: categories.length,
      badgeTone: 'neutral',
    },
  ];

  const allNavItems = [...moderationItems, ...platformItems];
  const activeEntry = allNavItems.find((item) => item.key === tab) ?? moderationItems[0];

  const runMutation = async (fn: () => Promise<void>, successMsg?: string) => {
    try {
      await fn();
      if (successMsg) toast.success(successMsg);
      await loadAll(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    }
  };

  const kpiCards = [
    {
      label: t.admin.metricsPending,
      value: pendingVerifications,
      icon: BadgeCheck,
      target: 'verifications' as AdminTab,
      iconClass:
        pendingVerifications > 0
          ? 'bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
    },
    {
      label: t.admin.metricsReports,
      value: openReports,
      icon: Flag,
      target: 'reports' as AdminTab,
      iconClass:
        openReports > 0
          ? 'bg-[var(--status-danger-bg)] text-[var(--status-danger)]'
          : 'bg-[var(--bg-subtle)] text-[var(--text-muted)]',
    },
    {
      label: t.admin.metricsListings,
      value: listings.length,
      icon: Package,
      target: 'listings' as AdminTab,
      iconClass: 'bg-[var(--accent-soft)] text-[var(--accent-primary)]',
    },
    {
      label: t.admin.metricsUniversities,
      value: universities.length,
      icon: Globe,
      target: 'domains' as AdminTab,
      iconClass: 'bg-[var(--accent-soft)] text-[var(--accent-primary)]',
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)] leading-tight">
              {t.admin.title}
            </h1>
            <p className="text-sm text-[var(--text-secondary)] mt-0.5">{t.admin.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="sm"
            loading={refreshing}
            onClick={() => void loadAll(true)}
            leftIcon={<RefreshCw className="w-4 h-4" aria-hidden="true" />}
          >
            {t.admin.refreshData}
          </Button>
          {demoCount > 0 && (
            <Button
              variant="danger"
              size="sm"
              onClick={() => setDemoDialogOpen(true)}
              leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
            >
              {t.admin.deleteDemoBtn} ({demoCount})
            </Button>
          )}
        </div>
      </div>

      {/* Clickable KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpiCards.map((m) => {
          const Icon = m.icon;
          const isCurrent = tab === m.target;
          return (
            <button
              key={m.label}
              type="button"
              onClick={() => setTab(m.target)}
              className={cn(
                'um-card p-4 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer min-w-0',
                isCurrent
                  ? 'border-[var(--border-interactive)] bg-[var(--bg-surface)]'
                  : 'hover:border-[var(--border-strong)]'
              )}
            >
              <div className="min-w-0">
                <div className="text-xs font-medium text-[var(--text-muted)] truncate">
                  {m.label}
                </div>
                <div className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)] tabular-nums mt-1 leading-none">
                  {m.value}
                </div>
              </div>
              <span
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  m.iconClass
                )}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Mobile Scrollable Nav */}
      <nav
        aria-label={t.admin.title}
        className="flex lg:hidden gap-2 overflow-x-auto no-scrollbar pb-1"
      >
        {allNavItems.map((item) => {
          const Icon = item.icon;
          const active = tab === item.key;
          return (
            <button
              key={item.key}
              type="button"
              aria-current={active ? 'page' : undefined}
              onClick={() => setTab(item.key)}
              className={cn(
                'inline-flex items-center gap-2 h-10 px-3.5 rounded-full text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer',
                active
                  ? 'bg-[var(--brand-action)] text-white border-transparent'
                  : 'bg-[var(--bg-surface)] text-[var(--text-secondary)] border-[var(--border-default)] hover:bg-[var(--bg-subtle)]'
              )}
            >
              <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{item.label}</span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={cn(
                    'px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums',
                    active
                      ? 'border border-current/30 text-current'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  )}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Main Workspace: Sidebar + Content Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-[248px_1fr] gap-5 items-start">
        <aside className="hidden lg:block um-card p-3 space-y-5 sticky top-20">
          {[
            { heading: t.admin.groupModeration, items: moderationItems },
            { heading: t.admin.groupPlatform, items: platformItems },
          ].map((group) => (
            <div key={group.heading} className="space-y-1">
              <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                {group.heading}
              </div>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = tab === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => setTab(item.key)}
                    className={cn(
                      'w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer text-left',
                      active
                        ? 'bg-[var(--accent-soft)] text-[var(--accent-primary)] font-semibold'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    )}
                  >
                    <span className="inline-flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && (
                      <Badge
                        variant={
                          item.badge > 0 && item.badgeTone === 'danger'
                            ? 'danger'
                            : item.badge > 0 && item.badgeTone === 'warning'
                              ? 'warning'
                              : 'neutral'
                        }
                      >
                        {item.badge}
                      </Badge>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        <section className="space-y-4 min-w-0">
          <div className="um-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold font-heading text-[var(--text-primary)]">
                {activeEntry.label}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">{activeEntry.desc}</p>
            </div>
            {typeof activeEntry.badge === 'number' && (
              <Badge variant={activeEntry.badgeTone === 'danger' ? 'danger' : activeEntry.badgeTone === 'warning' ? 'warning' : 'neutral'}>
                {activeEntry.badge}
              </Badge>
            )}
          </div>

          {loading ? (
            <PageLoader />
          ) : error ? (
            <ErrorState as="h2" message={error} onRetry={() => void loadAll()} />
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
                await loadAll(true);
              }}
              onCreateDomain={async (data) => {
                await api.adminCreateDomain(data);
                invalidateCatalog();
                await loadAll(true);
              }}
              onUpdateDomain={async (id, data) => {
                await api.adminUpdateDomain(id, data);
                invalidateCatalog();
                await loadAll(true);
              }}
              onDeleteDomain={async (id) => {
                await api.adminDeleteDomain(id);
                invalidateCatalog();
                await loadAll(true);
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
        </section>
      </div>

      <ConfirmDialog
        open={demoDialogOpen}
        onClose={() => setDemoDialogOpen(false)}
        onConfirm={async () => {
          setDeletingDemos(true);
          try {
            const count = await api.adminDeleteDemoListings();
            toast.success(format(t.admin.demoDeleted, { count }));
            setDemoDialogOpen(false);
            await loadAll(true);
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
