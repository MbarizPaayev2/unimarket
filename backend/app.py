"""UniMarket FastAPI + SQLite backend.

Runs both locally (persistent SQLite + local disk uploads) and on Vercel Python
Serverless (/api/index.py -> ephemeral /tmp SQLite + data-URL image fallback).
"""

from __future__ import annotations

import asyncio
import base64
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse

IS_VERCEL = bool(os.environ.get("VERCEL"))
ROOT_DIR = Path(__file__).resolve().parent.parent

DEFAULT_DATA_DIR = Path("/tmp/unimarket_data") if IS_VERCEL else ROOT_DIR / "backend" / "data"
DB_PATH = Path(os.environ.get("UNIMARKET_DB_PATH") or (DEFAULT_DATA_DIR / "unimarket.db"))
UPLOAD_DIR = Path("/tmp/unimarket_uploads") if IS_VERCEL else ROOT_DIR / "backend" / "uploads"

DB_PATH.parent.mkdir(parents=True, exist_ok=True)
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_MIME: dict[str, str] = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024
MAX_LISTING_IMAGES = 5
UNIVERSITY_EMAIL_REQUIRED_CODE = "UNIVERSITY_EMAIL_REQUIRED"
TOKEN_SECRET = (
    os.environ.get("UNIMARKET_SECRET")
    or hashlib.sha256(f"unimarket-v1:{os.environ.get('VERCEL_PROJECT_ID', 'local-dev')}".encode("utf-8")).digest()
)
if isinstance(TOKEN_SECRET, str):
    TOKEN_SECRET = TOKEN_SECRET.encode("utf-8")
SESSION_TTL_SECONDS = 7 * 24 * 3600

GENERIC_EMAIL_DOMAINS = {
    "gmail.com",
    "googlemail.com",
    "outlook.com",
    "hotmail.com",
    "live.com",
    "msn.com",
    "yahoo.com",
    "ymail.com",
    "icloud.com",
    "me.com",
    "mac.com",
    "mail.ru",
    "inbox.ru",
    "bk.ru",
    "list.ru",
    "yandex.ru",
    "yandex.com",
    "proton.me",
    "protonmail.com",
    "pm.me",
    "aol.com",
    "zoho.com",
    "gmx.com",
    "gmx.net",
    "mail.com",
    "fastmail.com",
    "tutanota.com",
    "tuta.com",
}

OFFICIAL_UNIVERSITIES = [
    ("Bakı Dövlət Universiteti", "BDU", "Bakı"),
    ("Azərbaycan Dövlət Neft və Sənaye Universiteti", "ADNSU", "Bakı"),
    ("Azərbaycan Dövlət İqtisad Universiteti", "UNEC", "Bakı"),
    ("Azərbaycan Texniki Universiteti", "AzTU", "Bakı"),
    ("Azərbaycan Memarlıq və İnşaat Universiteti", "AzMİU", "Bakı"),
    ("Azərbaycan Tibb Universiteti", "ATU", "Bakı"),
    ("Azərbaycan-Fransız Universiteti", "UFAZ", "Bakı"),
    ("Bakı Mühəndislik Universiteti", "BMU", "Xırdalan"),
    ("Milli Aviasiya Akademiyası", "MAA", "Bakı"),
    ("Azərbaycan Universiteti", "AU", "Bakı"),
    ("ADA Universiteti", "ADA", "Bakı"),
    ("Bakı Ali Neft Məktəbi", "BANM", "Bakı"),
    ("Azərbaycan Dövlət Pedaqoji Universiteti", "ADPU", "Bakı"),
    ("Azərbaycan Dillər Universiteti", "ADU", "Bakı"),
    ("Bakı Slavyan Universiteti", "BSU", "Bakı"),
    ("Azərbaycan Dövlət Mədəniyyət və İncəsənət Universiteti", "ADMİU", "Bakı"),
    ("Azərbaycan Dövlət Rəssamlıq Akademiyası", "ADRA", "Bakı"),
    ("Üzeyir Hacıbəyli adına Bakı Musiqi Akademiyası", "BMA", "Bakı"),
    ("Azərbaycan Milli Konservatoriyası", "AMK", "Bakı"),
    ("Bakı Xoreoqrafiya Akademiyası", "BXA", "Bakı"),
    ("Azərbaycan Respublikasının Prezidenti yanında Dövlət İdarəçilik Akademiyası", "DİA", "Bakı"),
    ("Azərbaycan Dövlət Dəniz Akademiyası", "ADDA", "Bakı"),
    ("Azərbaycan Turizm və Menecment Universiteti", "ATMU", "Bakı"),
    ("Azərbaycan İdman Akademiyası", "AİA", "Bakı"),
    ("Azərbaycan İlahiyyat İnstitutu", "Aİİ", "Bakı"),
    ("Türkiyə-Azərbaycan Universiteti", "TAU", "Bakı"),
    ("Qarabağ Universiteti", "QU", "Xankəndi"),
    ("Sumqayıt Dövlət Universiteti", "SDU", "Sumqayıt"),
    ("Gəncə Dövlət Universiteti", "GDU", "Gəncə"),
    ("Azərbaycan Dövlət Aqrar Universiteti", "ADAU", "Gəncə"),
    ("Azərbaycan Texnologiya Universiteti", "UTECA", "Gəncə"),
    ("Mingəçevir Dövlət Universiteti", "MDU", "Mingəçevir"),
    ("Lənkəran Dövlət Universiteti", "LDU", "Lənkəran"),
    ("Naxçıvan Dövlət Universiteti", "NDU", "Naxçıvan"),
    ("Naxçıvan Müəllimlər İnstitutu", "NMİ", "Naxçıvan"),
    ("M.V.Lomonosov adına Moskva Dövlət Universitetinin Bakı filialı", "MDU-Bakı", "Bakı"),
    ("İ.M.Seçenov adına Birinci Moskva Dövlət Tibb Universitetinin Bakı filialı", "Seçenov-Bakı", "Bakı"),
    ("Xəzər Universiteti", "XU", "Bakı"),
    ("Qərbi Kaspi Universiteti", "QKU", "Bakı"),
    ("Odlar Yurdu Universiteti", "OYU", "Bakı"),
    ("Bakı Avrasiya Universiteti", "BAAU", "Bakı"),
    ("Azərbaycan Kooperasiya Universiteti", "AKU", "Bakı"),
    ("Bakı Biznes Universiteti", "BBU", "Bakı"),
    ("Azərbaycan Əmək və Sosial Münasibətlər Akademiyası", "AƏSMA", "Bakı"),
    ("University of Oxford", "Oxford", "Oxford, UK"),
    ("Harvard University", "Harvard", "Cambridge, USA"),
]

# ---------- Helpers ----------

DOMAIN_RE = re.compile(
    r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$"
)
LOCAL_PART_RE = re.compile(r"^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$")


def uid() -> str:
    return str(uuid.uuid4())


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
    return f"{salt}:{dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, expected_hex = stored.split(":", 1)
        dk = hashlib.scrypt(password.encode("utf-8"), salt=salt.encode("utf-8"), n=16384, r=8, p=1)
        return hmac.compare_digest(dk.hex(), expected_hex)
    except Exception:
        return False


def normalize_domain(raw: Any) -> str:
    return str(raw or "").strip().lower().lstrip("@")


def is_valid_domain_format(domain: str) -> bool:
    if not domain or len(domain) > 253 or ".." in domain:
        return False
    return bool(DOMAIN_RE.match(domain))


def extract_email_domain(raw_email: Any) -> str | None:
    if not isinstance(raw_email, str):
        return None
    trimmed = raw_email.strip().lower()
    if not trimmed or re.search(r"\s", trimmed):
        return None
    parts = trimmed.split("@")
    if len(parts) != 2:
        return None
    local, domain = parts
    if not local or len(local) > 64 or local.startswith(".") or local.endswith(".") or ".." in local:
        return None
    if not LOCAL_PART_RE.match(local):
        return None
    if not is_valid_domain_format(domain):
        return None
    return domain


def make_session_token(user_id: str, email: str) -> str:
    if not IS_VERCEL:
        return secrets.token_hex(32)
    payload = json.dumps(
        {"uid": user_id, "email": email, "exp": int(time.time()) + SESSION_TTL_SECONDS},
        separators=(",", ":"),
    ).encode("utf-8")
    b64 = base64.urlsafe_b64encode(payload).decode("ascii").rstrip("=")
    sig = hmac.new(TOKEN_SECRET, b64.encode("ascii"), hashlib.sha256).hexdigest()
    return f"um.{b64}.{sig}"


def verify_signed_token(token: str) -> dict[str, Any] | None:
    if not token.startswith("um."):
        return None
    parts = token.split(".")
    if len(parts) != 3:
        return None
    _, b64, sig = parts
    expected = hmac.new(TOKEN_SECRET, b64.encode("ascii"), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(sig, expected):
        return None
    try:
        padded = b64 + "=" * (-len(b64) % 4)
        data = json.loads(base64.urlsafe_b64decode(padded).decode("utf-8"))
        if int(data.get("exp", 0)) < int(time.time()):
            return None
        return data
    except Exception:
        return None


def stable_id(prefix: str, key: str) -> str:
    return f"{prefix}-{hashlib.sha1(key.encode('utf-8')).hexdigest()[:12]}"


def api_error(status: int, message: str, code: str | None = None) -> JSONResponse:
    payload: dict[str, Any] = {"error": message}
    if code:
        payload["code"] = code
    return JSONResponse(status_code=status, content=payload)


# ---------- Database Adapter (Neon PostgreSQL on Vercel, SQLite locally) ----------

DATABASE_URL = (
    os.environ.get("POSTGRES_URL")
    or os.environ.get("DATABASE_URL")
    or os.environ.get("POSTGRES_URL_NON_POOLING")
    or ""
).strip()
DB_ENGINE = "postgres" if DATABASE_URL.startswith(("postgres://", "postgresql://")) else "sqlite"


def _adapt_sql_for_postgres(sql: str) -> str:
    s = sql.replace("?", "%s")
    s = s.replace("IFNULL(", "COALESCE(")
    s = s.replace(" LIKE ", " ILIKE ")
    s = s.replace(" REAL ", " DOUBLE PRECISION ")
    if "INSERT OR IGNORE INTO " in s:
        s = s.replace("INSERT OR IGNORE INTO ", "INSERT INTO ")
        s = s.rstrip().rstrip(";") + " ON CONFLICT DO NOTHING"
    return s


class _PgCursorProxy:
    def __init__(self, cur: Any):
        self._cur = cur

    @property
    def rowcount(self) -> int:
        return self._cur.rowcount

    def fetchone(self) -> Any:
        return self._cur.fetchone()

    def fetchall(self) -> list[Any]:
        return self._cur.fetchall()


class DBAdapter:
    """Thin dual-backend wrapper: PostgreSQL (psycopg) when DATABASE_URL is set, else SQLite."""

    def __init__(self, dsn: str):
        self._dsn = dsn
        self._is_pg = DB_ENGINE == "postgres"
        self._conn: Any = None
        if self._is_pg:
            self._connect_pg()
        else:
            self._conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
            self._conn.row_factory = sqlite3.Row
            self._conn.execute("PRAGMA foreign_keys = ON")
            self._conn.execute("PRAGMA journal_mode = WAL")

    def _connect_pg(self) -> None:
        import psycopg
        from psycopg.rows import dict_row

        dsn = self._dsn
        if dsn.startswith("postgres://"):
            dsn = "postgresql://" + dsn[len("postgres://"):]
        self._conn = psycopg.connect(dsn, row_factory=dict_row, autocommit=False)

    def _ensure_pg(self) -> None:
        if self._conn is None or self._conn.closed:
            self._connect_pg()

    def execute(self, sql: str, params: tuple[Any, ...] | list[Any] = ()) -> Any:
        if not self._is_pg:
            return self._conn.execute(sql, params)
        pg_sql = _adapt_sql_for_postgres(sql)
        for attempt in range(2):
            try:
                self._ensure_pg()
                cur = self._conn.cursor()
                cur.execute(pg_sql, params)
                return _PgCursorProxy(cur)
            except Exception as exc:
                msg = str(exc).lower()
                is_conn_err = any(
                    k in msg for k in ("closed", "connection", "ssl", "broken pipe", "eof", "terminating")
                )
                if attempt == 0 and is_conn_err:
                    try:
                        self._conn.rollback()
                    except Exception:
                        pass
                    self._connect_pg()
                    continue
                if self._conn is not None and not self._conn.closed:
                    try:
                        self._conn.rollback()
                    except Exception:
                        pass
                raise

    def executescript(self, script: str) -> None:
        if not self._is_pg:
            self._conn.executescript(script)
            return
        self._ensure_pg()
        cur = self._conn.cursor()
        for stmt in script.split(";"):
            cleaned = stmt.strip()
            if not cleaned:
                continue
            cur.execute(_adapt_sql_for_postgres(cleaned))

    def commit(self) -> None:
        if not self._is_pg:
            self._conn.commit()
            return
        if self._conn is not None and not self._conn.closed:
            self._conn.commit()


db = DBAdapter(DATABASE_URL)


def init_db() -> None:
    db.executescript(
        """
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
        """
    )

    ts = now_iso()

    # Seed official universities (deterministic IDs, empty email_domains by default)
    for name, short_name, city in OFFICIAL_UNIVERSITIES:
        db.execute(
            "INSERT OR IGNORE INTO universities (id, name, short_name, city, email_domains, is_active, created_at) VALUES (?, ?, ?, ?, '[]', 1, ?)",
            (stable_id("uni", short_name), name, short_name, city, ts),
        )

    # Display exact official logo wordmarks for global universities (preserves deterministic IDs & FKs)
    for seed_key, logo_name in (
        ("Harvard", "HARVARD"),
        ("Oxford", "UNIVERSITY OF OXFORD"),
    ):
        db.execute(
            "UPDATE universities SET short_name = ? WHERE id = ? AND short_name != ?",
            (logo_name, stable_id("uni", seed_key), logo_name),
        )

    # Enable explicitly approved official domain for ADNSU / ASOIU (idempotent, preserves admin changes)
    adnsu_uni = db.execute("SELECT id FROM universities WHERE short_name = 'ADNSU'").fetchone()
    if adnsu_uni:
        asoiu_domain = "asoiu.edu.az"
        if not db.execute("SELECT id FROM university_domains WHERE domain = ?", (asoiu_domain,)).fetchone():
            dom_id = stable_id("dom", asoiu_domain)
            db.execute(
                """
                INSERT OR IGNORE INTO university_domains
                  (id, university_id, domain, is_active, created_by, updated_by, created_at, updated_at)
                VALUES (?, ?, ?, 1, NULL, NULL, ?, ?)
                """,
                (dom_id, adnsu_uni["id"], asoiu_domain, ts, ts),
            )
            active_rows = db.execute(
                "SELECT domain FROM university_domains WHERE university_id = ? AND is_active = 1 ORDER BY domain ASC",
                (adnsu_uni["id"],),
            ).fetchall()
            db.execute(
                "UPDATE universities SET email_domains = ? WHERE id = ?",
                (json.dumps([r["domain"] for r in active_rows]), adnsu_uni["id"]),
            )
            db.execute(
                "INSERT INTO university_domain_audit_logs (id, domain_id, university_id, domain, action, actor_id, details, created_at) VALUES (?, ?, ?, ?, 'created', NULL, ?, ?)",
                (uid(), dom_id, adnsu_uni["id"], asoiu_domain, "Enabled official domain asoiu.edu.az for ADNSU", ts),
            )

    # Seed 4 categories (deterministic IDs)
    for name_az, name_en, slug, icon in [
        ("Kitablar", "Books", "books", "book-open"),
        ("Texnika", "Tech", "tech", "laptop"),
        ("Konspektlər", "Notes", "notes", "file-text"),
        ("Digər", "Other", "other", "package"),
    ]:
        db.execute(
            "INSERT OR IGNORE INTO categories (id, name_az, name_en, slug, icon) VALUES (?, ?, ?, ?, ?)",
            (stable_id("cat", slug), name_az, name_en, slug, icon),
        )

    # Seed default Admin account (deterministic ID for serverless consistency)
    admin_email = "admin@unimarket.local"
    if not db.execute("SELECT id FROM auth_users WHERE email = ?", (admin_email,)).fetchone():
        adnsu = db.execute("SELECT id FROM universities WHERE short_name = 'ADNSU'").fetchone()
        admin_id = "seed-admin"
        db.execute(
            "INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, created_at) VALUES (?, ?, ?, ?, ?)",
            (admin_id, admin_email, hash_password("Admin123!"), ts, ts),
        )
        db.execute(
            "INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, 'Admin', NULL, ?, 'verified', 'admin', ?)",
            (admin_id, adnsu["id"] if adnsu else None, ts),
        )

    # Seed default verified Student account (deterministic ID for serverless consistency)
    student_email = "student@unimarket.local"
    if not db.execute("SELECT id FROM auth_users WHERE email = ?", (student_email,)).fetchone():
        bdu = db.execute("SELECT id FROM universities WHERE short_name = 'BDU'").fetchone()
        student_id = "seed-student"
        db.execute(
            "INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, created_at) VALUES (?, ?, ?, ?, ?)",
            (student_id, student_email, hash_password("Student123!"), ts, ts),
        )
        db.execute(
            "INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, 'Aysel', NULL, ?, 'verified', 'user', ?)",
            (student_id, bdu["id"] if bdu else None, ts),
        )

    # Seed 12 demo listings once
    if db.execute("SELECT COUNT(*) AS c FROM listings").fetchone()["c"] == 0:
        def uni_id(short: str) -> str:
            return db.execute("SELECT id FROM universities WHERE short_name = ?", (short,)).fetchone()["id"]

        def cat_id(slug: str) -> str:
            return db.execute("SELECT id FROM categories WHERE slug = ?", (slug,)).fetchone()["id"]

        base_dt = datetime.now(timezone.utc)
        demos = [
            ("BDU", "books", "Ümumi biologiya dərsliyi", "I kurs üçün ümumi biologiya dərsliyi. Səhifələr təmizdir, vacib yerlərdə azca qələm qeydi var. Kampusda görüşüb təhvil verə bilərik.", "sale", 15, None, "good", "Biologiya I", "/demo/biology-book.svg", 1),
            ("UFAZ", "books", "Ali riyaziyyat (Calculus) dərsliyi", "Bir semestr və ya aylıq icarəyə verilir. Bütün misal və həll bölmələri yerindədir. İmtahan sessiyası üçün ideal vəziyyətdədir.", "rent", 4, "month", "like_new", "Calculus I–II", "/demo/calculus-book.svg", 3),
            ("ADNSU", "tech", "Elmi kalkulyator", "Mühəndislik və riyaziyyat imtahanları üçün funksional elmi kalkulyator. Qapağı və batareyası saz vəziyyətdədir.", "sale", 20, None, "like_new", "Ali riyaziyyat / Fizika", "/demo/calculator.svg", 6),
            ("AzTU", "notes", "Ümumi fizika mühazirə konspektləri", "Mexanika, termodinamika və elektromaqnetizm mövzularını əhatə edən səliqəli əlyazma və çap olunmuş konspekt paketi.", "sale", 5, None, "good", "Fizika I", "/demo/physics-notes.svg", 10),
            ("ATU", "books", "Üzvi kimya dərsliyi", "Semestr boyu icarəyə verilir. Reaksiya mexanizmləri və laboratoriya nümunələri ilə zəngin dərslik.", "rent", 12, "term", "good", "Üzvi kimya", "/demo/chemistry-book.svg", 14),
            ("UNEC", "books", "Mikroiqtisadiyyat əsasları", "UNEC tələbələri üçün birinci semestr dərsliyi. Cırılmış və ya yazılmış səhifə yoxdur.", "sale", 18, None, "like_new", "Mikroiqtisadiyyat", "/demo/economics-book.svg", 24),
            ("BMU", "tech", "Mikrokontroller tədris dəsti", "Breadboard, rezistorlar, sensorlar və USB kabeli daxil olmaqla laboratoriya işləri üçün tam dəst.", "rent", 8, "month", "good", "Elektronika / IoT", "/demo/arduino-kit.svg", 30),
            ("AU", "tech", "Qatlanan noutbuk altlığı", "Yüngül alüminium konstruksiya, çantada asan daşınır. 6 səviyyəli hündürlük tənzimlənməsi var.", "sale", 25, None, "new", None, "/demo/laptop-stand.svg", 48),
            ("ADNSU", "notes", "Alqoritmlər və verilənlər strukturu konspekti", "Ağaclar, qraflar, sıralama alqoritmləri və mürəkkəblik analizi üzrə qısa və aydın imtahan qeydləri.", "sale", 6, None, "like_new", "Alqoritmlər", "/demo/coding-notes.svg", 60),
            ("UNEC", "notes", "Makroiqtisadiyyat imtahan qeydləri", "Bütün əsas qrafiklər, düsturlar və kollokvium suallarının xülasəsi. Çap olunmuş A4 vərəqlərdədir.", "sale", 4, None, "used", "Makroiqtisadiyyat", "/demo/econ-notes.svg", 72),
            ("AzMİU", "other", "Memarlıq çertyoj dəsti", "Xətkeşlər, günyələr, pərgar və çertyoj borusu daxil olmaqla layihə dərsləri üçün dəst.", "rent", 10, "month", "good", "Mühəndis qrafikası", "/demo/drafting-kit.svg", 96),
            ("MAA", "other", '15.6" noutbuk üçün tələbə bel çantası', "Suya davamlı parça, yumşaq noutbuk bölməsi və yan cib. Az işlənib, zəncirbəndləri tam işləyir.", "sale", 22, None, "like_new", None, "/demo/backpack.svg", 120),
        ]
        for uni, cat, title, desc, ltype, price, period, cond, course, img, hrs in demos:
            lid = uid()
            created_ts = (base_dt - timedelta(hours=hrs)).isoformat().replace("+00:00", "Z")
            db.execute(
                """
                INSERT INTO listings (id, seller_id, university_id, category_id, title, description,
                  listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at, updated_at)
                VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 1, ?, ?)
                """,
                (lid, uni_id(uni), cat_id(cat), title, desc, ltype, price, period, cond, course, created_ts, created_ts),
            )
            db.execute(
                "INSERT INTO listing_images (id, listing_id, url, position) VALUES (?, ?, ?, 0)",
                (uid(), lid, img),
            )

    db.commit()


init_db()

# ---------- Serializers & DB Helpers ----------


def parse_university(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if not row:
        return None
    try:
        domains = json.loads(row["email_domains"] or "[]")
    except Exception:
        domains = []
    return {
        "id": row["id"],
        "name": row["name"],
        "short_name": row["short_name"],
        "city": row["city"],
        "email_domains": domains,
        "is_active": bool(row["is_active"]),
    }


def format_profile(row: sqlite3.Row, include_email: bool = False) -> dict[str, Any]:
    uni_row = (
        db.execute("SELECT * FROM universities WHERE id = ?", (row["university_id"],)).fetchone()
        if row["university_id"]
        else None
    )
    out: dict[str, Any] = {
        "id": row["id"],
        "first_name": row["first_name"],
        "avatar_url": row["avatar_url"],
        "university_id": row["university_id"],
        "verification_status": row["verification_status"],
        "role": row["role"],
        "created_at": row["created_at"],
        "university": parse_university(uni_row),
    }
    if include_email and "email" in row.keys():
        out["email"] = row["email"]
    return out


def hydrate_listing(row: sqlite3.Row) -> dict[str, Any]:
    imgs = db.execute(
        "SELECT id, listing_id, url, position FROM listing_images WHERE listing_id = ? ORDER BY position ASC",
        (row["id"],),
    ).fetchall()
    uni_row = db.execute("SELECT * FROM universities WHERE id = ?", (row["university_id"],)).fetchone()
    cat_row = db.execute("SELECT * FROM categories WHERE id = ?", (row["category_id"],)).fetchone()
    seller_row = (
        db.execute(
            "SELECT id, first_name, avatar_url, university_id, verification_status FROM profiles WHERE id = ?",
            (row["seller_id"],),
        ).fetchone()
        if row["seller_id"]
        else None
    )
    return {
        "id": row["id"],
        "seller_id": row["seller_id"],
        "university_id": row["university_id"],
        "category_id": row["category_id"],
        "title": row["title"],
        "description": row["description"],
        "listing_type": row["listing_type"],
        "price_azn": row["price_azn"],
        "rent_period": row["rent_period"],
        "condition": row["condition"],
        "course": row["course"],
        "status": row["status"],
        "is_demo": bool(row["is_demo"]),
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
        "images": [dict(i) for i in imgs],
        "university": parse_university(uni_row),
        "category": dict(cat_row) if cat_row else None,
        "seller": {
            "id": seller_row["id"],
            "first_name": seller_row["first_name"],
            "avatar_url": seller_row["avatar_url"],
            "university_id": seller_row["university_id"],
            "is_verified": seller_row["verification_status"] == "verified",
        }
        if seller_row
        else None,
    }


def validate_registration_email(raw_email: Any) -> dict[str, Any]:
    domain = extract_email_domain(raw_email)
    if not domain:
        return {"allowed": False, "reason": "malformed_email", "matched_university": None}
    if domain in GENERIC_EMAIL_DOMAINS:
        return {"allowed": False, "reason": "generic_provider", "matched_university": None}
    row = db.execute(
        """
        SELECT u.id, u.name, u.short_name
        FROM university_domains d
        JOIN universities u ON u.id = d.university_id
        WHERE d.domain = ? AND d.is_active = 1 AND u.is_active = 1
        LIMIT 1
        """,
        (domain,),
    ).fetchone()
    if not row:
        return {"allowed": False, "reason": "unapproved_domain", "matched_university": None}
    return {
        "allowed": True,
        "reason": "ok",
        "matched_university": {"id": row["id"], "name": row["name"], "short_name": row["short_name"]},
    }


def sync_uni_domains_array(university_id: str) -> None:
    rows = db.execute(
        "SELECT domain FROM university_domains WHERE university_id = ? AND is_active = 1 ORDER BY domain ASC",
        (university_id,),
    ).fetchall()
    db.execute(
        "UPDATE universities SET email_domains = ? WHERE id = ?",
        (json.dumps([r["domain"] for r in rows]), university_id),
    )


def log_domain_audit(
    university_id: str,
    domain: str,
    action: str,
    actor_id: str | None = None,
    domain_id: str | None = None,
    details: str | None = None,
) -> None:
    db.execute(
        "INSERT INTO university_domain_audit_logs (id, domain_id, university_id, domain, action, actor_id, details, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        (uid(), domain_id, university_id, domain, action, actor_id, details, now_iso()),
    )


def get_auth_user(request: Request, allow_query_token: bool = False) -> dict[str, Any] | None:
    auth_header = request.headers.get("authorization") or ""
    token = auth_header[7:].strip() if auth_header.startswith("Bearer ") else ""
    if not token and allow_query_token:
        # SEC-04: Query-string token accepted ONLY on SSE /api/events
        token = request.query_params.get("token", "").strip()
    if not token:
        return None
    row = db.execute(
        """
        SELECT p.*, a.email, a.email_confirmed_at
        FROM sessions s
        JOIN auth_users a ON a.id = s.user_id
        JOIN profiles p ON p.id = a.id
        WHERE s.token = ?
        """,
        (token,),
    ).fetchone()
    if not row and IS_VERCEL:
        claims = verify_signed_token(token)
        if claims and claims.get("email"):
            row = db.execute(
                """
                SELECT p.*, a.email, a.email_confirmed_at
                FROM auth_users a
                JOIN profiles p ON p.id = a.id
                WHERE lower(a.email) = ?
                """,
                (str(claims["email"]).lower(),),
            ).fetchone()
    if not row:
        return None
    return {
        "token": token,
        "id": row["id"],
        "email": row["email"],
        "email_confirmed": bool(row["email_confirmed_at"]),
        "profile_row": row,
    }


def count_unread(user_id: str) -> int:
    row = db.execute(
        """
        SELECT COUNT(*) AS c
        FROM messages m
        JOIN conversations c ON c.id = m.conversation_id
        WHERE (c.buyer_id = ? OR c.seller_id = ?)
          AND m.sender_id != ?
          AND m.read_at IS NULL
        """,
        (user_id, user_id, user_id),
    ).fetchone()
    return int(row["c"]) if row else 0


def build_conversation_dto(convo_id: str, viewer_id: str) -> dict[str, Any] | None:
    c = db.execute("SELECT * FROM conversations WHERE id = ?", (convo_id,)).fetchone()
    if not c:
        return None
    other_id = c["seller_id"] if c["buyer_id"] == viewer_id else c["buyer_id"]
    other = db.execute(
        "SELECT id, first_name, avatar_url, university_id, verification_status FROM profiles WHERE id = ?",
        (other_id,),
    ).fetchone()
    listing = db.execute(
        "SELECT id, title, price_azn, listing_type, rent_period, status FROM listings WHERE id = ?",
        (c["listing_id"],),
    ).fetchone()
    img = (
        db.execute(
            "SELECT url FROM listing_images WHERE listing_id = ? ORDER BY position ASC LIMIT 1",
            (c["listing_id"],),
        ).fetchone()
        if listing
        else None
    )
    last_msg = db.execute(
        "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at DESC LIMIT 1",
        (convo_id,),
    ).fetchone()
    unread = db.execute(
        "SELECT COUNT(*) AS c FROM messages WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL",
        (convo_id, viewer_id),
    ).fetchone()
    return {
        "id": c["id"],
        "listing_id": c["listing_id"],
        "buyer_id": c["buyer_id"],
        "seller_id": c["seller_id"],
        "created_at": c["created_at"],
        "listing": {
            "id": listing["id"],
            "title": listing["title"],
            "price_azn": listing["price_azn"],
            "listing_type": listing["listing_type"],
            "rent_period": listing["rent_period"],
            "status": listing["status"],
            "image_url": img["url"] if img else None,
        }
        if listing
        else None,
        "other_user": {
            "id": other["id"],
            "first_name": other["first_name"],
            "avatar_url": other["avatar_url"],
            "university_id": other["university_id"],
            "is_verified": other["verification_status"] == "verified",
        }
        if other
        else None,
        "last_message": dict(last_msg) if last_msg else None,
        "unread_count": int(unread["c"]) if unread else 0,
    }


def validate_listing_image_url(url: Any) -> bool:
    if not isinstance(url, str):
        return False
    u = url.strip()
    if not u:
        return False
    if u.startswith("/uploads/") or u.startswith("/demo/"):
        return ".." not in u
    if u.startswith("data:image/"):
        return len(u) <= 7_000_000
    if u.startswith("https://") or u.startswith("http://"):
        return True
    return False


# ---------- Realtime SSE Broker ----------

sse_subscribers: dict[str, set[asyncio.Queue[str]]] = {}


async def push_sse(user_id: str, event: str, data: dict[str, Any]) -> None:
    queues = sse_subscribers.get(user_id)
    if not queues:
        return
    payload = f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"
    for q in list(queues):
        try:
            q.put_nowait(payload)
        except asyncio.QueueFull:
            pass


# ---------- FastAPI App ----------

app = FastAPI(title="UniMarket API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
async def health():
    return {"ok": True, "runtime": "python-fastapi", "db": DB_ENGINE, "vercel": IS_VERCEL}


@app.get("/api/universities")
async def get_universities(all: int = Query(default=0)):
    if all == 1:
        rows = db.execute("SELECT * FROM universities ORDER BY short_name ASC").fetchall()
    else:
        rows = db.execute("SELECT * FROM universities WHERE is_active = 1 ORDER BY short_name ASC").fetchall()
    return [parse_university(r) for r in rows]


@app.get("/api/categories")
async def get_categories():
    rows = db.execute("SELECT * FROM categories ORDER BY slug ASC").fetchall()
    return [dict(r) for r in rows]


@app.post("/api/auth/check-email")
async def check_email(request: Request):
    body = await request.json()
    return validate_registration_email(body.get("email", ""))


@app.post("/api/auth/signup")
async def signup(request: Request):
    body = await request.json()
    raw_email = body.get("email", "")
    password = str(body.get("password") or "")
    first_name = str(body.get("first_name") or "").strip()
    university_id = body.get("university_id") or None

    check = validate_registration_email(raw_email)
    if not check["allowed"]:
        if check["reason"] == "malformed_email":
            return api_error(400, "Please enter a valid email address.", "INVALID_EMAIL")
        return api_error(
            403,
            "UniMarket registration is restricted to official university student email addresses. Please enter your university email address.",
            UNIVERSITY_EMAIL_REQUIRED_CODE,
        )

    if len(password) < 6:
        return api_error(400, "Password must be at least 6 characters.")
    if not first_name:
        return api_error(400, "First name is required.")

    email = raw_email.strip().lower()
    if db.execute("SELECT id FROM auth_users WHERE lower(email) = ?", (email,)).fetchone():
        return api_error(409, "An account with this email already exists.")

    resolved_uni_id = university_id or (
        check["matched_university"]["id"] if check["matched_university"] else None
    )
    if resolved_uni_id:
        uni_row = db.execute("SELECT id FROM universities WHERE id = ?", (resolved_uni_id,)).fetchone()
        if not uni_row:
            return api_error(400, "Selected university not found.")

    user_id = uid()
    confirm_token = secrets.token_hex(24)
    session_token = make_session_token(user_id, email)
    ts = now_iso()

    db.execute(
        "INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, confirmation_token, created_at) VALUES (?, ?, ?, NULL, ?, ?)",
        (user_id, email, hash_password(password), confirm_token, ts),
    )
    db.execute(
        "INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, ?, NULL, ?, 'none', 'user', ?)",
        (user_id, first_name, resolved_uni_id, ts),
    )
    db.execute(
        "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
        (session_token, user_id, ts),
    )
    db.commit()

    profile_row = db.execute(
        "SELECT p.*, a.email FROM profiles p JOIN auth_users a ON a.id = p.id WHERE p.id = ?",
        (user_id,),
    ).fetchone()
    return JSONResponse(
        status_code=201,
        content={
            "token": session_token,
            "confirmation_token": confirm_token,
            "user": {"id": user_id, "email": email, "email_confirmed": False},
            "profile": format_profile(profile_row, include_email=True),
        },
    )


@app.post("/api/auth/confirm")
async def confirm_email(request: Request):
    body = await request.json()
    token = str(body.get("token") or "").strip()
    if not token:
        return api_error(400, "Confirmation token is required.")
    row = db.execute("SELECT id FROM auth_users WHERE confirmation_token = ?", (token,)).fetchone()
    if not row:
        return api_error(400, "Invalid or expired confirmation token.")
    db.execute(
        "UPDATE auth_users SET email_confirmed_at = ?, confirmation_token = NULL WHERE id = ?",
        (now_iso(), row["id"]),
    )
    db.commit()
    return {"ok": True}


@app.post("/api/auth/login")
async def login(request: Request):
    body = await request.json()
    email = str(body.get("email") or "").strip().lower()
    password = str(body.get("password") or "")
    row = db.execute("SELECT * FROM auth_users WHERE lower(email) = ?", (email,)).fetchone()
    if not row or not verify_password(password, row["password_hash"]):
        return api_error(401, "Invalid email or password.")
    session_token = make_session_token(row["id"], row["email"])
    db.execute(
        "INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)",
        (session_token, row["id"], now_iso()),
    )
    db.commit()
    profile_row = db.execute(
        "SELECT p.*, a.email FROM profiles p JOIN auth_users a ON a.id = p.id WHERE p.id = ?",
        (row["id"],),
    ).fetchone()
    return {
        "token": session_token,
        "user": {"id": row["id"], "email": row["email"], "email_confirmed": bool(row["email_confirmed_at"])},
        "profile": format_profile(profile_row, include_email=True),
    }


@app.post("/api/auth/logout")
async def logout(request: Request):
    user = get_auth_user(request)
    if user:
        db.execute("DELETE FROM sessions WHERE token = ?", (user["token"],))
        db.commit()
    return {"ok": True}


@app.get("/api/auth/me")
async def auth_me(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    return {
        "user": {
            "id": user["id"],
            "email": user["email"],
            "email_confirmed": user["email_confirmed"],
        },
        "profile": format_profile(user["profile_row"], include_email=True),
        "unread_count": count_unread(user["id"]),
    }


@app.post("/api/auth/reset-request")
async def reset_request(request: Request):
    body = await request.json()
    email = str(body.get("email") or "").strip().lower()
    row = db.execute("SELECT id FROM auth_users WHERE lower(email) = ?", (email,)).fetchone()
    if not row:
        return {"ok": True}
    token = secrets.token_hex(24)
    db.execute("UPDATE auth_users SET reset_token = ? WHERE id = ?", (token, row["id"]))
    db.commit()
    return {"ok": True, "reset_token": token}


@app.post("/api/auth/reset-confirm")
async def reset_confirm(request: Request):
    body = await request.json()
    token = str(body.get("token") or "").strip()
    password = str(body.get("password") or "")
    if not token or len(password) < 6:
        return api_error(400, "Valid token and password (min 6 chars) are required.")
    row = db.execute("SELECT id FROM auth_users WHERE reset_token = ?", (token,)).fetchone()
    if not row:
        return api_error(400, "Invalid or expired reset token.")
    db.execute(
        "UPDATE auth_users SET password_hash = ?, reset_token = NULL WHERE id = ?",
        (hash_password(password), row["id"]),
    )
    db.commit()
    return {"ok": True}


@app.patch("/api/profile")
async def update_profile(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    body = await request.json()
    # Anti-self-escalation: strictly forbid modifying role or verification_status
    if "role" in body or "verification_status" in body:
        return api_error(403, "Forbidden: cannot modify role or verification status.")

    prof = user["profile_row"]
    if "university_id" in body and body["university_id"] != prof["university_id"]:
        if prof["verification_status"] == "verified" and prof["role"] != "admin":
            return api_error(403, "Verified students cannot change their university.")
        if body["university_id"] is not None:
            uni_row = db.execute("SELECT id FROM universities WHERE id = ?", (body["university_id"],)).fetchone()
            if not uni_row:
                return api_error(400, "University not found.")
        db.execute("UPDATE profiles SET university_id = ? WHERE id = ?", (body["university_id"], user["id"]))

    if "first_name" in body:
        fname = str(body["first_name"] or "").strip()
        if not fname:
            return api_error(400, "First name cannot be empty.")
        db.execute("UPDATE profiles SET first_name = ? WHERE id = ?", (fname[:80], user["id"]))

    if "avatar_url" in body:
        avatar = body["avatar_url"]
        if avatar is not None and not validate_listing_image_url(avatar):
            return api_error(400, "Invalid avatar URL.")
        db.execute("UPDATE profiles SET avatar_url = ? WHERE id = ?", (avatar, user["id"]))

    db.commit()
    updated = db.execute(
        "SELECT p.*, a.email FROM profiles p JOIN auth_users a ON a.id = p.id WHERE p.id = ?",
        (user["id"],),
    ).fetchone()
    return format_profile(updated, include_email=True)


@app.delete("/api/profile")
async def delete_profile(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    db.execute("DELETE FROM auth_users WHERE id = ?", (user["id"],))
    db.commit()
    return {"ok": True}


@app.get("/api/verify/check-domain")
async def verify_check_domain(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    domain = extract_email_domain(user["email"]) or ""
    is_generic = domain in GENERIC_EMAIL_DOMAINS
    matched = None
    if domain and not is_generic:
        uni_row = db.execute(
            """
            SELECT u.* FROM university_domains d
            JOIN universities u ON u.id = d.university_id
            WHERE d.domain = ? AND d.is_active = 1 AND u.is_active = 1
            LIMIT 1
            """,
            (domain,),
        ).fetchone()
        matched = parse_university(uni_row)
    return {
        "email": user["email"],
        "domain": domain,
        "email_confirmed": user["email_confirmed"],
        "is_generic": is_generic,
        "matched_university": matched,
    }


@app.get("/api/verify/latest")
async def verify_latest(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    row = db.execute(
        """
        SELECT v.*, u.name AS uni_name, u.short_name AS uni_short
        FROM verification_requests v
        LEFT JOIN universities u ON u.id = v.university_id
        WHERE v.user_id = ?
        ORDER BY v.created_at DESC
        LIMIT 1
        """,
        (user["id"],),
    ).fetchone()
    return dict(row) if row else None


@app.post("/api/verify")
async def submit_verification(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")

    domain = extract_email_domain(user["email"]) or ""
    if domain in GENERIC_EMAIL_DOMAINS:
        return api_error(
            403,
            "Generic email providers cannot submit student verification requests.",
            UNIVERSITY_EMAIL_REQUIRED_CODE,
        )

    body = await request.json()
    university_id = str(body.get("university_id") or "").strip()
    faculty = str(body.get("faculty") or "").strip()
    note = str(body.get("note") or "").strip()
    if not university_id:
        return api_error(400, "University is required.")
    uni = db.execute("SELECT * FROM universities WHERE id = ? AND is_active = 1", (university_id,)).fetchone()
    if not uni:
        return api_error(400, "University not found.")

    prof = user["profile_row"]
    if prof["verification_status"] == "verified":
        return {"status": "verified", "method": "email"}

    pending = db.execute(
        "SELECT id FROM verification_requests WHERE user_id = ? AND status = 'pending'",
        (user["id"],),
    ).fetchone()
    if pending:
        return api_error(409, "You already have a pending verification request.")

    # Auto-verify ONLY if email is confirmed AND exact active domain matches selected university
    matched_dom = db.execute(
        "SELECT id FROM university_domains WHERE university_id = ? AND domain = ? AND is_active = 1",
        (university_id, domain),
    ).fetchone()

    ts = now_iso()
    if user["email_confirmed"] and matched_dom:
        db.execute(
            "INSERT INTO verification_requests (id, user_id, university_id, method, note, status, reviewed_by, created_at) VALUES (?, ?, ?, 'email', ?, 'approved', NULL, ?)",
            (uid(), user["id"], university_id, "Auto-verified via approved university email domain", ts),
        )
        db.execute(
            "UPDATE profiles SET verification_status = 'verified', university_id = ? WHERE id = ?",
            (university_id, user["id"]),
        )
        db.commit()
        return {"status": "verified", "method": "email"}

    full_note = " — ".join(p for p in [faculty, note] if p)
    db.execute(
        "INSERT INTO verification_requests (id, user_id, university_id, method, note, status, reviewed_by, created_at) VALUES (?, ?, ?, 'manual', ?, 'pending', NULL, ?)",
        (uid(), user["id"], university_id, full_note or None, ts),
    )
    db.execute(
        "UPDATE profiles SET verification_status = 'pending', university_id = ? WHERE id = ?",
        (university_id, user["id"]),
    )
    db.commit()
    return {"status": "pending", "method": "manual"}


@app.post("/api/uploads")
async def upload_image(request: Request, purpose: str = Query(default="listing")):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    # SEC-01: strict purpose allowlist
    if purpose not in {"listing", "avatar"}:
        return api_error(400, "Invalid upload purpose.")
    if purpose == "listing" and user["profile_row"]["verification_status"] != "verified":
        return api_error(403, "Only verified students can upload listing images.")

    ctype = (request.headers.get("content-type") or "").split(";")[0].strip().lower()
    if ctype not in ALLOWED_MIME:
        return api_error(400, "Only JPG, PNG, and WebP images are allowed.")

    data = await request.body()
    if len(data) == 0:
        return api_error(400, "Empty upload payload.")
    if len(data) > MAX_IMAGE_BYTES:
        return api_error(400, "Image must be 5 MB or smaller.")

    if IS_VERCEL:
        b64 = base64.b64encode(data).decode("ascii")
        return JSONResponse(status_code=201, content={"url": f"data:{ctype};base64,{b64}"})

    ext = ALLOWED_MIME[ctype]
    fname = f"{purpose}-{uuid.uuid4().hex}{ext}"
    out_path = (UPLOAD_DIR / fname).resolve()
    if out_path.parent != UPLOAD_DIR.resolve():
        return api_error(400, "Invalid upload path.")
    out_path.write_bytes(data)
    return JSONResponse(status_code=201, content={"url": f"/uploads/{fname}"})


@app.get("/uploads/{filename}")
async def serve_upload(filename: str):
    if "/" in filename or "\\" in filename or ".." in filename:
        return api_error(400, "Invalid file path.")
    file_path = (UPLOAD_DIR / filename).resolve()
    if file_path.parent != UPLOAD_DIR.resolve() or not file_path.is_file():
        return api_error(404, "File not found.")
    return FileResponse(str(file_path))


@app.get("/api/listings")
async def list_listings(
    request: Request,
    q: str = Query(default=""),
    university_id: str = Query(default=""),
    category: str = Query(default=""),
    type: str = Query(default=""),
    condition: str = Query(default=""),
    min_price: str = Query(default=""),
    max_price: str = Query(default=""),
    sort: str = Query(default="newest"),
    offset: int = Query(default=0, ge=0),
    limit: int = Query(default=20, ge=1, le=100),
    mine: int = Query(default=0),
):
    clauses: list[str] = []
    params: list[Any] = []

    if mine == 1:
        user = get_auth_user(request)
        if not user:
            return api_error(401, "Authentication required.")
        clauses.append("l.seller_id = ?")
        params.append(user["id"])
    else:
        clauses.append("l.status IN ('active', 'reserved')")

    if q.strip():
        like = f"%{q.strip()}%"
        clauses.append("(l.title LIKE ? OR l.description LIKE ? OR IFNULL(l.course, '') LIKE ?)")
        params.extend([like, like, like])
    if university_id:
        clauses.append("l.university_id = ?")
        params.append(university_id)
    if category:
        clauses.append("(c.slug = ? OR l.category_id = ?)")
        params.extend([category, category])
    if type in {"sale", "rent"}:
        clauses.append("l.listing_type = ?")
        params.append(type)
    if condition in {"new", "like_new", "good", "used"}:
        clauses.append("l.condition = ?")
        params.append(condition)
    if min_price != "":
        try:
            clauses.append("l.price_azn >= ?")
            params.append(float(min_price))
        except ValueError:
            pass
    if max_price != "":
        try:
            clauses.append("l.price_azn <= ?")
            params.append(float(max_price))
        except ValueError:
            pass

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    order_sql = {
        "price_asc": "l.price_azn ASC, l.created_at DESC",
        "price_desc": "l.price_azn DESC, l.created_at DESC",
    }.get(sort, "l.created_at DESC")

    total_row = db.execute(
        f"SELECT COUNT(*) AS c FROM listings l LEFT JOIN categories c ON c.id = l.category_id {where_sql}",
        params,
    ).fetchone()
    rows = db.execute(
        f"SELECT l.* FROM listings l LEFT JOIN categories c ON c.id = l.category_id {where_sql} ORDER BY {order_sql} LIMIT ? OFFSET ?",
        [*params, limit, offset],
    ).fetchall()
    return {"items": [hydrate_listing(r) for r in rows], "total": int(total_row["c"])}


@app.get("/api/listings/{listing_id}")
async def get_listing(listing_id: str, request: Request):
    row = db.execute("SELECT * FROM listings WHERE id = ?", (listing_id,)).fetchone()
    if not row:
        return api_error(404, "Listing not found.")
    if row["status"] == "hidden":
        user = get_auth_user(request)
        if not user or (user["id"] != row["seller_id"] and user["profile_row"]["role"] != "admin"):
            return api_error(404, "Listing not found.")
    return hydrate_listing(row)


@app.post("/api/listings")
async def create_listing(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    if user["profile_row"]["verification_status"] != "verified":
        return api_error(403, "Only verified students can create listings.")

    body = await request.json()
    title = str(body.get("title") or "").strip()
    description = str(body.get("description") or "").strip()
    listing_type = body.get("listing_type")
    rent_period = body.get("rent_period") if listing_type == "rent" else None
    condition = body.get("condition")
    course = str(body.get("course") or "").strip() or None
    university_id = body.get("university_id")
    category_id = body.get("category_id")
    images = body.get("images") or []

    try:
        price_azn = float(body.get("price_azn"))
    except (TypeError, ValueError):
        return api_error(400, "Invalid price.")

    if len(title) < 2 or len(title) > 120:
        return api_error(400, "Title must be 2–120 characters.")
    if len(description) < 5 or len(description) > 3000:
        return api_error(400, "Description must be 5–3000 characters.")
    if listing_type not in {"sale", "rent"}:
        return api_error(400, "Invalid listing type.")
    if listing_type == "rent" and rent_period not in {"month", "term"}:
        return api_error(400, "Invalid rent period.")
    if condition not in {"new", "like_new", "good", "used"}:
        return api_error(400, "Invalid condition.")
    if price_azn < 0 or price_azn > 100000:
        return api_error(400, "Price must be between 0 and 100000 AZN.")
    if not db.execute("SELECT id FROM universities WHERE id = ?", (university_id,)).fetchone():
        return api_error(400, "Invalid university.")
    if not db.execute("SELECT id FROM categories WHERE id = ?", (category_id,)).fetchone():
        return api_error(400, "Invalid category.")
    if not isinstance(images, list) or len(images) > MAX_LISTING_IMAGES:
        return api_error(400, f"At most {MAX_LISTING_IMAGES} images allowed.")
    for img_url in images:
        if not validate_listing_image_url(img_url):
            return api_error(400, "Invalid image URL.")

    lid = uid()
    ts = now_iso()
    db.execute(
        """
        INSERT INTO listings (id, seller_id, university_id, category_id, title, description,
          listing_type, price_azn, rent_period, condition, course, status, is_demo, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', 0, ?, ?)
        """,
        (lid, user["id"], university_id, category_id, title, description, listing_type, price_azn, rent_period, condition, course, ts, ts),
    )
    for idx, url in enumerate(images):
        db.execute(
            "INSERT INTO listing_images (id, listing_id, url, position) VALUES (?, ?, ?, ?)",
            (uid(), lid, url, idx),
        )
    db.commit()
    return JSONResponse(status_code=201, content=hydrate_listing(db.execute("SELECT * FROM listings WHERE id = ?", (lid,)).fetchone()))


@app.patch("/api/listings/{listing_id}")
async def update_listing(listing_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    row = db.execute("SELECT * FROM listings WHERE id = ?", (listing_id,)).fetchone()
    if not row:
        return api_error(404, "Listing not found.")

    is_admin = user["profile_row"]["role"] == "admin"
    is_owner = row["seller_id"] == user["id"]
    if not is_owner and not is_admin:
        return api_error(403, "Forbidden.")

    body = await request.json()
    # Non-owner admin can only change status
    if is_admin and not is_owner:
        if "status" in body:
            if body["status"] not in {"active", "reserved", "closed", "hidden"}:
                return api_error(400, "Invalid status.")
            db.execute(
                "UPDATE listings SET status = ?, updated_at = ? WHERE id = ?",
                (body["status"], now_iso(), listing_id),
            )
            db.commit()
            return hydrate_listing(db.execute("SELECT * FROM listings WHERE id = ?", (listing_id,)).fetchone())
        return api_error(403, "Admin can only update listing status.")

    # SEC-03: full validation parity on PATCH
    title = str(body.get("title", row["title"])).strip()
    description = str(body.get("description", row["description"])).strip()
    listing_type = body.get("listing_type", row["listing_type"])
    rent_period = body.get("rent_period", row["rent_period"]) if listing_type == "rent" else None
    condition = body.get("condition", row["condition"])
    course = str(body.get("course", row["course"] or "")).strip() or None
    university_id = body.get("university_id", row["university_id"])
    category_id = body.get("category_id", row["category_id"])
    status = body.get("status", row["status"])

    try:
        price_azn = float(body.get("price_azn", row["price_azn"]))
    except (TypeError, ValueError):
        return api_error(400, "Invalid price.")

    if len(title) < 2 or len(title) > 120:
        return api_error(400, "Title must be 2–120 characters.")
    if len(description) < 5 or len(description) > 3000:
        return api_error(400, "Description must be 5–3000 characters.")
    if listing_type not in {"sale", "rent"}:
        return api_error(400, "Invalid listing type.")
    if listing_type == "rent" and rent_period not in {"month", "term"}:
        return api_error(400, "Invalid rent period.")
    if condition not in {"new", "like_new", "good", "used"}:
        return api_error(400, "Invalid condition.")
    if status not in {"active", "reserved", "closed", "hidden"}:
        return api_error(400, "Invalid status.")
    if price_azn < 0 or price_azn > 100000:
        return api_error(400, "Price must be between 0 and 100000 AZN.")

    db.execute(
        """
        UPDATE listings
        SET title = ?, description = ?, listing_type = ?, rent_period = ?, price_azn = ?,
            condition = ?, course = ?, university_id = ?, category_id = ?, status = ?, updated_at = ?
        WHERE id = ?
        """,
        (title, description, listing_type, rent_period, price_azn, condition, course, university_id, category_id, status, now_iso(), listing_id),
    )

    if "images" in body:
        images = body["images"]
        if not isinstance(images, list) or len(images) > MAX_LISTING_IMAGES:
            return api_error(400, f"At most {MAX_LISTING_IMAGES} images allowed.")
        for img_url in images:
            if not validate_listing_image_url(img_url):
                return api_error(400, "Invalid image URL.")
        db.execute("DELETE FROM listing_images WHERE listing_id = ?", (listing_id,))
        for idx, url in enumerate(images):
            db.execute(
                "INSERT INTO listing_images (id, listing_id, url, position) VALUES (?, ?, ?, ?)",
                (uid(), listing_id, url, idx),
            )

    db.commit()
    return hydrate_listing(db.execute("SELECT * FROM listings WHERE id = ?", (listing_id,)).fetchone())


@app.delete("/api/listings/{listing_id}")
async def delete_listing(listing_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    row = db.execute("SELECT * FROM listings WHERE id = ?", (listing_id,)).fetchone()
    if not row:
        return api_error(404, "Listing not found.")
    if row["seller_id"] != user["id"] and user["profile_row"]["role"] != "admin":
        return api_error(403, "Forbidden.")
    db.execute("DELETE FROM listings WHERE id = ?", (listing_id,))
    db.commit()
    return {"ok": True}


@app.get("/api/favorites/ids")
async def favorite_ids(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    rows = db.execute("SELECT listing_id FROM favorites WHERE user_id = ?", (user["id"],)).fetchall()
    return [r["listing_id"] for r in rows]


@app.get("/api/favorites")
async def favorites(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    rows = db.execute(
        """
        SELECT l.* FROM favorites f
        JOIN listings l ON l.id = f.listing_id
        WHERE f.user_id = ? AND l.status != 'hidden'
        ORDER BY f.created_at DESC
        """,
        (user["id"],),
    ).fetchall()
    return [hydrate_listing(r) for r in rows]


@app.post("/api/favorites/{listing_id}")
async def add_favorite(listing_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    # SEC-06: verify listing exists and is not hidden
    listing = db.execute("SELECT id, status, seller_id FROM listings WHERE id = ?", (listing_id,)).fetchone()
    if not listing or (listing["status"] == "hidden" and listing["seller_id"] != user["id"]):
        return api_error(404, "Listing not found.")
    db.execute(
        "INSERT OR IGNORE INTO favorites (user_id, listing_id, created_at) VALUES (?, ?, ?)",
        (user["id"], listing_id, now_iso()),
    )
    db.commit()
    return {"ok": True}


@app.delete("/api/favorites/{listing_id}")
async def remove_favorite(listing_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    db.execute("DELETE FROM favorites WHERE user_id = ? AND listing_id = ?", (user["id"], listing_id))
    db.commit()
    return {"ok": True}


@app.get("/api/conversations")
async def list_conversations(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    rows = db.execute(
        "SELECT id FROM conversations WHERE buyer_id = ? OR seller_id = ? ORDER BY created_at DESC",
        (user["id"], user["id"]),
    ).fetchall()
    result = [build_conversation_dto(r["id"], user["id"]) for r in rows]
    result = [c for c in result if c is not None]
    result.sort(
        key=lambda c: (c["last_message"]["created_at"] if c["last_message"] else c["created_at"]),
        reverse=True,
    )
    return result


@app.post("/api/conversations")
async def start_conversation(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    if user["profile_row"]["verification_status"] != "verified":
        return api_error(403, "Only verified students can message sellers.")
    body = await request.json()
    listing_id = str(body.get("listing_id") or "").strip()
    listing = db.execute("SELECT * FROM listings WHERE id = ?", (listing_id,)).fetchone()
    if not listing:
        return api_error(404, "Listing not found.")
    if listing["is_demo"] or not listing["seller_id"]:
        return api_error(400, "Messaging is disabled on example listings.")
    # SEC-07: disallow new conversations on closed/hidden listings
    if listing["status"] not in {"active", "reserved"}:
        return api_error(400, "Cannot start a conversation for an unavailable listing.")
    if listing["seller_id"] == user["id"]:
        return api_error(400, "You cannot message yourself.")

    existing = db.execute(
        "SELECT id FROM conversations WHERE listing_id = ? AND buyer_id = ?",
        (listing_id, user["id"]),
    ).fetchone()
    if existing:
        return build_conversation_dto(existing["id"], user["id"])

    cid = uid()
    db.execute(
        "INSERT INTO conversations (id, listing_id, buyer_id, seller_id, created_at) VALUES (?, ?, ?, ?, ?)",
        (cid, listing_id, user["id"], listing["seller_id"], now_iso()),
    )
    db.commit()
    return build_conversation_dto(cid, user["id"])


@app.get("/api/conversations/{conversation_id}/messages")
async def get_messages(conversation_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    convo = db.execute("SELECT * FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
    if not convo or (convo["buyer_id"] != user["id"] and convo["seller_id"] != user["id"]):
        return api_error(403, "Forbidden.")
    rows = db.execute(
        "SELECT * FROM messages WHERE conversation_id = ? ORDER BY created_at ASC",
        (conversation_id,),
    ).fetchall()
    return [dict(r) for r in rows]


@app.post("/api/conversations/{conversation_id}/messages")
async def send_message(conversation_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    if user["profile_row"]["verification_status"] != "verified":
        return api_error(403, "Only verified students can send messages.")
    convo = db.execute("SELECT * FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
    if not convo or (convo["buyer_id"] != user["id"] and convo["seller_id"] != user["id"]):
        return api_error(403, "Forbidden.")

    body = await request.json()
    text = str(body.get("body") or "").strip()
    if not text or len(text) > 2000:
        return api_error(400, "Message body must be 1–2000 characters.")

    mid = uid()
    ts = now_iso()
    db.execute(
        "INSERT INTO messages (id, conversation_id, sender_id, body, created_at, read_at) VALUES (?, ?, ?, ?, ?, NULL)",
        (mid, conversation_id, user["id"], text, ts),
    )
    db.commit()
    msg = {
        "id": mid,
        "conversation_id": conversation_id,
        "sender_id": user["id"],
        "body": text,
        "created_at": ts,
        "read_at": None,
    }
    recipient_id = convo["seller_id"] if convo["buyer_id"] == user["id"] else convo["buyer_id"]
    await push_sse(recipient_id, "new_message", msg)
    await push_sse(user["id"], "new_message", msg)
    return JSONResponse(status_code=201, content=msg)


@app.post("/api/conversations/{conversation_id}/read")
async def mark_conversation_read(conversation_id: str, request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    convo = db.execute("SELECT * FROM conversations WHERE id = ?", (conversation_id,)).fetchone()
    if not convo or (convo["buyer_id"] != user["id"] and convo["seller_id"] != user["id"]):
        return api_error(403, "Forbidden.")
    db.execute(
        "UPDATE messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL",
        (now_iso(), conversation_id, user["id"]),
    )
    db.commit()
    return {"unread_count": count_unread(user["id"])}


@app.get("/api/events")
async def sse_events(request: Request):
    # SEC-04: allow query ?token= strictly on /api/events for browser EventSource
    user = get_auth_user(request, allow_query_token=True)
    if not user:
        return api_error(401, "Authentication required.")
    q: asyncio.Queue[str] = asyncio.Queue(maxsize=100)
    sse_subscribers.setdefault(user["id"], set()).add(q)

    async def event_generator():
        try:
            yield ": connected\n\n"
            while True:
                if await request.is_disconnected():
                    break
                try:
                    chunk = await asyncio.wait_for(q.get(), timeout=15.0)
                    yield chunk
                except asyncio.TimeoutError:
                    yield ": keepalive\n\n"
        finally:
            subs = sse_subscribers.get(user["id"])
            if subs:
                subs.discard(q)
                if not subs:
                    sse_subscribers.pop(user["id"], None)

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@app.post("/api/reports")
async def submit_report(request: Request):
    user = get_auth_user(request)
    if not user:
        return api_error(401, "Authentication required.")
    body = await request.json()
    listing_id = str(body.get("listing_id") or "").strip()
    reason = str(body.get("reason") or "").strip()
    details = str(body.get("details") or "").strip() or None
    if not listing_id or not reason:
        return api_error(400, "Listing and reason are required.")
    if not db.execute("SELECT id FROM listings WHERE id = ?", (listing_id,)).fetchone():
        return api_error(404, "Listing not found.")
    db.execute(
        "INSERT INTO reports (id, listing_id, reporter_id, reason, details, status, created_at) VALUES (?, ?, ?, ?, ?, 'open', ?)",
        (uid(), listing_id, user["id"], reason[:120], details[:1000] if details else None, now_iso()),
    )
    db.commit()
    return JSONResponse(status_code=201, content={"ok": True})


# ---------- Admin Endpoints ----------


def require_admin(request: Request) -> dict[str, Any]:
    user = get_auth_user(request)
    if not user:
        raise HTTPException(status_code=401, detail="Authentication required.")
    if user["profile_row"]["role"] != "admin":
        raise HTTPException(status_code=403, detail="Admin access required.")
    return user


@app.exception_handler(HTTPException)
async def http_exception_handler(_: Request, exc: HTTPException):
    return api_error(exc.status_code, str(exc.detail))


@app.get("/api/admin/verifications")
async def admin_verifications(request: Request):
    require_admin(request)
    rows = db.execute(
        """
        SELECT v.*, p.first_name, a.email, u.name AS uni_name, u.short_name AS uni_short
        FROM verification_requests v
        LEFT JOIN profiles p ON p.id = v.user_id
        LEFT JOIN auth_users a ON a.id = v.user_id
        LEFT JOIN universities u ON u.id = v.university_id
        ORDER BY v.created_at DESC
        """
    ).fetchall()
    return [dict(r) for r in rows]


@app.patch("/api/admin/verifications/{req_id}")
async def admin_review_verification(req_id: str, request: Request):
    admin = require_admin(request)
    body = await request.json()
    decision = body.get("decision")
    if decision not in {"approved", "rejected"}:
        return api_error(400, "Decision must be approved or rejected.")
    req_row = db.execute("SELECT * FROM verification_requests WHERE id = ?", (req_id,)).fetchone()
    if not req_row:
        return api_error(404, "Verification request not found.")
    db.execute(
        "UPDATE verification_requests SET status = ?, reviewed_by = ? WHERE id = ?",
        (decision, admin["id"], req_id),
    )
    new_status = "verified" if decision == "approved" else "rejected"
    if decision == "approved":
        db.execute(
            "UPDATE profiles SET verification_status = ?, university_id = ? WHERE id = ?",
            (new_status, req_row["university_id"], req_row["user_id"]),
        )
    else:
        db.execute("UPDATE profiles SET verification_status = ? WHERE id = ?", (new_status, req_row["user_id"]))
    db.commit()
    return {"ok": True}


@app.get("/api/admin/reports")
async def admin_reports(request: Request):
    require_admin(request)
    rows = db.execute(
        """
        SELECT r.*, l.title AS listing_title, l.status AS listing_status, p.first_name AS reporter_name
        FROM reports r
        LEFT JOIN listings l ON l.id = r.listing_id
        LEFT JOIN profiles p ON p.id = r.reporter_id
        ORDER BY r.created_at DESC
        """
    ).fetchall()
    return [dict(r) for r in rows]


@app.patch("/api/admin/reports/{report_id}")
async def admin_update_report(report_id: str, request: Request):
    require_admin(request)
    body = await request.json()
    status = body.get("status")
    if status not in {"open", "reviewed", "dismissed"}:
        return api_error(400, "Invalid report status.")
    db.execute("UPDATE reports SET status = ? WHERE id = ?", (status, report_id))
    db.commit()
    return {"ok": True}


@app.get("/api/admin/listings")
async def admin_listings(request: Request):
    require_admin(request)
    rows = db.execute("SELECT * FROM listings ORDER BY created_at DESC").fetchall()
    return [hydrate_listing(r) for r in rows]


@app.delete("/api/admin/demo-listings")
async def admin_delete_demo_listings(request: Request):
    require_admin(request)
    cur = db.execute("DELETE FROM listings WHERE is_demo = 1")
    db.commit()
    return {"deleted": cur.rowcount}


@app.post("/api/admin/universities")
async def admin_create_university(request: Request):
    require_admin(request)
    body = await request.json()
    name = str(body.get("name") or "").strip()
    short_name = str(body.get("short_name") or "").strip()
    city = str(body.get("city") or "Bakı").strip()
    is_active = 1 if body.get("is_active", True) else 0
    if not name or not short_name:
        return api_error(400, "Name and short_name are required.")
    if db.execute("SELECT id FROM universities WHERE short_name = ?", (short_name,)).fetchone():
        return api_error(409, "University short_name already exists.")
    uni_id = uid()
    db.execute(
        "INSERT INTO universities (id, name, short_name, city, email_domains, is_active, created_at) VALUES (?, ?, ?, ?, '[]', ?, ?)",
        (uni_id, name, short_name, city, is_active, now_iso()),
    )
    db.commit()
    return JSONResponse(status_code=201, content=parse_university(db.execute("SELECT * FROM universities WHERE id = ?", (uni_id,)).fetchone()))


@app.patch("/api/admin/universities/{uni_id}")
async def admin_update_university(uni_id: str, request: Request):
    require_admin(request)
    row = db.execute("SELECT * FROM universities WHERE id = ?", (uni_id,)).fetchone()
    if not row:
        return api_error(404, "University not found.")
    body = await request.json()
    name = str(body.get("name", row["name"])).strip()
    short_name = str(body.get("short_name", row["short_name"])).strip()
    city = str(body.get("city", row["city"])).strip()
    is_active = 1 if body.get("is_active", bool(row["is_active"])) else 0
    db.execute(
        "UPDATE universities SET name = ?, short_name = ?, city = ?, is_active = ? WHERE id = ?",
        (name, short_name, city, is_active, uni_id),
    )
    db.commit()
    return parse_university(db.execute("SELECT * FROM universities WHERE id = ?", (uni_id,)).fetchone())


@app.post("/api/admin/categories")
async def admin_create_category(request: Request):
    require_admin(request)
    body = await request.json()
    name_az = str(body.get("name_az") or "").strip()
    name_en = str(body.get("name_en") or "").strip()
    slug = str(body.get("slug") or "").strip().lower()
    icon = str(body.get("icon") or "tag").strip()
    if not name_az or not name_en or not slug:
        return api_error(400, "name_az, name_en, and slug are required.")
    cid = uid()
    db.execute(
        "INSERT INTO categories (id, name_az, name_en, slug, icon) VALUES (?, ?, ?, ?, ?)",
        (cid, name_az, name_en, slug, icon),
    )
    db.commit()
    return JSONResponse(status_code=201, content=dict(db.execute("SELECT * FROM categories WHERE id = ?", (cid,)).fetchone()))


@app.patch("/api/admin/categories/{cat_id}")
async def admin_update_category(cat_id: str, request: Request):
    require_admin(request)
    row = db.execute("SELECT * FROM categories WHERE id = ?", (cat_id,)).fetchone()
    if not row:
        return api_error(404, "Category not found.")
    body = await request.json()
    db.execute(
        "UPDATE categories SET name_az = ?, name_en = ?, slug = ?, icon = ? WHERE id = ?",
        (
            str(body.get("name_az", row["name_az"])).strip(),
            str(body.get("name_en", row["name_en"])).strip(),
            str(body.get("slug", row["slug"])).strip().lower(),
            str(body.get("icon", row["icon"])).strip(),
            cat_id,
        ),
    )
    db.commit()
    return dict(db.execute("SELECT * FROM categories WHERE id = ?", (cat_id,)).fetchone())


@app.get("/api/admin/users")
async def admin_users(request: Request):
    require_admin(request)
    rows = db.execute(
        """
        SELECT p.id, p.first_name, p.university_id, p.verification_status, p.role, p.created_at,
               u.short_name AS uni_short,
               (SELECT COUNT(*) FROM listings l WHERE l.seller_id = p.id) AS listing_count
        FROM profiles p
        LEFT JOIN universities u ON u.id = p.university_id
        ORDER BY p.created_at DESC
        """
    ).fetchall()
    return [dict(r) for r in rows]


@app.get("/api/admin/domains")
async def admin_domains(request: Request):
    require_admin(request)
    rows = db.execute(
        """
        SELECT d.*, u.name AS uni_name, u.short_name AS uni_short,
               c.first_name AS created_by_name, up.first_name AS updated_by_name
        FROM university_domains d
        LEFT JOIN universities u ON u.id = d.university_id
        LEFT JOIN profiles c ON c.id = d.created_by
        LEFT JOIN profiles up ON up.id = d.updated_by
        ORDER BY u.short_name ASC, d.domain ASC
        """
    ).fetchall()
    return [{**dict(r), "is_active": bool(r["is_active"])} for r in rows]


@app.post("/api/admin/domains")
async def admin_create_domain(request: Request):
    admin = require_admin(request)
    body = await request.json()
    university_id = str(body.get("university_id") or "").strip()
    domain = normalize_domain(body.get("domain"))
    if not is_valid_domain_format(domain):
        return api_error(400, "Invalid domain format.")
    if domain in GENERIC_EMAIL_DOMAINS:
        return api_error(400, "Generic email providers cannot be approved as university domains.")
    if not db.execute("SELECT id FROM universities WHERE id = ?", (university_id,)).fetchone():
        return api_error(404, "University not found.")
    if db.execute("SELECT id FROM university_domains WHERE domain = ?", (domain,)).fetchone():
        return api_error(409, "Domain already exists.")
    did = uid()
    ts = now_iso()
    db.execute(
        "INSERT INTO university_domains (id, university_id, domain, is_active, created_by, updated_by, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?, ?, ?)",
        (did, university_id, domain, admin["id"], admin["id"], ts, ts),
    )
    sync_uni_domains_array(university_id)
    log_domain_audit(university_id, domain, "created", admin["id"], did)
    db.commit()
    row = db.execute(
        """
        SELECT d.*, u.name AS uni_name, u.short_name AS uni_short,
               c.first_name AS created_by_name, up.first_name AS updated_by_name
        FROM university_domains d
        LEFT JOIN universities u ON u.id = d.university_id
        LEFT JOIN profiles c ON c.id = d.created_by
        LEFT JOIN profiles up ON up.id = d.updated_by
        WHERE d.id = ?
        """,
        (did,),
    ).fetchone()
    return JSONResponse(status_code=201, content={**dict(row), "is_active": bool(row["is_active"])})


@app.patch("/api/admin/domains/{domain_id}")
async def admin_update_domain(domain_id: str, request: Request):
    admin = require_admin(request)
    row = db.execute("SELECT * FROM university_domains WHERE id = ?", (domain_id,)).fetchone()
    if not row:
        return api_error(404, "Domain not found.")
    body = await request.json()
    prev_uni = row["university_id"]
    new_uni = str(body.get("university_id") or prev_uni).strip()
    new_domain = normalize_domain(body.get("domain", row["domain"]))
    new_active = 1 if body.get("is_active", bool(row["is_active"])) else 0

    if not is_valid_domain_format(new_domain):
        return api_error(400, "Invalid domain format.")
    if new_domain in GENERIC_EMAIL_DOMAINS:
        return api_error(400, "Generic email providers cannot be approved as university domains.")
    dup = db.execute(
        "SELECT id FROM university_domains WHERE domain = ? AND id != ?",
        (new_domain, domain_id),
    ).fetchone()
    if dup:
        return api_error(409, "Domain already exists.")

    action = "updated"
    if new_active != row["is_active"]:
        action = "activated" if new_active == 1 else "deactivated"

    ts = now_iso()
    db.execute(
        "UPDATE university_domains SET university_id = ?, domain = ?, is_active = ?, updated_by = ?, updated_at = ? WHERE id = ?",
        (new_uni, new_domain, new_active, admin["id"], ts, domain_id),
    )
    sync_uni_domains_array(prev_uni)
    sync_uni_domains_array(new_uni)
    log_domain_audit(new_uni, new_domain, action, admin["id"], domain_id)
    db.commit()

    updated = db.execute(
        """
        SELECT d.*, u.name AS uni_name, u.short_name AS uni_short,
               c.first_name AS created_by_name, up.first_name AS updated_by_name
        FROM university_domains d
        LEFT JOIN universities u ON u.id = d.university_id
        LEFT JOIN profiles c ON c.id = d.created_by
        LEFT JOIN profiles up ON up.id = d.updated_by
        WHERE d.id = ?
        """,
        (domain_id,),
    ).fetchone()
    return {**dict(updated), "is_active": bool(updated["is_active"])}


@app.delete("/api/admin/domains/{domain_id}")
async def admin_delete_domain(domain_id: str, request: Request):
    admin = require_admin(request)
    row = db.execute("SELECT * FROM university_domains WHERE id = ?", (domain_id,)).fetchone()
    if not row:
        return api_error(404, "Domain not found.")
    db.execute("DELETE FROM university_domains WHERE id = ?", (domain_id,))
    sync_uni_domains_array(row["university_id"])
    log_domain_audit(row["university_id"], row["domain"], "deleted", admin["id"], None)
    db.commit()
    return {"ok": True}


@app.get("/api/admin/domain-audit-logs")
async def admin_domain_audit_logs(request: Request):
    require_admin(request)
    rows = db.execute(
        """
        SELECT l.*, u.short_name AS uni_short, p.first_name AS actor_name
        FROM university_domain_audit_logs l
        LEFT JOIN universities u ON u.id = l.university_id
        LEFT JOIN profiles p ON p.id = l.actor_id
        ORDER BY l.created_at DESC
        LIMIT 200
        """
    ).fetchall()
    return [dict(r) for r in rows]
