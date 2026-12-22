import { APP_CONFIG } from '../../config/app';
import {
  isGenericEmailDomain,
  isValidDomainFormat,
  normalizeDomain,
  UNIVERSITY_EMAIL_REQUIRED_CODE,
  validateRegistrationEmail,
} from '../domainValidation';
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
  University,
  UniversityDomain,
  VerificationRequest,
  VerificationStatus,
} from './types';

// Browser-local interactive demo store used ONLY when no backend API is connected
// (e.g., static Vercel preview before Supabase is configured). Never runs when Supabase
// is configured or when server/local-backend.mjs responds with JSON.

const STORE_KEY = 'unimarket_static_demo_v1';
const DEMO_TOKEN_PREFIX = 'static_demo:';

const BASE_UNIVERSITIES: University[] = [
  // Core & Baku public universities (44 official edu.gov.az institutions, empty email_domains)
  { id: 'uni-bdu', name: 'Bakı Dövlət Universiteti', short_name: 'BDU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-adnsu', name: 'Azərbaycan Dövlət Neft və Sənaye Universiteti', short_name: 'ADNSU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-unec', name: 'Azərbaycan Dövlət İqtisad Universiteti', short_name: 'UNEC', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aztu', name: 'Azərbaycan Texniki Universiteti', short_name: 'AzTU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-azmiu', name: 'Azərbaycan Memarlıq və İnşaat Universiteti', short_name: 'AzMİU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-atu', name: 'Azərbaycan Tibb Universiteti', short_name: 'ATU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-ufaz', name: 'Azərbaycan-Fransız Universiteti', short_name: 'UFAZ', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-bmu', name: 'Bakı Mühəndislik Universiteti', short_name: 'BMU', city: 'Xırdalan', email_domains: [], is_active: true },
  { id: 'uni-maa', name: 'Milli Aviasiya Akademiyası', short_name: 'MAA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-au', name: 'Azərbaycan Universiteti', short_name: 'AU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-ada', name: 'ADA Universiteti', short_name: 'ADA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-banm', name: 'Bakı Ali Neft Məktəbi', short_name: 'BANM', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-adpu', name: 'Azərbaycan Dövlət Pedaqoji Universiteti', short_name: 'ADPU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-adu', name: 'Azərbaycan Dillər Universiteti', short_name: 'ADU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-bsu', name: 'Bakı Slavyan Universiteti', short_name: 'BSU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-admiu', name: 'Azərbaycan Dövlət Mədəniyyət və İncəsənət Universiteti', short_name: 'ADMİU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-adra', name: 'Azərbaycan Dövlət Rəssamlıq Akademiyası', short_name: 'ADRA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-bma', name: 'Üzeyir Hacıbəyli adına Bakı Musiqi Akademiyası', short_name: 'BMA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-amk', name: 'Azərbaycan Milli Konservatoriyası', short_name: 'AMK', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-bxa', name: 'Bakı Xoreoqrafiya Akademiyası', short_name: 'BXA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-dia', name: 'Azərbaycan Respublikasının Prezidenti yanında Dövlət İdarəçilik Akademiyası', short_name: 'DİA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-adda', name: 'Azərbaycan Dövlət Dəniz Akademiyası', short_name: 'ADDA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-atmu', name: 'Azərbaycan Turizm və Menecment Universiteti', short_name: 'ATMU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aia', name: 'Azərbaycan İdman Akademiyası', short_name: 'AİA', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aii', name: 'Azərbaycan İlahiyyat İnstitutu', short_name: 'Aİİ', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-tau', name: 'Türkiyə-Azərbaycan Universiteti', short_name: 'TAU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-qu', name: 'Qarabağ Universiteti', short_name: 'QU', city: 'Xankəndi', email_domains: [], is_active: true },
  { id: 'uni-sdu', name: 'Sumqayıt Dövlət Universiteti', short_name: 'SDU', city: 'Sumqayıt', email_domains: [], is_active: true },
  { id: 'uni-gdu', name: 'Gəncə Dövlət Universiteti', short_name: 'GDU', city: 'Gəncə', email_domains: [], is_active: true },
  { id: 'uni-adau', name: 'Azərbaycan Dövlət Aqrar Universiteti', short_name: 'ADAU', city: 'Gəncə', email_domains: [], is_active: true },
  { id: 'uni-uteca', name: 'Azərbaycan Texnologiya Universiteti', short_name: 'UTECA', city: 'Gəncə', email_domains: [], is_active: true },
  { id: 'uni-mdu', name: 'Mingəçevir Dövlət Universiteti', short_name: 'MDU', city: 'Mingəçevir', email_domains: [], is_active: true },
  { id: 'uni-ldu', name: 'Lənkəran Dövlət Universiteti', short_name: 'LDU', city: 'Lənkəran', email_domains: [], is_active: true },
  { id: 'uni-ndu', name: 'Naxçıvan Dövlət Universiteti', short_name: 'NDU', city: 'Naxçıvan', email_domains: [], is_active: true },
  { id: 'uni-nmi', name: 'Naxçıvan Müəllimlər İnstitutu', short_name: 'NMİ', city: 'Naxçıvan', email_domains: [], is_active: true },
  { id: 'uni-mdu-baku', name: 'M.V.Lomonosov adına Moskva Dövlət Universitetinin Bakı filialı', short_name: 'MDU-Bakı', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-secenov-baku', name: 'İ.M.Seçenov adına Birinci Moskva Dövlət Tibb Universitetinin Bakı filialı', short_name: 'Seçenov-Bakı', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-xu', name: 'Xəzər Universiteti', short_name: 'XU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-qku', name: 'Qərbi Kaspi Universiteti', short_name: 'QKU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-oyu', name: 'Odlar Yurdu Universiteti', short_name: 'OYU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-baau', name: 'Bakı Avrasiya Universiteti', short_name: 'BAAU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aku', name: 'Azərbaycan Kooperasiya Universiteti', short_name: 'AKU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-bbu', name: 'Bakı Biznes Universiteti', short_name: 'BBU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aesma', name: 'Azərbaycan Əmək və Sosial Münasibətlər Akademiyası', short_name: 'AƏSMA', city: 'Bakı', email_domains: [], is_active: true },
];

const BASE_CATEGORIES: Category[] = [
  { id: 'cat-books', name_az: 'Kitablar', name_en: 'Books', slug: 'books', icon: 'book-open' },
  { id: 'cat-tech', name_az: 'Texnika', name_en: 'Tech', slug: 'tech', icon: 'laptop' },
  { id: 'cat-notes', name_az: 'Konspektlər', name_en: 'Notes', slug: 'notes', icon: 'file-text' },
  { id: 'cat-other', name_az: 'Digər', name_en: 'Other', slug: 'other', icon: 'package' },
];

const BASE_TIME = Date.parse('2026-12-22T16:00:00Z');
const hourMs = 60 * 60 * 1000;

interface DemoUserRecord {
  id: string;
  email: string;
  password: string;
  email_confirmed: boolean;
  first_name: string;
  avatar_url: string | null;
  university_id: string | null;
  verification_status: VerificationStatus;
  role: 'user' | 'admin';
  created_at: string;
}

interface DemoStoredListing {
  id: string;
  seller_id: string | null;
  university_id: string;
  category_id: string;
  title: string;
  description: string;
  listing_type: 'sale' | 'rent';
  price_azn: number;
  rent_period: 'month' | 'term' | null;
  condition: 'new' | 'like_new' | 'good' | 'used';
  course: string | null;
  status: ListingStatus;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  images: string[];
}

interface DemoConversationRecord {
  id: string;
  listing_id: string;
  buyer_id: string;
  seller_id: string;
  created_at: string;
}

interface DemoStoreState {
  universities: University[];
  categories: Category[];
  users: DemoUserRecord[];
  listings: DemoStoredListing[];
  favorites: Record<string, string[]>;
  conversations: DemoConversationRecord[];
  messages: Message[];
  verifications: VerificationRequest[];
  reports: Report[];
  domains: UniversityDomain[];
  auditLogs: DomainAuditLog[];
  currentUserId: string | null;
}

function makeSeedListing(params: {
  id: string;
  uniId: string;
  catId: string;
  title: string;
  description: string;
  listing_type: 'sale' | 'rent';
  price_azn: number;
  rent_period: 'month' | 'term' | null;
  condition: 'new' | 'like_new' | 'good' | 'used';
  course: string | null;
  image: string;
  hoursAgo: number;
}): DemoStoredListing {
  const ts = new Date(BASE_TIME - params.hoursAgo * hourMs).toISOString();
  return {
    id: params.id,
    seller_id: null,
    university_id: params.uniId,
    category_id: params.catId,
    title: params.title,
    description: params.description,
    listing_type: params.listing_type,
    price_azn: params.price_azn,
    rent_period: params.rent_period,
    condition: params.condition,
    course: params.course,
    status: 'active',
    is_demo: true,
    created_at: ts,
    updated_at: ts,
    images: [params.image],
  };
}

function createInitialState(): DemoStoreState {
  const ts = new Date(BASE_TIME).toISOString();
  return {
    universities: BASE_UNIVERSITIES.map((u) => ({ ...u, email_domains: [...u.email_domains] })),
    categories: BASE_CATEGORIES.map((c) => ({ ...c })),
    users: [
      {
        id: 'demo-admin',
        email: 'admin@unimarket.local',
        password: 'Admin123!',
        email_confirmed: true,
        first_name: 'Admin',
        avatar_url: null,
        university_id: 'uni-adnsu',
        verification_status: 'verified',
        role: 'admin',
        created_at: ts,
      },
      {
        id: 'demo-student',
        email: 'student@unimarket.local',
        password: 'Student123!',
        email_confirmed: true,
        first_name: 'Aysel',
        avatar_url: null,
        university_id: 'uni-bdu',
        verification_status: 'verified',
        role: 'user',
        created_at: ts,
      },
    ],
    listings: [
      makeSeedListing({ id: 'demo-1', uniId: 'uni-bdu', catId: 'cat-books', title: 'Ümumi biologiya dərsliyi', description: 'I kurs üçün ümumi biologiya dərsliyi. Səhifələr təmizdir, vacib yerlərdə azca qələm qeydi var. Kampusda görüşüb təhvil verə bilərik.', listing_type: 'sale', price_azn: 15, rent_period: null, condition: 'good', course: 'Biologiya I', image: '/demo/biology-book.svg', hoursAgo: 1 }),
      makeSeedListing({ id: 'demo-2', uniId: 'uni-ufaz', catId: 'cat-books', title: 'Ali riyaziyyat (Calculus) dərsliyi', description: 'Bir semestr və ya aylıq icarəyə verilir. Bütün misal və həll bölmələri yerindədir. İmtahan sessiyası üçün ideal vəziyyətdədir.', listing_type: 'rent', price_azn: 4, rent_period: 'month', condition: 'like_new', course: 'Calculus I–II', image: '/demo/calculus-book.svg', hoursAgo: 3 }),
      makeSeedListing({ id: 'demo-3', uniId: 'uni-adnsu', catId: 'cat-tech', title: 'Elmi kalkulyator', description: 'Mühəndislik və riyaziyyat imtahanları üçün funksional elmi kalkulyator. Qapağı və batareyası saz vəziyyətdədir.', listing_type: 'sale', price_azn: 20, rent_period: null, condition: 'like_new', course: 'Ali riyaziyyat / Fizika', image: '/demo/calculator.svg', hoursAgo: 6 }),
      makeSeedListing({ id: 'demo-4', uniId: 'uni-aztu', catId: 'cat-notes', title: 'Ümumi fizika mühazirə konspektləri', description: 'Mexanika, termodinamika və elektromaqnetizm mövzularını əhatə edən səliqəli əlyazma və çap olunmuş konspekt paketi.', listing_type: 'sale', price_azn: 5, rent_period: null, condition: 'good', course: 'Fizika I', image: '/demo/physics-notes.svg', hoursAgo: 10 }),
      makeSeedListing({ id: 'demo-5', uniId: 'uni-ufaz', catId: 'cat-books', title: 'Üzvi kimya dərsliyi', description: 'Semestr boyu icarəyə verilir. Reaksiya mexanizmləri və laboratoriya nümunələri ilə zəngin dərslik.', listing_type: 'rent', price_azn: 12, rent_period: 'term', condition: 'good', course: 'Üzvi kimya', image: '/demo/chemistry-book.svg', hoursAgo: 14 }),
      makeSeedListing({ id: 'demo-6', uniId: 'uni-unec', catId: 'cat-books', title: 'Mikroiqtisadiyyat əsasları', description: 'UNEC tələbələri üçün birinci semestr dərsliyi. Cırılmış və ya yazılmış səhifə yoxdur.', listing_type: 'sale', price_azn: 18, rent_period: null, condition: 'like_new', course: 'Mikroiqtisadiyyat', image: '/demo/economics-book.svg', hoursAgo: 24 }),
      makeSeedListing({ id: 'demo-7', uniId: 'uni-bmu', catId: 'cat-tech', title: 'Mikrokontroller tədris dəsti', description: 'Breadboard, rezistorlar, sensorlar və USB kabeli daxil olmaqla laboratoriya işləri üçün tam dəst.', listing_type: 'rent', price_azn: 8, rent_period: 'month', condition: 'good', course: 'Elektronika / IoT', image: '/demo/arduino-kit.svg', hoursAgo: 30 }),
      makeSeedListing({ id: 'demo-8', uniId: 'uni-au', catId: 'cat-tech', title: 'Qatlanan noutbuk altlığı', description: 'Yüngül alüminium konstruksiya, çantada asan daşınır. 6 səviyyəli hündürlük tənzimlənməsi var.', listing_type: 'sale', price_azn: 25, rent_period: null, condition: 'new', course: null, image: '/demo/laptop-stand.svg', hoursAgo: 48 }),
      makeSeedListing({ id: 'demo-9', uniId: 'uni-adnsu', catId: 'cat-notes', title: 'Alqoritmlər və verilənlər strukturu konspekti', description: 'Ağaclar, qraflar, sıralama alqoritmləri və mürəkkəblik analizi üzrə qısa və aydın imtahan qeydləri.', listing_type: 'sale', price_azn: 6, rent_period: null, condition: 'like_new', course: 'Alqoritmlər', image: '/demo/coding-notes.svg', hoursAgo: 60 }),
      makeSeedListing({ id: 'demo-10', uniId: 'uni-unec', catId: 'cat-notes', title: 'Makroiqtisadiyyat imtahan qeydləri', description: 'Bütün əsas qrafiklər, düsturlar və kollokvium suallarının xülasəsi. Çap olunmuş A4 vərəqlərdədir.', listing_type: 'sale', price_azn: 4, rent_period: null, condition: 'used', course: 'Makroiqtisadiyyat', image: '/demo/econ-notes.svg', hoursAgo: 72 }),
      makeSeedListing({ id: 'demo-11', uniId: 'uni-azmiu', catId: 'cat-other', title: 'Memarlıq çertyoj dəsti', description: 'Xətkeşlər, günyələr, pərgar və çertyoj borusu daxil olmaqla layihə dərsləri üçün dəst.', listing_type: 'rent', price_azn: 10, rent_period: 'month', condition: 'good', course: 'Mühəndis qrafikası', image: '/demo/drafting-kit.svg', hoursAgo: 96 }),
      makeSeedListing({ id: 'demo-12', uniId: 'uni-maa', catId: 'cat-other', title: '15.6" noutbuk üçün tələbə bel çantası', description: 'Suya davamlı parça, yumşaq noutbuk bölməsi və yan cib. Az işlənib, zəncirbəndləri tam işləyir.', listing_type: 'sale', price_azn: 22, rent_period: null, condition: 'like_new', course: null, image: '/demo/backpack.svg', hoursAgo: 120 }),
    ],
    favorites: {},
    conversations: [],
    messages: [],
    verifications: [],
    reports: [],
    domains: [],
    auditLogs: [],
    currentUserId: null,
  };
}

let memoryState: DemoStoreState | null = null;

function readState(): DemoStoreState {
  if (memoryState) return memoryState;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStoreState;
      // Ensure newly added universities / seed student exist in previously stored preview states
      const existingUniIds = new Set(parsed.universities.map((u) => u.short_name));
      for (const u of BASE_UNIVERSITIES) {
        if (!existingUniIds.has(u.short_name)) parsed.universities.push({ ...u, email_domains: [] });
      }
      if (!parsed.users.some((u) => u.email === 'student@unimarket.local')) {
        parsed.users.push(createInitialState().users[1]);
      }
      memoryState = parsed;
      return memoryState;
    }
  } catch {
    // ignore storage read errors
  }
  memoryState = createInitialState();
  saveState(memoryState);
  return memoryState;
}

function saveState(state: DemoStoreState) {
  memoryState = state;
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota/private-mode storage errors
  }
}

function demoId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function makeDemoErr(message: string, status = 400, code?: string) {
  const err = new Error(message) as Error & { status?: number; code?: string };
  err.status = status;
  if (code) err.code = code;
  return err;
}

function hydrateListing(state: DemoStoreState, row: DemoStoredListing): Listing {
  const university = state.universities.find((u) => u.id === row.university_id) ?? null;
  const category = state.categories.find((c) => c.id === row.category_id) ?? null;
  const sellerRow = row.seller_id ? state.users.find((u) => u.id === row.seller_id) ?? null : null;
  return {
    id: row.id,
    seller_id: row.seller_id,
    university_id: row.university_id,
    category_id: row.category_id,
    title: row.title,
    description: row.description,
    listing_type: row.listing_type,
    price_azn: row.price_azn,
    rent_period: row.rent_period,
    condition: row.condition,
    course: row.course,
    status: row.status,
    is_demo: row.is_demo,
    created_at: row.created_at,
    updated_at: row.updated_at,
    images: row.images.map((url, idx) => ({
      id: `${row.id}-img-${idx}`,
      listing_id: row.id,
      url,
      position: idx,
    })),
    university,
    category,
    seller: sellerRow
      ? {
          id: sellerRow.id,
          first_name: sellerRow.first_name,
          avatar_url: sellerRow.avatar_url,
          university_id: sellerRow.university_id,
          is_verified: sellerRow.verification_status === 'verified',
        }
      : null,
  };
}

function toProfile(state: DemoStoreState, u: DemoUserRecord): Profile {
  return {
    id: u.id,
    first_name: u.first_name,
    avatar_url: u.avatar_url,
    university_id: u.university_id,
    verification_status: u.verification_status,
    role: u.role,
    created_at: u.created_at,
    university: u.university_id
      ? state.universities.find((x) => x.id === u.university_id) ?? null
      : null,
    email: u.email,
  };
}

function getCurrentUser(state: DemoStoreState): DemoUserRecord | null {
  if (!state.currentUserId) return null;
  return state.users.find((u) => u.id === state.currentUserId) ?? null;
}

function requireUser(state: DemoStoreState): DemoUserRecord {
  const user = getCurrentUser(state);
  if (!user) throw makeDemoErr('Authentication required', 401);
  return user;
}

function requireAdmin(state: DemoStoreState): DemoUserRecord {
  const user = requireUser(state);
  if (user.role !== 'admin') throw makeDemoErr('Admin access required', 403);
  return user;
}

function unreadCountFor(state: DemoStoreState, userId: string): number {
  const convoIds = new Set(
    state.conversations
      .filter((c) => c.buyer_id === userId || c.seller_id === userId)
      .map((c) => c.id)
  );
  return state.messages.filter(
    (m) => convoIds.has(m.conversation_id) && m.sender_id !== userId && !m.read_at
  ).length;
}

function buildSession(state: DemoStoreState, user: DemoUserRecord): AuthSession {
  return {
    user: { id: user.id, email: user.email, email_confirmed: user.email_confirmed },
    profile: toProfile(state, user),
    unread_count: unreadCountFor(state, user.id),
  };
}

function syncUniDomains(state: DemoStoreState, universityId: string) {
  const uni = state.universities.find((u) => u.id === universityId);
  if (!uni) return;
  uni.email_domains = state.domains
    .filter((d) => d.university_id === universityId && d.is_active)
    .map((d) => d.domain)
    .sort();
}

function checkDomainAgainstStore(
  state: DemoStoreState,
  rawEmail: string
): RegistrationEmailCheckResult {
  const basic = validateRegistrationEmail(rawEmail);
  if (!basic.valid || !basic.domain) {
    return {
      allowed: false,
      reason: basic.reason === 'malformed_email' ? 'malformed_email' : 'generic_provider',
      matched_university: null,
    };
  }
  const match = state.domains.find((d) => d.domain === basic.domain && d.is_active);
  if (!match) {
    return { allowed: false, reason: 'unapproved_domain', matched_university: null };
  }
  const uni = state.universities.find((u) => u.id === match.university_id && u.is_active);
  if (!uni) {
    return { allowed: false, reason: 'unapproved_domain', matched_university: null };
  }
  return {
    allowed: true,
    reason: 'ok',
    matched_university: { id: uni.id, name: uni.name, short_name: uni.short_name },
  };
}

export function isStaticDemoToken(token: string | null): boolean {
  return Boolean(token && token.startsWith(DEMO_TOKEN_PREFIX));
}

export function getStaticDemoUniversities(includeInactive = false): University[] {
  const state = readState();
  return state.universities
    .filter((u) => includeInactive || u.is_active)
    .map((u) => ({ ...u, email_domains: [...u.email_domains] }));
}

export function getStaticDemoCategories(): Category[] {
  const state = readState();
  return state.categories.map((c) => ({ ...c }));
}

export function listStaticDemoListings(filters: ListingFilters = {}): {
  items: Listing[];
  total: number;
} {
  const state = readState();
  let result = state.listings
    .filter((l) => l.status === 'active' || l.status === 'reserved')
    .map((l) => hydrateListing(state, l));

  if (filters.q && filters.q.trim()) {
    const q = filters.q.trim().toLowerCase();
    result = result.filter(
      (l) =>
        l.title.toLowerCase().includes(q) ||
        l.description.toLowerCase().includes(q) ||
        (l.course && l.course.toLowerCase().includes(q)) ||
        (l.university && l.university.short_name.toLowerCase().includes(q))
    );
  }
  if (filters.university_id) {
    result = result.filter((l) => l.university_id === filters.university_id);
  }
  if (filters.category) {
    result = result.filter(
      (l) => l.category?.slug === filters.category || l.category_id === filters.category
    );
  }
  if (filters.type) {
    result = result.filter((l) => l.listing_type === filters.type);
  }
  if (filters.condition) {
    result = result.filter((l) => l.condition === filters.condition);
  }
  if (filters.min_price !== undefined && filters.min_price !== '') {
    const min = Number(filters.min_price);
    if (Number.isFinite(min)) result = result.filter((l) => l.price_azn >= min);
  }
  if (filters.max_price !== undefined && filters.max_price !== '') {
    const max = Number(filters.max_price);
    if (Number.isFinite(max)) result = result.filter((l) => l.price_azn <= max);
  }

  switch (filters.sort) {
    case 'price_asc':
      result.sort((a, b) => a.price_azn - b.price_azn);
      break;
    case 'price_desc':
      result.sort((a, b) => b.price_azn - a.price_azn);
      break;
    case 'newest':
    default:
      result.sort((a, b) => b.created_at.localeCompare(a.created_at));
      break;
  }

  const total = result.length;
  const offset = Math.max(0, filters.offset ?? 0);
  const limit = filters.limit !== undefined ? Math.max(0, filters.limit) : total;
  return { items: result.slice(offset, offset + limit), total };
}

export function getStaticDemoListing(id: string): Listing | null {
  const state = readState();
  const row = state.listings.find((l) => l.id === id);
  return row ? hydrateListing(state, row) : null;
}

export const staticDemoStore = {
  getSession(): AuthSession | null {
    const state = readState();
    const user = getCurrentUser(state);
    return user ? buildSession(state, user) : null;
  },

  login(email: string, password: string): { token: string; session: AuthSession } {
    const state = readState();
    const normalized = email.trim().toLowerCase();
    const user = state.users.find((u) => u.email.toLowerCase() === normalized);
    if (!user || user.password !== password) {
      throw makeDemoErr('Invalid email or password', 401);
    }
    state.currentUserId = user.id;
    saveState(state);
    return { token: `${DEMO_TOKEN_PREFIX}${user.id}`, session: buildSession(state, user) };
  },

  logout() {
    const state = readState();
    state.currentUserId = null;
    saveState(state);
  },

  checkRegistrationEmail(email: string): RegistrationEmailCheckResult {
    return checkDomainAgainstStore(readState(), email);
  },

  signup(params: {
    email: string;
    password: string;
    first_name: string;
    university_id: string | null;
  }): { token: string; result: SignupResult } {
    const state = readState();
    const check = checkDomainAgainstStore(state, params.email);
    if (!check.allowed) {
      throw makeDemoErr(
        check.reason === 'malformed_email' ? 'Invalid email address' : 'University email required',
        check.reason === 'malformed_email' ? 400 : 403,
        check.reason === 'malformed_email' ? 'INVALID_EMAIL' : UNIVERSITY_EMAIL_REQUIRED_CODE
      );
    }
    const email = params.email.trim().toLowerCase();
    if (state.users.some((u) => u.email.toLowerCase() === email)) {
      throw makeDemoErr('Account already exists', 409);
    }
    const user: DemoUserRecord = {
      id: demoId('demo-user'),
      email,
      password: params.password,
      email_confirmed: false,
      first_name: params.first_name.trim(),
      avatar_url: null,
      university_id: check.matched_university?.id ?? params.university_id,
      verification_status: 'none',
      role: 'user',
      created_at: new Date().toISOString(),
    };
    state.users.push(user);
    state.currentUserId = user.id;
    saveState(state);
    return {
      token: `${DEMO_TOKEN_PREFIX}${user.id}`,
      result: {
        session: buildSession(state, user),
        confirmationRequired: true,
        devConfirmationToken: `${DEMO_TOKEN_PREFIX}confirm:${user.id}`,
      },
    };
  },

  confirmEmail() {
    const state = readState();
    const user = requireUser(state);
    user.email_confirmed = true;
    saveState(state);
  },

  updateProfile(data: { first_name?: string; avatar_url?: string | null; university_id?: string | null }): Profile {
    const state = readState();
    const user = requireUser(state);
    if (data.first_name !== undefined && data.first_name.trim()) {
      user.first_name = data.first_name.trim();
    }
    if (data.avatar_url !== undefined) {
      user.avatar_url = data.avatar_url;
    }
    if (data.university_id !== undefined && (user.verification_status !== 'verified' || user.role === 'admin')) {
      user.university_id = data.university_id;
    }
    saveState(state);
    return toProfile(state, user);
  },

  deleteAccount() {
    const state = readState();
    const user = requireUser(state);
    state.listings = state.listings.filter((l) => l.seller_id !== user.id);
    state.users = state.users.filter((u) => u.id !== user.id);
    delete state.favorites[user.id];
    state.currentUserId = null;
    saveState(state);
  },

  checkEmailDomain(): DomainCheckResult {
    const state = readState();
    const user = requireUser(state);
    const domain = user.email.split('@')[1]?.toLowerCase() ?? '';
    const isGeneric = isGenericEmailDomain(domain);
    const matched = !isGeneric
      ? state.domains.find((d) => d.domain === domain && d.is_active)
      : undefined;
    return {
      email: user.email,
      domain,
      email_confirmed: user.email_confirmed,
      is_generic: isGeneric,
      matched_university: matched
        ? state.universities.find((u) => u.id === matched.university_id) ?? null
        : null,
    };
  },

  getLatestVerification(): VerificationRequest | null {
    const state = readState();
    const user = requireUser(state);
    return [...state.verifications].reverse().find((v) => v.user_id === user.id) ?? null;
  },

  submitVerification(data: { university_id: string; faculty: string; note: string }) {
    const state = readState();
    const user = requireUser(state);
    const domain = user.email.split('@')[1]?.toLowerCase() ?? '';
    if (isGenericEmailDomain(domain)) {
      throw makeDemoErr('University email required', 403, UNIVERSITY_EMAIL_REQUIRED_CODE);
    }
    const uni = state.universities.find((u) => u.id === data.university_id);
    const req: VerificationRequest = {
      id: demoId('ver'),
      user_id: user.id,
      university_id: data.university_id,
      method: 'manual',
      note: [data.faculty, data.note].filter(Boolean).join(' — '),
      status: 'pending',
      reviewed_by: null,
      created_at: new Date().toISOString(),
      first_name: user.first_name,
      email: user.email,
      uni_name: uni?.name,
      uni_short: uni?.short_name,
    };
    state.verifications.push(req);
    user.verification_status = 'pending';
    saveState(state);
    return { status: 'pending' as VerificationStatus, method: 'manual' as const };
  },

  async uploadImage(file: File): Promise<string> {
    if (!(APP_CONFIG.ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      throw makeDemoErr('Only JPG, PNG, or WebP images are allowed.', 400);
    }
    if (file.size > APP_CONFIG.MAX_IMAGE_SIZE_BYTES) {
      throw makeDemoErr('Image must be 5 MB or smaller.', 400);
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(makeDemoErr('Failed to read image file', 400));
      reader.readAsDataURL(file);
    });
  },

  getMyListings(): Listing[] {
    const state = readState();
    const user = requireUser(state);
    return state.listings
      .filter((l) => l.seller_id === user.id)
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((l) => hydrateListing(state, l));
  },

  createListing(payload: ListingPayload): Listing {
    const state = readState();
    const user = requireUser(state);
    if (user.verification_status !== 'verified') {
      throw makeDemoErr('Only verified students can post listings', 403);
    }
    const ts = new Date().toISOString();
    const row: DemoStoredListing = {
      id: demoId('lst'),
      seller_id: user.id,
      university_id: payload.university_id,
      category_id: payload.category_id,
      title: payload.title.trim(),
      description: payload.description.trim(),
      listing_type: payload.listing_type,
      price_azn: payload.price_azn,
      rent_period: payload.listing_type === 'rent' ? payload.rent_period : null,
      condition: payload.condition,
      course: payload.course,
      status: 'active',
      is_demo: false,
      created_at: ts,
      updated_at: ts,
      images: payload.images.slice(0, APP_CONFIG.MAX_LISTING_IMAGES),
    };
    state.listings.unshift(row);
    saveState(state);
    return hydrateListing(state, row);
  },

  updateListing(id: string, payload: Partial<ListingPayload>): Listing {
    const state = readState();
    const user = requireUser(state);
    const row = state.listings.find((l) => l.id === id);
    if (!row) throw makeDemoErr('Listing not found', 404);
    if (row.seller_id !== user.id && user.role !== 'admin') {
      throw makeDemoErr('Forbidden', 403);
    }
    if (payload.title !== undefined) row.title = payload.title.trim();
    if (payload.description !== undefined) row.description = payload.description.trim();
    if (payload.listing_type !== undefined) row.listing_type = payload.listing_type;
    if (payload.rent_period !== undefined) row.rent_period = payload.rent_period;
    if (payload.price_azn !== undefined) row.price_azn = payload.price_azn;
    if (payload.condition !== undefined) row.condition = payload.condition;
    if (payload.course !== undefined) row.course = payload.course;
    if (payload.university_id !== undefined) row.university_id = payload.university_id;
    if (payload.category_id !== undefined) row.category_id = payload.category_id;
    if (payload.images !== undefined) row.images = payload.images.slice(0, APP_CONFIG.MAX_LISTING_IMAGES);
    if (payload.status !== undefined) row.status = payload.status;
    row.updated_at = new Date().toISOString();
    saveState(state);
    return hydrateListing(state, row);
  },

  deleteListing(id: string) {
    const state = readState();
    const user = requireUser(state);
    const row = state.listings.find((l) => l.id === id);
    if (!row) throw makeDemoErr('Listing not found', 404);
    if (row.seller_id !== user.id && user.role !== 'admin') {
      throw makeDemoErr('Forbidden', 403);
    }
    state.listings = state.listings.filter((l) => l.id !== id);
    saveState(state);
  },

  getFavoriteIds(): string[] {
    const state = readState();
    const user = requireUser(state);
    return [...(state.favorites[user.id] ?? [])];
  },

  getFavorites(): Listing[] {
    const state = readState();
    const user = requireUser(state);
    const ids = new Set(state.favorites[user.id] ?? []);
    return state.listings.filter((l) => ids.has(l.id)).map((l) => hydrateListing(state, l));
  },

  addFavorite(listingId: string) {
    const state = readState();
    const user = requireUser(state);
    const list = new Set(state.favorites[user.id] ?? []);
    list.add(listingId);
    state.favorites[user.id] = [...list];
    saveState(state);
  },

  removeFavorite(listingId: string) {
    const state = readState();
    const user = requireUser(state);
    state.favorites[user.id] = (state.favorites[user.id] ?? []).filter((id) => id !== listingId);
    saveState(state);
  },

  getConversations(): Conversation[] {
    const state = readState();
    const user = requireUser(state);
    return state.conversations
      .filter((c) => c.buyer_id === user.id || c.seller_id === user.id)
      .map((c) => {
        const listingRow = state.listings.find((l) => l.id === c.listing_id) ?? null;
        const otherId = c.buyer_id === user.id ? c.seller_id : c.buyer_id;
        const other = state.users.find((u) => u.id === otherId) ?? null;
        const msgs = state.messages.filter((m) => m.conversation_id === c.id);
        const last = msgs[msgs.length - 1] ?? null;
        const unread = msgs.filter((m) => m.sender_id !== user.id && !m.read_at).length;
        return {
          ...c,
          listing: listingRow
            ? {
                id: listingRow.id,
                title: listingRow.title,
                price_azn: listingRow.price_azn,
                listing_type: listingRow.listing_type,
                rent_period: listingRow.rent_period,
                status: listingRow.status,
                image_url: listingRow.images[0] ?? null,
              }
            : null,
          other_user: other
            ? {
                id: other.id,
                first_name: other.first_name,
                avatar_url: other.avatar_url,
                university_id: other.university_id,
                is_verified: other.verification_status === 'verified',
              }
            : null,
          last_message: last,
          unread_count: unread,
        };
      });
  },

  startConversation(listingId: string): Conversation {
    const state = readState();
    const user = requireUser(state);
    const listing = state.listings.find((l) => l.id === listingId);
    if (!listing || listing.is_demo || !listing.seller_id) {
      throw makeDemoErr('Cannot start a conversation for this listing', 400);
    }
    let convo = state.conversations.find(
      (c) => c.listing_id === listingId && c.buyer_id === user.id
    );
    if (!convo) {
      convo = {
        id: demoId('convo'),
        listing_id: listingId,
        buyer_id: user.id,
        seller_id: listing.seller_id,
        created_at: new Date().toISOString(),
      };
      state.conversations.unshift(convo);
      saveState(state);
    }
    return this.getConversations().find((c) => c.id === convo!.id)!;
  },

  getMessages(conversationId: string): Message[] {
    const state = readState();
    const user = requireUser(state);
    const convo = state.conversations.find((c) => c.id === conversationId);
    if (!convo || (convo.buyer_id !== user.id && convo.seller_id !== user.id)) {
      throw makeDemoErr('Forbidden', 403);
    }
    return state.messages.filter((m) => m.conversation_id === conversationId);
  },

  sendMessage(conversationId: string, body: string): Message {
    const state = readState();
    const user = requireUser(state);
    const convo = state.conversations.find((c) => c.id === conversationId);
    if (!convo || (convo.buyer_id !== user.id && convo.seller_id !== user.id)) {
      throw makeDemoErr('Forbidden', 403);
    }
    const msg: Message = {
      id: demoId('msg'),
      conversation_id: conversationId,
      sender_id: user.id,
      body: body.trim(),
      created_at: new Date().toISOString(),
      read_at: null,
    };
    state.messages.push(msg);
    saveState(state);
    return msg;
  },

  markConversationRead(conversationId: string): number {
    const state = readState();
    const user = requireUser(state);
    const now = new Date().toISOString();
    for (const m of state.messages) {
      if (m.conversation_id === conversationId && m.sender_id !== user.id && !m.read_at) {
        m.read_at = now;
      }
    }
    saveState(state);
    return unreadCountFor(state, user.id);
  },

  submitReport(data: { listing_id: string; reason: string; details?: string }) {
    const state = readState();
    const user = requireUser(state);
    const listing = state.listings.find((l) => l.id === data.listing_id);
    state.reports.unshift({
      id: demoId('rep'),
      listing_id: data.listing_id,
      reporter_id: user.id,
      reason: data.reason,
      details: data.details || null,
      status: 'open',
      created_at: new Date().toISOString(),
      listing_title: listing?.title,
      listing_status: listing?.status,
      reporter_name: user.first_name,
    });
    saveState(state);
  },

  adminGetVerifications(): VerificationRequest[] {
    const state = readState();
    requireAdmin(state);
    return [...state.verifications];
  },

  adminReviewVerification(id: string, decision: 'approved' | 'rejected') {
    const state = readState();
    const admin = requireAdmin(state);
    const req = state.verifications.find((v) => v.id === id);
    if (!req) throw makeDemoErr('Not found', 404);
    req.status = decision;
    req.reviewed_by = admin.id;
    const u = state.users.find((x) => x.id === req.user_id);
    if (u) {
      u.verification_status = decision === 'approved' ? 'verified' : 'rejected';
      if (decision === 'approved') u.university_id = req.university_id;
    }
    saveState(state);
  },

  adminGetReports(): Report[] {
    const state = readState();
    requireAdmin(state);
    return [...state.reports];
  },

  adminUpdateReport(id: string, status: 'open' | 'reviewed' | 'dismissed') {
    const state = readState();
    requireAdmin(state);
    const rep = state.reports.find((r) => r.id === id);
    if (rep) rep.status = status;
    saveState(state);
  },

  adminGetListings(): Listing[] {
    const state = readState();
    requireAdmin(state);
    return state.listings.map((l) => hydrateListing(state, l));
  },

  adminSetListingStatus(id: string, status: ListingStatus) {
    const state = readState();
    requireAdmin(state);
    const row = state.listings.find((l) => l.id === id);
    if (row) {
      row.status = status;
      row.updated_at = new Date().toISOString();
      saveState(state);
    }
  },

  adminDeleteListing(id: string) {
    const state = readState();
    requireAdmin(state);
    state.listings = state.listings.filter((l) => l.id !== id);
    saveState(state);
  },

  adminDeleteDemoListings(): number {
    const state = readState();
    requireAdmin(state);
    const before = state.listings.length;
    state.listings = state.listings.filter((l) => !l.is_demo);
    saveState(state);
    return before - state.listings.length;
  },

  adminSaveUniversity(data: Omit<University, 'id'> & { id?: string }): University {
    const state = readState();
    requireAdmin(state);
    if (data.id) {
      const existing = state.universities.find((u) => u.id === data.id);
      if (!existing) throw makeDemoErr('Not found', 404);
      Object.assign(existing, data);
      saveState(state);
      return { ...existing };
    }
    const created: University = { ...data, id: demoId('uni') };
    state.universities.push(created);
    saveState(state);
    return { ...created };
  },

  adminSaveCategory(data: Omit<Category, 'id'> & { id?: string }): Category {
    const state = readState();
    requireAdmin(state);
    if (data.id) {
      const existing = state.categories.find((c) => c.id === data.id);
      if (!existing) throw makeDemoErr('Not found', 404);
      Object.assign(existing, data);
      saveState(state);
      return { ...existing };
    }
    const created: Category = { ...data, id: demoId('cat') };
    state.categories.push(created);
    saveState(state);
    return { ...created };
  },

  adminGetUsers(): AdminUserSummary[] {
    const state = readState();
    requireAdmin(state);
    return state.users.map((u) => ({
      id: u.id,
      first_name: u.first_name,
      university_id: u.university_id,
      verification_status: u.verification_status,
      role: u.role,
      created_at: u.created_at,
      uni_short: state.universities.find((uni) => uni.id === u.university_id)?.short_name ?? null,
      listing_count: state.listings.filter((l) => l.seller_id === u.id).length,
    }));
  },

  adminGetDomains(): UniversityDomain[] {
    const state = readState();
    requireAdmin(state);
    return [...state.domains];
  },

  adminCreateDomain(data: { university_id: string; domain: string }): UniversityDomain {
    const state = readState();
    const admin = requireAdmin(state);
    const domain = normalizeDomain(data.domain);
    if (!isValidDomainFormat(domain)) throw makeDemoErr('Invalid domain format', 400);
    if (isGenericEmailDomain(domain)) throw makeDemoErr('Generic email providers cannot be added', 400);
    if (state.domains.some((d) => d.domain === domain)) throw makeDemoErr('Domain already exists', 409);
    const uni = state.universities.find((u) => u.id === data.university_id);
    if (!uni) throw makeDemoErr('University not found', 404);
    const ts = new Date().toISOString();
    const created: UniversityDomain = {
      id: demoId('dom'),
      university_id: data.university_id,
      domain,
      is_active: true,
      created_by: admin.id,
      updated_by: admin.id,
      created_at: ts,
      updated_at: ts,
      uni_name: uni.name,
      uni_short: uni.short_name,
      created_by_name: admin.first_name,
      updated_by_name: admin.first_name,
    };
    state.domains.push(created);
    syncUniDomains(state, uni.id);
    state.auditLogs.unshift({
      id: demoId('aud'),
      domain_id: created.id,
      university_id: uni.id,
      domain,
      action: 'created',
      actor_id: admin.id,
      details: null,
      created_at: ts,
      uni_short: uni.short_name,
      actor_name: admin.first_name,
    });
    saveState(state);
    return { ...created };
  },

  adminUpdateDomain(
    id: string,
    data: { university_id?: string; domain?: string; is_active?: boolean }
  ): UniversityDomain {
    const state = readState();
    const admin = requireAdmin(state);
    const dom = state.domains.find((d) => d.id === id);
    if (!dom) throw makeDemoErr('Domain not found', 404);
    const prevUniId = dom.university_id;
    let action: DomainAuditLog['action'] = 'updated';
    if (data.domain !== undefined) {
      const normalized = normalizeDomain(data.domain);
      if (!isValidDomainFormat(normalized)) throw makeDemoErr('Invalid domain format', 400);
      if (isGenericEmailDomain(normalized)) throw makeDemoErr('Generic email providers cannot be added', 400);
      dom.domain = normalized;
    }
    if (data.university_id !== undefined) dom.university_id = data.university_id;
    if (data.is_active !== undefined && data.is_active !== dom.is_active) {
      dom.is_active = data.is_active;
      action = data.is_active ? 'activated' : 'deactivated';
    }
    const uni = state.universities.find((u) => u.id === dom.university_id);
    dom.uni_name = uni?.name;
    dom.uni_short = uni?.short_name;
    dom.updated_by = admin.id;
    dom.updated_by_name = admin.first_name;
    dom.updated_at = new Date().toISOString();
    syncUniDomains(state, prevUniId);
    syncUniDomains(state, dom.university_id);
    state.auditLogs.unshift({
      id: demoId('aud'),
      domain_id: dom.id,
      university_id: dom.university_id,
      domain: dom.domain,
      action,
      actor_id: admin.id,
      details: null,
      created_at: dom.updated_at,
      uni_short: uni?.short_name,
      actor_name: admin.first_name,
    });
    saveState(state);
    return { ...dom };
  },

  adminDeleteDomain(id: string) {
    const state = readState();
    const admin = requireAdmin(state);
    const dom = state.domains.find((d) => d.id === id);
    if (!dom) return;
    state.domains = state.domains.filter((d) => d.id !== id);
    syncUniDomains(state, dom.university_id);
    state.auditLogs.unshift({
      id: demoId('aud'),
      domain_id: null,
      university_id: dom.university_id,
      domain: dom.domain,
      action: 'deleted',
      actor_id: admin.id,
      details: null,
      created_at: new Date().toISOString(),
      uni_short: dom.uni_short,
      actor_name: admin.first_name,
    });
    saveState(state);
  },

  adminGetDomainAuditLogs(): DomainAuditLog[] {
    const state = readState();
    requireAdmin(state);
    return [...state.auditLogs];
  },
};
