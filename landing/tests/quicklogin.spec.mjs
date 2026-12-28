// Quick sign-in: the app opens on this period's grades, then assignments arrive in the background
// without closing the class you opened or marking old scores "New".
// Run with `npx -y serve@14.2.4 public -l 4180` going: node landing/tests/quicklogin.spec.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const course = (n, g, items) => ({ n, mp: 'MP2', l: 'CP', p: 1, d: 'A', r: '1', t: 'T', g, c: 1,
  cats: items ? [{ n: 'Tests', w: 100, gw: 100, items: items.map(([name, s]) => ({ n: name, s, m: 100, due: '11/01/2026', id: name, h: 0 })) }] : [] });
const base = { name: 'Test Student', accountKey: 'acct1', school: 'sb', schedule: [], markingPeriod: 'MP2', currentMarkingPeriod: 'MP2' };
const quick = { ...base, quick: true, courses: [course('Algebra', 91), course('Biology', 84)], saved: true, personal: { data: null } };
quick.markingPeriods = { MP2: quick.courses };
const full = { ...base, courses: [course('Algebra', 91, [['Quiz 1', 90], ['Quiz 2', 92]]), course('Biology', 84, [['Lab 1', 84]])] };
full.markingPeriods = { MP1: [course('Algebra', 88), course('Biology', 80)], MP2: full.courses };

const b = await chromium.launch(), p = await b.newPage(), errs = [], calls = [];
p.on('pageerror', e => errs.push(String(e)));
let releaseSync;
const syncGate = new Promise(r => { releaseSync = r; });
await p.route('**/api/login', r => { calls.push(['login', JSON.parse(r.request().postData())]); r.fulfill({ json: quick }); });
await p.route('**/api/sync', async r => { calls.push(['sync', JSON.parse(r.request().postData())]); await syncGate; r.fulfill({ json: full }); });
await p.route('**/api/student-data', r => { calls.push(['student-data', JSON.parse(r.request().postData()).action]); r.fulfill({ json: { ok: true, data: null } }); });

await p.goto('http://localhost:4180/app/'); await p.waitForSelector('#gu');
await p.fill('#gu', 'student'); await p.fill('#gp', 'pw');
await p.click('button[data-act="login"]');

// app is up on quick data while assignments are still loading
await p.waitForFunction(() => S.auth && S.courses.length === 2);
assert.equal(calls[0][1].quick, true, 'login asks for quick mode');
assert.ok(!calls.some(c => c[0] === 'student-data' && c[1] === 'load'), 'notes came with sign-in, no second Genesis login');
await p.evaluate(() => { TAB = 'grades'; S.open = S.courses.findIndex(k => k.n === 'Biology'); render(); });
assert.match(await p.textContent('#main'), /Loading assignments from Genesis/);
assert.equal(await p.evaluate(() => localStorage.getItem('pathwise:session')), null, 'no sign-in readable by scripts');
const syncCall = calls.find(c => c[0] === 'sync');
assert.deepEqual(syncCall && syncCall[1], { web: true, full: true }, 'background sync asks for full data and carries no login');

releaseSync();
await p.waitForFunction(() => !window.pwLoadingDetail && S.courses.some(k => k.cats.length));
const after = await p.evaluate(() => ({ open: S.courses[S.open] && S.courses[S.open].n, tab: TAB, mps: Object.keys(S.markingPeriods).sort(),
  seen: S.courses.flatMap(k => k.cats.flatMap(c => c.items.map(i => i.seen || 0))) }));
assert.equal(after.open, 'Biology', 'open class kept'); assert.equal(after.tab, 'grades');
assert.deepEqual(after.mps, ['MP1', 'MP2'], 'past period arrived');
assert.ok(after.seen.every(x => !x), 'first load marks nothing as newly posted');
assert.match(await p.textContent('#main'), /Lab 1/);
assert.deepEqual(errs, []);
console.log('quick login spec ok');
await b.close();
