import type {
  AdminUserSummary,
  AuthSession,
  Category,
  Conversation,
  DomainAuditLog,
  DomainCheckResult,
  Listing,
  ListingFilters,
  ListingPayload,
  ListingStatus,
  Message,
  Profile,
  RegistrationEmailCheckResult,
  Report,
  SignupResult,
  UniMarketApi,
  University,
  UniversityDomain,
  VerificationRequest,
  VerificationStatus,
} from './types';
import {
  getStaticDemoCategories,
  getStaticDemoListing,
  getStaticDemoUniversities,
  isStaticDemoToken,
  listStaticDemoListings,
  staticDemoStore,
} from './staticDemoFallback';

const TOKEN_KEY = 'unimarket_local_token';

function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

function isJsonContentType(res: Response): boolean {
  const contentType = res.headers.get('content-type') || '';
  return contentType.toLowerCase().includes('application/json');
}

function createApiError(
  message: string,
  status?: number,
  code?: string
): Error & { code?: string; status?: number } {
  const err = new Error(message) as Error & { code?: string; status?: number };
  if (status !== undefined) err.status = status;
  if (code) err.code = code;
  return err;
}

async function parseApiResponse<T>(res: Response, jsonErrorFallback: string): Promise<T> {
  const isJson = isJsonContentType(res);

  // Any non-JSON response on /api/* (e.g. Vercel static HTML rewrite 200 or HTTP 405)
  // means no backend API is attached to this static preview host.
  if (!isJson && res.status !== 204 && res.headers.get('content-length') !== '0') {
    throw createApiError(
      'Backend API is not connected in this preview environment.',
      res.status,
      'PREVIEW_NO_BACKEND'
    );
  }

  if (!res.ok) {
    let errMsg = jsonErrorFallback;
    let errCode: string | undefined;
    if (isJson) {
      try {
        const data = (await res.json()) as { error?: string; code?: string };
        if (data?.error) errMsg = data.error;
        if (data?.code) errCode = data.code;
      } catch {
        // ignore malformed error JSON
      }
    }
    throw createApiError(errMsg, res.status, errCode);
  }

  if (res.status === 204 || res.headers.get('content-length') === '0') {
    return undefined as T;
  }

  try {
    return (await res.json()) as T;
  } catch {
    throw createApiError('Backend API returned an invalid JSON response.', res.status);
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  if (token) headers.set('Authorization', `Bearer ${token}`);
  if (init.body && typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(path, { ...init, headers });
  return parseApiResponse<T>(res, `HTTP ${res.status}`);
}

function isPreviewNoBackendError(err: unknown): boolean {
  return (err as { code?: string } | null)?.code === 'PREVIEW_NO_BACKEND';
}

async function withStaticFallback<T>(
  remote: () => Promise<T>,
  fallback: () => T | Promise<T>
): Promise<T> {
  if (isStaticDemoToken(getToken())) {
    return fallback();
  }
  try {
    return await remote();
  } catch (err) {
    if (isPreviewNoBackendError(err)) return fallback();
    throw err;
  }
}

export const localServerProvider: UniMarketApi = {
  mode: 'local',

  getUniversities(includeInactive = false) {
    return withStaticFallback(
      () => request<University[]>(`/api/universities${includeInactive ? '?all=1' : ''}`),
      () => getStaticDemoUniversities(includeInactive)
    );
  },

  getCategories() {
    return withStaticFallback(
      () => request<Category[]>('/api/categories'),
      () => getStaticDemoCategories()
    );
  },

  async getSession() {
    const token = getToken();
    if (!token) return null;
    if (isStaticDemoToken(token)) return staticDemoStore.getSession();
    try {
      return await request<AuthSession>('/api/auth/me');
    } catch (err) {
      if (isPreviewNoBackendError(err)) return staticDemoStore.getSession();
      setToken(null);
      return null;
    }
  },

  checkRegistrationEmail(email: string) {
    return withStaticFallback(
      () =>
        request<RegistrationEmailCheckResult>('/api/auth/check-email', {
          method: 'POST',
          body: JSON.stringify({ email }),
        }),
      () => staticDemoStore.checkRegistrationEmail(email)
    );
  },

  async signup(params): Promise<SignupResult> {
    try {
      const res = await request<{
        token: string;
        user: AuthSession['user'];
        profile: Profile;
        confirmation_token?: string;
      }>('/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(params),
      });
      setToken(res.token);
      return {
        session: { user: res.user, profile: res.profile, unread_count: 0 },
        confirmationRequired: true,
        devConfirmationToken: res.confirmation_token,
      };
    } catch (err) {
      if (isPreviewNoBackendError(err)) {
        const res = staticDemoStore.signup(params);
        setToken(res.token);
        return res.result;
      }
      throw err;
    }
  },

  async confirmEmail(token: string) {
    await withStaticFallback(
      () =>
        request('/api/auth/confirm', {
          method: 'POST',
          body: JSON.stringify({ token }),
        }),
      () => {
        staticDemoStore.confirmEmail();
      }
    );
  },

  async login(email, password) {
    try {
      const res = await request<{
        token: string;
        user: AuthSession['user'];
        profile: Profile;
      }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setToken(res.token);
      return await request<AuthSession>('/api/auth/me');
    } catch (err) {
      if (isPreviewNoBackendError(err)) {
        const res = staticDemoStore.login(email, password);
        setToken(res.token);
        return res.session;
      }
      throw err;
    }
  },

  async logout() {
    if (isStaticDemoToken(getToken())) {
      staticDemoStore.logout();
      setToken(null);
      return;
    }
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
      staticDemoStore.logout();
      setToken(null);
    }
  },

  async requestPasswordReset(email) {
    const res = await request<{ reset_token?: string }>('/api/auth/reset-request', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
    return { devResetToken: res.reset_token };
  },

  async confirmPasswordReset(token, newPassword) {
    await request('/api/auth/reset-confirm', {
      method: 'POST',
      body: JSON.stringify({ token, password: newPassword }),
    });
  },

  updateProfile(data) {
    return withStaticFallback(
      () =>
        request<Profile>('/api/profile', {
          method: 'PATCH',
          body: JSON.stringify(data),
        }),
      () => staticDemoStore.updateProfile(data)
    );
  },

  async deleteAccount() {
    await withStaticFallback(
      () => request('/api/profile', { method: 'DELETE' }),
      () => {
        staticDemoStore.deleteAccount();
      }
    );
    setToken(null);
  },

  submitVerification(data) {
    return withStaticFallback(
      () =>
        request<{ status: VerificationStatus; method: 'email' | 'manual' }>('/api/verify', {
          method: 'POST',
          body: JSON.stringify(data),
        }),
      () => staticDemoStore.submitVerification(data)
    );
  },

  checkEmailDomain() {
    return withStaticFallback(
      () => request<DomainCheckResult>('/api/verify/check-domain'),
      () => staticDemoStore.checkEmailDomain()
    );
  },

  getLatestVerification() {
    return withStaticFallback(
      () => request<VerificationRequest | null>('/api/verify/latest'),
      () => staticDemoStore.getLatestVerification()
    );
  },

  async uploadImage(file, purpose) {
    if (isStaticDemoToken(getToken())) {
      return staticDemoStore.uploadImage(file);
    }
    const token = getToken();
    const headers: Record<string, string> = {
      'Content-Type': file.type,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    try {
      const res = await fetch(`/api/uploads?purpose=${encodeURIComponent(purpose)}`, {
        method: 'POST',
        headers,
        body: file,
      });
      const data = await parseApiResponse<{ url?: string }>(res, 'Upload failed');
      if (!data?.url) {
        throw createApiError('Backend API returned an invalid upload response.', res.status);
      }
      return data.url;
    } catch (err) {
      if (isPreviewNoBackendError(err)) return staticDemoStore.uploadImage(file);
      throw err;
    }
  },

  listListings(filters: ListingFilters = {}) {
    const sp = new URLSearchParams();
    if (filters.q) sp.set('q', filters.q);
    if (filters.university_id) sp.set('university_id', filters.university_id);
    if (filters.category) sp.set('category', filters.category);
    if (filters.type) sp.set('type', filters.type);
    if (filters.condition) sp.set('condition', filters.condition);
    if (filters.min_price) sp.set('min_price', filters.min_price);
    if (filters.max_price) sp.set('max_price', filters.max_price);
    if (filters.sort) sp.set('sort', filters.sort);
    if (filters.offset !== undefined) sp.set('offset', String(filters.offset));
    if (filters.limit !== undefined) sp.set('limit', String(filters.limit));
    return withStaticFallback(
      () => request<{ items: Listing[]; total: number }>(`/api/listings?${sp.toString()}`),
      () => listStaticDemoListings(filters)
    );
  },

  getMyListings() {
    return withStaticFallback(
      async () => (await request<{ items: Listing[] }>('/api/listings?mine=1&limit=50')).items,
      () => staticDemoStore.getMyListings()
    );
  },

  getListing(id) {
    return withStaticFallback(
      () => request<Listing>(`/api/listings/${encodeURIComponent(id)}`),
      () => {
        const found = getStaticDemoListing(id);
        if (found) return found;
        throw createApiError('Listing not found', 404, 'NOT_FOUND');
      }
    );
  },

  createListing(payload: ListingPayload) {
    return withStaticFallback(
      () =>
        request<Listing>('/api/listings', {
          method: 'POST',
          body: JSON.stringify(payload),
        }),
      () => staticDemoStore.createListing(payload)
    );
  },

  updateListing(id, payload) {
    return withStaticFallback(
      () =>
        request<Listing>(`/api/listings/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        }),
      () => staticDemoStore.updateListing(id, payload)
    );
  },

  async deleteListing(id) {
    await withStaticFallback(
      () => request(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      () => {
        staticDemoStore.deleteListing(id);
      }
    );
  },

  getFavoriteIds() {
    return withStaticFallback(
      () => request<string[]>('/api/favorites/ids'),
      () => staticDemoStore.getFavoriteIds()
    );
  },

  getFavorites() {
    return withStaticFallback(
      () => request<Listing[]>('/api/favorites'),
      () => staticDemoStore.getFavorites()
    );
  },

  async addFavorite(listingId) {
    await withStaticFallback(
      () => request(`/api/favorites/${encodeURIComponent(listingId)}`, { method: 'POST' }),
      () => {
        staticDemoStore.addFavorite(listingId);
      }
    );
  },

  async removeFavorite(listingId) {
    await withStaticFallback(
      () => request(`/api/favorites/${encodeURIComponent(listingId)}`, { method: 'DELETE' }),
      () => {
        staticDemoStore.removeFavorite(listingId);
      }
    );
  },

  getConversations() {
    return withStaticFallback(
      () => request<Conversation[]>('/api/conversations'),
      () => staticDemoStore.getConversations()
    );
  },

  startConversation(listingId) {
    return withStaticFallback(
      () =>
        request<Conversation>('/api/conversations', {
          method: 'POST',
          body: JSON.stringify({ listing_id: listingId }),
        }),
      () => staticDemoStore.startConversation(listingId)
    );
  },

  getMessages(conversationId) {
    return withStaticFallback(
      () => request<Message[]>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`),
      () => staticDemoStore.getMessages(conversationId)
    );
  },

  sendMessage(conversationId, body) {
    return withStaticFallback(
      () =>
        request<Message>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
          method: 'POST',
          body: JSON.stringify({ body }),
        }),
      () => staticDemoStore.sendMessage(conversationId, body)
    );
  },

  markConversationRead(conversationId) {
    return withStaticFallback(
      async () =>
        (
          await request<{ unread_count: number }>(
            `/api/conversations/${encodeURIComponent(conversationId)}/read`,
            { method: 'POST' }
          )
        ).unread_count,
      () => staticDemoStore.markConversationRead(conversationId)
    );
  },

  subscribeMessages(onMessage) {
    const token = getToken();
    if (!token || isStaticDemoToken(token)) return () => {};
    const es = new EventSource(`/api/events?token=${encodeURIComponent(token)}`);
    const handler = (ev: MessageEvent) => {
      try {
        onMessage(JSON.parse(ev.data) as Message);
      } catch {
        // ignore
      }
    };
    es.addEventListener('new_message', handler as EventListener);
    return () => {
      es.removeEventListener('new_message', handler as EventListener);
      es.close();
    };
  },

  async submitReport(data) {
    await withStaticFallback(
      () =>
        request('/api/reports', {
          method: 'POST',
          body: JSON.stringify(data),
        }),
      () => {
        staticDemoStore.submitReport(data);
      }
    );
  },

  adminGetVerifications() {
    return withStaticFallback(
      () => request<VerificationRequest[]>('/api/admin/verifications'),
      () => staticDemoStore.adminGetVerifications()
    );
  },

  async adminReviewVerification(id, decision) {
    await withStaticFallback(
      () =>
        request(`/api/admin/verifications/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ decision }),
        }),
      () => {
        staticDemoStore.adminReviewVerification(id, decision);
      }
    );
  },

  adminGetReports() {
    return withStaticFallback(
      () => request<Report[]>('/api/admin/reports'),
      () => staticDemoStore.adminGetReports()
    );
  },

  async adminUpdateReport(id, status) {
    await withStaticFallback(
      () =>
        request(`/api/admin/reports/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
      () => {
        staticDemoStore.adminUpdateReport(id, status);
      }
    );
  },

  adminGetListings() {
    return withStaticFallback(
      () => request<Listing[]>('/api/admin/listings'),
      () => staticDemoStore.adminGetListings()
    );
  },

  async adminSetListingStatus(id, status: ListingStatus) {
    await withStaticFallback(
      () =>
        request(`/api/listings/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify({ status }),
        }),
      () => {
        staticDemoStore.adminSetListingStatus(id, status);
      }
    );
  },

  async adminDeleteListing(id) {
    await withStaticFallback(
      () => request(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      () => {
        staticDemoStore.adminDeleteListing(id);
      }
    );
  },

  adminDeleteDemoListings() {
    return withStaticFallback(
      async () =>
        (await request<{ deleted: number }>('/api/admin/demo-listings', { method: 'DELETE' }))
          .deleted,
      () => staticDemoStore.adminDeleteDemoListings()
    );
  },

  adminSaveUniversity(data) {
    return withStaticFallback(
      () =>
        data.id
          ? request<University>(`/api/admin/universities/${encodeURIComponent(data.id)}`, {
              method: 'PATCH',
              body: JSON.stringify(data),
            })
          : request<University>('/api/admin/universities', {
              method: 'POST',
              body: JSON.stringify(data),
            }),
      () => staticDemoStore.adminSaveUniversity(data)
    );
  },

  adminSaveCategory(data) {
    return withStaticFallback(
      () =>
        data.id
          ? request<Category>(`/api/admin/categories/${encodeURIComponent(data.id)}`, {
              method: 'PATCH',
              body: JSON.stringify(data),
            })
          : request<Category>('/api/admin/categories', {
              method: 'POST',
              body: JSON.stringify(data),
            }),
      () => staticDemoStore.adminSaveCategory(data)
    );
  },

  adminGetUsers() {
    return withStaticFallback(
      () => request<AdminUserSummary[]>('/api/admin/users'),
      () => staticDemoStore.adminGetUsers()
    );
  },

  adminGetDomains() {
    return withStaticFallback(
      () => request<UniversityDomain[]>('/api/admin/domains'),
      () => staticDemoStore.adminGetDomains()
    );
  },

  adminCreateDomain(data) {
    return withStaticFallback(
      () =>
        request<UniversityDomain>('/api/admin/domains', {
          method: 'POST',
          body: JSON.stringify(data),
        }),
      () => staticDemoStore.adminCreateDomain(data)
    );
  },

  adminUpdateDomain(id, data) {
    return withStaticFallback(
      () =>
        request<UniversityDomain>(`/api/admin/domains/${encodeURIComponent(id)}`, {
          method: 'PATCH',
          body: JSON.stringify(data),
        }),
      () => staticDemoStore.adminUpdateDomain(id, data)
    );
  },

  async adminDeleteDomain(id) {
    await withStaticFallback(
      () => request(`/api/admin/domains/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      () => {
        staticDemoStore.adminDeleteDomain(id);
      }
    );
  },

  adminGetDomainAuditLogs() {
    return withStaticFallback(
      () => request<DomainAuditLog[]>('/api/admin/domain-audit-logs'),
      () => staticDemoStore.adminGetDomainAuditLogs()
    );
  },
};
