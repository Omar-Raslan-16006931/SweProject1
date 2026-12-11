/**
 * Shared helpers for the final-evaluation scripts (seed-eval, reset-eval, reapply-eval).
 *
 * The scripts drive the REAL backend API (so references, seat/room counters, notifications,
 * audit entries and Stripe test payments are produced by the app itself). Only rows that must
 * lie in the past (completed stays, departed flight, expired holds, older posts) are moved
 * back in time directly in MongoDB after they were created through the API.
 *
 * Nothing here prints or stores secrets: the scripts read backend/.env on the machine that runs them.
 */
const fs = require('fs');
const path = require('path');

// ------------------------------------------------------------------ env (.env of the backend, then repo root)
function loadEnv() {
  for (const p of [path.resolve(__dirname, '../../.env'), path.resolve(__dirname, '../../../.env')]) {
    if (!fs.existsSync(p)) continue;
    for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m || line.trim().startsWith('#')) continue;
      let v = m[2];
      if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
      if (process.env[m[1]] === undefined) process.env[m[1]] = v;
    }
  }
}

// ------------------------------------------------------------------ CLI args: --date 2026-12-12 --yes --api http://...
function args() {
  const out = {};
  const a = process.argv.slice(2);
  for (let i = 0; i < a.length; i++) {
    if (!a[i].startsWith('--')) continue;
    const [k, v] = a[i].slice(2).split('=');
    if (v !== undefined) out[k] = v;
    else if (a[i + 1] && !a[i + 1].startsWith('--')) out[k] = a[++i];
    else out[k] = true;
  }
  return out;
}

// ------------------------------------------------------------------ dates relative to D (evaluation date, Cairo calendar)
function parseD(s) {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw new Error('Pass the evaluation date: --date YYYY-MM-DD (D in the Seed List)');
  return s;
}
/** D+n as YYYY-MM-DD */
function day(D, n) {
  const d = new Date(`${D}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** "D+n at HH:mm" as the local datetime string the flight API expects (YYYY-MM-DDTHH:mm, airport-local). */
const at = (D, n, hhmm) => `${day(D, n)}T${hhmm}`;

// ------------------------------------------------------------------ HTTP client with cookie jar
class Client {
  constructor(base, label) {
    this.base = base;
    this.label = label;
    this.cookies = {};
  }
  async req(method, p, body, { expect } = {}) {
    const headers = {};
    const c = Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ');
    if (c) headers.cookie = c;
    let payload;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    const res = await fetch(this.base + p, { method, headers, body: payload });
    for (const sc of res.headers.getSetCookie?.() || []) {
      const [kv] = sc.split(';');
      const [k, ...v] = kv.split('=');
      const val = v.join('=');
      if (!val || /Expires=Thu, 01 Jan 1970/i.test(sc)) delete this.cookies[k];
      else this.cookies[k] = val;
    }
    const ct = res.headers.get('content-type') || '';
    const data = ct.includes('json') ? await res.json() : null;
    const ok = expect ? expect.includes(res.status) : res.status < 300;
    if (!ok) {
      const msg = data?.message ?? res.statusText;
      const fields = data?.errors ? ` ${JSON.stringify(data.errors)}` : '';
      throw new Error(`[${this.label}] ${method} ${p} -> ${res.status}: ${msg}${fields}`);
    }
    return data;
  }
  get(p, o) { return this.req('GET', p, undefined, o); }
  post(p, b, o) { return this.req('POST', p, b, o); }
  patch(p, b, o) { return this.req('PATCH', p, b, o); }
  put(p, b, o) { return this.req('PUT', p, b, o); }
  del(p, o) { return this.req('DELETE', p, undefined, o); }
  login(email, password) { return this.post('/auth/login', { email, password }); }
}

// ------------------------------------------------------------------ files
const FILES = path.join(__dirname, 'files');
function file(name, type) {
  return new Blob([fs.readFileSync(path.join(FILES, name))], { type });
}
function form(field, names) {
  const fd = new FormData();
  for (const n of names) fd.append(field, file(n, n.endsWith('.png') ? 'image/png' : 'image/jpeg'), n);
  return fd;
}
/** A real JPEG over 5 MB (valid.jpg with large comment segments) for the size-limit test. */
function writeBigJpg() {
  const out = path.join(FILES, 'big.jpg');
  if (fs.existsSync(out) && fs.statSync(out).size > 5 * 1024 * 1024) return out;
  const src = fs.readFileSync(path.join(FILES, 'valid.jpg'));
  const chunks = [src.subarray(0, 2)];
  const filler = Buffer.alloc(65533, 0x20);
  for (let i = 0; i < 82; i++) chunks.push(Buffer.from([0xff, 0xfe, 0xff, 0xff]), filler); // COM segments
  chunks.push(src.subarray(2));
  fs.writeFileSync(out, Buffer.concat(chunks));
  return out;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Poll until fn() returns truthy, or fail with a clear message. */
async function waitFor(what, fn, { timeoutMs = 45000, everyMs = 1500 } = {}) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`);
    await sleep(everyMs);
  }
}

function log(...a) {
  console.log(...a);
}

module.exports = { loadEnv, args, parseD, day, at, Client, form, file, writeBigJpg, FILES, sleep, waitFor, log };
