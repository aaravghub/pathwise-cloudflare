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
