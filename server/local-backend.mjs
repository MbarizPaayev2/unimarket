import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const PORT = Number(process.env.LOCAL_API_PORT || 8787);
const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const UPLOADS_DIR = path.resolve(process.cwd(), 'server', 'uploads');
const DB_PATH = path.join(DATA_DIR, 'unimarket.db');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME = new Map([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
]);

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

// SSE subscribers: Map<userId, Set<http.ServerResponse>>
const sseClients = new Map();

function pushEvent(userId, event, data) {
  const clients = sseClients.get(userId);
  if (!clients || clients.size === 0) return;
  const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) {
    try {
      res.write(payload);
    } catch {
      clients.delete(res);
    }
  }
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = String(stored || '').split(':');
  if (!salt || !key) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

function uid() {
  return crypto.randomUUID();
}

function nowIso() {
  return new Date().toISOString();
}

function initSchema() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS universities (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      short_name TEXT NOT NULL UNIQUE,
      city TEXT NOT NULL DEFAULT 'Bakı',
      email_domains TEXT NOT NULL DEFAULT '[]',
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS auth_users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      email_confirmed_at TEXT,
      confirmation_token TEXT,
      reset_token TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES auth_users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY REFERENCES auth_users(id) ON DELETE CASCADE,
      first_name TEXT NOT NULL,
      avatar_url TEXT,
      university_id TEXT REFERENCES universities(id) ON DELETE SET NULL,
      verification_status TEXT NOT NULL DEFAULT 'none' CHECK (verification_status IN ('none', 'pending', 'verified', 'rejected')),
      role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name_az TEXT NOT NULL,
      name_en TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      icon TEXT NOT NULL DEFAULT 'tag'
    );

    CREATE TABLE IF NOT EXISTS listings (
      id TEXT PRIMARY KEY,
      seller_id TEXT REFERENCES profiles(id) ON DELETE CASCADE,
      university_id TEXT NOT NULL REFERENCES universities(id) ON DELETE RESTRICT,
      category_id TEXT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      listing_type TEXT NOT NULL CHECK (listing_type IN ('sale', 'rent')),
      price_azn REAL NOT NULL CHECK (price_azn >= 0 AND price_azn <= 100000),
      rent_period TEXT CHECK (rent_period IN ('month', 'term') OR rent_period IS NULL),
      condition TEXT NOT NULL CHECK (condition IN ('new', 'like_new', 'good', 'used')),
      course TEXT,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reserved', 'closed', 'hidden')),
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      CHECK (is_demo = 1 OR seller_id IS NOT NULL)
    );

    CREATE TABLE IF NOT EXISTS listing_images (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      url TEXT NOT NULL,
      position INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS favorites (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      PRIMARY KEY (user_id, listing_id)
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      buyer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      seller_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE (listing_id, buyer_id)
    );

    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY,
      conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
      sender_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      body TEXT NOT NULL,
      created_at TEXT NOT NULL,
      read_at TEXT
    );

    CREATE TABLE IF NOT EXISTS verification_requests (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      university_id TEXT NOT NULL REFERENCES universities(id) ON DELETE RESTRICT,
      method TEXT NOT NULL CHECK (method IN ('email', 'manual')),
      note TEXT,
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      reviewed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      listing_id TEXT NOT NULL REFERENCES listings(id) ON DELETE CASCADE,
      reporter_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      reason TEXT NOT NULL,
      details TEXT,
      status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'reviewed', 'dismissed')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS university_domains (
      id TEXT PRIMARY KEY,
      university_id TEXT NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      domain TEXT NOT NULL UNIQUE,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS university_domain_audit_logs (
      id TEXT PRIMARY KEY,
      domain_id TEXT,
      university_id TEXT NOT NULL REFERENCES universities(id) ON DELETE CASCADE,
      domain TEXT NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('created', 'updated', 'activated', 'deactivated', 'deleted')),
      actor_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      details TEXT,
      created_at TEXT NOT NULL
    );
  `);
}

const GENERIC_EMAIL_DOMAINS = new Set([
  'gmail.com', 'googlemail.com',
  'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
  'yahoo.com', 'ymail.com',
  'icloud.com', 'me.com', 'mac.com',
  'mail.ru', 'inbox.ru', 'bk.ru', 'list.ru',
  'yandex.ru', 'yandex.com',
  'proton.me', 'protonmail.com', 'pm.me',
  'aol.com', 'zoho.com', 'gmx.com', 'gmx.net',
  'mail.com', 'fastmail.com', 'tutanota.com', 'tuta.com',
]);

const DOMAIN_REGEX = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const EMAIL_LOCAL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+$/;

function normalizeDomain(raw) {
  return String(raw || '').trim().toLowerCase().replace(/^@+/, '');
}

function isValidDomain(raw) {
  const d = normalizeDomain(raw);
  return Boolean(d && d.length <= 253 && !d.includes('..') && !d.includes(' ') && !d.includes('/') && DOMAIN_REGEX.test(d));
}

function extractEmailDomain(rawEmail) {
  if (typeof rawEmail !== 'string') return null;
  const trimmed = rawEmail.trim();
  if (!trimmed || trimmed.length > 254 || /\s/.test(trimmed)) return null;
  const parts = trimmed.split('@');
  if (parts.length !== 2) return null;
  const [local, rawDomain] = parts;
  if (
    !local ||
    local.length > 64 ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    !EMAIL_LOCAL_REGEX.test(local)
  ) {
    return null;
  }
  const domain = rawDomain.toLowerCase();
  if (!isValidDomain(domain)) return null;
  return domain;
}

function validateRegistrationEmail(rawEmail) {
  const domain = extractEmailDomain(rawEmail);
  if (!domain) {
    return { allowed: false, reason: 'malformed_email', matched_university: null };
  }
  if (GENERIC_EMAIL_DOMAINS.has(domain)) {
    return { allowed: false, reason: 'generic_provider', matched_university: null };
  }
  const row = db
    .prepare(`
      SELECT u.id, u.name, u.short_name
      FROM university_domains d
      JOIN universities u ON u.id = d.university_id
      WHERE d.domain = ? AND d.is_active = 1 AND u.is_active = 1
      LIMIT 1
    `)
    .get(domain);
  if (!row) {
    return { allowed: false, reason: 'unapproved_domain', matched_university: null };
  }
  return {
    allowed: true,
    reason: 'ok',
    matched_university: { id: row.id, name: row.name, short_name: row.short_name },
  };
}

function syncUniDomainsArray(universityId) {
  const rows = db
    .prepare('SELECT domain FROM university_domains WHERE university_id = ? AND is_active = 1 ORDER BY domain ASC')
    .all(universityId);
  db.prepare('UPDATE universities SET email_domains = ? WHERE id = ?').run(
    JSON.stringify(rows.map((r) => r.domain)),
    universityId
  );
}

function logDomainAudit({ domain_id, university_id, domain, action, actor_id, details }) {
  db.prepare(
    'INSERT INTO university_domain_audit_logs (id, domain_id, university_id, domain, action, actor_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  ).run(uid(), domain_id || null, university_id, domain, action, actor_id || null, details || null, nowIso());
}

function seedIfNeeded() {
  const unis = [
    ['Bakı Dövlət Universiteti', 'BDU', 'Bakı'],
    ['Azərbaycan Dövlət Neft və Sənaye Universiteti', 'ADNSU', 'Bakı'],
    ['Azərbaycan Dövlət İqtisad Universiteti', 'UNEC', 'Bakı'],
    ['Azərbaycan Texniki Universiteti', 'AzTU', 'Bakı'],
    ['Azərbaycan Memarlıq və İnşaat Universiteti', 'AzMİU', 'Bakı'],
    ['Azərbaycan Tibb Universiteti', 'ATU', 'Bakı'],
    ['Azərbaycan-Fransız Universiteti', 'UFAZ', 'Bakı'],
    ['Bakı Mühəndislik Universiteti', 'BMU', 'Xırdalan'],
    ['Milli Aviasiya Akademiyası', 'MAA', 'Bakı'],
    ['Azərbaycan Universiteti', 'AU', 'Bakı'],
    ['ADA Universiteti', 'ADA', 'Bakı'],
    ['Bakı Ali Neft Məktəbi', 'BANM', 'Bakı'],
    ['Azərbaycan Dövlət Pedaqoji Universiteti', 'ADPU', 'Bakı'],
    ['Azərbaycan Dillər Universiteti', 'ADU', 'Bakı'],
    ['Bakı Slavyan Universiteti', 'BSU', 'Bakı'],
    ['Azərbaycan Dövlət Mədəniyyət və İncəsənət Universiteti', 'ADMİU', 'Bakı'],
    ['Azərbaycan Dövlət Rəssamlıq Akademiyası', 'ADRA', 'Bakı'],
    ['Üzeyir Hacıbəyli adına Bakı Musiqi Akademiyası', 'BMA', 'Bakı'],
    ['Azərbaycan Milli Konservatoriyası', 'AMK', 'Bakı'],
    ['Bakı Xoreoqrafiya Akademiyası', 'BXA', 'Bakı'],
    ['Azərbaycan Respublikasının Prezidenti yanında Dövlət İdarəçilik Akademiyası', 'DİA', 'Bakı'],
    ['Azərbaycan Dövlət Dəniz Akademiyası', 'ADDA', 'Bakı'],
    ['Azərbaycan Turizm və Menecment Universiteti', 'ATMU', 'Bakı'],
    ['Azərbaycan İdman Akademiyası', 'AİA', 'Bakı'],
    ['Azərbaycan İlahiyyat İnstitutu', 'Aİİ', 'Bakı'],
    ['Türkiyə-Azərbaycan Universiteti', 'TAU', 'Bakı'],
    ['Qarabağ Universiteti', 'QU', 'Xankəndi'],
    ['Sumqayıt Dövlət Universiteti', 'SDU', 'Sumqayıt'],
    ['Gəncə Dövlət Universiteti', 'GDU', 'Gəncə'],
    ['Azərbaycan Dövlət Aqrar Universiteti', 'ADAU', 'Gəncə'],
    ['Azərbaycan Texnologiya Universiteti', 'UTECA', 'Gəncə'],
    ['Mingəçevir Dövlət Universiteti', 'MDU', 'Mingəçevir'],
    ['Lənkəran Dövlət Universiteti', 'LDU', 'Lənkəran'],
    ['Naxçıvan Dövlət Universiteti', 'NDU', 'Naxçıvan'],
    ['Naxçıvan Müəllimlər İnstitutu', 'NMİ', 'Naxçıvan'],
    ['M.V.Lomonosov adına Moskva Dövlət Universitetinin Bakı filialı', 'MDU-Bakı', 'Bakı'],
    ['İ.M.Seçenov adına Birinci Moskva Dövlət Tibb Universitetinin Bakı filialı', 'Seçenov-Bakı', 'Bakı'],
    ['Xəzər Universiteti', 'XU', 'Bakı'],
    ['Qərbi Kaspi Universiteti', 'QKU', 'Bakı'],
    ['Odlar Yurdu Universiteti', 'OYU', 'Bakı'],
    ['Bakı Avrasiya Universiteti', 'BAAU', 'Bakı'],
    ['Azərbaycan Kooperasiya Universiteti', 'AKU', 'Bakı'],
    ['Bakı Biznes Universiteti', 'BBU', 'Bakı'],
    ['Azərbaycan Əmək və Sosial Münasibətlər Akademiyası', 'AƏSMA', 'Bakı'],
  ];
  const uniStmt = db.prepare(
    'INSERT OR IGNORE INTO universities (id, name, short_name, city, email_domains, is_active, created_at) VALUES (?, ?, ?, ?, ?, 1, ?)'
  );
  const uniTs = nowIso();
  for (const [name, short_name, city] of unis) {
    uniStmt.run(uid(), name, short_name, city, '[]', uniTs);
  }

  const catCount = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c;
  if (catCount === 0) {
    const cats = [
      ['Kitablar', 'Books', 'books', 'book-open'],
      ['Texnika', 'Tech', 'tech', 'laptop'],
      ['Konspektlər', 'Notes', 'notes', 'file-text'],
      ['Digər', 'Other', 'other', 'package'],
    ];
    const stmt = db.prepare(
      'INSERT INTO categories (id, name_az, name_en, slug, icon) VALUES (?, ?, ?, ?, ?)'
    );
    for (const row of cats) stmt.run(uid(), ...row);
  }

  // Seed local dev admin (for local SQLite testing only; never used in Supabase production)
  const adminEmail = 'admin@unimarket.local';
  const existingAdmin = db.prepare('SELECT id FROM auth_users WHERE email = ?').get(adminEmail);
  if (!existingAdmin) {
    const adnsu = db.prepare("SELECT id FROM universities WHERE short_name = 'ADNSU'").get();
    const adminId = uid();
    const ts = nowIso();
    db.prepare(
      'INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(adminId, adminEmail, hashPassword('Admin123!'), ts, ts);
    db.prepare(
      "INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, 'Admin', NULL, ?, 'verified', 'admin', ?)"
    ).run(adminId, adnsu ? adnsu.id : null, ts);
  }

  // Seed local dev verified student (for local SQLite testing only; never used in Supabase production)
  const studentEmail = 'student@unimarket.local';
  const existingStudent = db.prepare('SELECT id FROM auth_users WHERE email = ?').get(studentEmail);
  if (!existingStudent) {
    const bdu = db.prepare("SELECT id FROM universities WHERE short_name = 'BDU'").get();
    const studentId = uid();
    const ts = nowIso();
    db.prepare(
      'INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, created_at) VALUES (?, ?, ?, ?, ?)'
    ).run(studentId, studentEmail, hashPassword('Student123!'), ts, ts);
    db.prepare(
      "INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, 'Aysel', NULL, ?, 'verified', 'user', ?)"
    ).run(studentId, bdu ? bdu.id : null, ts);
  }

  // Seed 12 demo listings once (only if database has never had any listings)
  const listingCount = db.prepare('SELECT COUNT(*) AS c FROM listings').get().c;
  if (listingCount === 0) {
    const uniId = (s) => db.prepare('SELECT id FROM universities WHERE short_name = ?').get(s).id;
    const catId = (s) => db.prepare('SELECT id FROM categories WHERE slug = ?').get(s).id;
    const hoursAgo = (h) => new Date(Date.now() - h * 3600 * 1000).toISOString();

    const demos = [
      ['BDU', 'books', 'Ümumi biologiya dərsliyi', 'I kurs üçün ümumi biologiya dərsliyi. Səhifələr təmizdir, vacib yerlərdə azca qələm qeydi var. Kampusda görüşüb təhvil verə bilərik.', 'sale', 15, null, 'good', 'Biologiya I', '/demo/biology-book.svg', 1],
      ['UFAZ', 'books', 'Ali riyaziyyat (Calculus) dərsliyi', 'Bir semestr və ya aylıq icarəyə verilir. Bütün misal və həll bölmələri yerindədir. İmtahan sessiyası üçün ideal vəziyyətdədir.', 'rent', 4, 'month', 'like_new', 'Calculus I–II', '/demo/calculus-book.svg', 3],
      ['ADNSU', 'tech', 'Elmi kalkulyator', 'Mühəndislik və riyaziyyat imtahanları üçün funksional elmi kalkulyator. Qapağı və batareyası saz vəziyyətdədir.', 'sale', 20, null, 'like_new', 'Ali riyaziyyat / Fizika', '/demo/calculator.svg', 6],
      ['AzTU', 'notes', 'Ümumi fizika mühazirə konspektləri', 'Mexanika, termodinamika və elektromaqnetizm mövzularını əhatə edən səliqəli əlyazma və çap olunmuş konspekt paketi.', 'sale', 5, null, 'good', 'Fizika I', '/demo/physics-notes.svg', 10],
      ['ATU', 'books', 'Üzvi kimya dərsliyi', 'Semestr boyu icarəyə verilir. Reaksiya mexanizmləri və laboratoriya nümunələri ilə zəngin dərslik.', 'rent', 12, 'term', 'good', 'Üzvi kimya', '/demo/chemistry-book.svg', 14],
      ['UNEC', 'books', 'Mikroiqtisadiyyat əsasları', 'UNEC tələbələri üçün birinci semestr dərsliyi. Cırılmış və ya yazılmış səhifə yoxdur.', 'sale', 18, null, 'like_new', 'Mikroiqtisadiyyat', '/demo/economics-book.svg', 24],
      ['BMU', 'tech', 'Mikrokontroller tədris dəsti', 'Breadboard, rezistorlar, sensorlar və USB kabeli daxil olmaqla laboratoriya işləri üçün tam dəst.', 'rent', 8, 'month', 'good', 'Elektronika / IoT', '/demo/arduino-kit.svg', 30],
      ['AU', 'tech', 'Qatlanan noutbuk altlığı', 'Yüngül alüminium konstruksiya, çantada asan daşınır. 6 səviyyəli hündürlük tənzimlənməsi var.', 'sale', 25, null, 'new', null, '/demo/laptop-stand.svg', 48],
      ['ADNSU', 'notes', 'Alqoritmlər və verilənlər strukturu konspekti', 'Ağaclar, qraflar, sıralama alqoritmləri və mürəkkəblik analizi üzrə qısa və aydın imtahan qeydləri.', 'sale', 6, null, 'like_new', 'Alqoritmlər', '/demo/coding-notes.svg', 60],
      ['UNEC', 'notes', 'Makroiqtisadiyyat imtahan qeydləri', 'Bütün əsas qrafiklər, düsturlar və kollokvium suallarının xülasəsi. Çap olunmuş A4 vərəqlərdədir.', 'sale', 4, null, 'used', 'Makroiqtisadiyyat', '/demo/econ-notes.svg', 72],
      ['AzMİU', 'other', 'Memarlıq çertyoj dəsti', 'Xətkeşlər, günyələr, pərgar və çertyoj borusu daxil olmaqla layihə dərsləri üçün dəst.', 'rent', 10, 'month', 'good', 'Mühəndis qrafikası', '/demo/drafting-kit.svg', 96],
      ['MAA', 'other', '15.6" noutbuk üçün tələbə bel çantası', 'Suya davamlı parça, yumşaq noutbuk bölməsi və yan cib. Az işlənib, zəncirbəndləri tam işləyir.', 'sale', 22, null, 'like_new', null, '/demo/backpack.svg', 120],
    ];

    const insertListing = db.prepare(`
      INSERT INTO listings (id, seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at, updated_at)
      VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?)
    `);
    const insertImage = db.prepare(
      'INSERT INTO listing_images (id, listing_id, url, position) VALUES (?, ?, ?, 0)'
    );

    for (const [uni, cat, title, desc, type, price, period, cond, course, img, h] of demos) {
      const id = uid();
      const ts = hoursAgo(h);
      insertListing.run(id, uniId(uni), catId(cat), title, desc, type, price, period, cond, course, ts, ts);
      insertImage.run(uid(), id, img);
    }
  }
}

initSchema();
seedIfNeeded();

// Helpers
function sendJson(res, status, data) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type,Authorization',
  });
  res.end(body);
}

function readJson(req, limit = 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('Payload too large'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        reject(Object.assign(new Error('Invalid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function readRaw(req, limit = MAX_UPLOAD_BYTES + 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        reject(Object.assign(new Error('File exceeds 5 MB limit'), { status: 400 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function parseUniversity(row) {
  if (!row) return null;
  let domains = [];
  try {
    domains = JSON.parse(row.email_domains || '[]');
  } catch {
    domains = [];
  }
  return {
    id: row.id,
    name: row.name,
    short_name: row.short_name,
    city: row.city,
    email_domains: Array.isArray(domains) ? domains : [],
    is_active: Boolean(row.is_active),
  };
}

function getAuthUser(req, urlObj) {
  let token = '';
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (
    req.method === 'GET' &&
    urlObj &&
    urlObj.pathname === '/api/events' &&
    urlObj.searchParams.get('token')
  ) {
    token = urlObj.searchParams.get('token').trim();
  }
  if (!token) return null;
  const session = db.prepare('SELECT user_id FROM sessions WHERE token = ?').get(token);
  if (!session) return null;
  const user = db.prepare('SELECT id, email, email_confirmed_at FROM auth_users WHERE id = ?').get(session.user_id);
  const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(session.user_id);
  if (!user || !profile) return null;
  return { token, user, profile };
}

function formatProfile(profile, email = undefined) {
  const uni = profile.university_id
    ? parseUniversity(db.prepare('SELECT * FROM universities WHERE id = ?').get(profile.university_id))
    : null;
  const out = {
    id: profile.id,
    first_name: profile.first_name,
    avatar_url: profile.avatar_url,
    university_id: profile.university_id,
    verification_status: profile.verification_status,
    role: profile.role,
    created_at: profile.created_at,
    university: uni,
  };
  if (email !== undefined) out.email = email;
  return out;
}

function hydrateListing(row) {
  const images = db
    .prepare('SELECT id, listing_id, url, position FROM listing_images WHERE listing_id = ? ORDER BY position ASC')
    .all(row.id);
  const university = parseUniversity(db.prepare('SELECT * FROM universities WHERE id = ?').get(row.university_id));
  const category = db.prepare('SELECT * FROM categories WHERE id = ?').get(row.category_id);
  let seller = null;
  if (row.seller_id) {
    const p = db.prepare('SELECT id, first_name, avatar_url, university_id, verification_status FROM profiles WHERE id = ?').get(row.seller_id);
    if (p) {
      // Public-safe profile only: NEVER email, role, or private fields
      seller = {
        id: p.id,
        first_name: p.first_name,
        avatar_url: p.avatar_url,
        university_id: p.university_id,
        is_verified: p.verification_status === 'verified',
      };
    }
  }
  return {
    id: row.id,
    seller_id: row.seller_id,
    university_id: row.university_id,
    category_id: row.category_id,
    title: row.title,
    description: row.description,
    listing_type: row.listing_type,
    price_azn: Number(row.price_azn),
    rent_period: row.rent_period,
    condition: row.condition,
    course: row.course,
    status: row.status,
    is_demo: Boolean(row.is_demo),
    created_at: row.created_at,
    updated_at: row.updated_at,
    images,
    university,
    category,
    seller,
  };
}

function getUnreadCount(userId) {
  const row = db.prepare(`
    SELECT COUNT(*) AS c
    FROM messages m
    JOIN conversations c ON c.id = m.conversation_id
    WHERE (c.buyer_id = ? OR c.seller_id = ?)
      AND m.sender_id <> ?
      AND m.read_at IS NULL
  `).get(userId, userId, userId);
  return Number(row?.c || 0);
}

function hydrateConversation(c, currentUserId) {
  const listingRow = db.prepare('SELECT * FROM listings WHERE id = ?').get(c.listing_id);
  const listingImg = listingRow
    ? db.prepare('SELECT url FROM listing_images WHERE listing_id = ? ORDER BY position ASC LIMIT 1').get(listingRow.id)
    : null;
  const otherId = c.buyer_id === currentUserId ? c.seller_id : c.buyer_id;
  const otherProfile = db.prepare('SELECT id, first_name, avatar_url, university_id, verification_status FROM profiles WHERE id = ?').get(otherId);
  const lastMessage = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1').get(c.id);
  const unread = db.prepare(
    'SELECT COUNT(*) AS c FROM messages WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL'
  ).get(c.id, currentUserId);

  return {
    id: c.id,
    listing_id: c.listing_id,
    buyer_id: c.buyer_id,
    seller_id: c.seller_id,
    created_at: c.created_at,
    listing: listingRow
      ? {
          id: listingRow.id,
          title: listingRow.title,
          price_azn: Number(listingRow.price_azn),
          listing_type: listingRow.listing_type,
          rent_period: listingRow.rent_period,
          status: listingRow.status,
          image_url: listingImg?.url || null,
        }
      : null,
    other_user: otherProfile
      ? {
          id: otherProfile.id,
          first_name: otherProfile.first_name,
          avatar_url: otherProfile.avatar_url,
          university_id: otherProfile.university_id,
          is_verified: otherProfile.verification_status === 'verified',
        }
      : null,
    last_message: lastMessage || null,
    unread_count: Number(unread?.c || 0),
  };
}

// Serve uploaded images safely
function serveUpload(res, filename) {
  const safeName = path.basename(filename);
  const fullPath = path.join(UPLOADS_DIR, safeName);
  if (!fs.existsSync(fullPath)) {
    res.writeHead(404);
    return res.end('Not found');
  }
  const ext = path.extname(safeName).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.writeHead(200, {
    'Content-Type': mime,
    'Cache-Control': 'public, max-age=86400',
    'Access-Control-Allow-Origin': '*',
  });
  fs.createReadStream(fullPath).pipe(res);
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,DELETE,OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type,Authorization',
    });
    return res.end();
  }

  const urlObj = new URL(req.url || '/', `http://localhost:${PORT}`);
  const pathname = urlObj.pathname;

  try {
    // Uploaded files
    if (req.method === 'GET' && pathname.startsWith('/uploads/')) {
      return serveUpload(res, pathname.slice('/uploads/'.length));
    }

    // SSE Realtime stream
    if (req.method === 'GET' && pathname === '/api/events') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      res.writeHead(200, {
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache',
        Connection: 'keep-alive',
        'Access-Control-Allow-Origin': '*',
      });
      res.write('event: connected\ndata: {"ok":true}\n\n');
      if (!sseClients.has(auth.user.id)) sseClients.set(auth.user.id, new Set());
      sseClients.get(auth.user.id).add(res);
      const keepAlive = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(keepAlive);
        }
      }, 25000);
      req.on('close', () => {
        clearInterval(keepAlive);
        sseClients.get(auth.user.id)?.delete(res);
      });
      return;
    }

    // Health
    if (req.method === 'GET' && pathname === '/api/health') {
      return sendJson(res, 200, { ok: true, mode: 'local-sqlite' });
    }

    // ========================================================
    // PUBLIC: Universities & Categories
    // ========================================================
    if (req.method === 'GET' && pathname === '/api/universities') {
      const includeInactive = urlObj.searchParams.get('all') === '1';
      const auth = getAuthUser(req, urlObj);
      const rows =
        includeInactive && auth?.profile.role === 'admin'
          ? db.prepare('SELECT * FROM universities ORDER BY short_name ASC').all()
          : db.prepare('SELECT * FROM universities WHERE is_active = 1 ORDER BY short_name ASC').all();
      return sendJson(res, 200, rows.map(parseUniversity));
    }

    if (req.method === 'GET' && pathname === '/api/categories') {
      const rows = db.prepare('SELECT * FROM categories ORDER BY rowid ASC').all();
      return sendJson(res, 200, rows);
    }

    // ========================================================
    // AUTH
    // ========================================================
    if (req.method === 'POST' && pathname === '/api/auth/check-email') {
      const body = await readJson(req);
      const result = validateRegistrationEmail(body.email);
      return sendJson(res, 200, result);
    }

    if (req.method === 'POST' && pathname === '/api/auth/signup') {
      const body = await readJson(req);
      const rawEmail = typeof body.email === 'string' ? body.email.trim() : '';
      const email = rawEmail.toLowerCase();
      const password = String(body.password || '');
      const firstName = String(body.first_name || '').trim();
      let universityId = body.university_id ? String(body.university_id) : null;

      // Authoritative registration domain enforcement (identical to Supabase Auth boundary)
      const domainCheck = validateRegistrationEmail(typeof body.email === 'string' ? body.email : null);
      if (!domainCheck.allowed) {
        if (domainCheck.reason === 'malformed_email') {
          return sendJson(res, 400, {
            error: 'INVALID_EMAIL: Please enter a valid university email address.',
            code: 'INVALID_EMAIL',
            reason: 'malformed_email',
          });
        }
        return sendJson(res, 403, {
          error: 'UNIVERSITY_EMAIL_REQUIRED: UniMarket registration is restricted to official university student email addresses.',
          code: 'UNIVERSITY_EMAIL_REQUIRED',
          reason: domainCheck.reason,
        });
      }

      if (password.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters' });
      if (!firstName) return sendJson(res, 400, { error: 'First name is required' });
      if (db.prepare('SELECT id FROM auth_users WHERE email = ?').get(email)) {
        return sendJson(res, 409, { error: 'Email already registered' });
      }
      if (!universityId && domainCheck.matched_university) {
        universityId = domainCheck.matched_university.id;
      }
      if (universityId && !db.prepare('SELECT id FROM universities WHERE id = ? AND is_active = 1').get(universityId)) {
        return sendJson(res, 400, { error: 'Invalid university' });
      }

      const userId = uid();
      const confirmToken = crypto.randomBytes(24).toString('hex');
      const ts = nowIso();
      db.prepare(
        'INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, confirmation_token, created_at) VALUES (?, ?, ?, NULL, ?, ?)'
      ).run(userId, email, hashPassword(password), confirmToken, ts);
      db.prepare(
        "INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, ?, NULL, ?, 'none', 'user', ?)"
      ).run(userId, firstName.slice(0, 80), universityId, ts);

      const sessionToken = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(sessionToken, userId, ts);
      const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId);

      return sendJson(res, 201, {
        token: sessionToken,
        user: { id: userId, email, email_confirmed: false },
        profile: formatProfile(profile, email),
        // In local dev mode there is no SMTP server, so we return the confirmation token
        // so the UI (and automated tests) can complete email confirmation.
        confirmation_token: confirmToken,
      });
    }

    if (req.method === 'POST' && pathname === '/api/auth/confirm') {
      const body = await readJson(req);
      const token = String(body.token || '').trim();
      if (!token) return sendJson(res, 400, { error: 'Confirmation token is required' });
      const user = db.prepare('SELECT id, email FROM auth_users WHERE confirmation_token = ?').get(token);
      if (!user) return sendJson(res, 400, { error: 'Invalid or expired confirmation token' });
      db.prepare('UPDATE auth_users SET email_confirmed_at = ?, confirmation_token = NULL WHERE id = ?').run(nowIso(), user.id);
      return sendJson(res, 200, { ok: true, email: user.email });
    }

    if (req.method === 'POST' && pathname === '/api/auth/login') {
      const body = await readJson(req);
      const email = String(body.email || '').trim().toLowerCase();
      const password = String(body.password || '');
      const user = db.prepare('SELECT * FROM auth_users WHERE email = ?').get(email);
      if (!user || !verifyPassword(password, user.password_hash)) {
        return sendJson(res, 401, { error: 'Invalid email or password' });
      }
      const sessionToken = crypto.randomBytes(32).toString('hex');
      db.prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)').run(sessionToken, user.id, nowIso());
      const profile = db.prepare('SELECT * FROM profiles WHERE id = ?').get(user.id);
      return sendJson(res, 200, {
        token: sessionToken,
        user: { id: user.id, email: user.email, email_confirmed: Boolean(user.email_confirmed_at) },
        profile: formatProfile(profile, user.email),
      });
    }

    if (req.method === 'POST' && pathname === '/api/auth/logout') {
      const auth = getAuthUser(req, urlObj);
      if (auth) db.prepare('DELETE FROM sessions WHERE token = ?').run(auth.token);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'POST' && pathname === '/api/auth/reset-request') {
      const body = await readJson(req);
      const email = String(body.email || '').trim().toLowerCase();
      const user = db.prepare('SELECT id FROM auth_users WHERE email = ?').get(email);
      if (!user) return sendJson(res, 200, { ok: true });
      const resetToken = crypto.randomBytes(24).toString('hex');
      db.prepare('UPDATE auth_users SET reset_token = ? WHERE id = ?').run(resetToken, user.id);
      return sendJson(res, 200, { ok: true, reset_token: resetToken });
    }

    if (req.method === 'POST' && pathname === '/api/auth/reset-confirm') {
      const body = await readJson(req);
      const token = String(body.token || '').trim();
      const password = String(body.password || '');
      if (password.length < 6) return sendJson(res, 400, { error: 'Password must be at least 6 characters' });
      const user = db.prepare('SELECT id FROM auth_users WHERE reset_token = ?').get(token);
      if (!user) return sendJson(res, 400, { error: 'Invalid or expired reset token' });
      db.prepare('UPDATE auth_users SET password_hash = ?, reset_token = NULL WHERE id = ?').run(hashPassword(password), user.id);
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === 'GET' && pathname === '/api/auth/me') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      return sendJson(res, 200, {
        user: { id: auth.user.id, email: auth.user.email, email_confirmed: Boolean(auth.user.email_confirmed_at) },
        profile: formatProfile(auth.profile, auth.user.email),
        unread_count: getUnreadCount(auth.user.id),
      });
    }

    // ========================================================
    // PROFILE
    // ========================================================
    if (req.method === 'PATCH' && pathname === '/api/profile') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJson(req);

      // Strictly enforce: non-admins can NEVER change their own role or verification_status
      if (
        auth.profile.role !== 'admin' &&
        (Object.prototype.hasOwnProperty.call(body, 'role') ||
          Object.prototype.hasOwnProperty.call(body, 'verification_status'))
      ) {
        return sendJson(res, 403, { error: 'Cannot modify role or verification_status' });
      }

      const firstName = body.first_name !== undefined ? String(body.first_name).trim().slice(0, 80) : auth.profile.first_name;
      const avatarUrl = body.avatar_url !== undefined ? (body.avatar_url ? String(body.avatar_url) : null) : auth.profile.avatar_url;
      const universityId =
        body.university_id !== undefined ? (body.university_id ? String(body.university_id) : null) : auth.profile.university_id;

      if (!firstName) return sendJson(res, 400, { error: 'First name is required' });
      if (
        auth.profile.role !== 'admin' &&
        auth.profile.verification_status === 'verified' &&
        universityId !== auth.profile.university_id
      ) {
        return sendJson(res, 403, { error: 'Verified students cannot change their university without admin approval' });
      }
      if (universityId && !db.prepare('SELECT id FROM universities WHERE id = ? AND is_active = 1').get(universityId)) {
        return sendJson(res, 400, { error: 'Invalid university' });
      }

      db.prepare('UPDATE profiles SET first_name = ?, avatar_url = ?, university_id = ? WHERE id = ?').run(
        firstName,
        avatarUrl,
        universityId,
        auth.user.id
      );
      const updated = db.prepare('SELECT * FROM profiles WHERE id = ?').get(auth.user.id);
      return sendJson(res, 200, formatProfile(updated, auth.user.email));
    }

    if (req.method === 'DELETE' && pathname === '/api/profile') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      db.prepare('DELETE FROM auth_users WHERE id = ?').run(auth.user.id);
      return sendJson(res, 200, { ok: true });
    }

    // ========================================================
    // VERIFICATION (strict exact active domain match; no generic providers)
    // ========================================================
    if (req.method === 'GET' && pathname === '/api/verify/check-domain') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const emailDomain = extractEmailDomain(auth.user.email) || '';
      const isGeneric = GENERIC_EMAIL_DOMAINS.has(emailDomain);
      let matchedUni = null;
      if (emailDomain && isValidDomain(emailDomain) && !isGeneric) {
        const row = db
          .prepare(`
            SELECT u.* FROM university_domains d
            JOIN universities u ON u.id = d.university_id
            WHERE d.domain = ? AND d.is_active = 1 AND u.is_active = 1
            LIMIT 1
          `)
          .get(emailDomain);
        if (row) matchedUni = parseUniversity(row);
      }
      return sendJson(res, 200, {
        email: auth.user.email,
        domain: emailDomain,
        email_confirmed: Boolean(auth.user.email_confirmed_at),
        is_generic: isGeneric,
        matched_university: matchedUni,
      });
    }

    if (req.method === 'POST' && pathname === '/api/verify') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      if (auth.profile.verification_status === 'verified') {
        return sendJson(res, 200, { status: 'verified', method: 'email' });
      }
      if (auth.profile.verification_status === 'pending') {
        return sendJson(res, 409, { error: 'A verification request is already pending review' });
      }
      const body = await readJson(req);
      const universityId = String(body.university_id || '');
      const faculty = String(body.faculty || '').trim();
      const noteText = String(body.note || '').trim();
      const uniRow = db.prepare('SELECT * FROM universities WHERE id = ? AND is_active = 1').get(universityId);
      if (!uniRow) return sendJson(res, 400, { error: 'Invalid university' });

      const emailDomain = extractEmailDomain(auth.user.email) || '';
      const isGeneric = GENERIC_EMAIL_DOMAINS.has(emailDomain);
      if (!emailDomain || isGeneric) {
        return sendJson(res, 403, {
          error: 'UNIVERSITY_EMAIL_REQUIRED: Generic email providers cannot submit student verification requests.',
          code: 'UNIVERSITY_EMAIL_REQUIRED',
          reason: isGeneric ? 'generic_provider' : 'malformed_email',
        });
      }
      // STRICT EXACT match against active admin-approved university_domains only.
      // Requires confirmed email ownership; lookalikes, subdomains, inactive domains, and generic providers never match.
      const matchedDomain =
        Boolean(auth.user.email_confirmed_at)
          ? db
              .prepare('SELECT id FROM university_domains WHERE university_id = ? AND domain = ? AND is_active = 1')
              .get(universityId, emailDomain)
          : null;
      const isMatch = Boolean(matchedDomain);

      const combinedNote = [faculty ? `Fakültə: ${faculty}` : '', noteText].filter(Boolean).join('\n').slice(0, 1000);
      const reqId = uid();
      const ts = nowIso();
      if (isMatch) {
        db.prepare(
          "INSERT INTO verification_requests (id, user_id, university_id, method, note, status, created_at) VALUES (?, ?, ?, 'email', ?, 'approved', ?)"
        ).run(reqId, auth.user.id, universityId, combinedNote || 'Auto-verified by approved university email domain', ts);
        db.prepare("UPDATE profiles SET university_id = ?, verification_status = 'verified' WHERE id = ?").run(universityId, auth.user.id);
        return sendJson(res, 200, { status: 'verified', method: 'email', request_id: reqId });
      } else {
        db.prepare(
          "INSERT INTO verification_requests (id, user_id, university_id, method, note, status, created_at) VALUES (?, ?, ?, 'manual', ?, 'pending', ?)"
        ).run(reqId, auth.user.id, universityId, combinedNote, ts);
        db.prepare("UPDATE profiles SET university_id = ?, verification_status = 'pending' WHERE id = ?").run(universityId, auth.user.id);
        return sendJson(res, 200, { status: 'pending', method: 'manual', request_id: reqId });
      }
    }

    if (req.method === 'GET' && pathname === '/api/verify/latest') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const row = db
        .prepare('SELECT * FROM verification_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 1')
        .get(auth.user.id);
      return sendJson(res, 200, row || null);
    }

    // ========================================================
    // UPLOADS (JPG, PNG, WebP, max 5 MB)
    // ========================================================
    if (req.method === 'POST' && pathname === '/api/uploads') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const purpose = urlObj.searchParams.get('purpose') || 'listing';
      if (purpose !== 'listing' && purpose !== 'avatar') {
        return sendJson(res, 400, { error: 'Invalid upload purpose' });
      }
      if (purpose === 'listing' && auth.profile.verification_status !== 'verified') {
        return sendJson(res, 403, { error: 'Only verified students can upload listing images' });
      }

      const contentType = String(req.headers['content-type'] || '').split(';')[0].trim().toLowerCase();
      if (!ALLOWED_MIME.has(contentType)) {
        return sendJson(res, 400, { error: 'Only JPG, PNG, and WebP images are allowed' });
      }
      const declaredLen = Number(req.headers['content-length'] || 0);
      if (declaredLen > MAX_UPLOAD_BYTES) {
        return sendJson(res, 400, { error: 'File exceeds 5 MB limit' });
      }

      const buf = await readRaw(req, MAX_UPLOAD_BYTES);
      if (buf.length === 0) return sendJson(res, 400, { error: 'Empty file' });
      if (buf.length > MAX_UPLOAD_BYTES) return sendJson(res, 400, { error: 'File exceeds 5 MB limit' });

      const ext = ALLOWED_MIME.get(contentType);
      const filename = `${purpose}-${auth.user.id.slice(0, 8)}-${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      const uploadsRoot = path.resolve(UPLOADS_DIR);
      const targetPath = path.resolve(uploadsRoot, filename);
      if (!targetPath.startsWith(uploadsRoot + path.sep)) {
        return sendJson(res, 400, { error: 'Invalid upload path' });
      }
      fs.writeFileSync(targetPath, buf);
      return sendJson(res, 201, { url: `/uploads/${filename}` });
    }

    // ========================================================
    // LISTINGS
    // ========================================================
    if (req.method === 'GET' && pathname === '/api/listings') {
      const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();
      const universityId = urlObj.searchParams.get('university_id') || '';
      const categorySlug = urlObj.searchParams.get('category') || '';
      const listingType = urlObj.searchParams.get('type') || '';
      const condition = urlObj.searchParams.get('condition') || '';
      const minPrice = urlObj.searchParams.get('min_price');
      const maxPrice = urlObj.searchParams.get('max_price');
      const sort = urlObj.searchParams.get('sort') || 'newest';
      const mine = urlObj.searchParams.get('mine') === '1';
      const offset = Math.max(0, Number(urlObj.searchParams.get('offset') || 0));
      const limit = Math.min(50, Math.max(1, Number(urlObj.searchParams.get('limit') || 12)));

      const where = [];
      const params = [];

      if (mine) {
        const auth = getAuthUser(req, urlObj);
        if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
        where.push('seller_id = ?');
        params.push(auth.user.id);
      } else {
        where.push("status IN ('active', 'reserved')");
      }

      if (q) {
        where.push('(LOWER(title) LIKE ? OR LOWER(description) LIKE ? OR LOWER(COALESCE(course, \'\')) LIKE ?)');
        const like = `%${q}%`;
        params.push(like, like, like);
      }
      if (universityId) {
        where.push('university_id = ?');
        params.push(universityId);
      }
      if (categorySlug) {
        const cat = db.prepare('SELECT id FROM categories WHERE slug = ? OR id = ?').get(categorySlug, categorySlug);
        if (!cat) return sendJson(res, 200, { items: [], total: 0 });
        where.push('category_id = ?');
        params.push(cat.id);
      }
      if (listingType === 'sale' || listingType === 'rent') {
        where.push('listing_type = ?');
        params.push(listingType);
      }
      if (['new', 'like_new', 'good', 'used'].includes(condition)) {
        where.push('condition = ?');
        params.push(condition);
      }
      if (minPrice !== null && minPrice !== '' && Number.isFinite(Number(minPrice))) {
        where.push('price_azn >= ?');
        params.push(Number(minPrice));
      }
      if (maxPrice !== null && maxPrice !== '' && Number.isFinite(Number(maxPrice))) {
        where.push('price_azn <= ?');
        params.push(Number(maxPrice));
      }

      const orderBy =
        sort === 'price_asc'
          ? 'price_azn ASC, created_at DESC'
          : sort === 'price_desc'
            ? 'price_azn DESC, created_at DESC'
            : 'created_at DESC';

      const whereSql = where.length ? `WHERE ${where.join(' AND ')}` : '';
      const total = db.prepare(`SELECT COUNT(*) AS c FROM listings ${whereSql}`).get(...params).c;
      const rows = db
        .prepare(`SELECT * FROM listings ${whereSql} ORDER BY ${orderBy} LIMIT ? OFFSET ?`)
        .all(...params, limit, offset);

      return sendJson(res, 200, {
        items: rows.map(hydrateListing),
        total: Number(total),
      });
    }

    if (req.method === 'POST' && pathname === '/api/listings') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      if (auth.profile.verification_status !== 'verified') {
        return sendJson(res, 403, { error: 'Only verified students can create listings' });
      }
      const body = await readJson(req);
      const title = String(body.title || '').trim();
      const description = String(body.description || '').trim();
      const listingType = body.listing_type === 'rent' ? 'rent' : 'sale';
      const rentPeriod = listingType === 'rent' ? (body.rent_period === 'term' ? 'term' : 'month') : null;
      const priceAzn = Number(body.price_azn);
      const condition = String(body.condition || '');
      const course = body.course ? String(body.course).trim().slice(0, 120) : null;
      const universityId = String(body.university_id || '');
      const categoryId = String(body.category_id || '');
      const images = Array.isArray(body.images) ? body.images.slice(0, 5) : [];

      if (title.length < 2 || title.length > 120) return sendJson(res, 400, { error: 'Title must be 2-120 characters' });
      if (description.length < 5) return sendJson(res, 400, { error: 'Description must be at least 5 characters' });
      if (!Number.isFinite(priceAzn) || priceAzn < 0 || priceAzn > 100000) return sendJson(res, 400, { error: 'Invalid price' });
      if (!['new', 'like_new', 'good', 'used'].includes(condition)) return sendJson(res, 400, { error: 'Invalid condition' });
      if (!db.prepare('SELECT id FROM universities WHERE id = ?').get(universityId)) return sendJson(res, 400, { error: 'Invalid university' });
      if (!db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)) return sendJson(res, 400, { error: 'Invalid category' });

      const id = uid();
      const ts = nowIso();
      db.prepare(`
        INSERT INTO listings (id, seller_id, university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)
      `).run(id, auth.user.id, universityId, categoryId, title, description, listingType, priceAzn, rentPeriod, condition, course, ts, ts);

      const insImg = db.prepare('INSERT INTO listing_images (id, listing_id, url, position) VALUES (?, ?, ?, ?)');
      images.forEach((url, idx) => {
        if (typeof url === 'string' && url.trim()) insImg.run(uid(), id, url.trim(), idx);
      });

      const created = db.prepare('SELECT * FROM listings WHERE id = ?').get(id);
      return sendJson(res, 201, hydrateListing(created));
    }

    const listingMatch = pathname.match(/^\/api\/listings\/([^/]+)$/);
    if (listingMatch) {
      const listingId = decodeURIComponent(listingMatch[1]);
      const row = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId);
      if (!row) return sendJson(res, 404, { error: 'Listing not found' });

      if (req.method === 'GET') {
        const auth = getAuthUser(req, urlObj);
        const canSee =
          row.status === 'active' ||
          row.status === 'reserved' ||
          (auth && (row.seller_id === auth.user.id || auth.profile.role === 'admin'));
        if (!canSee) return sendJson(res, 404, { error: 'Listing not found' });
        return sendJson(res, 200, hydrateListing(row));
      }

      if (req.method === 'PATCH') {
        const auth = getAuthUser(req, urlObj);
        if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
        const isOwner = row.seller_id === auth.user.id;
        const isAdmin = auth.profile.role === 'admin';
        if (!isOwner && !isAdmin) return sendJson(res, 403, { error: 'Forbidden' });

        const body = await readJson(req);
        const nextStatus = body.status ?? row.status;
        if (isOwner && !isAdmin && !['active', 'reserved', 'closed'].includes(nextStatus)) {
          return sendJson(res, 403, { error: 'Invalid status' });
        }
        if (!['active', 'reserved', 'closed', 'hidden'].includes(nextStatus)) {
          return sendJson(res, 400, { error: 'Invalid status' });
        }

        if (!isOwner && isAdmin) {
          // Admin moderates status only
          db.prepare('UPDATE listings SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, nowIso(), listingId);
        } else {
          if (body.title !== undefined && typeof body.title !== 'string') {
            return sendJson(res, 400, { error: 'Title must be 2-120 characters' });
          }
          const title = body.title !== undefined ? body.title.trim() : row.title;
          if (title.length < 2 || title.length > 120) {
            return sendJson(res, 400, { error: 'Title must be 2-120 characters' });
          }

          if (body.description !== undefined && typeof body.description !== 'string') {
            return sendJson(res, 400, { error: 'Description must be 5-3000 characters' });
          }
          const description = body.description !== undefined ? body.description.trim() : row.description;
          if (description.length < 5 || description.length > 3000) {
            return sendJson(res, 400, { error: 'Description must be 5-3000 characters' });
          }

          if (body.listing_type !== undefined && !['sale', 'rent'].includes(body.listing_type)) {
            return sendJson(res, 400, { error: 'Invalid listing type' });
          }
          const listingType = body.listing_type !== undefined ? body.listing_type : row.listing_type;

          let rentPeriod = null;
          if (listingType === 'rent') {
            const rawRentPeriod = body.rent_period !== undefined ? body.rent_period : (row.rent_period || 'month');
            if (rawRentPeriod !== 'month' && rawRentPeriod !== 'term') {
              return sendJson(res, 400, { error: 'Invalid rent period' });
            }
            rentPeriod = rawRentPeriod;
          }

          const priceAzn = body.price_azn !== undefined ? Number(body.price_azn) : Number(row.price_azn);
          if (
            body.price_azn === null ||
            body.price_azn === '' ||
            typeof body.price_azn === 'boolean' ||
            !Number.isFinite(priceAzn) ||
            priceAzn < 0 ||
            priceAzn > 100000
          ) {
            return sendJson(res, 400, { error: 'Invalid price' });
          }

          if (body.condition !== undefined && typeof body.condition !== 'string') {
            return sendJson(res, 400, { error: 'Invalid condition' });
          }
          const condition = body.condition !== undefined ? body.condition : row.condition;
          if (!['new', 'like_new', 'good', 'used'].includes(condition)) {
            return sendJson(res, 400, { error: 'Invalid condition' });
          }

          const course = body.course !== undefined ? (body.course ? String(body.course).trim().slice(0, 120) : null) : row.course;

          if (body.university_id !== undefined && typeof body.university_id !== 'string') {
            return sendJson(res, 400, { error: 'Invalid university' });
          }
          const universityId = body.university_id !== undefined ? body.university_id : row.university_id;
          if (!db.prepare('SELECT id FROM universities WHERE id = ?').get(universityId)) {
            return sendJson(res, 400, { error: 'Invalid university' });
          }

          if (body.category_id !== undefined && typeof body.category_id !== 'string') {
            return sendJson(res, 400, { error: 'Invalid category' });
          }
          const categoryId = body.category_id !== undefined ? body.category_id : row.category_id;
          if (!db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId)) {
            return sendJson(res, 400, { error: 'Invalid category' });
          }

          db.prepare(`
            UPDATE listings
            SET title = ?, description = ?, listing_type = ?, rent_period = ?, price_azn = ?,
                condition = ?, course = ?, university_id = ?, category_id = ?, status = ?, updated_at = ?
            WHERE id = ?
          `).run(title, description, listingType, rentPeriod, priceAzn, condition, course, universityId, categoryId, nextStatus, nowIso(), listingId);

          if (Array.isArray(body.images)) {
            db.prepare('DELETE FROM listing_images WHERE listing_id = ?').run(listingId);
            const insImg = db.prepare('INSERT INTO listing_images (id, listing_id, url, position) VALUES (?, ?, ?, ?)');
            body.images.slice(0, 5).forEach((url, idx) => {
              if (typeof url === 'string' && url.trim()) insImg.run(uid(), listingId, url.trim(), idx);
            });
          }
        }
        return sendJson(res, 200, hydrateListing(db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId)));
      }

      if (req.method === 'DELETE') {
        const auth = getAuthUser(req, urlObj);
        if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
        if (row.seller_id !== auth.user.id && auth.profile.role !== 'admin') {
          return sendJson(res, 403, { error: 'Forbidden' });
        }
        db.prepare('DELETE FROM listings WHERE id = ?').run(listingId);
        return sendJson(res, 200, { ok: true });
      }
    }

    // ========================================================
    // FAVORITES
    // ========================================================
    if (req.method === 'GET' && pathname === '/api/favorites') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const rows = db.prepare(`
        SELECT l.* FROM favorites f
        JOIN listings l ON l.id = f.listing_id
        WHERE f.user_id = ?
        ORDER BY f.created_at DESC
      `).all(auth.user.id);
      return sendJson(res, 200, rows.map(hydrateListing));
    }

    if (req.method === 'GET' && pathname === '/api/favorites/ids') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const rows = db.prepare('SELECT listing_id FROM favorites WHERE user_id = ?').all(auth.user.id);
      return sendJson(res, 200, rows.map((r) => r.listing_id));
    }

    const favMatch = pathname.match(/^\/api\/favorites\/([^/]+)$/);
    if (favMatch) {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const listingId = decodeURIComponent(favMatch[1]);
      if (req.method === 'POST') {
        const listing = db.prepare('SELECT id, seller_id, status FROM listings WHERE id = ?').get(listingId);
        const canSee =
          listing &&
          (listing.status === 'active' ||
            listing.status === 'reserved' ||
            listing.seller_id === auth.user.id ||
            auth.profile.role === 'admin');
        if (!canSee) {
          return sendJson(res, 404, { error: 'Listing not found' });
        }
        db.prepare('INSERT OR IGNORE INTO favorites (user_id, listing_id, created_at) VALUES (?, ?, ?)').run(auth.user.id, listingId, nowIso());
        return sendJson(res, 200, { ok: true });
      }
      if (req.method === 'DELETE') {
        db.prepare('DELETE FROM favorites WHERE user_id = ? AND listing_id = ?').run(auth.user.id, listingId);
        return sendJson(res, 200, { ok: true });
      }
    }

    // ========================================================
    // CONVERSATIONS & MESSAGES (strictly participants only)
    // ========================================================
    if (req.method === 'GET' && pathname === '/api/conversations') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const rows = db
        .prepare('SELECT * FROM conversations WHERE buyer_id = ? OR seller_id = ? ORDER BY created_at DESC')
        .all(auth.user.id, auth.user.id);
      const hydrated = rows.map((c) => hydrateConversation(c, auth.user.id));
      hydrated.sort((a, b) => {
        const ta = a.last_message?.created_at || a.created_at;
        const tb = b.last_message?.created_at || b.created_at;
        return tb.localeCompare(ta);
      });
      return sendJson(res, 200, hydrated);
    }

    if (req.method === 'POST' && pathname === '/api/conversations') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      if (auth.profile.verification_status !== 'verified') {
        return sendJson(res, 403, { error: 'Only verified students can start conversations' });
      }
      const body = await readJson(req);
      const listingId = String(body.listing_id || '');
      const listing = db.prepare('SELECT * FROM listings WHERE id = ?').get(listingId);
      if (!listing || listing.is_demo || !listing.seller_id) {
        return sendJson(res, 400, { error: 'Cannot message this listing' });
      }
      if (!['active', 'reserved'].includes(listing.status)) {
        return sendJson(res, 400, { error: 'Listing is not available for messaging' });
      }
      if (listing.seller_id === auth.user.id) {
        return sendJson(res, 400, { error: 'Cannot message your own listing' });
      }
      let convo = db
        .prepare('SELECT * FROM conversations WHERE listing_id = ? AND buyer_id = ?')
        .get(listingId, auth.user.id);
      if (!convo) {
        const id = uid();
        db.prepare(
          'INSERT INTO conversations (id, listing_id, buyer_id, seller_id, created_at) VALUES (?, ?, ?, ?, ?)'
        ).run(id, listingId, auth.user.id, listing.seller_id, nowIso());
        convo = db.prepare('SELECT * FROM conversations WHERE id = ?').get(id);
      }
      return sendJson(res, 200, hydrateConversation(convo, auth.user.id));
    }

    const convoMsgsMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/messages$/);
    if (convoMsgsMatch) {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const convoId = decodeURIComponent(convoMsgsMatch[1]);
      const convo = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convoId);
      if (!convo) return sendJson(res, 404, { error: 'Conversation not found' });
      if (convo.buyer_id !== auth.user.id && convo.seller_id !== auth.user.id) {
        return sendJson(res, 403, { error: 'Forbidden' });
      }

      if (req.method === 'GET') {
        const msgs = db.prepare('SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC').all(convoId);
        return sendJson(res, 200, msgs);
      }

      if (req.method === 'POST') {
        if (auth.profile.verification_status !== 'verified') {
          return sendJson(res, 403, { error: 'Only verified students can send messages' });
        }
        const body = await readJson(req);
        const text = String(body.body || '').trim();
        if (!text || text.length > 2000) return sendJson(res, 400, { error: 'Message body must be 1-2000 characters' });
        const id = uid();
        const ts = nowIso();
        db.prepare('INSERT INTO messages (id, conversation_id, sender_id, body, created_at, read_at) VALUES (?, ?, ?, ?, ?, NULL)').run(
          id,
          convoId,
          auth.user.id,
          text,
          ts
        );
        const msg = db.prepare('SELECT * FROM messages WHERE id = ?').get(id);
        const recipientId = convo.buyer_id === auth.user.id ? convo.seller_id : convo.buyer_id;
        pushEvent(recipientId, 'new_message', msg);
        pushEvent(auth.user.id, 'new_message', msg);
        return sendJson(res, 201, msg);
      }
    }

    const convoReadMatch = pathname.match(/^\/api\/conversations\/([^/]+)\/read$/);
    if (req.method === 'POST' && convoReadMatch) {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const convoId = decodeURIComponent(convoReadMatch[1]);
      const convo = db.prepare('SELECT * FROM conversations WHERE id = ?').get(convoId);
      if (!convo) return sendJson(res, 404, { error: 'Conversation not found' });
      if (convo.buyer_id !== auth.user.id && convo.seller_id !== auth.user.id) {
        return sendJson(res, 403, { error: 'Forbidden' });
      }
      db.prepare('UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL').run(
        nowIso(),
        convoId,
        auth.user.id
      );
      return sendJson(res, 200, { unread_count: getUnreadCount(auth.user.id) });
    }

    // ========================================================
    // REPORTS
    // ========================================================
    if (req.method === 'POST' && pathname === '/api/reports') {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      const body = await readJson(req);
      const listingId = String(body.listing_id || '');
      const reason = String(body.reason || '').trim();
      const details = body.details ? String(body.details).trim().slice(0, 1000) : null;
      if (!reason) return sendJson(res, 400, { error: 'Reason is required' });
      if (!db.prepare('SELECT id FROM listings WHERE id = ?').get(listingId)) {
        return sendJson(res, 404, { error: 'Listing not found' });
      }
      const id = uid();
      db.prepare(
        "INSERT INTO reports (id, listing_id, reporter_id, reason, details, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)"
      ).run(id, listingId, auth.user.id, reason, details, nowIso());
      return sendJson(res, 201, { id, ok: true });
    }

    // ========================================================
    // ADMIN (role === 'admin' strictly enforced)
    // ========================================================
    if (pathname.startsWith('/api/admin/')) {
      const auth = getAuthUser(req, urlObj);
      if (!auth) return sendJson(res, 401, { error: 'Unauthorized' });
      if (auth.profile.role !== 'admin') return sendJson(res, 403, { error: 'Admin access required' });

      if (req.method === 'GET' && pathname === '/api/admin/users') {
        const rows = db.prepare(`
          SELECT p.id, p.first_name, p.university_id, p.verification_status, p.role, p.created_at,
                 u.short_name AS uni_short,
                 (SELECT COUNT(*) FROM listings l WHERE l.seller_id = p.id) AS listing_count
          FROM profiles p
          LEFT JOIN universities u ON u.id = p.university_id
          ORDER BY p.created_at DESC
        `).all();
        return sendJson(res, 200, rows);
      }

      if (req.method === 'GET' && pathname === '/api/admin/domains') {
        const rows = db.prepare(`
          SELECT d.*, u.name AS uni_name, u.short_name AS uni_short,
                 cp.first_name AS created_by_name, up.first_name AS updated_by_name
          FROM university_domains d
          JOIN universities u ON u.id = d.university_id
          LEFT JOIN profiles cp ON cp.id = d.created_by
          LEFT JOIN profiles up ON up.id = d.updated_by
          ORDER BY u.short_name ASC, d.domain ASC
        `).all();
        return sendJson(
          res,
          200,
          rows.map((r) => ({ ...r, is_active: Boolean(r.is_active) }))
        );
      }

      if (req.method === 'POST' && pathname === '/api/admin/domains') {
        const body = await readJson(req);
        const universityId = String(body.university_id || '');
        const domain = normalizeDomain(body.domain || '');
        if (!db.prepare('SELECT id FROM universities WHERE id = ?').get(universityId)) {
          return sendJson(res, 400, { error: 'Invalid university' });
        }
        if (!isValidDomain(domain)) {
          return sendJson(res, 400, { error: 'Invalid domain format' });
        }
        if (GENERIC_EMAIL_DOMAINS.has(domain)) {
          return sendJson(res, 400, { error: 'Generic email providers cannot be approved as university domains' });
        }
        if (db.prepare('SELECT id FROM university_domains WHERE domain = ?').get(domain)) {
          return sendJson(res, 409, { error: 'Domain already exists' });
        }
        const id = uid();
        const ts = nowIso();
        db.prepare(
          'INSERT INTO university_domains (id, university_id, domain, is_active, created_by, updated_by, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?, ?)'
        ).run(id, universityId, domain, auth.user.id, auth.user.id, ts, ts);
        syncUniDomainsArray(universityId);
        logDomainAudit({ domain_id: id, university_id: universityId, domain, action: 'created', actor_id: auth.user.id, details: 'Added domain' });
        const created = db.prepare(`
          SELECT d.*, u.name AS uni_name, u.short_name AS uni_short,
                 cp.first_name AS created_by_name, up.first_name AS updated_by_name
          FROM university_domains d
          JOIN universities u ON u.id = d.university_id
          LEFT JOIN profiles cp ON cp.id = d.created_by
          LEFT JOIN profiles up ON up.id = d.updated_by
          WHERE d.id = ?
        `).get(id);
        return sendJson(res, 201, { ...created, is_active: Boolean(created.is_active) });
      }

      const domMatch = pathname.match(/^\/api\/admin\/domains\/([^/]+)$/);
      if (domMatch) {
        const domainId = decodeURIComponent(domMatch[1]);
        const row = db.prepare('SELECT * FROM university_domains WHERE id = ?').get(domainId);
        if (!row) return sendJson(res, 404, { error: 'Domain not found' });

        if (req.method === 'PATCH') {
          const body = await readJson(req);
          const nextDomain = body.domain !== undefined ? normalizeDomain(body.domain) : row.domain;
          const nextUniId = body.university_id !== undefined ? String(body.university_id) : row.university_id;
          const nextActive = body.is_active !== undefined ? (body.is_active ? 1 : 0) : row.is_active;
          if (!isValidDomain(nextDomain)) return sendJson(res, 400, { error: 'Invalid domain format' });
          if (GENERIC_EMAIL_DOMAINS.has(nextDomain)) {
            return sendJson(res, 400, { error: 'Generic email providers cannot be approved as university domains' });
          }
          if (!db.prepare('SELECT id FROM universities WHERE id = ?').get(nextUniId)) {
            return sendJson(res, 400, { error: 'Invalid university' });
          }
          const dup = db.prepare('SELECT id FROM university_domains WHERE domain = ? AND id <> ?').get(nextDomain, domainId);
          if (dup) return sendJson(res, 409, { error: 'Domain already exists' });

          const ts = nowIso();
          db.prepare(
            'UPDATE university_domains SET university_id = ?, domain = ?, is_active = ?, updated_by = ?, updated_at = ? WHERE id = ?'
          ).run(nextUniId, nextDomain, nextActive, auth.user.id, ts, domainId);
          syncUniDomainsArray(row.university_id);
          if (nextUniId !== row.university_id) syncUniDomainsArray(nextUniId);

          const action =
            nextActive !== row.is_active && nextDomain === row.domain
              ? nextActive ? 'activated' : 'deactivated'
              : 'updated';
          const details =
            action === 'updated'
              ? `Changed from ${row.domain} to ${nextDomain}`
              : action === 'activated' ? 'Activated domain' : 'Deactivated domain';
          logDomainAudit({ domain_id: domainId, university_id: nextUniId, domain: nextDomain, action, actor_id: auth.user.id, details });

          const updated = db.prepare(`
            SELECT d.*, u.name AS uni_name, u.short_name AS uni_short,
                   cp.first_name AS created_by_name, up.first_name AS updated_by_name
            FROM university_domains d
            JOIN universities u ON u.id = d.university_id
            LEFT JOIN profiles cp ON cp.id = d.created_by
            LEFT JOIN profiles up ON up.id = d.updated_by
            WHERE d.id = ?
          `).get(domainId);
          return sendJson(res, 200, { ...updated, is_active: Boolean(updated.is_active) });
        }

        if (req.method === 'DELETE') {
          db.prepare('DELETE FROM university_domains WHERE id = ?').run(domainId);
          syncUniDomainsArray(row.university_id);
          logDomainAudit({ domain_id: null, university_id: row.university_id, domain: row.domain, action: 'deleted', actor_id: auth.user.id, details: 'Deleted domain' });
          return sendJson(res, 200, { ok: true });
        }
      }

      if (req.method === 'GET' && pathname === '/api/admin/domain-audit-logs') {
        const rows = db.prepare(`
          SELECT l.*, u.short_name AS uni_short, p.first_name AS actor_name
          FROM university_domain_audit_logs l
          JOIN universities u ON u.id = l.university_id
          LEFT JOIN profiles p ON p.id = l.actor_id
          ORDER BY l.created_at DESC
          LIMIT 100
        `).all();
        return sendJson(res, 200, rows);
      }

      if (req.method === 'GET' && pathname === '/api/admin/verifications') {
        const rows = db.prepare(`
          SELECT vr.*, p.first_name, u.email, un.name AS uni_name, un.short_name AS uni_short
          FROM verification_requests vr
          JOIN profiles p ON p.id = vr.user_id
          JOIN auth_users u ON u.id = vr.user_id
          JOIN universities un ON un.id = vr.university_id
          ORDER BY CASE vr.status WHEN 'pending' THEN 0 ELSE 1 END, vr.created_at DESC
        `).all();
        return sendJson(res, 200, rows);
      }

      const verMatch = pathname.match(/^\/api\/admin\/verifications\/([^/]+)$/);
      if (req.method === 'PATCH' && verMatch) {
        const reqId = decodeURIComponent(verMatch[1]);
        const body = await readJson(req);
        const decision = body.decision;
        if (!['approved', 'rejected'].includes(decision)) return sendJson(res, 400, { error: 'Invalid decision' });
        const vr = db.prepare('SELECT * FROM verification_requests WHERE id = ?').get(reqId);
        if (!vr) return sendJson(res, 404, { error: 'Not found' });
        db.prepare('UPDATE verification_requests SET status = ?, reviewed_by = ? WHERE id = ?').run(decision, auth.user.id, reqId);
        db.prepare('UPDATE profiles SET verification_status = ?, university_id = ? WHERE id = ?').run(
          decision === 'approved' ? 'verified' : 'rejected',
          decision === 'approved' ? vr.university_id : db.prepare('SELECT university_id FROM profiles WHERE id = ?').get(vr.user_id)?.university_id,
          vr.user_id
        );
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'GET' && pathname === '/api/admin/reports') {
        const rows = db.prepare(`
          SELECT r.*, l.title AS listing_title, l.status AS listing_status, p.first_name AS reporter_name
          FROM reports r
          JOIN listings l ON l.id = r.listing_id
          JOIN profiles p ON p.id = r.reporter_id
          ORDER BY CASE r.status WHEN 'open' THEN 0 ELSE 1 END, r.created_at DESC
        `).all();
        return sendJson(res, 200, rows);
      }

      const repMatch = pathname.match(/^\/api\/admin\/reports\/([^/]+)$/);
      if (req.method === 'PATCH' && repMatch) {
        const repId = decodeURIComponent(repMatch[1]);
        const body = await readJson(req);
        if (!['open', 'reviewed', 'dismissed'].includes(body.status)) return sendJson(res, 400, { error: 'Invalid status' });
        db.prepare('UPDATE reports SET status = ? WHERE id = ?').run(body.status, repId);
        return sendJson(res, 200, { ok: true });
      }

      if (req.method === 'GET' && pathname === '/api/admin/listings') {
        const rows = db.prepare('SELECT * FROM listings ORDER BY created_at DESC').all();
        return sendJson(res, 200, rows.map(hydrateListing));
      }

      if (req.method === 'DELETE' && pathname === '/api/admin/demo-listings') {
        const result = db.prepare('DELETE FROM listings WHERE is_demo = 1').run();
        return sendJson(res, 200, { deleted: Number(result.changes || 0) });
      }

      if (req.method === 'POST' && pathname === '/api/admin/universities') {
        const body = await readJson(req);
        const id = uid();
        const domains = Array.isArray(body.email_domains)
          ? body.email_domains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
          : [];
        db.prepare(
          'INSERT INTO universities (id, name, short_name, city, email_domains, is_active, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
        ).run(id, String(body.name || '').trim(), String(body.short_name || '').trim(), String(body.city || 'Bakı').trim(), JSON.stringify(domains), body.is_active === false ? 0 : 1, nowIso());
        return sendJson(res, 201, parseUniversity(db.prepare('SELECT * FROM universities WHERE id = ?').get(id)));
      }

      const uniMatch = pathname.match(/^\/api\/admin\/universities\/([^/]+)$/);
      if (req.method === 'PATCH' && uniMatch) {
        const uniId = decodeURIComponent(uniMatch[1]);
        const row = db.prepare('SELECT * FROM universities WHERE id = ?').get(uniId);
        if (!row) return sendJson(res, 404, { error: 'Not found' });
        const body = await readJson(req);
        const domains = Array.isArray(body.email_domains)
          ? body.email_domains.map((d) => String(d).trim().toLowerCase()).filter(Boolean)
          : parseUniversity(row).email_domains;
        db.prepare(
          'UPDATE universities SET name = ?, short_name = ?, city = ?, email_domains = ?, is_active = ? WHERE id = ?'
        ).run(
          body.name !== undefined ? String(body.name).trim() : row.name,
          body.short_name !== undefined ? String(body.short_name).trim() : row.short_name,
          body.city !== undefined ? String(body.city).trim() : row.city,
          JSON.stringify(domains),
          body.is_active !== undefined ? (body.is_active ? 1 : 0) : row.is_active,
          uniId
        );
        return sendJson(res, 200, parseUniversity(db.prepare('SELECT * FROM universities WHERE id = ?').get(uniId)));
      }

      if (req.method === 'POST' && pathname === '/api/admin/categories') {
        const body = await readJson(req);
        const id = uid();
        db.prepare('INSERT INTO categories (id, name_az, name_en, slug, icon) VALUES (?, ?, ?, ?, ?)').run(
          id,
          String(body.name_az || '').trim(),
          String(body.name_en || '').trim(),
          String(body.slug || '').trim().toLowerCase(),
          String(body.icon || 'tag').trim()
        );
        return sendJson(res, 201, db.prepare('SELECT * FROM categories WHERE id = ?').get(id));
      }

      const catMatch = pathname.match(/^\/api\/admin\/categories\/([^/]+)$/);
      if (req.method === 'PATCH' && catMatch) {
        const catId = decodeURIComponent(catMatch[1]);
        const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(catId);
        if (!row) return sendJson(res, 404, { error: 'Not found' });
        const body = await readJson(req);
        db.prepare('UPDATE categories SET name_az = ?, name_en = ?, slug = ?, icon = ? WHERE id = ?').run(
          body.name_az !== undefined ? String(body.name_az).trim() : row.name_az,
          body.name_en !== undefined ? String(body.name_en).trim() : row.name_en,
          body.slug !== undefined ? String(body.slug).trim().toLowerCase() : row.slug,
          body.icon !== undefined ? String(body.icon).trim() : row.icon,
          catId
        );
        return sendJson(res, 200, db.prepare('SELECT * FROM categories WHERE id = ?').get(catId));
      }
    }

    return sendJson(res, 404, { error: 'Not found' });
  } catch (err) {
    const status = err?.status || 500;
    console.error('[local-backend]', req.method, pathname, err);
    return sendJson(res, status, { error: err?.message || 'Internal server error' });
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`UniMarket local API running at http://127.0.0.1:${PORT}`);
});
