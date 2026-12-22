import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  domainsMatchExactly,
  extractEmailDomain,
  isGenericEmailDomain,
  isSafeRedirect,
  isUniversityEmailPolicyError,
  isValidDomainFormat,
  normalizeDomain,
  UNIVERSITY_EMAIL_REQUIRED_CODE,
  validateRegistrationEmail,
} from '../src/lib/domainValidation.ts';

console.log('=== PART 1: Domain Validation Unit Tests (src/lib/domainValidation.ts) ===');

assert.equal(normalizeDomain('  @Student.Edu.AZ  '), 'student.edu.az');
assert.equal(normalizeDomain(''), '');
assert.equal(isValidDomainFormat('uni.example.test'), true);
assert.equal(isValidDomainFormat('sub.uni.example.test'), true);
assert.equal(isValidDomainFormat('bad..domain.com'), false);
assert.equal(isValidDomainFormat('localhost'), false);
assert.equal(isValidDomainFormat('not a domain!'), false);
assert.equal(isValidDomainFormat(''), false);

for (const generic of [
  'gmail.com',
  'GMAIL.COM',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'yahoo.com',
  'icloud.com',
  'mail.ru',
  'proton.me',
  'yandex.ru',
]) {
  assert.equal(isGenericEmailDomain(generic), true, `Expected ${generic} to be generic`);
}
assert.equal(isGenericEmailDomain('uni.example.test'), false);

assert.equal(extractEmailDomain('student@UNI.EXAMPLE.TEST'), 'uni.example.test');
assert.equal(extractEmailDomain('not-an-email'), null);
assert.equal(extractEmailDomain('user@'), null);
assert.equal(extractEmailDomain('@uni.example.test'), null);
assert.equal(extractEmailDomain('a@b@uni.example.test'), null);
assert.equal(extractEmailDomain('user@bad..domain.com'), null);
assert.equal(extractEmailDomain('user@localhost'), null);
assert.equal(extractEmailDomain('user name@uni.example.test'), null);
assert.equal(extractEmailDomain('student@ uni.example.test'), null);
assert.equal(extractEmailDomain('student@\nuni.example.test'), null);
assert.equal(extractEmailDomain('.student@uni.example.test'), null);
assert.equal(extractEmailDomain('student.@uni.example.test'), null);
assert.equal(extractEmailDomain('stu..dent@uni.example.test'), null);

assert.equal(domainsMatchExactly('UNI.EXAMPLE.TEST', 'uni.example.test'), true);
assert.equal(domainsMatchExactly('sub.uni.example.test', 'uni.example.test'), false);
assert.equal(domainsMatchExactly('fakeuni.example.test', 'uni.example.test'), false);

const approved = ['uni-a.example.test', 'uni-b.example.test'];
assert.equal(validateRegistrationEmail('student@uni-a.example.test', approved).valid, true);
assert.equal(validateRegistrationEmail('STUDENT@UNI-A.EXAMPLE.TEST', approved).valid, true);
assert.equal(validateRegistrationEmail('student@gmail.com', approved).reason, 'generic_provider');
assert.equal(validateRegistrationEmail('student@outlook.com', approved).reason, 'generic_provider');
assert.equal(validateRegistrationEmail('student@yahoo.com', approved).reason, 'generic_provider');
assert.equal(validateRegistrationEmail('student@sub.uni-a.example.test', approved).reason, 'unapproved_domain');
assert.equal(validateRegistrationEmail('student@fakeuni-a.example.test', approved).reason, 'unapproved_domain');
assert.equal(validateRegistrationEmail('student@unknown.example.test', approved).reason, 'unapproved_domain');
assert.equal(validateRegistrationEmail('malformed@@email', approved).reason, 'malformed_email');

assert.equal(isUniversityEmailPolicyError(new Error(`${UNIVERSITY_EMAIL_REQUIRED_CODE}: blocked`)), true);
assert.equal(isUniversityEmailPolicyError({ code: UNIVERSITY_EMAIL_REQUIRED_CODE }), true);
assert.equal(isUniversityEmailPolicyError(new Error('Other error')), false);

assert.equal(isSafeRedirect('/sell'), '/sell');
assert.equal(isSafeRedirect('//evil.com'), null);
assert.equal(isSafeRedirect('https://evil.com'), null);
assert.equal(isSafeRedirect('/auth'), null);

console.log('PASS: All unit tests passed.\n');

console.log('=== PART 2: Live Local Backend Auth Policy Acceptance Tests ===');

const TEST_PORT = 8805;
const BASE = `http://127.0.0.1:${TEST_PORT}`;
const DB_PATH = path.resolve(process.cwd(), 'server', 'data', 'unimarket.db');

const dbBefore = new DatabaseSync(DB_PATH);
const existingEmailsBefore = dbBefore
  .prepare('SELECT email FROM auth_users ORDER BY email ASC')
  .all()
  .map((r) => r.email);
dbBefore.close();

const server = spawn(process.execPath, ['server/local-backend.mjs'], {
  env: { ...process.env, LOCAL_API_PORT: String(TEST_PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});

await new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error('Server start timeout')), 6000);
  server.stdout.on('data', (d) => {
    if (String(d).includes('running at')) {
      clearTimeout(timeout);
      resolve();
    }
  });
  server.on('exit', (code) => {
    clearTimeout(timeout);
    reject(new Error(`Server exited early with code ${code}`));
  });
});

async function api(urlPath, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

const cleanupTokens = [];
const cleanupDomainIds = [];
const rejectedEmails = [];

try {
  const ts = Date.now();
  const activeDomain = `policy-active-${ts}.example.test`;
  const inactiveDomain = `policy-inactive-${ts}.example.test`;

  const unis = await api('/api/universities');
  const bdu = unis.json.find((u) => u.short_name === 'BDU');
  assert.ok(bdu);

  // Existing legitimate account login must remain allowed
  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@unimarket.local', password: 'Admin123!' },
  });
  assert.equal(adminLogin.status, 200, 'Existing legitimate account login must be allowed');
  const adminToken = adminLogin.json.token;
  console.log('PASS: Existing legitimate account login allowed.');

  // Configure temporary active + inactive test university domains
  const dAct = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: activeDomain },
  });
  assert.equal(dAct.status, 201);
  cleanupDomainIds.push(dAct.json.id);

  const dInact = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: inactiveDomain },
  });
  assert.equal(dInact.status, 201);
  cleanupDomainIds.push(dInact.json.id);
  const deact = await api(`/api/admin/domains/${dInact.json.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { is_active: false },
  });
  assert.equal(deact.status, 200);

  // 1. Approved active university domain -> Allowed
  const ok1 = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `student1.${ts}@${activeDomain}`, password: 'Password123!', first_name: 'Student1', university_id: bdu.id },
  });
  assert.equal(ok1.status, 201, 'Approved active university domain must be allowed');
  cleanupTokens.push(ok1.json.token);

  // Email confirmation + password reset still work for allowed user
  const conf1 = await api('/api/auth/confirm', { method: 'POST', body: { token: ok1.json.confirmation_token } });
  assert.equal(conf1.status, 200, 'Email confirmation must remain functional');
  const resetReq = await api('/api/auth/reset-request', { method: 'POST', body: { email: `student1.${ts}@${activeDomain}` } });
  assert.equal(resetReq.status, 200);
  assert.ok(resetReq.json.reset_token);
  const resetConf = await api('/api/auth/reset-confirm', {
    method: 'POST',
    body: { token: resetReq.json.reset_token, password: 'NewPassword123!' },
  });
  assert.equal(resetConf.status, 200, 'Password recovery must remain functional');
  const loginAfterReset = await api('/api/auth/login', {
    method: 'POST',
    body: { email: `student1.${ts}@${activeDomain}`, password: 'NewPassword123!' },
  });
  assert.equal(loginAfterReset.status, 200);
  console.log('PASS: Approved active university domain signup, confirmation, and password recovery allowed.');

  // 2. Uppercase approved domain -> Allowed
  const okUpper = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `UPPER.${ts}@${activeDomain.toUpperCase()}`, password: 'Password123!', first_name: 'UpperStudent', university_id: bdu.id },
  });
  assert.equal(okUpper.status, 201, 'Uppercase approved domain must be allowed');
  cleanupTokens.push(okUpper.json.token);
  console.log('PASS: Uppercase approved domain allowed.');

  // 3. All blocked registration cases (direct API calls bypassing frontend)
  const blockedCases = [
    ['Gmail', `blocked.gmail.${ts}@gmail.com`, 403, 'generic_provider'],
    ['Googlemail', `blocked.googlemail.${ts}@googlemail.com`, 403, 'generic_provider'],
    ['Outlook', `blocked.outlook.${ts}@outlook.com`, 403, 'generic_provider'],
    ['Hotmail', `blocked.hotmail.${ts}@hotmail.com`, 403, 'generic_provider'],
    ['Yahoo', `blocked.yahoo.${ts}@yahoo.com`, 403, 'generic_provider'],
    ['Generic provider (Proton)', `blocked.proton.${ts}@proton.me`, 403, 'generic_provider'],
    ['Generic provider (Mail.ru)', `blocked.mailru.${ts}@mail.ru`, 403, 'generic_provider'],
    ['Unknown university domain', `blocked.unknown.${ts}@unknown-uni-${ts}.edu.az`, 403, 'unapproved_domain'],
    ['Inactive university domain', `blocked.inactive.${ts}@${inactiveDomain}`, 403, 'unapproved_domain'],
    ['Lookalike domain', `blocked.lookalike.${ts}@fake${activeDomain}`, 403, 'unapproved_domain'],
    ['Unapproved subdomain', `blocked.sub.${ts}@sub.${activeDomain}`, 403, 'unapproved_domain'],
    ['Malformed email (no @)', 'not-an-email', 400, 'malformed_email'],
    ['Malformed email (double dot)', `bad.${ts}@bad..domain.com`, 400, 'malformed_email'],
    ['Malformed email (no TLD)', `bad.${ts}@localhost`, 400, 'malformed_email'],
    ['Malformed email (space after @)', `bad.${ts}@ ${activeDomain}`, 400, 'malformed_email'],
    ['Malformed email (newline after @)', `bad.${ts}@\n${activeDomain}`, 400, 'malformed_email'],
    ['Malformed email (leading dot local)', `.bad.${ts}@${activeDomain}`, 400, 'malformed_email'],
    ['Malformed email (consecutive dot local)', `bad..${ts}@${activeDomain}`, 400, 'malformed_email'],
  ];

  // Snapshot counts right before rejected signup attempts
  const dbSnap = new DatabaseSync(DB_PATH);
  const countsBeforeRejected = {
    users: dbSnap.prepare('SELECT COUNT(*) AS c FROM auth_users').get().c,
    profiles: dbSnap.prepare('SELECT COUNT(*) AS c FROM profiles').get().c,
    verifications: dbSnap.prepare('SELECT COUNT(*) AS c FROM verification_requests').get().c,
  };
  dbSnap.close();

  for (const [label, email, expectedStatus, expectedReason] of blockedCases) {
    // Check pre-check endpoint
    const pre = await api('/api/auth/check-email', { method: 'POST', body: { email } });
    assert.equal(pre.status, 200);
    assert.equal(pre.json.allowed, false, `${label}: pre-check must return allowed=false`);
    assert.equal(pre.json.reason, expectedReason, `${label}: pre-check reason mismatch`);

    // Direct signup API call
    const res = await api('/api/auth/signup', {
      method: 'POST',
      body: { email, password: 'Password123!', first_name: 'BlockedUser', university_id: bdu.id },
    });
    assert.equal(res.status, expectedStatus, `${label}: expected HTTP ${expectedStatus}, got ${res.status}`);
    if (expectedStatus === 403) {
      assert.equal(res.json?.code, UNIVERSITY_EMAIL_REQUIRED_CODE, `${label}: expected UNIVERSITY_EMAIL_REQUIRED`);
    }
    rejectedEmails.push(email.trim().toLowerCase());
    console.log(`PASS: ${label} -> blocked (${res.status}, ${expectedReason}).`);
  }

  // 4. Verify directly in SQLite that ZERO rejected users/profiles/verification_requests were created
  const dbCheck = new DatabaseSync(DB_PATH);
  const countsAfterRejected = {
    users: dbCheck.prepare('SELECT COUNT(*) AS c FROM auth_users').get().c,
    profiles: dbCheck.prepare('SELECT COUNT(*) AS c FROM profiles').get().c,
    verifications: dbCheck.prepare('SELECT COUNT(*) AS c FROM verification_requests').get().c,
  };
  assert.equal(countsAfterRejected.users, countsBeforeRejected.users, 'Rejected signups must create 0 auth_users rows');
  assert.equal(countsAfterRejected.profiles, countsBeforeRejected.profiles, 'Rejected signups must create 0 profiles rows');
  assert.equal(countsAfterRejected.verifications, countsBeforeRejected.verifications, 'Rejected signups must create 0 verification_requests rows');
  for (const email of rejectedEmails) {
    const u = dbCheck.prepare('SELECT id FROM auth_users WHERE lower(email) = ?').get(email);
    assert.equal(u, undefined, `Rejected email ${email} must NOT exist in auth_users`);
  }
  const existingEmailsNow = dbCheck
    .prepare('SELECT email FROM auth_users ORDER BY email ASC')
    .all()
    .map((r) => r.email);
  for (const existing of existingEmailsBefore) {
    assert.ok(existingEmailsNow.includes(existing), `Existing user ${existing} must NOT be deleted or modified`);
  }

  // 5. Verify legacy generic-email account is blocked from creating manual verification requests (403, 0 rows)
  const legacyId = `legacy-test-${ts}`;
  const legacyToken = `legacy-tok-${ts}`;
  const legacyIso = new Date().toISOString();
  dbCheck
    .prepare('INSERT INTO auth_users (id, email, password_hash, email_confirmed_at, created_at) VALUES (?, ?, ?, ?, ?)')
    .run(legacyId, `legacy.gmail.${ts}@gmail.com`, 'unused:unused', legacyIso, legacyIso);
  dbCheck
    .prepare("INSERT INTO profiles (id, first_name, avatar_url, university_id, verification_status, role, created_at) VALUES (?, 'LegacyGmail', NULL, ?, 'none', 'user', ?)")
    .run(legacyId, bdu.id, legacyIso);
  dbCheck
    .prepare('INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)')
    .run(legacyToken, legacyId, legacyIso);
  const verCountBefore = dbCheck.prepare('SELECT COUNT(*) AS c FROM verification_requests').get().c;
  try {
    const legacyVerify = await api('/api/verify', {
      method: 'POST',
      token: legacyToken,
      body: { university_id: bdu.id, faculty: 'CS', note: 'manual attempt' },
    });
    assert.equal(legacyVerify.status, 403, 'Generic email account must be blocked from POST /api/verify');
    assert.equal(legacyVerify.json?.code, UNIVERSITY_EMAIL_REQUIRED_CODE);
    const verCountAfter = dbCheck.prepare('SELECT COUNT(*) AS c FROM verification_requests').get().c;
    assert.equal(verCountAfter, verCountBefore, 'Generic email verification attempt must create 0 verification_requests rows');
    console.log('PASS: Generic email account blocked from creating manual verification request (403, 0 rows).');
  } finally {
    dbCheck.prepare('DELETE FROM auth_users WHERE id = ?').run(legacyId);
  }
  dbCheck.close();
  console.log('PASS: Verified 0 auth_users/profiles/verification_requests created for rejected signups, and all existing users preserved.\n');
} finally {
  try {
    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: 'admin@unimarket.local', password: 'Admin123!' },
    });
    for (const id of cleanupDomainIds) {
      await api(`/api/admin/domains/${id}`, { method: 'DELETE', token: adminLogin.json?.token });
    }
  } catch {
    // ignore
  }
  for (const tok of cleanupTokens) {
    try {
      await api('/api/profile', { method: 'DELETE', token: tok });
    } catch {
      // ignore
    }
  }
  server.kill('SIGTERM');
}

console.log('=== PART 3: Supabase Enforcement Migration, Provider & Localization Checks ===');

const mig006 = fs.readFileSync(
  path.resolve(process.cwd(), 'supabase', 'migrations', '006_enforce_university_email_registration.sql'),
  'utf8'
);
assert.ok(mig006.includes('CREATE OR REPLACE FUNCTION public.validate_registration_email'), 'Migration 006 must define validate_registration_email');
assert.ok(mig006.includes('CREATE OR REPLACE FUNCTION public.check_registration_email_domain'), 'Migration 006 must define check_registration_email_domain');
assert.ok(mig006.includes('BEFORE INSERT ON auth.users'), 'Migration 006 must enforce BEFORE INSERT ON auth.users trigger');
assert.ok(mig006.includes('CREATE OR REPLACE FUNCTION public.hook_before_user_created'), 'Migration 006 must define hook_before_user_created');
assert.ok(mig006.includes('BEFORE INSERT OR UPDATE ON public.university_domains'), 'Migration 006 must prevent generic domains in university_domains');
assert.ok(mig006.includes('Generic email providers cannot submit student verification requests'), 'Migration 006 must block verification requests for generic email providers');

const sbProvider = fs.readFileSync(
  path.resolve(process.cwd(), 'src', 'lib', 'api', 'supabaseProvider.ts'),
  'utf8'
);
assert.ok(sbProvider.includes("rpc('check_registration_email_domain'"), 'supabaseProvider must call check_registration_email_domain RPC');
assert.equal(sbProvider.includes('SERVICE_ROLE'), false, 'No service-role key reference allowed in browser code');

const azFile = fs.readFileSync(path.resolve(process.cwd(), 'src', 'i18n', 'az.ts'), 'utf8');
const enFile = fs.readFileSync(path.resolve(process.cwd(), 'src', 'i18n', 'en.ts'), 'utf8');
assert.ok(
  azFile.includes('UniMarket-də yalnız universitetlərin rəsmi tələbə email ünvanları ilə qeydiyyatdan keçmək mümkündür. Zəhmət olmasa, universitet email ünvanınızı daxil edin.'),
  'az.ts must contain exact required Azerbaijani error message'
);
assert.ok(
  enFile.includes('UniMarket registration is restricted to official university student email addresses. Please enter your university email address.'),
  'en.ts must contain exact required English error message'
);

console.log('PASS: Supabase migration 006, provider guard, and AZ/EN policy copy verified.');
console.log('\nALL AUTH POLICY SECURITY & ACCEPTANCE TESTS PASSED!');
