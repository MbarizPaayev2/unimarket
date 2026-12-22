import { useCallback, useEffect, useState } from 'react';
import { api, type Category, type University } from '../lib/api';

const CATALOG_TTL_MS = 5 * 60 * 1000;

interface CatalogCache {
  universities: University[] | null;
  categories: Category[] | null;
  fetchedAt: number | null;
  inflight: Promise<{ universities: University[]; categories: Category[] }> | null;
}

const cache: CatalogCache = {
  universities: null,
  categories: null,
  fetchedAt: null,
  inflight: null,
};

function isCacheFresh(): boolean {
  return (
    cache.universities !== null &&
    cache.categories !== null &&
    cache.fetchedAt !== null &&
    Date.now() - cache.fetchedAt < CATALOG_TTL_MS
  );
}

async function loadCatalog(force = false): Promise<{
  universities: University[];
  categories: Category[];
}> {
  if (!force && isCacheFresh()) {
    return { universities: cache.universities!, categories: cache.categories! };
  }
  if (!force && cache.inflight) {
    return cache.inflight;
  }
  const promise = Promise.all([api.getUniversities(), api.getCategories()]).then(
    ([universities, categories]) => {
      cache.universities = universities;
      cache.categories = categories;
      cache.fetchedAt = Date.now();
      cache.inflight = null;
      return { universities, categories };
    },
    (err) => {
      cache.inflight = null;
      throw err;
    }
  );
  cache.inflight = promise;
  return promise;
}

export function invalidateCatalog(): void {
  cache.universities = null;
  cache.categories = null;
  cache.fetchedAt = null;
  cache.inflight = null;
}

export function useCatalog() {
  const [universities, setUniversities] = useState<University[]>(cache.universities ?? []);
  const [categories, setCategories] = useState<Category[]>(cache.categories ?? []);
  const [loading, setLoading] = useState(!isCacheFresh());
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (force = true) => {
    setLoading(true);
    setError(null);
    try {
      const data = await loadCatalog(force);
      setUniversities(data.universities);
      setCategories(data.categories);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load catalog');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    loadCatalog(false)
      .then((data) => {
        if (!active) return;
        setUniversities(data.universities);
        setCategories(data.categories);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Failed to load catalog');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return { universities, categories, loading, error, refresh };
}
