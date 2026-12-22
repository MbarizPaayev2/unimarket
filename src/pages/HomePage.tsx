import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  FileText,
  GraduationCap,
  Handshake,
  Laptop,
  Package,
  Search,
} from 'lucide-react';
import { api, type Listing, type University } from '../lib/api';
import { UNIVERSITY_LOGOS } from '../lib/universityLogos';
import { useCatalog } from '../hooks/useCatalog';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { ListingCard } from '../components/features/listings/ListingCard';
import { ButtonLink } from '../components/ui/Button';
import { SearchField } from '../components/ui/SearchField';
import { EmptyState, ErrorState, LoadingGrid, Skeleton } from '../components/ui/StateViews';

const CATEGORY_ICONS: Record<string, typeof BookOpen> = {
  books: BookOpen,
  tech: Laptop,
  notes: FileText,
  other: Package,
};

function UniversityLogoItem({
  uni,
  decorative = false,
}: {
  uni: University;
  decorative?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  const logoSrc = UNIVERSITY_LOGOS[uni.short_name];

  return (
    <Link
      to={`/listings?university_id=${encodeURIComponent(uni.id)}`}
      tabIndex={decorative ? -1 : undefined}
      title={uni.name}
      aria-label={decorative ? undefined : uni.name}
      className="group inline-flex items-center gap-3 px-2 py-1.5 rounded-xl shrink-0 whitespace-nowrap select-none text-[var(--text-primary)] opacity-90 hover:opacity-100 hover:text-[var(--accent-primary)] transition-all duration-200"
    >
      {logoSrc && !failed ? (
        <img
          src={logoSrc}
          alt={decorative ? '' : uni.short_name}
          width={36}
          height={36}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="um-uni-logo w-8 h-8 sm:w-9 sm:h-9 object-contain shrink-0"
        />
      ) : (
        <GraduationCap
          className="w-6 h-6 sm:w-7 sm:h-7 text-[var(--accent-primary)] opacity-85 group-hover:opacity-100 transition-opacity duration-200 shrink-0"
          aria-hidden="true"
        />
      )}
      <span className="font-heading font-bold text-base sm:text-lg tracking-tight">
        {uni.short_name}
      </span>
    </Link>
  );
}

export function HomePage() {
  const { lang, t } = useLanguage();
  const navigate = useNavigate();
  const { universities, categories, loading: catalogLoading } = useCatalog();
  useDocumentTitle();

  const [query, setQuery] = useState('');
  const [newest, setNewest] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const requestIdRef = useRef(0);

  const loadListings = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setLoading(true);
    setError(null);
    try {
      const list = await api.listListings({ sort: 'newest', limit: 8 });
      if (reqId !== requestIdRef.current) return;
      setNewest(list.items);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      setError(err instanceof Error ? err.message : t.common.errorDesc);
    } finally {
      if (reqId === requestIdRef.current) setLoading(false);
    }
  }, [t.common.errorDesc]);

  useEffect(() => {
    void loadListings();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadListings]);

  const sortedUniversities = useMemo(() => {
    return [...universities].sort((a, b) => {
      const aHasLogo = UNIVERSITY_LOGOS[a.short_name] ? 1 : 0;
      const bHasLogo = UNIVERSITY_LOGOS[b.short_name] ? 1 : 0;
      return bHasLogo - aHasLogo;
    });
  }, [universities]);

  const handleSearch = () => {
    const q = query.trim();
    navigate(q ? `/listings?q=${encodeURIComponent(q)}` : '/listings');
  };

  return (
    <div className="space-y-10 sm:space-y-14 pb-10 sm:pb-14">
      <div>
        {/* Clean Minimalist Hero — subtle ambient depth, no gradient blobs, no duplicate logo */}
        <section className="bg-[var(--bg-surface)] um-hero-ambient border-b border-[var(--border-default)]">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 text-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--status-verified-bg)] text-[var(--status-verified)] text-xs font-semibold mb-5">
              <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t.home.heroBadge}</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold font-heading tracking-tight leading-[1.14] text-[var(--text-primary)] text-balance">
              {t.home.heroTitle}
            </h1>

            <p className="mt-4 text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
              {t.home.heroSubtitle}
            </p>

            <SearchField
              id="home-search"
              variant="hero"
              value={query}
              onChange={setQuery}
              onSubmit={handleSearch}
              placeholder={t.home.searchPlaceholder}
              submitLabel={t.home.searchBtn}
              className="mt-7 max-w-2xl mx-auto"
            />

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <ButtonLink to="/listings" variant="brand" size="md">
                {t.home.exploreCta}
              </ButtonLink>
              <ButtonLink
                to="/sell"
                variant="outline"
                size="md"
                rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
              >
                {t.nav.sell}
              </ButtonLink>
            </div>
          </div>
        </section>

        {/* University Logo Wall — frameless editorial marquee attached seamlessly below Hero */}
        <section className="bg-[var(--bg-marquee)] border-b border-[var(--border-default)] py-7 sm:py-9">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <h2 className="text-center text-xs sm:text-sm font-medium text-[var(--text-secondary)] mb-5 sm:mb-6">
              {t.home.universitiesTitle}
            </h2>
            {catalogLoading ? (
              <div className="flex items-center justify-center gap-10 overflow-hidden py-1">
                {Array.from({ length: 8 }).map((_, i) => (
                  <Skeleton key={i} className="h-8 w-28 rounded-lg shrink-0" />
                ))}
              </div>
            ) : sortedUniversities.length === 0 ? (
              <p className="text-center text-sm text-[var(--text-muted)]">{t.home.universitiesEmpty}</p>
            ) : (
              <div className="um-marquee-mask py-1">
                <div className="um-marquee-track">
                  <div className="flex items-center gap-10 sm:gap-14 pr-10 sm:pr-14">
                    {sortedUniversities.map((uni) => (
                      <UniversityLogoItem key={uni.id} uni={uni} />
                    ))}
                  </div>
                  <div aria-hidden="true" className="flex items-center gap-10 sm:gap-14 pr-10 sm:pr-14">
                    {sortedUniversities.map((uni) => (
                      <UniversityLogoItem key={`dup-${uni.id}`} uni={uni} decorative />
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Categories (real catalog data, restrained single-color icons) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-lg sm:text-xl font-semibold font-heading text-[var(--text-primary)] mb-3.5">
          {t.home.categoriesTitle}
        </h2>
        {catalogLoading ? (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-16 rounded-[20px]" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
            {categories.map((cat) => {
              const Icon = CATEGORY_ICONS[cat.slug] ?? Package;
              return (
                <Link
                  key={cat.id}
                  to={`/listings?category=${encodeURIComponent(cat.slug)}`}
                  className="um-card um-card-hover p-3.5 sm:p-4 flex items-center gap-3 min-w-0"
                >
                  <span className="w-10 h-10 rounded-xl bg-[var(--bg-subtle)] text-[var(--accent-primary)] flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span className="font-heading font-semibold text-[var(--text-primary)] text-sm sm:text-base leading-tight">
                    {lang === 'en' ? cat.name_en : cat.name_az}
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Listings */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="text-xl sm:text-2xl font-semibold font-heading text-[var(--text-primary)]">
            {t.home.newestTitle}
          </h2>
          <Link
            to="/listings"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline shrink-0"
          >
            <span>{t.home.viewAll}</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {loading ? (
          <LoadingGrid count={8} />
        ) : error ? (
          <ErrorState message={error} onRetry={loadListings} />
        ) : newest.length === 0 ? (
          <EmptyState
            title={t.home.newestEmptyTitle}
            description={t.home.newestEmptyDesc}
            action={
              <ButtonLink to="/sell" variant="primary">
                {t.nav.sell}
              </ButtonLink>
            }
          />
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
            {newest.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      {/* How It Works — restrained hairline 3-column layout (no 01/02 watermarks) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-xl sm:text-2xl font-semibold font-heading text-[var(--text-primary)] mb-4">
          {t.home.howTitle}
        </h2>
        <div className="um-card overflow-hidden grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-default)]">
          {[
            { title: t.home.step1Title, desc: t.home.step1Desc, icon: BadgeCheck },
            { title: t.home.step2Title, desc: t.home.step2Desc, icon: Search },
            { title: t.home.step3Title, desc: t.home.step3Desc, icon: Handshake },
          ].map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.title} className="p-6 flex flex-col gap-2.5">
                <span className="w-10 h-10 rounded-xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="text-base font-semibold font-heading text-[var(--text-primary)]">
                  {step.title}
                </h3>
                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Minimalist Bottom CTA — refined dark obsidian surface */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-[20px] bg-[var(--bg-cta)] border border-[var(--bg-cta-border)] text-white p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[var(--shadow-sm)]">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold font-heading">{t.home.ctaTitle}</h2>
            <p className="text-sm sm:text-base text-white/80 leading-relaxed">{t.home.ctaDesc}</p>
          </div>
          <ButtonLink
            to="/sell"
            variant="secondary"
            size="lg"
            rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            className="shrink-0 !bg-[var(--bg-cta-btn)] !text-[var(--text-cta-btn)] hover:!bg-[var(--bg-cta-btn-hover)] !border-transparent"
          >
            {t.home.ctaButton}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
