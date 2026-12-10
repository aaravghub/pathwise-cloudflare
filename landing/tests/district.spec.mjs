// Checks the sign-in box sends the picked district to /api/login (no real Genesis call: the request is intercepted).
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch(); const p = await b.newPage(); const errs = [];
p.on('pageerror', e => errs.push(String(e)));
const sent = [];
await p.route('**/api/login', r => { sent.push(JSON.parse(r.request().postData())); r.fulfill({ status: 401, json: { error: 'Genesis rejected the login (test)' } }); });
await p.goto('http://localhost:4180/app/'); await p.waitForTimeout(800);
const opts = await p.$$eval('#njd option', o => o.length); assert.ok(opts > 150, 'district list loaded: ' + opts);
const signIn = async (district) => {
  await p.fill('#gs', district); await p.fill('#gu', 'student@example.com'); await p.fill('#gp', 'x');
  await p.press('#gp', 'Enter'); await p.waitForTimeout(700);
};
await signIn('South Brunswick');
await p.goto('http://localhost:4180/app/'); await p.waitForTimeout(800);
await signIn('Livingston Board Of Education School District');
await p.goto('http://localhost:4180/app/'); await p.waitForTimeout(800);
await signIn('https://parents.c3.genesisedu.net/robbinsville/sis/view?gohome=true');
await p.goto('http://localhost:4180/app/'); await p.waitForTimeout(800);
await signIn('Nowhere District');   // unknown name: must not call the server
assert.deepEqual(sent.map(s => s.school), ['sb', 'https://parents.livingston.org/livingston', 'https://parents.c3.genesisedu.net/robbinsville/sis/view?gohome=true']);
assert.ok(await p.evaluate(() => SCH.livingston.c.length > 90 && SCH.robbinsville.c.length > 30), 'club lists');
assert.deepEqual(errs, []);
console.log('district spec ok', sent.length, 'logins sent');
await b.close();
// Catalogs: a Livingston student gets Livingston courses in the planner, South Brunswick keeps its own.
{
  const b2 = await chromium.launch(); const q = await b2.newPage(); const e2 = [];
  q.on('pageerror', e => e2.push(String(e)));
  await q.goto('http://localhost:4180/app/?demo=1'); await q.waitForTimeout(800);
  const r = await q.evaluate(() => ({ sb: schoolCat('sb').length, liv: schoolCat('livingston').length, eb: schoolCat('eastbrunswick').length, none: schoolCat('demo').length,
    njs: Object.keys(NJ_SCH).length, bad: Object.values(NJ_CAT).flatMap(c => parseCat(c.t)).filter(c => !c.n || !(c.g >= 9 && c.g <= 12) || !['CP', 'Honors', 'AP'].includes(c.l)).length }));
  assert.ok(r.sb > 80 && r.liv > 300 && r.eb > 150 && r.none === 0, JSON.stringify(r)); assert.equal(r.bad, 0);
  await q.evaluate(() => { S.school = 'livingston'; S.goal = 'eng'; TAB = 'plan'; render(); });
  const txt = await q.textContent('body'); assert.ok(/Livingston High School 2026-27 program of studies/.test(txt), 'catalog note');
  assert.deepEqual(e2, []); console.log('catalog spec ok', JSON.stringify(r)); await b2.close();
}
