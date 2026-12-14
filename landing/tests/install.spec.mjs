// Phones get an "Add to Home Screen" offer; desktops don't; the manifest and service worker load.
// Run with `npx -y serve@14.2.4 public -l 4180` going: node landing/tests/install.spec.mjs
import { chromium, devices } from 'playwright';
import assert from 'node:assert/strict';
const b = await chromium.launch();
const iphone = await b.newContext({ ...devices['iPhone 13'] }), p = await iphone.newPage(), errs = [];
p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://localhost:4180/app/'); await p.waitForSelector('#pw-install', { timeout: 5000 });
assert.match(await p.textContent('#pw-install'), /Add to Home Screen/);
await p.click('#pw-install-x'); assert.equal(await p.$('#pw-install'), null);
await p.reload(); await p.waitForTimeout(2600); assert.equal(await p.$('#pw-install'), null, 'stays dismissed');
// on a phone a tap flips the GPA between two and three decimals
await p.goto('http://localhost:4180/app/?demo=1'); await p.waitForTimeout(800);
await p.evaluate(() => { TAB = 'grades'; render(); });
const gv = p.locator('[data-v3]').first(), v2 = await gv.textContent(), v3 = await gv.getAttribute('data-v3');
await gv.tap(); assert.equal(await gv.textContent(), v3, 'tap shows 3 decimals');
await gv.tap(); assert.equal(await gv.textContent(), v2, 'tap again hides');
const desk = await (await b.newContext()).newPage(); await desk.goto('http://localhost:4180/app/'); await desk.waitForTimeout(2600);
assert.equal(await desk.$('#pw-install'), null, 'no banner on desktop');
const m = await (await desk.request.get('http://localhost:4180/manifest.webmanifest')).json();
assert.equal(m.display, 'standalone'); assert.ok(m.icons.some(i => i.purpose === 'maskable'));
const sw = await desk.evaluate(async () => (await navigator.serviceWorker.ready).active.scriptURL);
assert.match(sw, /\/sw\.js$/);
assert.deepEqual(errs, []);
console.log('install spec ok'); await b.close();
