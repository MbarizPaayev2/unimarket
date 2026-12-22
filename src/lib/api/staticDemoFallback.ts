import type { Category, Listing, ListingFilters, University } from './types';

// Read-only static preview catalog mirroring supabase/migrations/004_seed.sql.
// Used strictly when no backend API is connected (e.g., static Vercel preview before Supabase setup).

const UNIVERSITIES: University[] = [
  // Core & Baku public universities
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
  // Regional state universities
  { id: 'uni-qu', name: 'Qarabağ Universiteti', short_name: 'QU', city: 'Xankəndi', email_domains: [], is_active: true },
  { id: 'uni-sdu', name: 'Sumqayıt Dövlət Universiteti', short_name: 'SDU', city: 'Sumqayıt', email_domains: [], is_active: true },
  { id: 'uni-gdu', name: 'Gəncə Dövlət Universiteti', short_name: 'GDU', city: 'Gəncə', email_domains: [], is_active: true },
  { id: 'uni-adau', name: 'Azərbaycan Dövlət Aqrar Universiteti', short_name: 'ADAU', city: 'Gəncə', email_domains: [], is_active: true },
  { id: 'uni-uteca', name: 'Azərbaycan Texnologiya Universiteti', short_name: 'UTECA', city: 'Gəncə', email_domains: [], is_active: true },
  { id: 'uni-mdu', name: 'Mingəçevir Dövlət Universiteti', short_name: 'MDU', city: 'Mingəçevir', email_domains: [], is_active: true },
  { id: 'uni-ldu', name: 'Lənkəran Dövlət Universiteti', short_name: 'LDU', city: 'Lənkəran', email_domains: [], is_active: true },
  { id: 'uni-ndu', name: 'Naxçıvan Dövlət Universiteti', short_name: 'NDU', city: 'Naxçıvan', email_domains: [], is_active: true },
  { id: 'uni-nmi', name: 'Naxçıvan Müəllimlər İnstitutu', short_name: 'NMİ', city: 'Naxçıvan', email_domains: [], is_active: true },
  // Foreign university branches
  { id: 'uni-mdu-baku', name: 'M.V.Lomonosov adına Moskva Dövlət Universitetinin Bakı filialı', short_name: 'MDU-Bakı', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-secenov-baku', name: 'İ.M.Seçenov adına Birinci Moskva Dövlət Tibb Universitetinin Bakı filialı', short_name: 'Seçenov-Bakı', city: 'Bakı', email_domains: [], is_active: true },
  // Private universities
  { id: 'uni-xu', name: 'Xəzər Universiteti', short_name: 'XU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-qku', name: 'Qərbi Kaspi Universiteti', short_name: 'QKU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-oyu', name: 'Odlar Yurdu Universiteti', short_name: 'OYU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-baau', name: 'Bakı Avrasiya Universiteti', short_name: 'BAAU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aku', name: 'Azərbaycan Kooperasiya Universiteti', short_name: 'AKU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-bbu', name: 'Bakı Biznes Universiteti', short_name: 'BBU', city: 'Bakı', email_domains: [], is_active: true },
  { id: 'uni-aesma', name: 'Azərbaycan Əmək və Sosial Münasibətlər Akademiyası', short_name: 'AƏSMA', city: 'Bakı', email_domains: [], is_active: true },
];

const CATEGORIES: Category[] = [
  { id: 'cat-books', name_az: 'Kitablar', name_en: 'Books', slug: 'books', icon: 'book-open' },
  { id: 'cat-tech', name_az: 'Texnika', name_en: 'Tech', slug: 'tech', icon: 'laptop' },
  { id: 'cat-notes', name_az: 'Konspektlər', name_en: 'Notes', slug: 'notes', icon: 'file-text' },
  { id: 'cat-other', name_az: 'Digər', name_en: 'Other', slug: 'other', icon: 'package' },
];

const UNI_MAP = new Map(UNIVERSITIES.map((u) => [u.short_name, u]));
const CAT_MAP = new Map(CATEGORIES.map((c) => [c.slug, c]));

const BASE_TIME = Date.parse('2026-12-22T16:00:00Z');
const hourMs = 60 * 60 * 1000;

function makeDemoListing(params: {
  id: string;
  uni: string;
  cat: string;
  title: string;
  description: string;
  listing_type: 'sale' | 'rent';
  price_azn: number;
  rent_period: 'month' | 'term' | null;
  condition: 'new' | 'like_new' | 'good' | 'used';
  course: string | null;
  image: string;
  hoursAgo: number;
}): Listing {
  const university = UNI_MAP.get(params.uni) ?? null;
  const category = CAT_MAP.get(params.cat) ?? null;
  const ts = new Date(BASE_TIME - params.hoursAgo * hourMs).toISOString();
  return {
    id: params.id,
    seller_id: null,
    university_id: university?.id ?? '',
    category_id: category?.id ?? '',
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
    images: [{ id: `${params.id}-img-0`, listing_id: params.id, url: params.image, position: 0 }],
    university,
    category,
    seller: null,
  };
}

const DEMO_LISTINGS: Listing[] = [
  makeDemoListing({
    id: 'demo-1',
    uni: 'BDU',
    cat: 'books',
    title: 'Ümumi biologiya dərsliyi',
    description: 'I kurs üçün ümumi biologiya dərsliyi. Səhifələr təmizdir, vacib yerlərdə azca qələm qeydi var. Kampusda görüşüb təhvil verə bilərik.',
    listing_type: 'sale',
    price_azn: 15,
    rent_period: null,
    condition: 'good',
    course: 'Biologiya I',
    image: '/demo/biology-book.svg',
    hoursAgo: 1,
  }),
  makeDemoListing({
    id: 'demo-2',
    uni: 'UFAZ',
    cat: 'books',
    title: 'Ali riyaziyyat (Calculus) dərsliyi',
    description: 'Bir semestr və ya aylıq icarəyə verilir. Bütün misal və həll bölmələri yerindədir. İmtahan sessiyası üçün ideal vəziyyətdədir.',
    listing_type: 'rent',
    price_azn: 4,
    rent_period: 'month',
    condition: 'like_new',
    course: 'Calculus I–II',
    image: '/demo/calculus-book.svg',
    hoursAgo: 3,
  }),
  makeDemoListing({
    id: 'demo-3',
    uni: 'ADNSU',
    cat: 'tech',
    title: 'Elmi kalkulyator',
    description: 'Mühəndislik və riyaziyyat imtahanları üçün funksional elmi kalkulyator. Qapağı və batareyası saz vəziyyətdədir.',
    listing_type: 'sale',
    price_azn: 20,
    rent_period: null,
    condition: 'like_new',
    course: 'Ali riyaziyyat / Fizika',
    image: '/demo/calculator.svg',
    hoursAgo: 6,
  }),
  makeDemoListing({
    id: 'demo-4',
    uni: 'AzTU',
    cat: 'notes',
    title: 'Ümumi fizika mühazirə konspektləri',
    description: 'Mexanika, termodinamika və elektromaqnetizm mövzularını əhatə edən səliqəli əlyazma və çap olunmuş konspekt paketi.',
    listing_type: 'sale',
    price_azn: 5,
    rent_period: null,
    condition: 'good',
    course: 'Fizika I',
    image: '/demo/physics-notes.svg',
    hoursAgo: 10,
  }),
  makeDemoListing({
    id: 'demo-5',
    uni: 'UFAZ',
    cat: 'books',
    title: 'Üzvi kimya dərsliyi',
    description: 'Semestr boyu icarəyə verilir. Reaksiya mexanizmləri və laboratoriya nümunələri ilə zəngin dərslik.',
    listing_type: 'rent',
    price_azn: 12,
    rent_period: 'term',
    condition: 'good',
    course: 'Üzvi kimya',
    image: '/demo/chemistry-book.svg',
    hoursAgo: 14,
  }),
  makeDemoListing({
    id: 'demo-6',
    uni: 'UNEC',
    cat: 'books',
    title: 'Mikroiqtisadiyyat əsasları',
    description: 'UNEC tələbələri üçün birinci semestr dərsliyi. Cırılmış və ya yazılmış səhifə yoxdur.',
    listing_type: 'sale',
    price_azn: 18,
    rent_period: null,
    condition: 'like_new',
    course: 'Mikroiqtisadiyyat',
    image: '/demo/economics-book.svg',
    hoursAgo: 24,
  }),
  makeDemoListing({
    id: 'demo-7',
    uni: 'BMU',
    cat: 'tech',
    title: 'Mikrokontroller tədris dəsti',
    description: 'Breadboard, rezistorlar, sensorlar və USB kabeli daxil olmaqla laboratoriya işləri üçün tam dəst.',
    listing_type: 'rent',
    price_azn: 8,
    rent_period: 'month',
    condition: 'good',
    course: 'Elektronika / IoT',
    image: '/demo/arduino-kit.svg',
    hoursAgo: 30,
  }),
  makeDemoListing({
    id: 'demo-8',
    uni: 'AU',
    cat: 'tech',
    title: 'Qatlanan noutbuk altlığı',
    description: 'Yüngül alüminium konstruksiya, çantada asan daşınır. 6 səviyyəli hündürlük tənzimlənməsi var.',
    listing_type: 'sale',
    price_azn: 25,
    rent_period: null,
    condition: 'new',
    course: null,
    image: '/demo/laptop-stand.svg',
    hoursAgo: 48,
  }),
  makeDemoListing({
    id: 'demo-9',
    uni: 'ADNSU',
    cat: 'notes',
    title: 'Alqoritmlər və verilənlər strukturu konspekti',
    description: 'Ağaclar, qraflar, sıralama alqoritmləri və mürəkkəblik analizi üzrə qısa və aydın imtahan qeydləri.',
    listing_type: 'sale',
    price_azn: 6,
    rent_period: null,
    condition: 'like_new',
    course: 'Alqoritmlər',
    image: '/demo/coding-notes.svg',
    hoursAgo: 60,
  }),
  makeDemoListing({
    id: 'demo-10',
    uni: 'UNEC',
    cat: 'notes',
    title: 'Makroiqtisadiyyat imtahan qeydləri',
    description: 'Bütün əsas qrafiklər, düsturlar və kollokvium suallarının xülasəsi. Çap olunmuş A4 vərəqlərdədir.',
    listing_type: 'sale',
    price_azn: 4,
    rent_period: null,
    condition: 'used',
    course: 'Makroiqtisadiyyat',
    image: '/demo/econ-notes.svg',
    hoursAgo: 72,
  }),
  makeDemoListing({
    id: 'demo-11',
    uni: 'AzMİU',
    cat: 'other',
    title: 'Memarlıq çertyoj dəsti',
    description: 'Xətkeşlər, günyələr, pərgar və çertyoj borusu daxil olmaqla layihə dərsləri üçün dəst.',
    listing_type: 'rent',
    price_azn: 10,
    rent_period: 'month',
    condition: 'good',
    course: 'Mühəndis qrafikası',
    image: '/demo/drafting-kit.svg',
    hoursAgo: 96,
  }),
  makeDemoListing({
    id: 'demo-12',
    uni: 'MAA',
    cat: 'other',
    title: '15.6" noutbuk üçün tələbə bel çantası',
    description: 'Suya davamlı parça, yumşaq noutbuk bölməsi və yan cib. Az işlənib, zəncirbəndləri tam işləyir.',
    listing_type: 'sale',
    price_azn: 22,
    rent_period: null,
    condition: 'like_new',
    course: null,
    image: '/demo/backpack.svg',
    hoursAgo: 120,
  }),
];

export function getStaticDemoUniversities(): University[] {
  return [...UNIVERSITIES];
}

export function getStaticDemoCategories(): Category[] {
  return [...CATEGORIES];
}

export function listStaticDemoListings(filters: ListingFilters = {}): {
  items: Listing[];
  total: number;
} {
  let result = [...DEMO_LISTINGS];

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
  return {
    items: result.slice(offset, offset + limit),
    total,
  };
}

export function getStaticDemoListing(id: string): Listing | null {
  return DEMO_LISTINGS.find((l) => l.id === id) ?? null;
}
