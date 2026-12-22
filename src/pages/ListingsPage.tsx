import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Filter, X } from 'lucide-react';
import {
  api,
  type Listing,
  type ListingCondition,
  type ListingType,
  type SortOption,
} from '../lib/api';
import { APP_CONFIG } from '../config/app';
import { conditionLabel } from '../lib/formatters';
import { useCatalog } from '../hooks/useCatalog';
import { useDebouncedValue } from '../hooks/useDebouncedValue';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { useLanguage } from '../contexts/LanguageContext';
import { ListingCard } from '../components/features/listings/ListingCard';
import { ListingFilters } from '../components/features/listings/ListingFilters';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Select } from '../components/ui/FormField';
import { Modal } from '../components/ui/Modal';
import { LoadMorePagination } from '../components/ui/Pagination';
import { SearchField } from '../components/ui/SearchField';
import { EmptyState, ErrorState, LoadingGrid } from '../components/ui/StateViews';

export function ListingsPage() {
  const { lang, t, format } = useLanguage();
  const [searchParams, setSearchParams] = useSearchParams();
  const { universities, categories } = useCatalog();
  useDocumentTitle(t.listingsPage.title);

  const qParam = searchParams.get('q') || '';
  const university_id = searchParams.get('university_id') || '';
  const category = searchParams.get('category') || '';
  const type = (searchParams.get('type') || '') as '' | ListingType;
  const condition = (searchParams.get('condition') || '') as '' | ListingCondition;
  const minParam = searchParams.get('min_price') || '';
  const maxParam = searchParams.get('max_price') || '';
  const sort = (searchParams.get('sort') || 'newest') as SortOption;

  // Local controlled inputs for smooth debounced typing
  const [searchInput, setSearchInput] = useState(qParam);
  const [minPriceInput, setMinPriceInput] = useState(minParam);
  const [maxPriceInput, setMaxPriceInput] = useState(maxParam);

  const debouncedSearch = useDebouncedValue(searchInput, 300);
  const debouncedMin = useDebouncedValue(minPriceInput, 300);
  const debouncedMax = useDebouncedValue(maxPriceInput, 300);

  const [items, setItems] = useState<Listing[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const requestIdRef = useRef(0);
  const prevDebouncedSearchRef = useRef(debouncedSearch);
  const prevDebouncedMinRef = useRef(debouncedMin);
  const prevDebouncedMaxRef = useRef(debouncedMax);

  // Sync local inputs when URL changes externally (e.g. clicking a chip or back button)
  useEffect(() => {
    setSearchInput(qParam);
    prevDebouncedSearchRef.current = qParam;
  }, [qParam]);
  useEffect(() => {
    setMinPriceInput(minParam);
    prevDebouncedMinRef.current = minParam;
  }, [minParam]);
  useEffect(() => {
    setMaxPriceInput(maxParam);
    prevDebouncedMaxRef.current = maxParam;
  }, [maxParam]);

  const priceError = useMemo(() => {
    const minVal = minPriceInput.trim() !== '' ? Number(minPriceInput) : null;
    const maxVal = maxPriceInput.trim() !== '' ? Number(maxPriceInput) : null;
    if (minVal !== null && (!Number.isFinite(minVal) || minVal < 0)) {
      return t.sell.invalidPrice;
    }
    if (maxVal !== null && (!Number.isFinite(maxVal) || maxVal < 0)) {
      return t.sell.invalidPrice;
    }
    if (minVal !== null && maxVal !== null && minVal > maxVal) {
      return t.listingsPage.invalidPriceRange;
    }
    return null;
  }, [minPriceInput, maxPriceInput, t.listingsPage.invalidPriceRange, t.sell.invalidPrice]);

  const updateParams = useCallback(
    (patch: Record<string, string>) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(patch)) {
            if (v) next.set(k, v);
            else next.delete(k);
          }
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  // Push debounced search/price inputs into URL only when the debounced value actually changes
  // (prevents delayed debounce callbacks from clobbering concurrent filter/sort updates)
  useEffect(() => {
    if (prevDebouncedSearchRef.current === debouncedSearch) return;
    prevDebouncedSearchRef.current = debouncedSearch;
    if (debouncedSearch !== searchInput) return;
    const trimmed = debouncedSearch.trim();
    if (trimmed !== qParam) updateParams({ q: trimmed });
  }, [debouncedSearch, searchInput, qParam, updateParams]);

  useEffect(() => {
    if (prevDebouncedMinRef.current === debouncedMin && prevDebouncedMaxRef.current === debouncedMax) {
      return;
    }
    prevDebouncedMinRef.current = debouncedMin;
    prevDebouncedMaxRef.current = debouncedMax;
    if (priceError) return;
    if (debouncedMin !== minPriceInput || debouncedMax !== maxPriceInput) return;
    if (debouncedMin !== minParam || debouncedMax !== maxParam) {
      updateParams({ min_price: debouncedMin, max_price: debouncedMax });
    }
  }, [debouncedMin, debouncedMax, minPriceInput, maxPriceInput, minParam, maxParam, priceError, updateParams]);

  const clearAllFilters = useCallback(() => {
    setSearchInput('');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const fetchPage = useCallback(
    async (offset: number, append: boolean) => {
      const reqId = ++requestIdRef.current;
      if (append) setLoadingMore(true);
      else setLoading(true);
      setError(null);
      try {
        const res = await api.listListings({
          q: qParam,
          university_id,
          category,
          type,
          condition,
          min_price: minParam,
          max_price: maxParam,
          sort,
          offset,
          limit: APP_CONFIG.LISTINGS_PAGE_SIZE,
        });
        if (reqId !== requestIdRef.current) return; // drop stale response
        setTotal(res.total);
        setItems((prev) => {
          if (!append) return res.items;
          const seen = new Set(prev.map((l) => l.id));
          return [...prev, ...res.items.filter((l) => !seen.has(l.id))];
        });
      } catch (err) {
        if (reqId !== requestIdRef.current) return;
        setError(err instanceof Error ? err.message : t.common.errorDesc);
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [qParam, university_id, category, type, condition, minParam, maxParam, sort, t.common.errorDesc]
  );

  useEffect(() => {
    void fetchPage(0, false);
  }, [fetchPage]);

  // Active filter chips for quick removal
  const activeChips = useMemo(() => {
    const chips: { key: string; label: string; onRemove: () => void }[] = [];
    if (qParam) {
      chips.push({
        key: 'q',
        label: `"${qParam}"`,
        onRemove: () => {
          setSearchInput('');
          updateParams({ q: '' });
        },
      });
    }
    if (university_id) {
      const uni = universities.find((u) => u.id === university_id);
      chips.push({
        key: 'university_id',
        label: uni?.short_name || t.listing.university,
        onRemove: () => updateParams({ university_id: '' }),
      });
    }
    if (category) {
      const cat = categories.find((c) => c.slug === category);
      chips.push({
        key: 'category',
        label: cat ? (lang === 'en' ? cat.name_en : cat.name_az) : category,
        onRemove: () => updateParams({ category: '' }),
      });
    }
    if (type) {
      chips.push({
        key: 'type',
        label: type === 'rent' ? t.listing.rent : t.listing.sale,
        onRemove: () => updateParams({ type: '' }),
      });
    }
    if (condition) {
      chips.push({
        key: 'condition',
        label: conditionLabel(condition, t),
        onRemove: () => updateParams({ condition: '' }),
      });
    }
    if (minParam) {
      chips.push({
        key: 'min_price',
        label: `≥ ${minParam} ${t.common.azn}`,
        onRemove: () => {
          setMinPriceInput('');
          updateParams({ min_price: '' });
        },
      });
    }
    if (maxParam) {
      chips.push({
        key: 'max_price',
        label: `≤ ${maxParam} ${t.common.azn}`,
        onRemove: () => {
          setMaxPriceInput('');
          updateParams({ max_price: '' });
        },
      });
    }
    return chips;
  }, [
    qParam,
    university_id,
    category,
    type,
    condition,
    minParam,
    maxParam,
    universities,
    categories,
    lang,
    t,
    updateParams,
  ]);

  const filterCountWithoutSearch = activeChips.filter((c) => c.key !== 'q').length;
  const hasActiveFilters = activeChips.length > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-5">
        <h1 className="text-2xl sm:text-3xl font-bold font-heading text-[var(--text-primary)]">
          {t.listingsPage.title}
        </h1>
        <p className="text-sm text-[var(--text-secondary)] mt-1">{t.listingsPage.subtitle}</p>
      </div>

      {/* Toolbar: Search + Mobile Filters trigger + Sort */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
        <SearchField
          id="listings-search"
          variant="toolbar"
          value={searchInput}
          onChange={setSearchInput}
          onSubmit={() => updateParams({ q: searchInput.trim() })}
          placeholder={t.home.searchPlaceholder}
          className="flex-1"
        />

        <div className="flex items-center gap-2 shrink-0">
          <Button
            variant="outline"
            size="md"
            onClick={() => setDrawerOpen(true)}
            leftIcon={<Filter className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />}
            className="lg:hidden"
          >
            <span>{t.listingsPage.filters}</span>
            {filterCountWithoutSearch > 0 && (
              <Badge variant="counter">{filterCountWithoutSearch}</Badge>
            )}
          </Button>

          <div className="flex-1 min-w-0 sm:flex-none sm:w-60">
            <Select
              id="sort-select"
              aria-label={t.listingsPage.sortLabel}
              value={sort}
              onChange={(e) => updateParams({ sort: e.target.value })}
              className="whitespace-nowrap truncate"
            >
              <option value="newest">{t.listingsPage.sortNewest}</option>
              <option value="price_asc">{t.listingsPage.sortPriceAsc}</option>
              <option value="price_desc">{t.listingsPage.sortPriceDesc}</option>
            </Select>
          </div>
        </div>
      </div>

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <div
          className="flex flex-wrap items-center gap-2 mb-5"
          aria-label={t.listingsPage.activeFilters}
        >
          {activeChips.map((chip) => (
            <button
              key={chip.key}
              type="button"
              onClick={chip.onRemove}
              aria-label={`${t.listingsPage.removeFilter}: ${chip.label}`}
              className="inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-[var(--accent-soft)] text-[var(--accent-primary)] text-xs font-semibold hover:bg-[var(--bg-subtle-hover)] transition-colors cursor-pointer"
            >
              <span className="truncate max-w-[180px]">{chip.label}</span>
              <X className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            </button>
          ))}
          <button
            type="button"
            onClick={clearAllFilters}
            className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--status-danger)] underline underline-offset-2 px-1 py-1 cursor-pointer"
          >
            {t.listingsPage.clearFilters}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Desktop Sticky Filter Rail */}
        <aside className="hidden lg:block um-card p-5 sticky top-20">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-[var(--border-default)]">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-[var(--accent-primary)]" aria-hidden="true" />
              <h2 className="font-heading font-semibold text-[var(--text-primary)]">
                {t.listingsPage.filters}
              </h2>
            </div>
            {filterCountWithoutSearch > 0 && (
              <Badge variant="counter">{filterCountWithoutSearch}</Badge>
            )}
          </div>
          <ListingFilters
            idPrefix="desktop-"
            universities={universities}
            categories={categories}
            universityId={university_id}
            category={category}
            type={type}
            condition={condition}
            minPrice={minPriceInput}
            maxPrice={maxPriceInput}
            priceError={priceError}
            hasActiveFilters={hasActiveFilters}
            onChange={(key, value) => updateParams({ [key]: value })}
            onMinPriceChange={setMinPriceInput}
            onMaxPriceChange={setMaxPriceInput}
            onClearAll={clearAllFilters}
          />
        </aside>

        {/* Results */}
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-medium text-[var(--text-muted)] mb-3 tabular-nums">
            {format(t.listingsPage.resultsCount, { count: total })}
          </p>

          {loading ? (
            <LoadingGrid count={8} />
          ) : error ? (
            <ErrorState message={error} onRetry={() => fetchPage(0, false)} />
          ) : items.length === 0 ? (
            <EmptyState
              as="h2"
              title={hasActiveFilters ? t.listingsPage.emptyTitle : t.listingsPage.noListingsTitle}
              description={
                hasActiveFilters ? t.listingsPage.emptyDesc : t.listingsPage.noListingsDesc
              }
              action={
                hasActiveFilters ? (
                  <Button variant="brand" onClick={clearAllFilters}>
                    {t.listingsPage.clearFilters}
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3.5 sm:gap-5">
                {items.map((listing) => (
                  <ListingCard key={listing.id} listing={listing} />
                ))}
              </div>

              <LoadMorePagination
                loaded={items.length}
                total={total}
                loading={loadingMore}
                label={t.listingsPage.loadMore}
                onLoadMore={() => fetchPage(items.length, true)}
              />
            </>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer (accessible Modal with focus trap & Escape) */}
      <Modal
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        title={t.listingsPage.filterDrawerTitle}
        size="sm"
      >
        <div className="space-y-5">
          <ListingFilters
            idPrefix="mobile-"
            universities={universities}
            categories={categories}
            universityId={university_id}
            category={category}
            type={type}
            condition={condition}
            minPrice={minPriceInput}
            maxPrice={maxPriceInput}
            priceError={priceError}
            hasActiveFilters={hasActiveFilters}
            onChange={(key, value) => updateParams({ [key]: value })}
            onMinPriceChange={setMinPriceInput}
            onMaxPriceChange={setMaxPriceInput}
            onClearAll={clearAllFilters}
          />
          <div className="flex gap-2">
            {hasActiveFilters && (
              <Button
                variant="outline"
                size="lg"
                onClick={clearAllFilters}
                className="shrink-0"
              >
                {t.listingsPage.clearFilters}
              </Button>
            )}
            <Button
              variant="primary"
              fullWidth
              size="lg"
              onClick={() => setDrawerOpen(false)}
              disabled={Boolean(priceError)}
            >
              {t.listingsPage.applyFilters}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
