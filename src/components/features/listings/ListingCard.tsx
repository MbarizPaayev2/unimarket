import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { BadgeCheck, Heart, MapPin } from 'lucide-react';
import type { Listing } from '../../../lib/api';
import { conditionLabel, formatPriceLabel } from '../../../lib/formatters';
import { useLanguage } from '../../../contexts/LanguageContext';
import { useAuth } from '../../../contexts/AuthContext';
import { useToast } from '../../../contexts/ToastContext';
import { Badge } from '../../ui/Badge';
import { cn } from '../../../lib/cn';

export interface ListingCardProps {
  listing: Listing;
  onFavoriteChange?: (listingId: string, saved: boolean) => void;
}

export const ListingCard = React.memo(function ListingCard({
  listing,
  onFavoriteChange,
}: ListingCardProps) {
  const { t } = useLanguage();
  const { session, favoriteIds, toggleFavorite } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const imgUrl = listing.images[0]?.url;
  const isFav = favoriteIds.has(listing.id);

  const onFavClick = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!session) {
      navigate(`/auth?next=${encodeURIComponent(location.pathname + location.search)}`);
      return;
    }
    const ok = await toggleFavorite(listing.id);
    if (ok) {
      const nextSaved = !isFav;
      toast.success(nextSaved ? t.listing.savedToast : t.listing.unsavedToast);
      onFavoriteChange?.(listing.id, nextSaved);
    } else {
      toast.error(t.common.errorDesc);
    }
  };

  return (
    <article className="relative um-card um-card-hover overflow-hidden flex flex-col group min-w-0">
      <div className="relative aspect-[4/3] bg-[var(--bg-inset)] overflow-hidden">
        {imgUrl ? (
          <img
            src={imgUrl}
            alt={listing.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-xs font-medium text-[var(--text-muted)]">
            {t.listing.noImage}
          </div>
        )}

        {/* Top-left badges with clearance for top-right favourite button */}
        <div className="absolute top-2.5 left-2.5 right-12 flex flex-wrap gap-1.5 pointer-events-none">
          {listing.is_demo && <Badge variant="demo">{t.listing.demoBadge}</Badge>}
          <Badge variant={listing.listing_type === 'rent' ? 'rent' : 'sale'}>
            {listing.listing_type === 'rent' ? t.listing.rent : t.listing.sale}
          </Badge>
          {listing.status === 'reserved' && (
            <Badge variant="reserved">{t.listing.statusReserved}</Badge>
          )}
        </div>
      </div>

      {/* Sibling favourite button (never nested inside Link) */}
      <button
        type="button"
        onClick={onFavClick}
        aria-label={isFav ? t.listing.saved : t.listing.save}
        aria-pressed={isFav}
        className="absolute top-1.5 right-1.5 z-10 w-10 h-10 rounded-full flex items-center justify-center cursor-pointer group/fav"
      >
        <span className="w-8 h-8 rounded-full bg-[var(--bg-glass)] backdrop-blur-sm border border-[var(--border-default)] shadow-[var(--shadow-xs)] flex items-center justify-center group-hover/fav:border-[var(--border-interactive)] transition-colors">
          <Heart
            aria-hidden="true"
            className={cn(
              'w-4 h-4 transition-colors',
              isFav
                ? 'fill-[var(--status-danger-solid)] text-[var(--status-danger-solid)]'
                : 'text-[var(--text-secondary)]'
            )}
          />
        </span>
      </button>

      <div className="p-3.5 sm:p-4 flex flex-col flex-1 gap-1.5 min-w-0">
        <div className="text-base sm:text-lg font-bold font-heading text-[var(--text-primary)] tabular-nums leading-tight">
          {formatPriceLabel(listing, t)}
        </div>

        <h3 className="text-sm font-medium text-[var(--text-secondary)] line-clamp-2 leading-snug">
          <Link
            to={`/listings/${listing.id}`}
            className="after:absolute after:inset-0 focus:outline-none focus-visible:underline"
          >
            {listing.title}
          </Link>
        </h3>

        <div className="mt-auto pt-2 flex items-center justify-between gap-2 text-xs text-[var(--text-muted)] min-w-0 border-t border-[var(--border-default)]">
          <span className="inline-flex items-center gap-1 min-w-0 truncate">
            <MapPin className="w-3.5 h-3.5 text-[var(--brand-icon-accent)] shrink-0" aria-hidden="true" />
            <span className="truncate font-medium text-[var(--text-secondary)]">
              {listing.university?.short_name || ''}
            </span>
          </span>
          <span className="shrink-0 inline-flex items-center gap-1">
            {listing.seller?.is_verified && (
              <span title={t.listing.verifiedBadge} className="inline-flex items-center">
                <BadgeCheck className="w-3.5 h-3.5 text-[var(--status-verified)]" aria-hidden="true" />
                <span className="sr-only">{t.listing.verifiedBadge}</span>
              </span>
            )}
            <span>{conditionLabel(listing.condition, t)}</span>
          </span>
        </div>
      </div>
    </article>
  );
});
