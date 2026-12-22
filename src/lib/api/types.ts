export type VerificationStatus = 'none' | 'pending' | 'verified' | 'rejected';
export type UserRole = 'user' | 'admin';
export type ListingType = 'sale' | 'rent';
export type RentPeriod = 'month' | 'term';
export type ListingCondition = 'new' | 'like_new' | 'good' | 'used';
export type ListingStatus = 'active' | 'reserved' | 'closed' | 'hidden';
export type SortOption = 'newest' | 'price_asc' | 'price_desc';

export interface University {
  id: string;
  name: string;
  short_name: string;
  city: string;
  email_domains: string[];
  is_active: boolean;
}

export interface Category {
  id: string;
  name_az: string;
  name_en: string;
  slug: string;
  icon: string;
}

export interface PublicProfile {
  id: string;
  first_name: string;
  avatar_url: string | null;
  university_id: string | null;
  is_verified: boolean;
}

export interface Profile {
  id: string;
  first_name: string;
  avatar_url: string | null;
  university_id: string | null;
  verification_status: VerificationStatus;
  role: UserRole;
  created_at: string;
  university?: University | null;
  email?: string;
}

export interface ListingImage {
  id: string;
  listing_id: string;
  url: string;
  position: number;
}

export interface Listing {
  id: string;
  seller_id: string | null;
  university_id: string;
  category_id: string;
  title: string;
  description: string;
  listing_type: ListingType;
  price_azn: number;
  rent_period: RentPeriod | null;
  condition: ListingCondition;
  course: string | null;
  status: ListingStatus;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  images: ListingImage[];
  university: University | null;
  category: Category | null;
  seller: PublicProfile | null;
}

export interface ListingFilters {
  q?: string;
  university_id?: string;
  category?: string;
  type?: '' | ListingType;
  condition?: '' | ListingCondition;
  min_price?: string;
  max_price?: string;
  sort?: SortOption;
  offset?: number;
  limit?: number;
}

export interface ListingPayload {
  title: string;
  description: string;
  listing_type: ListingType;
  rent_period: RentPeriod | null;
  price_azn: number;
  condition: ListingCondition;
  course: string | null;
  university_id: string;
  category_id: string;
  images: string[];
  status?: ListingStatus;
}

export interface Message {
  id: string;
  conversation_id: string;
  sender_id: string;
  body: string;
  created_at: string;
  read_at: string | null;
}

export interface Conversation {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
  listing: {
    id: string;
    title: string;
    price_azn: number;
    listing_type: ListingType;
    rent_period: RentPeriod | null;
    status: ListingStatus;
    image_url: string | null;
  } | null;
  other_user: PublicProfile | null;
  last_message: Message | null;
  unread_count: number;
}

export interface DomainCheckResult {
  email: string;
  domain: string;
  email_confirmed: boolean;
  is_generic: boolean;
  matched_university: University | null;
}

export interface RegistrationEmailCheckResult {
  allowed: boolean;
  reason: 'ok' | 'malformed_email' | 'generic_provider' | 'unapproved_domain';
  matched_university: Pick<University, 'id' | 'name' | 'short_name'> | null;
}

export interface UniversityDomain {
  id: string;
  university_id: string;
  domain: string;
  is_active: boolean;
  created_by: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  uni_name?: string;
  uni_short?: string;
  created_by_name?: string | null;
  updated_by_name?: string | null;
}

export interface DomainAuditLog {
  id: string;
  domain_id: string | null;
  university_id: string;
  domain: string;
  action: 'created' | 'updated' | 'activated' | 'deactivated' | 'deleted';
  actor_id: string | null;
  details: string | null;
  created_at: string;
  uni_short?: string;
  actor_name?: string | null;
}

export interface AdminUserSummary {
  id: string;
  first_name: string;
  university_id: string | null;
  verification_status: VerificationStatus;
  role: UserRole;
  created_at: string;
  uni_short?: string | null;
  listing_count?: number;
}

export interface VerificationRequest {
  id: string;
  user_id: string;
  university_id: string;
  method: 'email' | 'manual';
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  reviewed_by: string | null;
  created_at: string;
  first_name?: string;
  email?: string;
  uni_name?: string;
  uni_short?: string;
}

export interface Report {
  id: string;
  listing_id: string;
  reporter_id: string;
  reason: string;
  details: string | null;
  status: 'open' | 'reviewed' | 'dismissed';
  created_at: string;
  listing_title?: string;
  listing_status?: ListingStatus;
  reporter_name?: string;
}

export interface AuthSession {
  user: {
    id: string;
    email: string;
    email_confirmed: boolean;
  };
  profile: Profile;
  unread_count: number;
}

export interface SignupResult {
  session: AuthSession | null;
  confirmationRequired: boolean;
  devConfirmationToken?: string;
}

export interface UniMarketApi {
  readonly mode: 'supabase' | 'local';

  // Public lookups
  getUniversities(includeInactive?: boolean): Promise<University[]>;
  getCategories(): Promise<Category[]>;

  // Auth
  getSession(): Promise<AuthSession | null>;
  checkRegistrationEmail(email: string): Promise<RegistrationEmailCheckResult>;
  signup(params: {
    email: string;
    password: string;
    first_name: string;
    university_id: string | null;
  }): Promise<SignupResult>;
  confirmEmail(token: string): Promise<void>;
  login(email: string, password: string): Promise<AuthSession>;
  logout(): Promise<void>;
  requestPasswordReset(email: string): Promise<{ devResetToken?: string }>;
  confirmPasswordReset(token: string, newPassword: string): Promise<void>;

  // Profile & Verification
  updateProfile(data: { first_name?: string; avatar_url?: string | null; university_id?: string | null }): Promise<Profile>;
  deleteAccount(): Promise<void>;
  submitVerification(data: { university_id: string; faculty: string; note: string }): Promise<{ status: VerificationStatus; method: 'email' | 'manual' }>;
  checkEmailDomain(): Promise<DomainCheckResult>;
  getLatestVerification(): Promise<VerificationRequest | null>;

  // Uploads
  uploadImage(file: File, purpose: 'listing' | 'avatar'): Promise<string>;

  // Listings
  listListings(filters?: ListingFilters): Promise<{ items: Listing[]; total: number }>;
  getMyListings(): Promise<Listing[]>;
  getListing(id: string): Promise<Listing>;
  createListing(payload: ListingPayload): Promise<Listing>;
  updateListing(id: string, payload: Partial<ListingPayload>): Promise<Listing>;
  deleteListing(id: string): Promise<void>;

  // Favorites
  getFavoriteIds(): Promise<string[]>;
  getFavorites(): Promise<Listing[]>;
  addFavorite(listingId: string): Promise<void>;
  removeFavorite(listingId: string): Promise<void>;

  // Messaging & Realtime
  getConversations(): Promise<Conversation[]>;
  startConversation(listingId: string): Promise<Conversation>;
  getMessages(conversationId: string): Promise<Message[]>;
  sendMessage(conversationId: string, body: string): Promise<Message>;
  markConversationRead(conversationId: string): Promise<number>;
  subscribeMessages(onMessage: (msg: Message) => void): () => void;

  // Reports
  submitReport(data: { listing_id: string; reason: string; details?: string }): Promise<void>;

  // Admin
  adminGetVerifications(): Promise<VerificationRequest[]>;
  adminReviewVerification(id: string, decision: 'approved' | 'rejected'): Promise<void>;
  adminGetReports(): Promise<Report[]>;
  adminUpdateReport(id: string, status: 'open' | 'reviewed' | 'dismissed'): Promise<void>;
  adminGetListings(): Promise<Listing[]>;
  adminSetListingStatus(id: string, status: ListingStatus): Promise<void>;
  adminDeleteListing(id: string): Promise<void>;
  adminDeleteDemoListings(): Promise<number>;
  adminSaveUniversity(data: Omit<University, 'id'> & { id?: string }): Promise<University>;
  adminSaveCategory(data: Omit<Category, 'id'> & { id?: string }): Promise<Category>;
  adminGetUsers(): Promise<AdminUserSummary[]>;
  adminGetDomains(): Promise<UniversityDomain[]>;
  adminCreateDomain(data: { university_id: string; domain: string }): Promise<UniversityDomain>;
  adminUpdateDomain(id: string, data: { university_id?: string; domain?: string; is_active?: boolean }): Promise<UniversityDomain>;
  adminDeleteDomain(id: string): Promise<void>;
  adminGetDomainAuditLogs(): Promise<DomainAuditLog[]>;
}
