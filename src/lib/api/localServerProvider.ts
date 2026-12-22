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
  listStaticDemoListings,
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

function createApiError(message: string, status?: number, code?: string): Error & { code?: string; status?: number } {
  const err = new Error(message) as Error & { code?: string; status?: number };
  if (status !== undefined) err.status = status;
  if (code) err.code = code;
  return err;
}

async function parseApiResponse<T>(res: Response, jsonErrorFallback: string): Promise<T> {
  const isJson = isJsonContentType(res);

  if (!res.ok) {
    let errMsg = isJson ? jsonErrorFallback : `Backend API unavailable (HTTP ${res.status})`;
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

  if (!isJson) {
    throw createApiError(
      'Backend API is not connected in this preview environment.',
      res.status,
      'PREVIEW_NO_BACKEND'
    );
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

export const localServerProvider: UniMarketApi = {
  mode: 'local',

  async getUniversities(includeInactive = false) {
    try {
      return await request<University[]>(`/api/universities${includeInactive ? '?all=1' : ''}`);
    } catch (err) {
      if (isPreviewNoBackendError(err)) return getStaticDemoUniversities();
      throw err;
    }
  },

  async getCategories() {
    try {
      return await request<Category[]>('/api/categories');
    } catch (err) {
      if (isPreviewNoBackendError(err)) return getStaticDemoCategories();
      throw err;
    }
  },

  async getSession() {
    if (!getToken()) return null;
    try {
      return await request<AuthSession>('/api/auth/me');
    } catch {
      setToken(null);
      return null;
    }
  },

  checkRegistrationEmail(email: string) {
    return request<RegistrationEmailCheckResult>('/api/auth/check-email', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async signup(params): Promise<SignupResult> {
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
  },

  async confirmEmail(token: string) {
    await request('/api/auth/confirm', {
      method: 'POST',
      body: JSON.stringify({ token }),
    });
  },

  async login(email, password) {
    const res = await request<{
      token: string;
      user: AuthSession['user'];
      profile: Profile;
    }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setToken(res.token);
    const me = await request<AuthSession>('/api/auth/me');
    return me;
  },

  async logout() {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } finally {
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
    return request<Profile>('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async deleteAccount() {
    await request('/api/profile', { method: 'DELETE' });
    setToken(null);
  },

  submitVerification(data) {
    return request<{ status: VerificationStatus; method: 'email' | 'manual' }>('/api/verify', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  checkEmailDomain() {
    return request<DomainCheckResult>('/api/verify/check-domain');
  },

  getLatestVerification() {
    return request<VerificationRequest | null>('/api/verify/latest');
  },

  async uploadImage(file, purpose) {
    const token = getToken();
    const headers: Record<string, string> = {
      'Content-Type': file.type,
    };
    if (token) headers.Authorization = `Bearer ${token}`;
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
  },

  async listListings(filters: ListingFilters = {}) {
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
    try {
      return await request<{ items: Listing[]; total: number }>(`/api/listings?${sp.toString()}`);
    } catch (err) {
      if (isPreviewNoBackendError(err)) return listStaticDemoListings(filters);
      throw err;
    }
  },

  async getMyListings() {
    const res = await request<{ items: Listing[] }>('/api/listings?mine=1&limit=50');
    return res.items;
  },

  async getListing(id) {
    try {
      return await request<Listing>(`/api/listings/${encodeURIComponent(id)}`);
    } catch (err) {
      if (isPreviewNoBackendError(err)) {
        const found = getStaticDemoListing(id);
        if (found) return found;
        throw createApiError('Listing not found', 404, 'NOT_FOUND');
      }
      throw err;
    }
  },

  createListing(payload: ListingPayload) {
    return request<Listing>('/api/listings', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateListing(id, payload) {
    return request<Listing>(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async deleteListing(id) {
    await request(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  getFavoriteIds() {
    return request<string[]>('/api/favorites/ids');
  },

  getFavorites() {
    return request<Listing[]>('/api/favorites');
  },

  async addFavorite(listingId) {
    await request(`/api/favorites/${encodeURIComponent(listingId)}`, { method: 'POST' });
  },

  async removeFavorite(listingId) {
    await request(`/api/favorites/${encodeURIComponent(listingId)}`, { method: 'DELETE' });
  },

  getConversations() {
    return request<Conversation[]>('/api/conversations');
  },

  startConversation(listingId) {
    return request<Conversation>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ listing_id: listingId }),
    });
  },

  getMessages(conversationId) {
    return request<Message[]>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`);
  },

  sendMessage(conversationId, body) {
    return request<Message>(`/api/conversations/${encodeURIComponent(conversationId)}/messages`, {
      method: 'POST',
      body: JSON.stringify({ body }),
    });
  },

  async markConversationRead(conversationId) {
    const res = await request<{ unread_count: number }>(
      `/api/conversations/${encodeURIComponent(conversationId)}/read`,
      { method: 'POST' }
    );
    return res.unread_count;
  },

  subscribeMessages(onMessage) {
    const token = getToken();
    if (!token) return () => {};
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
    await request('/api/reports', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  adminGetVerifications() {
    return request<VerificationRequest[]>('/api/admin/verifications');
  },

  async adminReviewVerification(id, decision) {
    await request(`/api/admin/verifications/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ decision }),
    });
  },

  adminGetReports() {
    return request<Report[]>('/api/admin/reports');
  },

  async adminUpdateReport(id, status) {
    await request(`/api/admin/reports/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  adminGetListings() {
    return request<Listing[]>('/api/admin/listings');
  },

  async adminSetListingStatus(id, status: ListingStatus) {
    await request(`/api/listings/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async adminDeleteListing(id) {
    await request(`/api/listings/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async adminDeleteDemoListings() {
    const res = await request<{ deleted: number }>('/api/admin/demo-listings', { method: 'DELETE' });
    return res.deleted;
  },

  adminSaveUniversity(data) {
    if (data.id) {
      return request<University>(`/api/admin/universities/${encodeURIComponent(data.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    }
    return request<University>('/api/admin/universities', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  adminSaveCategory(data) {
    if (data.id) {
      return request<Category>(`/api/admin/categories/${encodeURIComponent(data.id)}`, {
        method: 'PATCH',
        body: JSON.stringify(data),
      });
    }
    return request<Category>('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  adminGetUsers() {
    return request<AdminUserSummary[]>('/api/admin/users');
  },

  adminGetDomains() {
    return request<UniversityDomain[]>('/api/admin/domains');
  },

  adminCreateDomain(data) {
    return request<UniversityDomain>('/api/admin/domains', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  adminUpdateDomain(id, data) {
    return request<UniversityDomain>(`/api/admin/domains/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async adminDeleteDomain(id) {
    await request(`/api/admin/domains/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  adminGetDomainAuditLogs() {
    return request<DomainAuditLog[]>('/api/admin/domain-audit-logs');
  },
};
