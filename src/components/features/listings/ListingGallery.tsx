import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Expand, ImageOff } from 'lucide-react';
import type { ListingImage } from '../../../lib/api';
import { useLanguage } from '../../../contexts/LanguageContext';
import { Badge } from '../../ui/Badge';
import { IconButton } from '../../ui/Button';
import { Modal } from '../../ui/Modal';
import { cn } from '../../../lib/cn';

export interface ListingGalleryProps {
  title: string;
  images: ListingImage[];
  isDemo: boolean;
  listingType: 'sale' | 'rent';
  isReserved?: boolean;
}

export function ListingGallery({
  title,
  images,
  isDemo,
  listingType,
  isReserved = false,
}: ListingGalleryProps) {
  const { t, format } = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
  }, [images.length]);

  const count = images.length;
  const safeIdx = count > 0 ? Math.min(activeIndex, count - 1) : 0;
  const currentUrl = images[safeIdx]?.url;

  const prev = () => setActiveIndex((i) => (i - 1 + count) % count);
  const next = () => setActiveIndex((i) => (i + 1) % count);

  useEffect(() => {
    if (!lightboxOpen || count <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') prev();
      if (e.key === 'ArrowRight') next();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [lightboxOpen, count]);

  return (
    <div className="space-y-3 min-w-0">
      <div className="um-card overflow-hidden aspect-[4/3] bg-[var(--bg-inset)] relative group">
        {currentUrl ? (
          <img
            src={currentUrl}
            alt={
              count > 1
                ? `${title} — ${format(t.listing.photoCounter, { current: safeIdx + 1, total: count })}`
                : title
            }
            loading="eager"
            decoding="async"
            fetchPriority="high"
            className="w-full h-full object-contain bg-[var(--bg-surface)]"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[var(--text-muted)]">
            <ImageOff className="w-8 h-8 opacity-60" aria-hidden="true" />
            <span className="text-sm font-medium">{t.listing.noImage}</span>
          </div>
        )}

        {/* Top-left badges */}
        <div className="absolute top-3 left-3 flex flex-wrap gap-1.5 pointer-events-none">
          {isDemo && <Badge variant="demo">{t.listing.demoBadge}</Badge>}
          <Badge variant={listingType === 'rent' ? 'rent' : 'sale'}>
            {listingType === 'rent' ? t.listing.rent : t.listing.sale}
          </Badge>
          {isReserved && <Badge variant="reserved">{t.listing.statusReserved}</Badge>}
        </div>

        {/* Lightbox expand button */}
        {currentUrl && (
          <div className="absolute top-2.5 right-2.5">
            <IconButton
              label={t.listing.openLightbox}
              variant="secondary"
              size="sm"
              onClick={() => setLightboxOpen(true)}
              className="bg-[var(--bg-glass)] backdrop-blur-sm"
            >
              <Expand className="w-4 h-4" aria-hidden="true" />
            </IconButton>
          </div>
        )}

        {/* Prev / Next arrows + Counter */}
        {count > 1 && (
          <>
            <IconButton
              label={t.listing.prevPhoto}
              variant="secondary"
              size="md"
              onClick={prev}
              className="absolute left-2.5 top-1/2 -translate-y-1/2 bg-[var(--bg-glass)] backdrop-blur-sm"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </IconButton>
            <IconButton
              label={t.listing.nextPhoto}
              variant="secondary"
              size="md"
              onClick={next}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 bg-[var(--bg-glass)] backdrop-blur-sm"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </IconButton>
            <span className="absolute bottom-3 right-3 px-2.5 py-1 rounded-full bg-[var(--bg-glass)] backdrop-blur-sm border border-[var(--border-default)] text-xs font-semibold text-[var(--text-primary)] tabular-nums">
              {format(t.listing.photoCounter, { current: safeIdx + 1, total: count })}
            </span>
          </>
        )}
      </div>

      {/* Thumbnails */}
      {count > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {images.map((img, idx) => {
            const active = idx === safeIdx;
            return (
              <button
                key={img.id}
                type="button"
                aria-current={active ? 'true' : undefined}
                aria-label={format(t.listing.photoCounter, { current: idx + 1, total: count })}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  'w-20 h-16 rounded-xl overflow-hidden shrink-0 border-2 transition-all cursor-pointer bg-[var(--bg-inset)]',
                  active
                    ? 'border-[var(--accent-primary)] opacity-100'
                    : 'border-transparent opacity-65 hover:opacity-100'
                )}
              >
                <img
                  src={img.url}
                  alt={`${title} ${idx + 1}`}
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}

      {/* Fullscreen Lightbox Modal */}
      <Modal
        open={lightboxOpen}
        onClose={() => setLightboxOpen(false)}
        title={title}
        size="lg"
      >
        {currentUrl && (
          <div className="space-y-3">
            <div className="relative rounded-2xl bg-[var(--bg-inset)] overflow-hidden aspect-[4/3]">
              <img
                src={currentUrl}
                alt={title}
                className="w-full h-full object-contain bg-[var(--bg-surface)]"
              />
              {count > 1 && (
                <>
                  <IconButton
                    label={t.listing.prevPhoto}
                    variant="secondary"
                    size="md"
                    onClick={prev}
                    className="absolute left-2 top-1/2 -translate-y-1/2 bg-[var(--bg-glass)]"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </IconButton>
                  <IconButton
                    label={t.listing.nextPhoto}
                    variant="secondary"
                    size="md"
                    onClick={next}
                    className="absolute right-2 top-1/2 -translate-y-1/2 bg-[var(--bg-glass)]"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </IconButton>
                </>
              )}
            </div>
            {count > 1 && (
              <p className="text-center text-xs font-semibold text-[var(--text-muted)] tabular-nums">
                {format(t.listing.photoCounter, { current: safeIdx + 1, total: count })}
              </p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
