import { supabase } from '../supabase';
import { UNIVERSITY_EMAIL_REQUIRED_CODE, validateRegistrationEmail } from '../domainValidation';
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
  PublicProfile,
  RegistrationEmailCheckResult,
  Report,
  SignupResult,
  UniMarketApi,
  University,
  UniversityDomain,
  VerificationRequest,
  VerificationStatus,
} from './types';

function sb() {
  if (!supabase) throw new Error('Supabase is not configured');
  return supabase;
}

async function hydrateListings(rows: Record<string, unknown>[]): Promise<Listing[]> {
  if (rows.length === 0) return [];
  const client = sb();
  const ids = rows.map((r) => String(r.id));
  const sellerIds = [...new Set(rows.map((r) => r.seller_id).filter(Boolean).map(String))];

  const [imgsRes, unisRes, catsRes, sellersRes] = await Promise.all([
    client.from('listing_images').select('*').in('listing_id', ids).order('position', { ascending: true }),
    client.from('universities').select('*'),
    client.from('categories').select('*'),
    sellerIds.length > 0
      ? client.from('public_profiles').select('*').in('id', sellerIds)
      : Promise.resolve({ data: [] as PublicProfile[], error: null }),
  ]);

  const uniMap = new Map<string, University>();
  for (const u of (unisRes.data ?? []) as University[]) uniMap.set(u.id, u);
  const catMap = new Map<string, Category>();
  for (const c of (catsRes.data ?? []) as Category[]) catMap.set(c.id, c);
  const sellerMap = new Map<string, PublicProfile>();
  for (const s of (sellersRes.data ?? []) as PublicProfile[]) sellerMap.set(s.id, s);

  const imgMap = new Map<string, Listing['images']>();
  for (const img of (imgsRes.data ?? []) as Listing['images']) {
    const arr = imgMap.get(img.listing_id) ?? [];
    arr.push(img);
    imgMap.set(img.listing_id, arr);
  }

  return rows.map((r) => ({
    id: String(r.id),
    seller_id: r.seller_id ? String(r.seller_id) : null,
    university_id: String(r.university_id),
    category_id: String(r.category_id),
    title: String(r.title),
    description: String(r.description),
    listing_type: r.listing_type as Listing['listing_type'],
    price_azn: Number(r.price_azn),
    rent_period: (r.rent_period as Listing['rent_period']) ?? null,
    condition: r.condition as Listing['condition'],
    course: r.course ? String(r.course) : null,
    status: r.status as ListingStatus,
    is_demo: Boolean(r.is_demo),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
    images: imgMap.get(String(r.id)) ?? [],
    university: uniMap.get(String(r.university_id)) ?? null,
    category: catMap.get(String(r.category_id)) ?? null,
    seller: r.seller_id ? sellerMap.get(String(r.seller_id)) ?? null : null,
  }));
}

async function countUnread(userId: string): Promise<number> {
  const client = sb();
  const { data: convos } = await client
    .from('conversations')
    .select('id')
    .or(`buyer_id.eq.${userId},seller_id.eq.${userId}`);
  const ids = (convos ?? []).map((c) => c.id);
  if (ids.length === 0) return 0;
  const { count } = await client
    .from('messages')
    .select('id', { count: 'exact', head: true })
    .in('conversation_id', ids)
    .neq('sender_id', userId)
    .is('read_at', null);
  return count ?? 0;
}

export const supabaseProvider: UniMarketApi = {
  mode: 'supabase',

  async getUniversities(includeInactive = false) {
    let q = sb().from('universities').select('*').order('short_name');
    if (!includeInactive) q = q.eq('is_active', true);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []) as University[];
  },

  async getCategories() {
    const { data, error } = await sb().from('categories').select('*');
    if (error) throw error;
    return (data ?? []) as Category[];
  },

  async getSession() {
    const { data: sessionData } = await sb().auth.getSession();
    const user = sessionData.session?.user;
    if (!user) return null;
    const { data: profile, error } = await sb()
      .from('profiles')
      .select('*, university:universities(*)')
      .eq('id', user.id)
      .single();
    if (error || !profile) return null;
    const unread = await countUnread(user.id);
    return {
      user: {
        id: user.id,
        email: user.email ?? '',
        email_confirmed: Boolean(user.email_confirmed_at),
      },
      profile: { ...(profile as Profile), email: user.email ?? '' },
      unread_count: unread,
    };
  },

  async checkRegistrationEmail(email: string): Promise<RegistrationEmailCheckResult> {
    const localCheck = validateRegistrationEmail(email);
    if (!localCheck.valid) {
      return {
        allowed: false,
        reason: localCheck.reason ?? 'malformed_email',
        matched_university: null,
      };
    }
    const { data, error } = await sb().rpc('check_registration_email_domain', {
      p_email: email.trim(),
    });
    if (error) throw error;
    return data as RegistrationEmailCheckResult;
  },

  async signup(params): Promise<SignupResult> {
    const check = await this.checkRegistrationEmail(params.email);
    if (!check.allowed) {
      const err = new Error(
        check.reason === 'malformed_email'
          ? 'INVALID_EMAIL: Please enter a valid university email address.'
          : `${UNIVERSITY_EMAIL_REQUIRED_CODE}: UniMarket registration is restricted to official university student email addresses.`
      ) as Error & { code?: string };
      err.code = check.reason === 'malformed_email' ? 'INVALID_EMAIL' : UNIVERSITY_EMAIL_REQUIRED_CODE;
      throw err;
    }

    const { data, error } = await sb().auth.signUp({
      email: params.email.trim(),
      password: params.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth?confirmed=1`,
        data: {
          first_name: params.first_name,
          university_id: params.university_id || check.matched_university?.id || null,
        },
      },
    });
    if (error) throw error;
    const session = data.session ? await this.getSession() : null;
    return {
      session,
      confirmationRequired: !data.session,
    };
  },

  async confirmEmail(_token) {
    // Handled automatically by Supabase email link redirect.
  },

  async login(email, password): Promise<AuthSession> {
    const { error } = await sb().auth.signInWithPassword({ email, password });
    if (error) throw error;
    const session = await this.getSession();
    if (!session) throw new Error('Failed to load profile');
    return session;
  },

  async logout() {
    await sb().auth.signOut();
  },

  async requestPasswordReset(email) {
    const { error } = await sb().auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth?reset=1`,
    });
    if (error) throw error;
    return {};
  },

  async confirmPasswordReset(_token, newPassword) {
    const { error } = await sb().auth.updateUser({ password: newPassword });
    if (error) throw error;
  },

  async updateProfile(data) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const { data: updated, error } = await sb()
      .from('profiles')
      .update({
        first_name: data.first_name,
        avatar_url: data.avatar_url,
        university_id: data.university_id,
      })
      .eq('id', userData.user.id)
      .select('*, university:universities(*)')
      .single();
    if (error) throw error;
    return updated as Profile;
  },

  async deleteAccount() {
    const { error } = await sb().rpc('delete_own_account');
    if (error) throw error;
    await sb().auth.signOut();
  },

  async submitVerification(data) {
    const note = [data.faculty ? `Fakültə: ${data.faculty}` : '', data.note].filter(Boolean).join('\n');
    const { data: res, error } = await sb().rpc('request_or_auto_verify', {
      p_university_id: data.university_id,
      p_note: note,
    });
    if (error) throw error;
    return res as { status: VerificationStatus; method: 'email' | 'manual' };
  },

  async checkEmailDomain() {
    const { data, error } = await sb().rpc('check_my_email_domain');
    if (error) throw error;
    return data as DomainCheckResult;
  },

  async getLatestVerification() {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) return null;
    const { data, error } = await sb()
      .from('verification_requests')
      .select('*')
      .eq('user_id', userData.user.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data as VerificationRequest) ?? null;
  },

  async uploadImage(file, purpose) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const bucket = purpose === 'avatar' ? 'avatars' : 'listing-images';
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
    const filePath = `${userData.user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await sb().storage.from(bucket).upload(filePath, file, {
      contentType: file.type,
      upsert: false,
    });
    if (error) throw error;
    const { data } = sb().storage.from(bucket).getPublicUrl(filePath);
    return data.publicUrl;
  },

  async listListings(filters: ListingFilters = {}) {
    const client = sb();
    let q = client.from('listings').select('*', { count: 'exact' }).in('status', ['active', 'reserved']);

    if (filters.q?.trim()) {
      const term = filters.q.trim().replace(/[%,]/g, '');
      q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%,course.ilike.%${term}%`);
    }
    if (filters.university_id) q = q.eq('university_id', filters.university_id);
    if (filters.category) {
      const { data: cat } = await client.from('categories').select('id').eq('slug', filters.category).maybeSingle();
      if (!cat) return { items: [], total: 0 };
      q = q.eq('category_id', cat.id);
    }
    if (filters.type === 'sale' || filters.type === 'rent') q = q.eq('listing_type', filters.type);
    if (filters.condition) q = q.eq('condition', filters.condition);
    if (filters.min_price) q = q.gte('price_azn', Number(filters.min_price));
    if (filters.max_price) q = q.lte('price_azn', Number(filters.max_price));

    if (filters.sort === 'price_asc') q = q.order('price_azn', { ascending: true }).order('created_at', { ascending: false });
    else if (filters.sort === 'price_desc') q = q.order('price_azn', { ascending: false }).order('created_at', { ascending: false });
    else q = q.order('created_at', { ascending: false });

    const offset = filters.offset ?? 0;
    const limit = filters.limit ?? 12;
    q = q.range(offset, offset + limit - 1);

    const { data, error, count } = await q;
    if (error) throw error;
    const items = await hydrateListings((data ?? []) as Record<string, unknown>[]);
    return { items, total: count ?? items.length };
  },

  async getMyListings() {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await sb()
      .from('listings')
      .select('*')
      .eq('seller_id', userData.user.id)
      .order('created_at', { ascending: false });
    if (error) throw error;
    return hydrateListings((data ?? []) as Record<string, unknown>[]);
  },

  async getListing(id) {
    const { data, error } = await sb().from('listings').select('*').eq('id', id).single();
    if (error || !data) throw new Error('Listing not found');
    const [hydrated] = await hydrateListings([data as Record<string, unknown>]);
    return hydrated;
  },

  async createListing(payload: ListingPayload) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const { data, error } = await sb()
      .from('listings')
      .insert({
        seller_id: userData.user.id,
        university_id: payload.university_id,
        category_id: payload.category_id,
        title: payload.title,
        description: payload.description,
        listing_type: payload.listing_type,
        rent_period: payload.listing_type === 'rent' ? payload.rent_period : null,
        price_azn: payload.price_azn,
        condition: payload.condition,
        course: payload.course || null,
        status: 'active',
        is_demo: false,
      })
      .select('*')
      .single();
    if (error) throw error;

    if (payload.images.length > 0) {
      await sb().from('listing_images').insert(
        payload.images.slice(0, 5).map((url, position) => ({
          listing_id: data.id,
          url,
          position,
        }))
      );
    }
    return this.getListing(data.id);
  },

  async updateListing(id, payload) {
    const updates: Record<string, unknown> = {};
    if (payload.title !== undefined) updates.title = payload.title;
    if (payload.description !== undefined) updates.description = payload.description;
    if (payload.listing_type !== undefined) updates.listing_type = payload.listing_type;
    if (payload.rent_period !== undefined) updates.rent_period = payload.rent_period;
    if (payload.price_azn !== undefined) updates.price_azn = payload.price_azn;
    if (payload.condition !== undefined) updates.condition = payload.condition;
    if (payload.course !== undefined) updates.course = payload.course;
    if (payload.university_id !== undefined) updates.university_id = payload.university_id;
    if (payload.category_id !== undefined) updates.category_id = payload.category_id;
    if (payload.status !== undefined) updates.status = payload.status;

    const { error } = await sb().from('listings').update(updates).eq('id', id);
    if (error) throw error;

    if (Array.isArray(payload.images)) {
      await sb().from('listing_images').delete().eq('listing_id', id);
      if (payload.images.length > 0) {
        await sb().from('listing_images').insert(
          payload.images.slice(0, 5).map((url, position) => ({ listing_id: id, url, position }))
        );
      }
    }
    return this.getListing(id);
  },

  async deleteListing(id) {
    const { error } = await sb().from('listings').delete().eq('id', id);
    if (error) throw error;
  },

  async getFavoriteIds() {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) return [];
    const { data, error } = await sb().from('favorites').select('listing_id').eq('user_id', userData.user.id);
    if (error) throw error;
    return (data ?? []).map((r) => String(r.listing_id));
  },

  async getFavorites() {
    const ids = await this.getFavoriteIds();
    if (ids.length === 0) return [];
    const { data, error } = await sb().from('listings').select('*').in('id', ids);
    if (error) throw error;
    return hydrateListings((data ?? []) as Record<string, unknown>[]);
  },

  async addFavorite(listingId) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const { error } = await sb().from('favorites').upsert({ user_id: userData.user.id, listing_id: listingId });
    if (error) throw error;
  },

  async removeFavorite(listingId) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const { error } = await sb().from('favorites').delete().eq('user_id', userData.user.id).eq('listing_id', listingId);
    if (error) throw error;
  },

  async getConversations() {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) return [];
    const uid = userData.user.id;
    const { data, error } = await sb()
      .from('conversations')
      .select('*')
      .or(`buyer_id.eq.${uid},seller_id.eq.${uid}`)
      .order('created_at', { ascending: false });
    if (error) throw error;
    const convos = data ?? [];
    if (convos.length === 0) return [];

    const listingIds = [...new Set(convos.map((c) => c.listing_id))];
    const otherIds = [...new Set(convos.map((c) => (c.buyer_id === uid ? c.seller_id : c.buyer_id)))];
    const convoIds = convos.map((c) => c.id);

    const [listingsRes, imgsRes, othersRes, msgsRes] = await Promise.all([
      sb().from('listings').select('id, title, price_azn, listing_type, rent_period, status').in('id', listingIds),
      sb().from('listing_images').select('listing_id, url, position').in('listing_id', listingIds).order('position'),
      sb().from('public_profiles').select('*').in('id', otherIds),
      sb().from('messages').select('*').in('conversation_id', convoIds).order('created_at', { ascending: false }),
    ]);

    const listingMap = new Map<string, Record<string, unknown>>();
    for (const l of listingsRes.data ?? []) listingMap.set(l.id, l);
    const imgMap = new Map<string, string>();
    for (const im of imgsRes.data ?? []) {
      if (!imgMap.has(im.listing_id)) imgMap.set(im.listing_id, im.url);
    }
    const otherMap = new Map<string, PublicProfile>();
    for (const o of (othersRes.data ?? []) as PublicProfile[]) otherMap.set(o.id, o);

    const lastMsgMap = new Map<string, Message>();
    const unreadMap = new Map<string, number>();
    for (const m of (msgsRes.data ?? []) as Message[]) {
      if (!lastMsgMap.has(m.conversation_id)) lastMsgMap.set(m.conversation_id, m);
      if (m.sender_id !== uid && !m.read_at) {
        unreadMap.set(m.conversation_id, (unreadMap.get(m.conversation_id) ?? 0) + 1);
      }
    }

    const result: Conversation[] = convos.map((c) => {
      const l = listingMap.get(c.listing_id);
      const otherId = c.buyer_id === uid ? c.seller_id : c.buyer_id;
      return {
        id: c.id,
        listing_id: c.listing_id,
        buyer_id: c.buyer_id,
        seller_id: c.seller_id,
        created_at: c.created_at,
        listing: l
          ? {
              id: String(l.id),
              title: String(l.title),
              price_azn: Number(l.price_azn),
              listing_type: l.listing_type as Listing['listing_type'],
              rent_period: (l.rent_period as Listing['rent_period']) ?? null,
              status: l.status as ListingStatus,
              image_url: imgMap.get(c.listing_id) ?? null,
            }
          : null,
        other_user: otherMap.get(otherId) ?? null,
        last_message: lastMsgMap.get(c.id) ?? null,
        unread_count: unreadMap.get(c.id) ?? 0,
      };
    });

    result.sort((a, b) => {
      const ta = a.last_message?.created_at ?? a.created_at;
      const tb = b.last_message?.created_at ?? b.created_at;
      return tb.localeCompare(ta);
    });
    return result;
  },

  async startConversation(listingId) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const listing = await this.getListing(listingId);
    if (listing.is_demo || !listing.seller_id) throw new Error('Cannot message demo listings');
    const { data: existing } = await sb()
      .from('conversations')
      .select('id')
      .eq('listing_id', listingId)
      .eq('buyer_id', userData.user.id)
      .maybeSingle();
    let convoId = existing?.id;
    if (!convoId) {
      const { data: created, error } = await sb()
        .from('conversations')
        .insert({ listing_id: listingId, buyer_id: userData.user.id, seller_id: listing.seller_id })
        .select('id')
        .single();
      if (error) throw error;
      convoId = created.id;
    }
    const list = await this.getConversations();
    const found = list.find((c) => c.id === convoId);
    if (!found) throw new Error('Conversation not found');
    return found;
  },

  async getMessages(conversationId) {
    const { data, error } = await sb()
      .from('messages')
      .select('*')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });
    if (error) throw error;
    return (data ?? []) as Message[];
  },

  async sendMessage(conversationId, body) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const { data, error } = await sb()
      .from('messages')
      .insert({ conversation_id: conversationId, sender_id: userData.user.id, body })
      .select('*')
      .single();
    if (error) throw error;
    return data as Message;
  },

  async markConversationRead(conversationId) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) return 0;
    await sb()
      .from('messages')
      .update({ read_at: new Date().toISOString() })
      .eq('conversation_id', conversationId)
      .neq('sender_id', userData.user.id)
      .is('read_at', null);
    return countUnread(userData.user.id);
  },

  subscribeMessages(onMessage) {
    const channel = sb()
      .channel('unimarket-messages')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          if (payload.new) onMessage(payload.new as Message);
        }
      )
      .subscribe();
    return () => {
      void sb().removeChannel(channel);
    };
  },

  async submitReport(data) {
    const { data: userData } = await sb().auth.getUser();
    if (!userData.user) throw new Error('Unauthorized');
    const { error } = await sb().from('reports').insert({
      listing_id: data.listing_id,
      reporter_id: userData.user.id,
      reason: data.reason,
      details: data.details || null,
    });
    if (error) throw error;
  },

  async adminGetVerifications() {
    const { data, error } = await sb()
      .from('verification_requests')
      .select('*, profiles:user_id(first_name), universities:university_id(name, short_name)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r: Record<string, unknown>) => ({
      ...(r as unknown as VerificationRequest),
      first_name: (r.profiles as { first_name?: string } | null)?.first_name,
      uni_name: (r.universities as { name?: string } | null)?.name,
      uni_short: (r.universities as { short_name?: string } | null)?.short_name,
    }));
  },

  async adminReviewVerification(id, decision) {
    const { error } = await sb().rpc('admin_review_verification', { p_request_id: id, p_decision: decision });
    if (error) throw error;
  },

  async adminGetReports() {
    const { data, error } = await sb()
      .from('reports')
      .select('*, listings:listing_id(title, status), profiles:reporter_id(first_name)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r: Record<string, unknown>) => ({
      ...(r as unknown as Report),
      listing_title: (r.listings as { title?: string } | null)?.title,
      listing_status: (r.listings as { status?: ListingStatus } | null)?.status,
      reporter_name: (r.profiles as { first_name?: string } | null)?.first_name,
    }));
  },

  async adminUpdateReport(id, status) {
    const { error } = await sb().from('reports').update({ status }).eq('id', id);
    if (error) throw error;
  },

  async adminGetListings() {
    const { data, error } = await sb().from('listings').select('*').order('created_at', { ascending: false });
    if (error) throw error;
    return hydrateListings((data ?? []) as Record<string, unknown>[]);
  },

  async adminSetListingStatus(id, status) {
    const { error } = await sb().from('listings').update({ status }).eq('id', id);
    if (error) throw error;
  },

  async adminDeleteListing(id) {
    const { error } = await sb().from('listings').delete().eq('id', id);
    if (error) throw error;
  },

  async adminDeleteDemoListings() {
    const { data, error } = await sb().rpc('admin_delete_demo_listings');
    if (error) throw error;
    return Number(data ?? 0);
  },

  async adminSaveUniversity(data) {
    const payload = {
      name: data.name,
      short_name: data.short_name,
      city: data.city,
      email_domains: data.email_domains,
      is_active: data.is_active,
    };
    const q = data.id
      ? sb().from('universities').update(payload).eq('id', data.id).select('*').single()
      : sb().from('universities').insert(payload).select('*').single();
    const { data: saved, error } = await q;
    if (error) throw error;
    return saved as University;
  },

  async adminSaveCategory(data) {
    const payload = { name_az: data.name_az, name_en: data.name_en, slug: data.slug, icon: data.icon };
    const q = data.id
      ? sb().from('categories').update(payload).eq('id', data.id).select('*').single()
      : sb().from('categories').insert(payload).select('*').single();
    const { data: saved, error } = await q;
    if (error) throw error;
    return saved as Category;
  },

  async adminGetUsers() {
    const { data, error } = await sb()
      .from('profiles')
      .select('id, first_name, university_id, verification_status, role, created_at, universities:university_id(short_name)')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r: Record<string, unknown>) => ({
      id: String(r.id),
      first_name: String(r.first_name),
      university_id: r.university_id ? String(r.university_id) : null,
      verification_status: r.verification_status as VerificationStatus,
      role: r.role as AdminUserSummary['role'],
      created_at: String(r.created_at),
      uni_short: (r.universities as { short_name?: string } | null)?.short_name ?? null,
    }));
  },

  async adminGetDomains() {
    const { data, error } = await sb()
      .from('university_domains')
      .select('*, universities:university_id(name, short_name), creator:created_by(first_name), updater:updated_by(first_name)')
      .order('domain', { ascending: true });
    if (error) throw error;
    return (data ?? []).map((r: Record<string, unknown>) => ({
      ...(r as unknown as UniversityDomain),
      uni_name: (r.universities as { name?: string } | null)?.name,
      uni_short: (r.universities as { short_name?: string } | null)?.short_name,
      created_by_name: (r.creator as { first_name?: string } | null)?.first_name ?? null,
      updated_by_name: (r.updater as { first_name?: string } | null)?.first_name ?? null,
    }));
  },

  async adminCreateDomain(data) {
    const { data: userData } = await sb().auth.getUser();
    const { data: saved, error } = await sb()
      .from('university_domains')
      .insert({
        university_id: data.university_id,
        domain: data.domain.trim().toLowerCase().replace(/^@+/, ''),
        is_active: true,
        created_by: userData.user?.id ?? null,
        updated_by: userData.user?.id ?? null,
      })
      .select('*')
      .single();
    if (error) throw error;
    return saved as UniversityDomain;
  },

  async adminUpdateDomain(id, data) {
    const { data: userData } = await sb().auth.getUser();
    const patch: Record<string, unknown> = {
      updated_by: userData.user?.id ?? null,
      updated_at: new Date().toISOString(),
    };
    if (data.university_id !== undefined) patch.university_id = data.university_id;
    if (data.domain !== undefined) patch.domain = data.domain.trim().toLowerCase().replace(/^@+/, '');
    if (data.is_active !== undefined) patch.is_active = data.is_active;
    const { data: saved, error } = await sb()
      .from('university_domains')
      .update(patch)
      .eq('id', id)
      .select('*')
      .single();
    if (error) throw error;
    return saved as UniversityDomain;
  },

  async adminDeleteDomain(id) {
    const { error } = await sb().from('university_domains').delete().eq('id', id);
    if (error) throw error;
  },

  async adminGetDomainAuditLogs() {
    const { data, error } = await sb()
      .from('university_domain_audit_logs')
      .select('*, universities:university_id(short_name), actor:actor_id(first_name)')
      .order('created_at', { ascending: false })
      .limit(100);
    if (error) throw error;
    return (data ?? []).map((r: Record<string, unknown>) => ({
      ...(r as unknown as DomainAuditLog),
      uni_short: (r.universities as { short_name?: string } | null)?.short_name,
      actor_name: (r.actor as { first_name?: string } | null)?.first_name ?? null,
    }));
  },
};
