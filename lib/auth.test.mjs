// Cookie sign-in end to end against a fake Genesis. node lib/auth.test.mjs
import assert from 'node:assert/strict';
import { onRequestPost as login } from '../functions/api/login.js';
import { onRequestPost as sync } from '../functions/api/sync.js';
import { onRequestPost as logout } from '../functions/api/logout.js';
import { onRequestPost as studentData } from '../functions/api/student-data.js';
import { onRequestPost as pair } from '../functions/api/pair.js';
import { seal } from './session.js';

const ORIGIN = 'https://pathwise.test', env = { SESSION_SECRET: 'test-secret' };
let password = 'pw1', logins = 0, live = new Set(), expireAtGradebook = false;
const loginPage = '<form action="j_security_check"><input name="j_password"></form>';
const gradebook = `<span onclick="goToCourseSummary('C1','1','MP2')">Algebra</span><table><tr><td>MP1</td><td>MP2</td></tr><tr><td>90</td><td>91</td></tr></table>`;
globalThis.fetch = async (u, o) => {
  const url = new URL(u), sid = /JSESSIONID=(\w+)/.exec(o.headers.cookie)?.[1], html = (h, c) => new Response(h, { headers: c ? { 'set-cookie': `JSESSIONID=${c}; Path=/; HttpOnly` } : {} });
  if (url.pathname.endsWith('j_security_check')) {
    logins++;
    if (new URLSearchParams(o.body).get('j_password') !== password) return html(loginPage);
    const id = 'S' + logins; live.add(id); return html('<a href="?studentid=123">home</a>', id);
  }
  if (expireAtGradebook && url.searchParams.get('tab3') === 'weeklysummary') { expireAtGradebook = false; live.clear(); }
  if (!live.has(sid)) return html(loginPage, sid ? undefined : 'anon');
  return html(url.searchParams.get('tab3') === 'weeklysummary' ? `<html><body><div>${gradebook}</div></body></html>` : '<a href="?studentid=123">home</a>');
};

const jar = new Map();
async function call(fn, body, { origin = ORIGIN, cookies = true, e = env } = {}) {
  const headers = { ...(origin && { origin }), ...(cookies && { cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }) };
  const r = await fn({ request: new Request(ORIGIN + '/api/x', { method: 'POST', headers, body: JSON.stringify(body) }), env: e });
  const set = r.headers.getSetCookie();
  if (cookies) for (const c of set) { const [, k, v] = /^([^=]+)=([^;]*)/.exec(c); if (/Max-Age=0/.test(c)) jar.delete(k); else jar.set(k, v); }
  return { status: r.status, json: await r.json(), set };
}

const first = await call(login, { user: 'student1', pass: 'pw1', school: 'sb', quick: true });
assert.equal(first.status, 200, JSON.stringify(first.json));
assert.equal(first.json.saved, true); assert.equal(first.json.session, undefined, 'a page never receives its sign-in');
assert.equal(first.set.length, 2);
for (const c of first.set) assert.match(c, /^__Host-.*; Path=\/; Max-Age=\d+; HttpOnly; Secure; SameSite=Strict$/);
assert.equal(logins, 1);

const again = await call(sync, { web: true });
assert.equal(again.status, 200); assert.equal(again.json.session, undefined);
assert.equal(again.json.accountKey, first.json.accountKey, 'same account after resuming');
assert.equal(logins, 1, 'live Genesis session: saved login not used');

// The resume path must not even need the login cookie.
const kept = jar.get('__Host-pw-login'); jar.delete('__Host-pw-login');
assert.equal((await call(sync, { web: true })).status, 200); jar.set('__Host-pw-login', kept);

live.clear();
const renewed = await call(sync, { web: true });
assert.equal(renewed.status, 200); assert.equal(logins, 2, 'ended session: logs in once'); assert.equal(renewed.json.saved, true);
expireAtGradebook = true;
assert.equal((await call(sync, { web: true })).status, 200, 'session ending mid-sync recovers'); assert.equal(logins, 3);

assert.equal((await call(sync, { web: true }, { origin: 'https://other.aaravgupta.me' })).status, 403, 'other subdomains refused');
assert.equal((await call(sync, { web: true }, { origin: null })).status, 403, 'cookies need an Origin');
assert.equal((await call(pair, { action: 'approve', code: '123456' }, { origin: 'https://other.aaravgupta.me', e: { ...env, DB: fakeDb() } })).status, 403);
assert.equal((await call(pair, { action: 'approve', code: '123456' }, { e: { ...env, DB: fakeDb() } })).status, 404, 'cookie can approve a watch; code unknown here');
assert.equal((await call(studentData, { web: true, action: 'load' }, { e: { ...env, DB: fakeDb() } })).status, 200);

// Watches: no cookies, no Origin, token in and renewed token out.
const token = await seal(env, 'student1', 'pw1', 'sb');
const watch = await call(sync, { session: token }, { origin: null, cookies: false });
assert.equal(watch.status, 200); assert.ok(watch.json.session && watch.json.session !== token); assert.deepEqual(watch.set, []);
// Devices signed in before the change: the old token becomes a cookie and is not handed back.
const moved = await call(sync, { session: token, web: true });
assert.equal(moved.json.saved, true); assert.equal(moved.json.session, undefined); assert.equal(moved.set.length, 2);
// The Genesis cookie is not a login token.
assert.equal((await call(sync, { session: jar.get('__Host-pw-genesis') }, { cookies: false })).status, 401);

password = 'changed'; live.clear(); let n = logins;
assert.equal((await call(sync, { web: true })).status, 401); assert.equal(logins, n + 1, 'a rejected password is tried once');
password = 'pw1';
assert.equal((await call(logout, {}, { origin: 'https://evil.example' })).status, 403);
assert.equal((await call(logout, {})).status, 200); assert.equal(jar.size, 0, 'sign out clears both cookies');
assert.equal((await call(sync, { web: true })).status, 401);
console.log('auth ok');

function fakeDb() { const s = { bind: () => s, run: async () => ({ meta: {} }), first: async () => null }; return { prepare: () => s }; }
