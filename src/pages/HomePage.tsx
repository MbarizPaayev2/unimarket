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

const CATEGORY_ORDER: Record<string, number> = {
  books: 0,
  tech: 1,
  notes: 2,
  other: 3,
};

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
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const requestIdRef = useRef(0);
  const countReqIdRef = useRef(0);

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

  useEffect(() => {
    if (categories.length === 0) return;
    const reqId = ++countReqIdRef.current;
    void Promise.all(
      categories.map(async (cat) => {
        try {
          const res = await api.listListings({ category: cat.slug, limit: 1 });
          return [cat.slug, res.total] as const;
        } catch {
          return null;
        }
      })
    ).then((entries) => {
      if (reqId !== countReqIdRef.current) return;
      const next: Record<string, number> = {};
      for (const entry of entries) {
        if (entry) next[entry[0]] = entry[1];
      }
      setCategoryCounts(next);
    });
    return () => {
      countReqIdRef.current += 1;
    };
  }, [categories]);

  const orderedCategories = useMemo(() => {
    return [...categories].sort((a, b) => {
      const oa = CATEGORY_ORDER[a.slug] ?? 99;
      const ob = CATEGORY_ORDER[b.slug] ?? 99;
      return oa - ob;
    });
  }, [categories]);

  const categoryDescs: Record<string, string> = useMemo(
    () => ({
      books: t.categories.descBooks,
      tech: t.categories.descTech,
      notes: t.categories.descNotes,
      other: t.categories.descOther,
    }),
    [t.categories.descBooks, t.categories.descTech, t.categories.descNotes, t.categories.descOther]
  );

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
    <div>
      {/* 1. Opening Hero — generous editorial surface stage with subtle ambient depth */}
      <section className="bg-[var(--bg-surface)] um-hero-ambient border-b border-[var(--border-default)]">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 py-12 sm:py-20 text-center">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--status-verified-bg)] text-[var(--status-verified)] text-xs font-semibold mb-5">
            <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.home.heroBadge}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-[3.5rem] font-bold font-heading tracking-tight leading-[1.12] text-[var(--text-primary)] text-balance">
            {t.home.heroTitle}
          </h1>

          <p className="mt-4 sm:mt-5 text-sm sm:text-base text-[var(--text-secondary)] max-w-xl mx-auto leading-relaxed">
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
            className="mt-7 sm:mt-8 max-w-2xl mx-auto"
          />

          <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-2.5">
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

      {/* 2. University Logo Wall — compact tinted marquee strip */}
      <section className="bg-[var(--bg-marquee)] border-b border-[var(--border-default)] py-6 sm:py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-center text-xs sm:text-sm font-medium text-[var(--text-secondary)] mb-4 sm:mb-5">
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

      {/* 3. Categories — asymmetric Bento layout (Kitablar hero tile, Texnika wide, Konspektlər & Digər compact) */}
      <section className="bg-[var(--bg-surface)] border-b border-[var(--border-default)] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-7">
            <h2 className="text-xl sm:text-2xl font-bold font-heading tracking-tight text-[var(--text-primary)]">
              {t.home.categoriesTitle}
            </h2>
            <Link
              to="/listings"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline shrink-0"
            >
              <span>{t.home.viewAll}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
          {catalogLoading ? (
            <div className="grid grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 gap-3.5 sm:gap-4">
              <Skeleton className="col-span-2 lg:col-span-6 lg:row-span-2 h-44 lg:h-full lg:min-h-[268px] rounded-[22px]" />
              <Skeleton className="col-span-2 lg:col-span-6 h-32 rounded-[22px]" />
              <Skeleton className="col-span-1 lg:col-span-3 h-32 rounded-[22px]" />
              <Skeleton className="col-span-1 lg:col-span-3 h-32 rounded-[22px]" />
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-12 lg:grid-rows-2 gap-3.5 sm:gap-4">
              {orderedCategories.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.slug] ?? Package;
                const name = lang === 'en' ? cat.name_en : cat.name_az;
                const desc = categoryDescs[cat.slug];
                const count = categoryCounts[cat.slug];
                const isPrimary = cat.slug === 'books';
                const isWide = cat.slug === 'tech';

                const spanClass = isPrimary
                  ? 'col-span-2 lg:col-span-6 lg:row-span-2 min-h-[188px] lg:min-h-[272px] p-6 sm:p-7'
                  : isWide
                    ? 'col-span-2 lg:col-span-6 min-h-[128px] p-5 sm:p-6'
                    : 'col-span-1 lg:col-span-3 min-h-[132px] p-4 sm:p-5';

                return (
                  <Link
                    key={cat.id}
                    to={`/listings?category=${encodeURIComponent(cat.slug)}`}
                    className={`group relative overflow-hidden rounded-[22px] bg-[var(--bg-subtle)] border border-[var(--border-default)] hover:bg-[var(--bg-surface)] hover:border-[var(--border-interactive)] hover:shadow-[var(--shadow-sm)] flex flex-col justify-between min-w-0 transition-all duration-200 ${spanClass}`}
                  >
                    {isPrimary && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-0 um-hero-ambient opacity-80 group-hover:opacity-100 transition-opacity"
                      />
                    )}
                    <div className="relative flex items-start justify-between gap-3">
                      <span
                        className={`rounded-2xl bg-[var(--bg-surface)] group-hover:bg-[var(--accent-soft)] border border-[var(--border-default)] group-hover:border-transparent text-[var(--accent-primary)] flex items-center justify-center shrink-0 transition-colors ${
                          isPrimary ? 'w-12 h-12 sm:w-14 sm:h-14' : 'w-10 h-10 sm:w-11 sm:h-11'
                        }`}
                      >
                        <Icon
                          className={isPrimary ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-5 h-5'}
                          aria-hidden="true"
                        />
                      </span>

                      <div className="flex items-center gap-2 shrink-0">
                        {typeof count === 'number' && (
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[var(--bg-surface)] border border-[var(--border-default)] text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                            {t.categories.countLabel.replace('{count}', String(count))}
                          </span>
                        )}
                        <ArrowRight
                          className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent-primary)] group-hover:translate-x-0.5 transition-all hidden sm:block"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <div className="relative mt-5 space-y-1.5">
                      <h3
                        className={`font-heading font-bold tracking-tight text-[var(--text-primary)] leading-tight ${
                          isPrimary
                            ? 'text-2xl sm:text-3xl'
                            : isWide
                              ? 'text-lg sm:text-xl'
                              : 'text-base sm:text-lg'
                        }`}
                      >
                        {name}
                      </h3>
                      {desc && (
                        <p
                          className={`text-[var(--text-secondary)] leading-relaxed ${
                            isPrimary
                              ? 'text-sm sm:text-[15px] max-w-md'
                              : 'text-xs sm:text-sm line-clamp-2'
                          }`}
                        >
                          {desc}
                        </p>
                      )}
                      {isPrimary && (
                        <span className="inline-flex items-center gap-1.5 pt-2 text-sm font-semibold text-[var(--accent-primary)]">
                          <span>{t.categories.browseCta}</span>
                          <ArrowRight
                            className="w-4 h-4 group-hover:translate-x-1 transition-transform"
                            aria-hidden="true"
                          />
                        </span>
                      )}
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 4. Recent Listings — primary showcase band on canvas so elevated cards pop */}
      <section className="bg-[var(--bg-canvas)] border-b border-[var(--border-default)] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-end justify-between gap-4 mb-6 sm:mb-8">
            <h2 className="text-2xl sm:text-3xl font-bold font-heading tracking-tight text-[var(--text-primary)]">
              {t.home.newestTitle}
            </h2>
            <Link
              to="/listings"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[var(--accent-primary)] hover:underline shrink-0 pb-0.5"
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
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {newest.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 5. How It Works — open frameless editorial 3-column band on clean surface */}
      <section className="bg-[var(--bg-surface)] border-b border-[var(--border-default)] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-bold font-heading tracking-tight text-[var(--text-primary)] mb-8 sm:mb-10 md:text-center">
            {t.home.howTitle}
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x divide-[var(--border-default)]">
            {[
              { title: t.home.step1Title, desc: t.home.step1Desc, icon: BadgeCheck },
              { title: t.home.step2Title, desc: t.home.step2Desc, icon: Search },
              { title: t.home.step3Title, desc: t.home.step3Desc, icon: Handshake },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="py-7 first:pt-0 last:pb-0 md:py-2 md:px-8 md:first:pl-0 md:last:pr-0 flex flex-col gap-3"
                >
                  <span className="w-11 h-11 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent-primary)] flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <h3 className="text-lg font-semibold font-heading text-[var(--text-primary)]">
                    {step.title}
                  </h3>
                  <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 6. Concluding CTA — dark obsidian anchor card on canvas above surface footer */}
      <section className="bg-[var(--bg-canvas)] py-14 sm:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="rounded-[24px] bg-[var(--bg-cta)] border border-[var(--bg-cta-border)] text-white p-8 sm:p-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 shadow-[var(--shadow-sm)]">
            <div className="space-y-2.5 max-w-xl">
              <h2 className="text-2xl sm:text-3xl font-bold font-heading tracking-tight">
                {t.home.ctaTitle}
              </h2>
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
        </div>
      </section>
    </div>
  );
}
