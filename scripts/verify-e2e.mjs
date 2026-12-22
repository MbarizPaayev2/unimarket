import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const TEST_PORT = 8799;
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

async function api(urlPath, { method = 'GET', token, body, headers = {} } = {}) {
  const h = { ...headers };
  if (token) h.Authorization = `Bearer ${token}`;
  if (body && !(body instanceof Buffer) && !h['Content-Type']) h['Content-Type'] = 'application/json';
  const res = await fetch(`${BASE}${urlPath}`, {
    method,
    headers: h,
    body: body ? (body instanceof Buffer ? body : JSON.stringify(body)) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // non-json
  }
  return { status: res.status, json, text };
}

const createdUserTokens = [];
let createdListingId = null;
let tempDomainId = null;
let adminTokenForCleanup = null;

try {
  console.log('1. Anon visitor browses listings, filters by university, never sees emails...');
  const unis = await api('/api/universities');
  assert.equal(unis.status, 200);
  assert.equal(unis.json.length, 46);
  const bdu = unis.json.find((u) => u.short_name === 'BDU');
  assert.ok(bdu);
  const cats = await api('/api/categories');
  assert.equal(cats.json.length, 4);
  const books = cats.json.find((c) => c.slug === 'books');

  const allListings = await api('/api/listings?limit=20');
  assert.equal(allListings.status, 200);
  assert.ok(allListings.json.total >= 12);
  assert.equal(allListings.text.includes('admin@unimarket.local'), false, 'No email must leak publicly');

  const bduListings = await api(`/api/listings?university_id=${bdu.id}`);
  assert.equal(bduListings.status, 200);
  assert.ok(bduListings.json.items.length >= 1);
  assert.ok(bduListings.json.items.every((l) => l.university.short_name === 'BDU'));

  const detail = await api(`/api/listings/${allListings.json.items[0].id}`);
  assert.equal(detail.status, 200);
  assert.equal(detail.json.seller, null); // demo listing

  console.log('2. Signup + email confirmation (3 users on active approved university domain)...');
  const suffix = Date.now();
  const adnsu = unis.json.find((u) => u.short_name === 'ADNSU');
  assert.ok(adnsu);

  const adminLoginEarly = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@unimarket.local', password: 'Admin123!' },
  });
  assert.equal(adminLoginEarly.status, 200);
  adminTokenForCleanup = adminLoginEarly.json.token;

  const tempDomain = `e2e-${suffix}.example.test`;
  const domRes = await api('/api/admin/domains', {
    method: 'POST',
    token: adminTokenForCleanup,
    body: { university_id: adnsu.id, domain: tempDomain },
  });
  assert.equal(domRes.status, 201);
  tempDomainId = domRes.json.id;

  const s1 = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `seller.${suffix}@${tempDomain}`, password: 'Password123!', first_name: 'Aysel', university_id: bdu.id },
  });
  assert.equal(s1.status, 201);
  createdUserTokens.push(s1.json.token);
  const c1 = await api('/api/auth/confirm', { method: 'POST', body: { token: s1.json.confirmation_token } });
  assert.equal(c1.status, 200);

  const s2 = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `buyer.${suffix}@${tempDomain}`, password: 'Password123!', first_name: 'Murad', university_id: bdu.id },
  });
  assert.equal(s2.status, 201);
  createdUserTokens.push(s2.json.token);
  await api('/api/auth/confirm', { method: 'POST', body: { token: s2.json.confirmation_token } });

  const s3 = await api('/api/auth/signup', {
    method: 'POST',
    body: { email: `intruder.${suffix}@${tempDomain}`, password: 'Password123!', first_name: 'Kamran', university_id: bdu.id },
  });
  assert.equal(s3.status, 201);
  createdUserTokens.push(s3.json.token);
  await api('/api/auth/confirm', { method: 'POST', body: { token: s3.json.confirmation_token } });

  console.log('3. Unverified user cannot post listing (even calling API directly) -> 403...');
  const blockedPost = await api('/api/listings', {
    method: 'POST',
    token: s1.json.token,
    body: {
      title: 'Unauthorized listing',
      description: 'Should be blocked by server',
      listing_type: 'sale',
      price_azn: 10,
      condition: 'good',
      university_id: bdu.id,
      category_id: books.id,
    },
  });
  assert.equal(blockedPost.status, 403);

  console.log('4. User cannot self-escalate role or verification_status -> 403...');
  const escRole = await api('/api/profile', { method: 'PATCH', token: s1.json.token, body: { role: 'admin' } });
  assert.equal(escRole.status, 403);
  const escVer = await api('/api/profile', { method: 'PATCH', token: s1.json.token, body: { verification_status: 'verified' } });
  assert.equal(escVer.status, 403);

  console.log('5. Verification request + Admin approval...');
  const vr1 = await api('/api/verify', {
    method: 'POST',
    token: s1.json.token,
    body: { university_id: bdu.id, faculty: 'Riyaziyyat', note: '2-ci kurs' },
  });
  assert.equal(vr1.status, 200);
  assert.equal(vr1.json.status, 'pending');
  await api('/api/verify', {
    method: 'POST',
    token: s2.json.token,
    body: { university_id: bdu.id, faculty: 'Fizika', note: '3-cü kurs' },
  });

  const adminLogin = await api('/api/auth/login', {
    method: 'POST',
    body: { email: 'admin@unimarket.local', password: 'Admin123!' },
  });
  assert.equal(adminLogin.status, 200);
  const adminToken = adminLogin.json.token;

  const nonAdminCheck = await api('/api/admin/verifications', { token: s1.json.token });
  assert.equal(nonAdminCheck.status, 403);

  const pendingList = await api('/api/admin/verifications', { token: adminToken });
  const toApprove = pendingList.json.filter((r) => r.status === 'pending' && r.email.includes(String(suffix)));
  assert.equal(toApprove.length, 2);
  for (const r of toApprove) {
    const rev = await api(`/api/admin/verifications/${r.id}`, {
      method: 'PATCH',
      token: adminToken,
      body: { decision: 'approved' },
    });
    assert.equal(rev.status, 200);
  }

  console.log('6. Upload validation (reject non-image & >5MB, accept valid PNG)...');
  const badMime = await api('/api/uploads?purpose=listing', {
    method: 'POST',
    token: s1.json.token,
    headers: { 'Content-Type': 'text/plain' },
    body: Buffer.from('not an image'),
  });
  assert.equal(badMime.status, 400);

  const tooBig = await api('/api/uploads?purpose=listing', {
    method: 'POST',
    token: s1.json.token,
    headers: { 'Content-Type': 'image/png' },
    body: Buffer.alloc(5 * 1024 * 1024 + 100),
  });
  assert.equal(tooBig.status, 400);

  // Tiny valid 1x1 PNG
  const tinyPng = Buffer.from(
    '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
    'hex'
  );
  const upOk = await api('/api/uploads?purpose=listing', {
    method: 'POST',
    token: s1.json.token,
    headers: { 'Content-Type': 'image/png' },
    body: tinyPng,
  });
  assert.equal(upOk.status, 201);
  assert.ok(upOk.json.url.startsWith('/uploads/'));

  console.log('7. Verified student posts listing -> visible publicly (no seller email)...');
  const created = await api('/api/listings', {
    method: 'POST',
    token: s1.json.token,
    body: {
      title: `E2E Test Book ${suffix}`,
      description: 'Clean test book for automated E2E verification.',
      listing_type: 'sale',
      price_azn: 10,
      condition: 'like_new',
      course: 'Test 101',
      university_id: bdu.id,
      category_id: books.id,
      images: [upOk.json.url],
    },
  });
  assert.equal(created.status, 201);
  createdListingId = created.json.id;
  assert.equal(created.json.seller.first_name, 'Aysel');
  assert.equal(created.json.seller.is_verified, true);
  assert.equal(created.text.includes(`seller.${suffix}@${tempDomain}`), false);

  const publicSearch = await api(`/api/listings?q=${encodeURIComponent(`E2E Test Book ${suffix}`)}`);
  assert.equal(publicSearch.json.total, 1);

  console.log('8. Realtime SSE messaging: buyer sends -> seller receives without reload; 3rd account gets 403...');
  const convoRes = await api('/api/conversations', {
    method: 'POST',
    token: s2.json.token,
    body: { listing_id: createdListingId },
  });
  assert.equal(convoRes.status, 200);
  const convoId = convoRes.json.id;

  // Open SSE stream as seller
  const sseAbort = new AbortController();
  const receivedMsgPromise = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('SSE message timeout')), 4000);
    fetch(`${BASE}/api/events?token=${encodeURIComponent(s1.json.token)}`, { signal: sseAbort.signal })
      .then(async (res) => {
        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buf = '';
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          if (buf.includes('Salam Aysel')) {
            clearTimeout(timer);
            resolve(buf);
            sseAbort.abort();
            break;
          }
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') reject(err);
      });
  });

  await new Promise((r) => setTimeout(r, 150));
  const msgSend = await api(`/api/conversations/${convoId}/messages`, {
    method: 'POST',
    token: s2.json.token,
    body: { body: 'Salam Aysel, kitab hələ var?' },
  });
  assert.equal(msgSend.status, 201);
  await receivedMsgPromise;

  // 3rd account CANNOT read or send in that conversation
  const intruderRead = await api(`/api/conversations/${convoId}/messages`, { token: s3.json.token });
  assert.equal(intruderRead.status, 403);
  const intruderSend = await api(`/api/conversations/${convoId}/messages`, {
    method: 'POST',
    token: s3.json.token,
    body: { body: 'intrusion' },
  });
  assert.equal(intruderSend.status, 403);

  console.log('9. Owner edit / close / delete vs non-owner 403 vs admin hide...');
  const nonOwnerEdit = await api(`/api/listings/${createdListingId}`, {
    method: 'PATCH',
    token: s2.json.token,
    body: { title: 'Hacked' },
  });
  assert.equal(nonOwnerEdit.status, 403);

  const nonOwnerDelete = await api(`/api/listings/${createdListingId}`, {
    method: 'DELETE',
    token: s2.json.token,
  });
  assert.equal(nonOwnerDelete.status, 403);

  // Admin hides listing
  const adminHide = await api(`/api/listings/${createdListingId}`, {
    method: 'PATCH',
    token: adminToken,
    body: { status: 'hidden' },
  });
  assert.equal(adminHide.status, 200);
  const hiddenSearch = await api(`/api/listings?q=${encodeURIComponent(`E2E Test Book ${suffix}`)}`);
  assert.equal(hiddenSearch.json.total, 0);

  // Owner closes listing
  const ownerEdit = await api(`/api/listings/${createdListingId}`, {
    method: 'PATCH',
    token: s1.json.token,
    body: { title: `E2E Updated ${suffix}`, status: 'closed' },
  });
  assert.equal(ownerEdit.status, 200);
  const closedSearch = await api(`/api/listings?q=${encodeURIComponent(`E2E Updated ${suffix}`)}`);
  assert.equal(closedSearch.json.total, 0);

  console.log('10. Phase 06 security regression checks (SEC-01, SEC-03, SEC-04, SEC-06, SEC-07)...');
  // SEC-01: Upload purpose validation & verification gate
  const unverifiedListingUpload = await api('/api/uploads?purpose=listing', {
    method: 'POST',
    token: s3.json.token,
    headers: { 'Content-Type': 'image/png' },
    body: tinyPng,
  });
  assert.equal(unverifiedListingUpload.status, 403);

  const unverifiedAvatarUpload = await api('/api/uploads?purpose=avatar', {
    method: 'POST',
    token: s3.json.token,
    headers: { 'Content-Type': 'image/png' },
    body: tinyPng,
  });
  assert.equal(unverifiedAvatarUpload.status, 201);
  assert.ok(unverifiedAvatarUpload.json.url.startsWith('/uploads/avatar-'));
  const avatarFile = path.resolve(process.cwd(), 'server', 'uploads', path.basename(unverifiedAvatarUpload.json.url));
  if (fs.existsSync(avatarFile)) fs.unlinkSync(avatarFile);

  for (const badPurpose of ['../../evil', 'arbitrary']) {
    const badPurposeRes = await api(`/api/uploads?purpose=${encodeURIComponent(badPurpose)}`, {
      method: 'POST',
      token: s1.json.token,
      headers: { 'Content-Type': 'image/png' },
      body: tinyPng,
    });
    assert.equal(badPurposeRes.status, 400);
  }

  // SEC-03: PATCH /api/listings/:id validation parity
  for (const invalidPatch of [{ title: '' }, { price_azn: -5 }, { condition: 'invalid_condition' }]) {
    const badPatchRes = await api(`/api/listings/${createdListingId}`, {
      method: 'PATCH',
      token: s1.json.token,
      body: invalidPatch,
    });
    assert.equal(badPatchRes.status, 400);
  }

  // SEC-04: Query-token auth restricted to GET /api/events only
  const queryTokenMe = await api(`/api/auth/me?token=${encodeURIComponent(s1.json.token)}`);
  assert.equal(queryTokenMe.status, 401);

  // SEC-06: Favoriting a nonexistent listing returns 404
  const favMissing = await api('/api/favorites/nonexistent-id', {
    method: 'POST',
    token: s2.json.token,
  });
  assert.equal(favMissing.status, 404);

  // SEC-07: Starting a conversation on a closed listing returns 400
  const closedConvo = await api('/api/conversations', {
    method: 'POST',
    token: s2.json.token,
    body: { listing_id: createdListingId },
  });
  assert.equal(closedConvo.status, 400);

  // Owner deletes listing
  const ownerDel = await api(`/api/listings/${createdListingId}`, {
    method: 'DELETE',
    token: s1.json.token,
  });
  assert.equal(ownerDel.status, 200);
  createdListingId = null;

  // Clean up test upload file
  const uploadedFile = path.resolve(process.cwd(), 'server', 'uploads', path.basename(upOk.json.url));
  if (fs.existsSync(uploadedFile)) fs.unlinkSync(uploadedFile);

  console.log('\nALL E2E SECURITY & FUNCTIONAL CHECKS PASSED!');
} finally {
  if (tempDomainId && adminTokenForCleanup) {
    try {
      await api(`/api/admin/domains/${tempDomainId}`, { method: 'DELETE', token: adminTokenForCleanup });
    } catch {
      // ignore
    }
  }
  for (const tok of createdUserTokens) {
    try {
      await api('/api/profile', { method: 'DELETE', token: tok });
    } catch {
      // ignore
    }
  }
  server.kill('SIGTERM');
}
