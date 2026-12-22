import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  BadgeCheck,
  BookOpen,
  Calendar,
  Flag,
  Heart,
  MapPin,
  MessageCircle,
  Pencil,
  Share2,
  ShieldAlert,
  Tag,
  Trash2,
} from 'lucide-react';
import { api, type Listing } from '../lib/api';
import { conditionLabel, formatPriceLabel, formatShortDate } from '../lib/formatters';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';
import { ListingGallery } from '../components/features/listings/ListingGallery';
import { ReportListingModal } from '../components/features/listings/ReportListingModal';
import { Alert } from '../components/ui/Alert';
import { Avatar } from '../components/ui/Avatar';
import { Badge } from '../components/ui/Badge';
import { Breadcrumbs } from '../components/ui/Breadcrumbs';
import { Button, ButtonLink } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, PageLoader } from '../components/ui/StateViews';
import { cn } from '../lib/cn';

export function ListingDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { lang, t } = useLanguage();
  const { session, userId, isVerified, isAdmin, favoriteIds, toggleFavorite } = useAuth();
  const { toast } = useToast();

  const [listing, setListing] = useState<Listing | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [messaging, setMessaging] = useState(false);
  const [statusBusy, setStatusBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  useDocumentTitle(listing?.title || t.listingsPage.title);

  useEffect(() => {
    if (!id) {
      setNotFound(true);
      setLoading(false);
      return;
    }
    let active = true;
    setLoading(true);
    setNotFound(false);
    api
      .getListing(id)
      .then((data) => {
        if (active) setListing(data);
      })
      .catch(() => {
        if (active) setNotFound(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) return <PageLoader />;

  if (notFound || !listing) {
    return (
      <div className="max-w-lg mx-auto px-4 py-12">
        <EmptyState
          as="h2"
          title={t.listing.notFoundTitle}
          description={t.listing.notFoundDesc}
          action={
            <ButtonLink to="/listings" variant="brand">
              {t.listing.backToListings}
            </ButtonLink>
          }
        />
      </div>
    );
  }

  const isOwner = Boolean(userId && listing.seller_id === userId);
  const isFav = favoriteIds.has(listing.id);
  const isUnavailable = listing.status === 'closed' || listing.status === 'hidden';
  const authNextUrl = `/auth?next=${encodeURIComponent(location.pathname)}`;

  const handleMessage = async () => {
    if (!session) {
      navigate(authNextUrl);
      return;
    }
    if (!isVerified) {
      navigate('/verify');
      return;
    }
    setMessaging(true);
    try {
      const convo = await api.startConversation(listing.id);
      navigate(`/messages/${convo.id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setMessaging(false);
    }
  };

  const handleFavorite = async () => {
    if (!session) {
      navigate(authNextUrl);
      return;
    }
    const ok = await toggleFavorite(listing.id);
    if (ok) {
      toast.success(!isFav ? t.listing.savedToast : t.listing.unsavedToast);
    } else {
      toast.error(t.common.errorDesc);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success(t.common.linkCopied);
    } catch {
      toast.error(t.listing.shareFailed);
    }
  };

  const handleStatusChange = async (status: Listing['status']) => {
    setStatusBusy(true);
    try {
      const updated = await api.updateListing(listing.id, { status });
      setListing(updated);
      toast.success(t.listing.statusUpdatedToast);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setStatusBusy(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleting(true);
    try {
      await api.deleteListing(listing.id);
      toast.success(t.listing.deletedToast);
      setDeleteOpen(false);
      navigate(isOwner ? '/profile' : '/listings');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      setDeleting(false);
    }
  };

  const categoryLabel = listing.category
    ? lang === 'en'
      ? listing.category.name_en
      : listing.category.name_az
    : null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-8">
      <Breadcrumbs
        items={[
          { label: t.nav.home, to: '/' },
          { label: t.nav.listings, to: '/listings' },
          ...(listing.category && categoryLabel
            ? [{ label: categoryLabel, to: `/listings?category=${encodeURIComponent(listing.category.slug)}` }]
            : []),
          { label: listing.title },
        ]}
      />

      {/* Status Notices */}
      {listing.status === 'reserved' && (
        <Alert tone="warning" className="mb-4">
          {t.listing.reservedNotice}
        </Alert>
      )}
      {listing.status === 'closed' && (
        <Alert tone="info" className="mb-4">
          {t.listing.closedNotice}
        </Alert>
      )}
      {listing.status === 'hidden' && (
        <Alert tone="danger" className="mb-4">
          {t.listing.hiddenNotice}
        </Alert>
      )}

      {/* Responsive layout: Mobile shows Gallery -> Price/Title/CTA -> Description */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-6 items-start">
        {/* Gallery */}
        <div className="order-1 lg:col-start-1 lg:row-start-1 min-w-0">
          <ListingGallery
            title={listing.title}
            images={listing.images}
            isDemo={listing.is_demo}
            listingType={listing.listing_type}
            isReserved={listing.status === 'reserved'}
          />
        </div>

        {/* Summary, Actions, Attributes, Seller, Safety */}
        <div className="order-2 lg:col-start-2 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-20 space-y-4 min-w-0">
          <Card padding="md" className="space-y-5">
            <div>
              <div className="text-3xl font-bold font-heading text-[var(--text-primary)] tabular-nums leading-tight">
                {formatPriceLabel(listing, t)}
              </div>
              <h1 className="mt-2 text-xl sm:text-2xl font-bold font-heading text-[var(--text-primary)] leading-snug">
                {listing.title}
              </h1>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">{t.listing.pilotNote}</p>
            </div>

            {/* Primary Actions */}
            {!isOwner ? (
              <div className="space-y-2.5">
                <Button
                  variant={listing.is_demo || isUnavailable ? 'secondary' : 'primary'}
                  size="lg"
                  fullWidth
                  disabled={listing.is_demo || isUnavailable}
                  loading={messaging}
                  onClick={handleMessage}
                  leftIcon={<MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  className={cn(
                    (listing.is_demo || isUnavailable) &&
                      'disabled:opacity-85 h-auto min-h-12 py-2.5 px-4 whitespace-normal text-center leading-snug'
                  )}
                >
                  {listing.is_demo ? t.listing.demoMessageDisabled : t.listing.messageSeller}
                </Button>

                {!listing.is_demo && !isUnavailable && !session && (
                  <p className="text-xs text-center text-[var(--text-muted)]">
                    {t.listing.loginToMessage}
                  </p>
                )}
                {!listing.is_demo && !isUnavailable && session && !isVerified && (
                  <p className="text-xs text-center text-[var(--text-muted)]">
                    {t.listing.verifyToMessage}
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2">
                  <Button
                    variant={isFav ? 'danger-outline' : 'outline'}
                    size="sm"
                    onClick={handleFavorite}
                    aria-pressed={isFav}
                    className="h-auto min-h-[44px] py-2 px-1.5 flex-col sm:flex-row gap-1 sm:gap-1.5 text-[11px] sm:text-xs rounded-2xl sm:rounded-full"
                    leftIcon={
                      <Heart
                        aria-hidden="true"
                        className={cn(
                          'w-4 h-4 shrink-0',
                          isFav && 'fill-[var(--status-danger-solid)] text-[var(--status-danger-solid)]'
                        )}
                      />
                    }
                  >
                    <span className="leading-tight text-center">{isFav ? t.listing.saved : t.listing.save}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleShare}
                    className="h-auto min-h-[44px] py-2 px-1.5 flex-col sm:flex-row gap-1 sm:gap-1.5 text-[11px] sm:text-xs rounded-2xl sm:rounded-full"
                    leftIcon={<Share2 className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  >
                    <span className="leading-tight text-center">{t.listing.share}</span>
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => (session ? setReportOpen(true) : navigate(authNextUrl))}
                    className="h-auto min-h-[44px] py-2 px-1.5 flex-col sm:flex-row gap-1 sm:gap-1.5 text-[11px] sm:text-xs rounded-2xl sm:rounded-full"
                    leftIcon={<Flag className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  >
                    <span className="leading-tight text-center">{t.listing.report}</span>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-[var(--status-verified)]">
                  {t.listing.ownListing}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <ButtonLink
                    to={`/sell/${listing.id}`}
                    variant="brand"
                    size="md"
                    leftIcon={<Pencil className="w-4 h-4" aria-hidden="true" />}
                  >
                    {t.listing.edit}
                  </ButtonLink>
                  <Button
                    variant="danger-outline"
                    size="md"
                    onClick={() => setDeleteOpen(true)}
                    leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                  >
                    {t.listing.delete}
                  </Button>
                </div>
                {listing.status !== 'reserved' && listing.status !== 'closed' && (
                  <Button
                    variant="secondary"
                    fullWidth
                    loading={statusBusy}
                    onClick={() => handleStatusChange('reserved')}
                  >
                    {t.listing.markReserved}
                  </Button>
                )}
                {listing.status === 'reserved' && (
                  <Button
                    variant="secondary"
                    fullWidth
                    loading={statusBusy}
                    onClick={() => handleStatusChange('active')}
                  >
                    {t.listing.markActive}
                  </Button>
                )}
                {listing.status !== 'closed' && (
                  <Button
                    variant="outline"
                    fullWidth
                    loading={statusBusy}
                    onClick={() => handleStatusChange('closed')}
                  >
                    {t.listing.markClosed}
                  </Button>
                )}
              </div>
            )}

            {/* Admin Moderation Bar */}
            {isAdmin && !isOwner && (
              <div className="pt-3 border-t border-[var(--border-default)] flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  fullWidth
                  loading={statusBusy}
                  onClick={() =>
                    handleStatusChange(listing.status === 'hidden' ? 'active' : 'hidden')
                  }
                >
                  {listing.status === 'hidden' ? t.admin.unhide : t.admin.hide}
                </Button>
                <Button
                  variant="danger-outline"
                  size="sm"
                  fullWidth
                  onClick={() => setDeleteOpen(true)}
                >
                  {t.listing.delete}
                </Button>
              </div>
            )}

            {/* Specs Grid */}
            <dl className="grid grid-cols-2 gap-3.5 text-sm pt-4 border-t border-[var(--border-default)]">
              <div>
                <dt className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                  <Tag className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.listing.condition}
                </dt>
                <dd className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {conditionLabel(listing.condition, t)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.listing.university}
                </dt>
                <dd className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {listing.university?.short_name}
                </dd>
              </div>
              {categoryLabel && (
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">{t.listing.category}</dt>
                  <dd className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {categoryLabel}
                  </dd>
                </div>
              )}
              {listing.course && (
                <div>
                  <dt className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                    {t.listing.course}
                  </dt>
                  <dd className="font-semibold text-[var(--text-primary)] mt-0.5">
                    {listing.course}
                  </dd>
                </div>
              )}
              <div>
                <dt className="text-xs text-[var(--text-muted)] flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                  {t.listing.postedAt}
                </dt>
                <dd className="font-semibold text-[var(--text-primary)] mt-0.5">
                  {formatShortDate(listing.created_at, lang)}
                </dd>
              </div>
            </dl>

            {/* Seller Info (public fields only — never email) */}
            <div className="rounded-2xl bg-[var(--bg-subtle)] p-3.5 flex items-center gap-3">
              <Avatar
                src={listing.seller?.avatar_url}
                name={listing.is_demo ? 'UniMarket' : listing.seller?.first_name || 'U'}
                size="lg"
              />
              <div className="min-w-0">
                <div className="text-xs text-[var(--text-muted)]">{t.listing.seller}</div>
                <div className="font-semibold text-[var(--text-primary)] truncate">
                  {listing.is_demo ? t.listing.demoSeller : listing.seller?.first_name}
                </div>
                {listing.seller?.is_verified && (
                  <Badge
                    variant="verified"
                    className="mt-1"
                    icon={<BadgeCheck className="w-3 h-3" aria-hidden="true" />}
                  >
                    {t.listing.verifiedBadge}
                  </Badge>
                )}
              </div>
            </div>
          </Card>

          {/* Campus Safety Note */}
          <div className="rounded-[20px] bg-[var(--bg-surface)] border border-[var(--border-default)] p-4 flex items-start gap-3">
            <ShieldAlert
              className="w-5 h-5 text-[var(--accent-primary)] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div>
              <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                {t.listing.safetyTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1 leading-relaxed">
                {t.listing.safetyText}
              </p>
            </div>
          </div>
        </div>

        {/* Description (appears below Price/CTA on mobile, below Gallery on desktop) */}
        <Card padding="md" className="order-3 lg:col-start-1 lg:row-start-2 min-w-0">
          <h2 className="font-heading font-semibold text-[var(--text-primary)] text-lg mb-2.5">
            {t.listing.description}
          </h2>
          <p className="text-sm sm:text-base text-[var(--text-secondary)] whitespace-pre-line leading-relaxed">
            {listing.description}
          </p>
        </Card>
      </div>

      {/* Report Modal */}
      <ReportListingModal
        open={reportOpen}
        listingId={listing.id}
        onClose={() => setReportOpen(false)}
      />

      {/* Delete Confirmation Dialog (replaces window.confirm) */}
      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteConfirm}
        title={t.listing.confirmDeleteTitle}
        description={t.listing.confirmDelete}
        confirmLabel={t.listing.delete}
        variant="danger"
        loading={deleting}
      />
    </div>
  );
}
