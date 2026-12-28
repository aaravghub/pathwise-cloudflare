// Real API functions and real _headers in a real browser, with a fake Genesis: cookies, reload, migration, sign-out, CSP.
// Starts its own server: node landing/tests/session.spec.mjs
import http from 'node:http';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { seal } from '../../lib/session.js';

const root = fileURLToPath(new URL('../../public/', import.meta.url)), PORT = 4181, B = `http://localhost:${PORT}`;
const env = { SESSION_SECRET: 'browser-test' };
const api = Object.fromEntries(await Promise.all(['login', 'sync', 'logout', 'student-data'].map(async n => [n, (await import(`../../functions/api/${n}.js`)).onRequestPost])));
const sent = Object.fromEntries(readFileSync(join(root, '_headers'), 'utf8').split(/\r?\n/).filter(l => l.startsWith('  ')).map(l => { const i = l.indexOf(':'); return [l.slice(2, i), l.slice(i + 2)]; }));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json' };

let logins = 0; const live = new Set();
const box = `<div><span onclick="goToCourseSummary('C1','1','MP2')">Algebra</span><table><tr><td>MP1</td><td>MP2</td></tr><tr><td>90</td><td>91</td></tr></table></div>`;
globalThis.fetch = async (u, o) => {
  const url = new URL(u), sid = /JSESSIONID=(\w+)/.exec(o.headers.cookie)?.[1];
  if (url.pathname.endsWith('j_security_check')) { const id = 'S' + ++logins; live.add(id); return new Response('studentid=123', { headers: { 'set-cookie': `JSESSIONID=${id}` } }); }
  if (!live.has(sid)) return new Response('<input name="j_password">', { headers: { 'set-cookie': 'JSESSIONID=anon' } });
  return new Response(url.searchParams.get('tab3') === 'weeklysummary' ? `<html><body>${box}</body></html>` : 'studentid=123');
};
const server = http.createServer(async (q, s) => {
  const url = new URL(q.url, B), name = url.pathname.replace('/api/', '');
  if (url.pathname.startsWith('/api/')) {
    if (!api[name]) { s.writeHead(404); return s.end(); }
    const chunks = []; for await (const c of q) chunks.push(c);
    const r = await api[name]({ env, request: new Request(url, { method: 'POST', headers: q.headers, body: Buffer.concat(chunks) }) });
    s.writeHead(r.status, { 'content-type': 'application/json', 'set-cookie': r.headers.getSetCookie() }); return s.end(await r.text());
  }
  let f = join(root, url.pathname);
  if (existsSync(f) && statSync(f).isDirectory()) f = join(f, 'index.html'); else if (!existsSync(f) && existsSync(f + '.html')) f += '.html';
  const ok = existsSync(f); if (!ok) f = join(root, '404.html');
  s.writeHead(ok ? 200 : 404, { 'content-type': types[extname(f)] || 'application/octet-stream', ...sent }); s.end(readFileSync(f));
}).listen(PORT);

const br = await chromium.launch(), ctx = await br.newContext(), bad = [];
ctx.on('page', p => { p.on('pageerror', e => bad.push(String(e))); p.on('console', m => { if (/Content Security Policy|Refused to/i.test(m.text())) bad.push(m.text()); }); });
const p = await ctx.newPage();
const store = () => p.evaluate(() => ({ ...localStorage }));
const names = async () => (await ctx.cookies()).map(c => c.name).sort();
const BOTH = ['__Host-pw-genesis', '__Host-pw-login'];

for (const path of ['/', '/privacy', '/no-such-page', '/app/?demo=1']) { await p.goto(B + path, { waitUntil: 'networkidle' }); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(400); }
for (const tab of await p.evaluate(() => [...new Set([...document.querySelectorAll('[data-tab]')].map(b => b.dataset.tab))])) { await p.evaluate(t => { TAB = t; render(); }, tab); await p.waitForTimeout(150); }
await p.evaluate(() => localStorage.clear());

await p.goto(B + '/app/', { waitUntil: 'networkidle' });
await p.fill('#gu', 'student'); await p.fill('#gp', 'hunter2'); await p.click('button[data-act="login"]');
await p.waitForFunction(() => S.auth && S.courses.length === 1 && !window.pwLoadingDetail);
assert.deepEqual(await names(), BOTH);
assert.ok((await ctx.cookies()).every(c => c.httpOnly && c.secure && c.sameSite === 'Strict'));
assert.equal(await p.evaluate(() => document.cookie), '', 'scripts cannot read the sign-in');
let ls = await store(); assert.equal(ls['pathwise:session'], undefined); assert.ok(!JSON.stringify(ls).includes('hunter2'));
assert.equal(logins, 1, 'sign-in plus background sync used one Genesis login');

const synced = () => p.waitForResponse(r => r.url().endsWith('/api/sync'));
let wait = synced(); await p.reload(); assert.equal((await wait).status(), 200); assert.equal(logins, 1, 'reload reuses the Genesis session');
live.clear(); wait = synced(); await p.reload(); assert.equal((await wait).status(), 200); assert.equal(logins, 2, 'ended session logs in again');

// A device signed in before cookies existed.
await ctx.clearCookies(); const old = await seal(env, 'student', 'hunter2', 'sb');
await p.evaluate(t => { localStorage.setItem('pathwise:session', t); localStorage.removeItem('pathwise:cookie-session'); }, old);
wait = synced(); await p.reload(); assert.equal((await wait).status(), 200); await p.waitForTimeout(200);
assert.deepEqual(await names(), BOTH); assert.equal((await store())['pathwise:session'], undefined, 'old token removed after moving');

// Sign out offline, then come back online.
await p.route('**/api/logout', r => r.abort());
await p.evaluate(() => document.querySelector('button[data-act="logout"]').click()); await p.waitForTimeout(300);
assert.deepEqual(await names(), BOTH); assert.equal((await store())['pathwise:logout-pending'], '1');
await p.unroute('**/api/logout'); await p.reload({ waitUntil: 'networkidle' });
assert.deepEqual(await names(), [], 'finished on the next load'); assert.equal((await store())['pathwise:logout-pending'], undefined);
await p.fill('#gu', 'student'); await p.fill('#gp', 'hunter2'); await p.click('button[data-act="login"]');
await p.waitForFunction(() => S.auth && !window.pwLoadingDetail); assert.deepEqual(await names(), BOTH, 'can sign in again');
assert.deepEqual(bad, [], 'no CSP violations or page errors');
if (process.env.SHOT) { await p.goto(B + '/privacy'); await p.screenshot({ path: process.env.SHOT, fullPage: true }); }
console.log('session spec ok');
await br.close(); server.close();
