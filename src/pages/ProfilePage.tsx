import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Camera,
  GraduationCap,
  Heart,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { api, type Listing } from '../lib/api';
import { verificationStatusMeta } from '../lib/formatters';
import { useCatalog } from '../hooks/useCatalog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useImageUpload } from '../hooks/useImageUpload';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { AccessGate } from '../components/features/auth/AccessGate';
import { ListingCard } from '../components/features/listings/ListingCard';
import { Alert } from '../components/ui/Alert';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Button, ButtonLink } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { Input, Select } from '../components/ui/FormField';
import { EmptyState, PageLoader } from '../components/ui/StateViews';
import { SegmentedControl, Tabs } from '../components/ui/Tabs';

export function ProfilePage() {
  const { t } = useLanguage();
  const {
    session,
    profile,
    isAdmin,
    unreadCount,
    loading: authLoading,
    refreshSession,
    logout,
  } = useAuth();
  const { universities } = useCatalog();
  const { uploading: uploadingAvatar, uploadFiles } = useImageUpload('avatar');
  const { toast } = useToast();
  const navigate = useNavigate();
  useDocumentTitle(t.profile.title);

  const [tab, setTab] = useState<'listings' | 'favorites' | 'settings'>('listings');
  const [statusFilter, setStatusFilter] = useState<'active' | 'reserved' | 'closed'>('active');
  const [myListings, setMyListings] = useState<Listing[]>([]);
  const [favorites, setFavorites] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);

  const [firstName, setFirstName] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFirstName(profile.first_name);
    setUniversityId(profile.university_id || '');
  }, [profile]);

  useEffect(() => {
    if (!session) return;
    let active = true;
    setLoading(true);
    void Promise.all([api.getMyListings(), api.getFavorites()])
      .then(([mine, favs]) => {
        if (!active) return;
        setMyListings(mine);
        setFavorites(favs);
      })
      .catch((err) => {
        if (!active) return;
        toast.error(err instanceof Error ? err.message : t.common.errorDesc);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [session?.user.id, t.common.errorDesc, toast]);

  if (authLoading) return <PageLoader />;
  if (!session || !profile) {
    return (
      <AccessGate
        icon={<Package className="w-7 h-7" aria-hidden="true" />}
        title={t.profile.title}
        description={t.listing.loginToMessage}
        actionLabel={t.nav.login}
        actionTo="/auth?next=%2Fprofile"
        actionVariant="brand"
      />
    );
  }

  const activeCount = myListings.filter((l) => l.status === 'active').length;
  const reservedCount = myListings.filter((l) => l.status === 'reserved').length;
  const closedCount = myListings.filter((l) => l.status === 'closed' || l.status === 'hidden').length;

  const filteredMyListings = myListings.filter((l) =>
    statusFilter === 'closed'
      ? l.status === 'closed' || l.status === 'hidden'
      : l.status === statusFilter
  );

  const isUniLocked = profile.verification_status === 'verified' && !isAdmin;
  const statusMeta = verificationStatusMeta(profile.verification_status, t);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await api.updateProfile({
        first_name: firstName.trim(),
        ...(isUniLocked ? {} : { university_id: universityId || null }),
      });
      await refreshSession();
      toast.success(t.profile.savedSuccess);
    } catch (err) {
      setError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await uploadFiles([file]);
    if (res.error) {
      toast.error(res.error);
      return;
    }
    try {
      await api.updateProfile({ avatar_url: res.urls[0] });
      await refreshSession();
      toast.success(t.profile.avatarUpdated);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    }
  };

  const handleDeleteAccount = async () => {
    setDeleting(true);
    try {
      await api.deleteAccount();
      await refreshSession();
      setDeleteModalOpen(false);
      navigate('/');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.profile.deleteFailed);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-6 items-start">
        {/* Sticky Student Identity Sidebar */}
        <aside className="space-y-4 lg:sticky lg:top-20 min-w-0">
          <Card padding="md" className="space-y-5">
            <div className="flex flex-col items-center text-center gap-3">
              <div className="relative">
                <Avatar src={profile.avatar_url} name={profile.first_name} size="xl" />
                <label
                  aria-label={t.profile.changeAvatar}
                  className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-[var(--accent-primary)] text-[var(--accent-text-on)] border-2 border-[var(--bg-surface)] flex items-center justify-center cursor-pointer shadow-[var(--shadow-xs)] focus-within:outline-3 focus-within:outline-[var(--focus-ring)] focus-within:outline-offset-2"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={uploadingAvatar}
                    onChange={handleAvatarUpload}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="min-w-0 w-full space-y-1">
                <h1 className="text-xl font-bold font-heading text-[var(--text-primary)] truncate">
                  {profile.first_name}
                </h1>
                <p className="text-xs text-[var(--text-muted)] inline-flex items-center justify-center gap-1.5 max-w-full">
                  <GraduationCap className="w-3.5 h-3.5 text-[var(--accent-primary)] shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    {profile.university?.short_name || t.profile.notSelected}
                  </span>
                </p>
              </div>

              <Badge
                variant={statusMeta.tone}
                icon={
                  profile.verification_status === 'verified' ? (
                    <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : undefined
                }
              >
                {statusMeta.label}
              </Badge>
            </div>

            {/* Real-data 3-metric summary */}
            <div className="grid grid-cols-3 divide-x divide-[var(--border-default)] rounded-2xl bg-[var(--bg-subtle)] border border-[var(--border-default)] py-3 text-center">
              <div className="px-1">
                <div className="text-lg font-bold font-heading text-[var(--text-primary)] tabular-nums leading-tight">
                  {activeCount}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {t.profile.metricActive}
                </div>
              </div>
              <div className="px-1">
                <div className="text-lg font-bold font-heading text-[var(--text-primary)] tabular-nums leading-tight">
                  {favorites.length}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {t.profile.metricSaved}
                </div>
              </div>
              <div className="px-1">
                <div className="text-lg font-bold font-heading text-[var(--text-primary)] tabular-nums leading-tight">
                  {closedCount}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] truncate mt-0.5">
                  {t.profile.metricClosed}
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] px-1">
                {t.profile.quickActions}
              </div>
              <ButtonLink
                to="/sell"
                variant="primary"
                size="md"
                fullWidth
                leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
              >
                {t.nav.sell}
              </ButtonLink>
              <ButtonLink
                to="/messages"
                variant="outline"
                size="md"
                fullWidth
                leftIcon={<MessageCircle className="w-4 h-4" aria-hidden="true" />}
              >
                <span>{t.profile.openMessages}</span>
                {unreadCount > 0 && <Badge variant="counter">{unreadCount}</Badge>}
              </ButtonLink>
              {isAdmin && (
                <ButtonLink
                  to="/admin"
                  variant="secondary"
                  size="md"
                  fullWidth
                  leftIcon={<ShieldCheck className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />}
                >
                  {t.nav.admin}
                </ButtonLink>
              )}
            </div>

            <div className="pt-3 border-t border-[var(--border-default)]">
              <Button
                variant="ghost"
                size="sm"
                fullWidth
                onClick={async () => {
                  await logout();
                  navigate('/');
                }}
                leftIcon={<LogOut className="w-4 h-4" aria-hidden="true" />}
              >
                {t.nav.logout}
              </Button>
            </div>
          </Card>
        </aside>

        {/* Right Workspace Panel */}
        <section className="space-y-5 min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-bold font-heading text-[var(--text-primary)]">
                {t.profile.title}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-0.5">
                {t.profile.dashboardSubtitle}
              </p>
            </div>
          </div>

          {profile.verification_status !== 'verified' && (
            <Alert tone="warning">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span className="text-xs sm:text-sm font-medium">{t.profile.verifyCtaBanner}</span>
                <Link
                  to="/verify"
                  className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] underline underline-offset-2 shrink-0"
                >
                  {t.profile.verifyBtn} →
                </Link>
              </div>
            </Alert>
          )}

          <Tabs
            ariaLabel={t.profile.title}
            value={tab}
            onChange={setTab}
            items={[
              {
                key: 'listings',
                label: t.profile.myListings,
                icon: <Package className="w-4 h-4" aria-hidden="true" />,
                badge: myListings.length,
              },
              {
                key: 'favorites',
                label: t.profile.favorites,
                icon: <Heart className="w-4 h-4" aria-hidden="true" />,
                badge: favorites.length,
              },
              {
                key: 'settings',
                label: t.profile.settings,
                icon: <Settings className="w-4 h-4" aria-hidden="true" />,
              },
            ]}
          />

          {loading ? (
            <PageLoader />
          ) : tab === 'listings' ? (
            <div role="tabpanel" className="space-y-4">
              <SegmentedControl
                ariaLabel={t.profile.myListings}
                value={statusFilter}
                onChange={setStatusFilter}
                options={[
                  { value: 'active', label: `${t.profile.activeTab} (${activeCount})` },
                  { value: 'reserved', label: `${t.profile.reservedTab} (${reservedCount})` },
                  { value: 'closed', label: `${t.profile.closedTab} (${closedCount})` },
                ]}
              />
              {filteredMyListings.length === 0 ? (
                <EmptyState
                  as="h3"
                  title={t.profile.emptyListings}
                  action={
                    <ButtonLink to="/sell" variant="primary">
                      {t.nav.sell}
                    </ButtonLink>
                  }
                />
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
                  {filteredMyListings.map((l) => (
                    <ListingCard key={l.id} listing={l} />
                  ))}
                </div>
              )}
            </div>
          ) : tab === 'favorites' ? (
            <div role="tabpanel">
              {favorites.length === 0 ? (
                <EmptyState as="h3" title={t.profile.emptyFavorites} />
              ) : (
                <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
                  {favorites.map((l) => (
                    <ListingCard
                      key={l.id}
                      listing={l}
                      onFavoriteChange={(id, saved) => {
                        if (!saved) setFavorites((prev) => prev.filter((item) => item.id !== id));
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div role="tabpanel" className="space-y-5 max-w-xl">
              <Card padding="lg">
                <form onSubmit={handleSaveProfile} className="space-y-4">
                  {error && <Alert tone="danger">{error}</Alert>}

                  <Input
                    id="p-name"
                    label={t.profile.editName}
                    type="text"
                    required
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />

                  <Select
                    id="p-uni"
                    label={t.profile.universityLabel}
                    value={universityId}
                    disabled={isUniLocked}
                    helperText={isUniLocked ? t.profile.universityLockedHint : undefined}
                    onChange={(e) => setUniversityId(e.target.value)}
                  >
                    <option value="">{t.profile.notSelected}</option>
                    {universities.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.short_name} — {u.name}
                      </option>
                    ))}
                  </Select>

                  <Button type="submit" variant="primary" loading={saving}>
                    {t.profile.saveProfile}
                  </Button>
                </form>
              </Card>

              <Card padding="lg" className="border-[var(--status-danger)]/30 space-y-3">
                <h3 className="font-heading font-semibold text-[var(--status-danger)]">
                  {t.profile.dangerTitle}
                </h3>
                <p className="text-sm text-[var(--text-secondary)]">{t.profile.dangerDesc}</p>
                <Button
                  variant="danger"
                  onClick={() => setDeleteModalOpen(true)}
                  leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                >
                  {t.profile.deleteAccountBtn}
                </Button>
              </Card>
            </div>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        onConfirm={handleDeleteAccount}
        title={t.profile.deleteConfirmTitle}
        description={t.profile.deleteConfirmDesc}
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
