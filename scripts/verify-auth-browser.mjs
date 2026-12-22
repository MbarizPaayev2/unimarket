import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const API_PORT = 8807;
const VITE_PORT = 5179;
const CDP_PORT = 9233;

const chromeCandidates = [
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
];
const chromeBin = chromeCandidates.find((p) => fs.existsSync(p));
assert.ok(chromeBin, 'No Chromium/Chrome/Edge binary found for headless browser verification');

const apiProc = spawn(process.execPath, ['server/local-backend.mjs'], {
  env: { ...process.env, LOCAL_API_PORT: String(API_PORT) },
  stdio: ['ignore', 'pipe', 'pipe'],
});
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('API start timeout')), 6000);
  apiProc.stdout.on('data', (d) => {
    if (String(d).includes('running at')) {
      clearTimeout(t);
      resolve();
    }
  });
});

const viteProc = spawn(
  process.execPath,
  ['node_modules/vite/bin/vite.js', '--port', String(VITE_PORT), '--strictPort'],
  {
    env: { ...process.env, LOCAL_API_PORT: String(API_PORT) },
    stdio: ['ignore', 'pipe', 'pipe'],
  }
);
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('Vite start timeout')), 10000);
  viteProc.stderr.on('data', (d) => process.stderr.write(`[vite] ${d}`));
  viteProc.stdout.on('data', (d) => {
    if (String(d).includes(String(VITE_PORT))) {
      clearTimeout(t);
      resolve();
    }
  });
});

const userDataDir = path.join(os.tmpdir(), `unimarket-cdp-${Date.now()}`);
const chromeProc = spawn(
  chromeBin,
  [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' }
);

let wsUrl = null;
for (let i = 0; i < 40; i++) {
  try {
    const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
    const list = await r.json();
    const page = list.find((t) => t.type === 'page');
    if (page?.webSocketDebuggerUrl) {
      wsUrl = page.webSocketDebuggerUrl;
      break;
    }
  } catch {
    // retry
  }
  await new Promise((r) => setTimeout(r, 200));
}
assert.ok(wsUrl, 'Chrome CDP websocket not found');

const ws = new WebSocket(wsUrl);
await new Promise((resolve) => ws.addEventListener('open', resolve));

let msgId = 0;
const pending = new Map();
const runtimeErrors = [];

ws.addEventListener('message', (ev) => {
  const msg = JSON.parse(String(ev.data));
  if (msg.id && pending.has(msg.id)) {
    const { resolve, reject } = pending.get(msg.id);
    pending.delete(msg.id);
    if (msg.error) reject(new Error(msg.error.message));
    else resolve(msg.result);
  }
  if (msg.method === 'Runtime.exceptionThrown') {
    runtimeErrors.push(msg.params?.exceptionDetails?.text || 'Runtime exception');
  }
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params?.type === 'error') {
    runtimeErrors.push((msg.params.args || []).map((a) => a.value || a.description).join(' '));
  }
});

function cdp(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
}

async function evalJs(expression) {
  const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  return r.result?.value;
}

async function waitForSelector(selector, timeoutMs = 10000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const found = await evalJs(`Boolean(document.querySelector(${JSON.stringify(selector)}))`);
    if (found) return;
    await new Promise((r) => setTimeout(r, 150));
  }
  const diag = await evalJs(`JSON.stringify({ href: location.href, htmlLen: document.documentElement.innerHTML.length, body: document.body?.innerText?.slice(0, 400) })`);
  throw new Error(`Timed out waiting for selector: ${selector}. Diag=${diag}. Errors=${runtimeErrors.join('; ')}`);
}

try {
  await cdp('Page.enable');
  await cdp('Runtime.enable');

  // 1. Light Theme + AZ Language: gmail.com blocked with exact Azerbaijani message
  await cdp('Page.navigate', { url: `http://localhost:${VITE_PORT}/auth?mode=signup` });
  await waitForSelector('#auth-email', 15000);
  await evalJs(`
    (() => {
      localStorage.setItem('unimarket_theme', 'light');
      localStorage.setItem('unimarket_lang', 'az');
    })()
  `);
  await cdp('Page.navigate', { url: `http://localhost:${VITE_PORT}/auth?mode=signup` });
  await waitForSelector('#auth-email', 15000);

  const titleAz = await evalJs('document.querySelector("h1")?.textContent?.trim()');
  assert.equal(titleAz, 'Qeydiyyatdan keç', 'AZ signup title mismatch');
  const isLightInitial = await evalJs('!document.documentElement.classList.contains("dark")');
  assert.equal(isLightInitial, true, 'Light theme should be active');

  const azBodyText = await evalJs(`
    (async () => {
      const setVal = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      setVal(document.querySelector('#auth-name'), 'TestUser');
      setVal(document.querySelector('#auth-email'), 'student@gmail.com');
      setVal(document.querySelector('#auth-password'), 'Password123!');
      document.querySelector('form button[type="submit"]').click();
      await new Promise(r => setTimeout(r, 400));
      return document.body.innerText;
    })()
  `);
  const expectedAz =
    'UniMarket-də yalnız universitetlərin rəsmi tələbə email ünvanları ilə qeydiyyatdan keçmək mümkündür. Zəhmət olmasa, universitet email ünvanınızı daxil edin.';
  assert.ok(azBodyText.includes(expectedAz), 'Expected exact Azerbaijani error message for gmail.com');
  console.log('PASS: Browser Light Theme + AZ blocked gmail.com with exact required Azerbaijani message.');

  // 2. Dark Theme + EN Language: unapproved university domain blocked with exact English message
  await evalJs(`
    (() => {
      localStorage.setItem('unimarket_theme', 'dark');
      localStorage.setItem('unimarket_lang', 'en');
    })()
  `);
  await cdp('Page.navigate', { url: `http://localhost:${VITE_PORT}/auth?mode=signup` });
  await waitForSelector('#auth-email', 15000);

  const isDark = await evalJs('document.documentElement.classList.contains("dark")');
  assert.equal(isDark, true, 'Dark theme must be active');
  const titleEn = await evalJs('document.querySelector("h1")?.textContent?.trim()');
  assert.equal(titleEn, 'Sign up', 'EN signup title mismatch');

  const enBodyText = await evalJs(`
    (async () => {
      const setVal = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      setVal(document.querySelector('#auth-name'), 'TestUser');
      setVal(document.querySelector('#auth-email'), 'student@unknown-uni.edu.az');
      setVal(document.querySelector('#auth-password'), 'Password123!');
      document.querySelector('form button[type="submit"]').click();
      await new Promise(r => setTimeout(r, 500));
      return document.body.innerText;
    })()
  `);
  const expectedEn =
    'UniMarket registration is restricted to official university student email addresses. Please enter your university email address.';
  assert.ok(enBodyText.includes(expectedEn), 'Expected exact English error message for unapproved domain');
  console.log('PASS: Browser Dark Theme + EN blocked unapproved domain with exact required English message.');

  // 3. Existing legitimate account login + ?next=/sell redirect
  await cdp('Page.navigate', { url: `http://localhost:${VITE_PORT}/auth?next=%2Fsell` });
  await waitForSelector('#auth-email', 15000);
  const afterLoginPath = await evalJs(`
    (async () => {
      const setVal = (el, val) => {
        const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        setter.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      setVal(document.querySelector('#auth-email'), 'admin@unimarket.local');
      setVal(document.querySelector('#auth-password'), 'Admin123!');
      document.querySelector('form button[type="submit"]').click();
      await new Promise(r => setTimeout(r, 900));
      return window.location.pathname;
    })()
  `);
  assert.equal(afterLoginPath, '/sell', 'Login must preserve safe ?next=/sell redirect');
  console.log('PASS: Browser login with existing legitimate account succeeded and redirected to /sell.');

  assert.equal(runtimeErrors.length, 0, `Expected 0 browser runtime errors, got: ${runtimeErrors.join('; ')}`);
  console.log('PASS: 0 browser runtime exceptions.');
  console.log('\nALL BROWSER LIGHT/DARK & AZ/EN AUTH POLICY TESTS PASSED!');
} finally {
  ws.close();
  chromeProc.kill();
  viteProc.kill();
  apiProc.kill();
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  } catch {
    // ignore cleanup error on Windows file lock
  }
}
