import { useCallback, useEffect, useRef, useState } from 'react';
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

function UniversityPill({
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
      className="inline-flex items-center gap-2 h-11 pl-2 pr-4 rounded-full border border-[var(--border-default)] bg-[var(--bg-surface)] text-sm font-semibold text-[var(--text-primary)] hover:border-[var(--border-interactive)] hover:bg-[var(--bg-subtle)] transition-colors shrink-0 whitespace-nowrap"
    >
      <span className="w-7 h-7 rounded-full bg-[var(--logo-badge-bg)] border border-[var(--border-default)] flex items-center justify-center overflow-hidden shrink-0">
        {logoSrc && !failed ? (
          <img
            src={logoSrc}
            alt={decorative ? '' : uni.short_name}
            width={22}
            height={22}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
            className="w-[22px] h-[22px] object-contain"
          />
        ) : (
          <GraduationCap
            className="w-4 h-4 text-[var(--accent-primary)] shrink-0"
            aria-hidden="true"
          />
        )}
      </span>
      <span>{uni.short_name}</span>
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

  const handleSearch = () => {
    const q = query.trim();
    navigate(q ? `/listings?q=${encodeURIComponent(q)}` : '/listings');
  };

  return (
    <div className="space-y-10 sm:space-y-14 pb-10 sm:pb-14">
      {/* Clean Minimalist Hero — no gradient blobs, no duplicate logo */}
      <section className="bg-[var(--bg-surface)] border-b border-[var(--border-default)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-16 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--accent-soft)] text-[var(--status-verified)] text-xs font-semibold mb-5">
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

      {/* University Quick Filters — smooth infinite marquee with official logos */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <h2 className="text-lg sm:text-xl font-semibold font-heading text-[var(--text-primary)] mb-3.5">
          {t.home.universitiesTitle}
        </h2>
        {catalogLoading ? (
          <div className="flex gap-2.5 overflow-hidden pb-1">
            {Array.from({ length: 10 }).map((_, i) => (
              <Skeleton key={i} className="h-11 w-28 rounded-full shrink-0" />
            ))}
          </div>
        ) : universities.length === 0 ? (
          <p className="text-sm text-[var(--text-muted)]">{t.home.universitiesEmpty}</p>
        ) : (
          <div className="um-marquee-mask py-1">
            <div className="um-marquee-track">
              <div className="flex items-center gap-2.5 pr-2.5">
                {universities.map((uni) => (
                  <UniversityPill key={uni.id} uni={uni} />
                ))}
              </div>
              <div aria-hidden="true" className="flex items-center gap-2.5 pr-2.5">
                {universities.map((uni) => (
                  <UniversityPill key={`dup-${uni.id}`} uni={uni} decorative />
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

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

      {/* Minimalist Bottom CTA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="rounded-[20px] bg-[var(--brand-action)] text-white p-7 sm:p-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <h2 className="text-2xl sm:text-3xl font-bold font-heading">{t.home.ctaTitle}</h2>
            <p className="text-sm sm:text-base text-white/85 leading-relaxed">{t.home.ctaDesc}</p>
          </div>
          <ButtonLink
            to="/sell"
            variant="secondary"
            size="lg"
            rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
            className="shrink-0"
          >
            {t.home.ctaButton}
          </ButtonLink>
        </div>
      </section>
    </div>
  );
}
