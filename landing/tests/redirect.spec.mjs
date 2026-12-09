// Run: npx -y serve@14.2.4 public -l 4180 & node landing/tests/redirect.spec.mjs
import { chromium } from 'playwright';
const B = process.env.BASE || 'http://localhost:4180';
const br = await chromium.launch();
let fail = 0;
const ok = (n, c, x = '') => { console.log(`${c ? 'PASS' : 'FAIL'} ${n}${c ? '' : ' ' + x}`); if (!c) fail = 1; };
async function visit(path, seed) {
  const ctx = await br.newContext(), page = await ctx.newPage(), bad = [];
  page.on('response', r => { if (r.status() >= 400 && !r.url().includes('/api/')) bad.push(r.status() + ' ' + r.url()); });
  if (seed) await ctx.addInitScript(([k]) => { if (location.pathname === '/' || location.pathname.startsWith('/app')) localStorage.setItem(k, '1'); }, [seed]);
  await page.goto(B + path, { waitUntil: 'networkidle' }).catch(() => {});
  const r = { page, ctx, bad, url: new URL(page.url()) };
  return r;
}
let r = await visit('/');
ok('fresh / stays on /', r.url.pathname === '/', r.url.href); await r.ctx.close();
r = await visit('/', 'pathwise:seen-app');
ok('seen-app: / -> /app', r.url.pathname === '/app', r.url.href); await r.ctx.close();
r = await visit('/?story', 'pathwise:seen-app');
ok('seen-app: /?story stays on /', r.url.pathname === '/' && r.url.search === '?story', r.url.href); await r.ctx.close();
r = await visit('/app?demo=1');
const demo = await r.page.evaluate(() => S.demo).catch(() => undefined);
ok('/app?demo=1 -> demo state, URL /app', !!demo && r.url.pathname === '/app' && r.url.search === '', `demo=${demo} ${r.url.href}`);
const seen = await r.page.evaluate(() => localStorage.getItem('pathwise:seen-app')).catch(() => null);
ok('app boot sets seen-app', seen === '1', seen);
await r.ctx.close();
r = await visit('/app');
ok('no 404s on /app', r.bad.length === 0 && r.url.pathname === '/app', r.bad.join(', ') || r.url.href); await r.ctx.close();
await br.close();
process.exit(fail);
