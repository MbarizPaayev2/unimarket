import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  BadgeCheck,
  Camera,
  Heart,
  LogOut,
  Package,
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
  const { session, profile, isAdmin, loading: authLoading, refreshSession, logout } = useAuth();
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
    setLoading(true);
    void Promise.all([api.getMyListings(), api.getFavorites()])
      .then(([mine, favs]) => {
        setMyListings(mine);
        setFavorites(favs);
      })
      .catch((err) => {
        toast.error(err instanceof Error ? err.message : t.common.errorDesc);
      })
      .finally(() => setLoading(false));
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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <Card
        padding="md"
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-5"
      >
        <div className="flex items-center gap-4 min-w-0">
          {/* Persistent touch-friendly avatar upload affordance */}
          <div className="relative shrink-0">
            <Avatar src={profile.avatar_url} name={profile.first_name} size="xl" />
            <label
              aria-label={t.profile.changeAvatar}
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[var(--accent-primary)] text-[var(--accent-text-on)] border-2 border-[var(--bg-surface)] flex items-center justify-center cursor-pointer shadow-[var(--shadow-xs)] focus-within:outline-3 focus-within:outline-[var(--focus-ring)] focus-within:outline-offset-2"
            >
              <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={uploadingAvatar}
                onChange={handleAvatarUpload}
                className="sr-only"
              />
            </label>
          </div>
          <div className="min-w-0 space-y-1">
            <h1 className="text-xl sm:text-2xl font-bold font-heading text-[var(--text-primary)] truncate">
              {profile.first_name}
            </h1>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] truncate">
              {profile.university?.short_name || t.profile.notSelected}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-0.5">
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
              {profile.verification_status !== 'verified' && (
                <Link
                  to="/verify"
                  className="text-xs font-semibold text-[var(--accent-primary)] hover:underline py-1"
                >
                  {t.profile.verifyBtn} →
                </Link>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {isAdmin && (
            <ButtonLink
              to="/admin"
              variant="secondary"
              size="sm"
              leftIcon={<ShieldCheck className="w-4 h-4 text-[var(--status-rent)]" aria-hidden="true" />}
            >
              {t.nav.admin}
            </ButtonLink>
          )}
          <Button
            variant="outline"
            size="sm"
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
              as="h2"
              title={t.profile.emptyListings}
              action={
                <ButtonLink to="/sell" variant="primary">
                  {t.nav.sell}
                </ButtonLink>
              }
            />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {filteredMyListings.map((l) => (
                <ListingCard key={l.id} listing={l} />
              ))}
            </div>
          )}
        </div>
      ) : tab === 'favorites' ? (
        <div role="tabpanel">
          {favorites.length === 0 ? (
            <EmptyState as="h2" title={t.profile.emptyFavorites} />
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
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
            <h2 className="font-heading font-semibold text-[var(--status-danger)]">
              {t.profile.dangerTitle}
            </h2>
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
