import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const TEST_PORT = 8801;
const BASE = `http://127.0.0.1:${TEST_PORT}`;

const pyCmd = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
const server = spawn(
  pyCmd,
  ['-m', 'uvicorn', 'backend.app:app', '--host', '127.0.0.1', '--port', String(TEST_PORT)],
  { stdio: ['ignore', 'pipe', 'pipe'] }
);

await new Promise((resolve, reject) => {
  const deadline = Date.now() + 10000;
  let exited = false;
  server.on('exit', (code) => {
    exited = true;
    reject(new Error(`Server exited early with code ${code}`));
  });
  const poll = async () => {
    while (!exited && Date.now() < deadline) {
      try {
        const res = await fetch(`${BASE}/api/health`);
        if (res.ok) return resolve();
      } catch {
        // retry
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    if (!exited) reject(new Error('Server start timeout'));
  };
  void poll();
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

try {
  const ts = Date.now();
  const domainA = `alpha-${ts}.example.test`;
  const domainB = `beta-${ts}.example.test`;
  const domainInactive = `inactive-${ts}.example.test`;

  const unis = await api('/api/universities');
  const bdu = unis.json.find((u) => u.short_name === 'BDU');
  const adnsu = unis.json.find((u) => u.short_name === 'ADNSU');
  assert.ok(bdu && adnsu);

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@unimarket.local', password: 'Admin123!' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.json.token;

  console.log('1. Reject malformed & generic provider domains...');
  const badDom = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: 'not a domain!' },
  });
  assert.equal(badDom.status, 400);

  const genericDom = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: 'gmail.com' },
  });
  assert.equal(genericDom.status, 400);

  console.log('2. Add multiple approved domains (normalized) + inactive domain...');
  const dA = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: `  @${domainA.toUpperCase()}  ` },
  });
  assert.equal(dA.status, 201);
  assert.equal(dA.json.domain, domainA);
  cleanupDomainIds.push(dA.json.id);

  // Duplicate domain rejected
  const dDup = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: adnsu.id, domain: domainA },
  });
  assert.equal(dDup.status, 409);

  const dB = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: domainB },
  });
  assert.equal(dB.status, 201);
  cleanupDomainIds.push(dB.json.id);

  const dInact = await api('/api/admin/domains', {
    method: 'POST',
    token: adminToken,
    body: { university_id: bdu.id, domain: domainInactive },
  });
  assert.equal(dInact.status, 201);
  cleanupDomainIds.push(dInact.json.id);
  const deact = await api(`/api/admin/domains/${dInact.json.id}`, {
    method: 'PATCH',
    token: adminToken,
    body: { is_active: false },
  });
  assert.equal(deact.status, 200);
  assert.equal(deact.json.is_active, false);

  console.log('3. Unconfirmed email on approved domain does NOT auto-verify...');
  const unconf = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `unconf.${ts}@${domainA}`, password: 'Password123!', first_name: 'Unconf', university_id: bdu.id },
  });
  cleanupTokens.push(unconf.json.token);
  const unconfVer = await api('/api/verify', {
    method: 'POST',
    token: unconf.json.token,
    body: { university_id: bdu.id, faculty: 'Math', note: 'test' },
  });
  assert.equal(unconfVer.json.status, 'pending');

  console.log('4. Duplicate pending request rejected (409)...');
  const dupPending = await api('/api/verify', {
    method: 'POST',
    token: unconf.json.token,
    body: { university_id: bdu.id, faculty: 'Math', note: 'dup' },
  });
  assert.equal(dupPending.status, 409);

  console.log('5. Ordinary user blocked from domain endpoints & privilege escalation (403)...');
  assert.equal((await api('/api/admin/domains', { token: unconf.json.token })).status, 403);
  assert.equal((await api('/api/admin/domains', { method: 'POST', token: unconf.json.token, body: { university_id: bdu.id, domain: `evil-${ts}.example.test` } })).status, 403);
  assert.equal((await api(`/api/admin/domains/${dA.json.id}`, { method: 'PATCH', token: unconf.json.token, body: { is_active: false } })).status, 403);
  assert.equal((await api(`/api/admin/domains/${dA.json.id}`, { method: 'DELETE', token: unconf.json.token })).status, 403);
  assert.equal((await api('/api/admin/domain-audit-logs', { token: unconf.json.token })).status, 403);
  assert.equal((await api('/api/profile', { method: 'PATCH', token: unconf.json.token, body: { role: 'admin' } })).status, 403);
  assert.equal((await api('/api/profile', { method: 'PATCH', token: unconf.json.token, body: { verification_status: 'verified' } })).status, 403);

  console.log('6. Confirmed uppercase approved domain A -> auto-verified + university locked...');
  const uA = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `student.${ts}@${domainA.toUpperCase()}`, password: 'Password123!', first_name: 'StudentA', university_id: bdu.id },
  });
  cleanupTokens.push(uA.json.token);
  await api('/api/auth/confirm', { method: 'POST', body: { token: uA.json.confirmation_token } });
  const chkA = await api('/api/verify/check-domain', { token: uA.json.token });
  assert.equal(chkA.json.matched_university.id, bdu.id);
  const vA = await api('/api/verify', {
    method: 'POST',
    token: uA.json.token,
    body: { university_id: bdu.id, faculty: 'CS', note: '' },
  });
  assert.equal(vA.json.status, 'verified');
  assert.equal(vA.json.method, 'email');

  // Verified user CANNOT change own university_id
  const uniChange = await api('/api/profile', {
    method: 'PATCH',
    token: uA.json.token,
    body: { university_id: adnsu.id },
  });
  assert.equal(uniChange.status, 403);

  console.log('7. Confirmed second approved domain B -> auto-verified...');
  const uB = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `studentb.${ts}@${domainB}`, password: 'Password123!', first_name: 'StudentB', university_id: bdu.id },
  });
  cleanupTokens.push(uB.json.token);
  await api('/api/auth/confirm', { method: 'POST', body: { token: uB.json.confirmation_token } });
  const vB = await api('/api/verify', {
    method: 'POST',
    token: uB.json.token,
    body: { university_id: bdu.id, faculty: 'Bio', note: '' },
  });
  assert.equal(vB.json.status, 'verified');

  console.log('8. Lookalike, subdomain, inactive, unapproved & generic provider -> BLOCKED at signup (403)...');
  for (const [label, email] of [
    ['lookalike', `x.${ts}@fake${domainA}`],
    ['subdomain', `x.${ts}@sub.${domainA}`],
    ['inactive', `x.${ts}@${domainInactive}`],
    ['unapproved', `x.${ts}@unknown-${ts}.example.test`],
    ['generic', `x.${ts}@gmail.com`],
  ]) {
    const u = await api('/api/auth/signup', {
      method: 'POST',
      body: { email, password: 'Password123!', first_name: label, university_id: bdu.id },
    });
    assert.equal(u.status, 403, `${label} must be blocked at signup`);
    assert.equal(u.json?.code, 'UNIVERSITY_EMAIL_REQUIRED', `${label} must return UNIVERSITY_EMAIL_REQUIRED`);
  }

  console.log('9. Audit logs recorded all domain mutations...');
  const logs = await api('/api/admin/domain-audit-logs', { token: adminToken });
  assert.equal(logs.status, 200);
  const actions = logs.json.filter((l) => l.domain.includes(String(ts))).map((l) => l.action);
  assert.ok(actions.includes('created'));
  assert.ok(actions.includes('deactivated'));

  console.log('\nALL PHASE 04 DOMAIN & VERIFICATION SECURITY TESTS PASSED!');
} finally {
  // Clean up test domains & users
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
