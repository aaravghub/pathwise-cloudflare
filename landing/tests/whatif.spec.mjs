// What-ifs and GPA on demo data: every control moves the grade, clear puts it back, "What do I need" answers.
// Run with `npx -y serve@14.2.4 public -l 4180` going: node landing/tests/whatif.spec.mjs
import { chromium } from 'playwright';
import assert from 'node:assert/strict';

const b = await chromium.launch(), p = await b.newPage(), errs = [];
p.on('pageerror', e => errs.push(String(e)));
await p.goto('http://localhost:4180/app/?demo=1'); await p.waitForTimeout(800);

// a class with Genesis scores in at least one category
const i = await p.evaluate(() => S.courses.findIndex(k => k.g != null && k.cats.some(c => c.items.length >= 2)));
assert.ok(i >= 0, 'demo has a graded class');
await p.evaluate(i => { TAB = 'grades'; S.open = i; render(); }, i);
const grade = () => p.evaluate(i => ({ wi: gradeOf(S.courses[i], 1), real: gradeOf(S.courses[i], 0) }), i);
const g0 = await grade();
assert.equal(g0.wi, g0.real, 'no what-ifs yet');

// 1) add a what-if test (low score) -> grade drops, actual grade unchanged
await p.fill('#an', 'Unit test'); await p.fill('#as', '40'); await p.fill('#am', '100');
await p.click('button[data-act="addi"]');
let g = await grade();
assert.ok(g.wi < g0.real - 0.1, `added 40% should lower grade ${g.wi} vs ${g0.real}`); assert.equal(g.real, g0.real);

// 2) "What do I need?" gives an answer, not "Add some assignments first"
await p.fill('#ct', '95'); await p.dispatchEvent('#ct', 'input');
assert.match(await p.textContent('#cr'), /You need|Even a perfect|already clear/);

// 3) clear restores
await p.click('button[data-act="clearwi"]');
g = await grade(); assert.equal(g.wi, g0.real, 'clear restores');

// 4) drop the lowest Genesis score -> grade goes up; undo puts it back
const low = await p.evaluate(i => { const k = S.courses[i]; let best = null; k.cats.forEach((c, ci) => c.items.forEach((it, j) => { const r = it.s / it.m; if (it.m > 0 && (!best || r < best.r)) best = { r, ci, j }; })); return best; }, i);
await p.click(`button[data-act="dropi"][data-c="${low.ci}"][data-j="${low.j}"]`);
g = await grade(); assert.ok(g.wi >= g0.real, `dropping lowest score should not lower grade ${g.wi} vs ${g0.real}`);
await p.click(`button[data-act="dropi"][data-c="${low.ci}"][data-j="${low.j}"]`);
g = await grade(); assert.equal(g.wi, g0.real, 'undo drop');

// 5) edit a score to perfect -> up; Reset -> back
const inp = `input[data-f="is"][data-c="${low.ci}"][data-j="${low.j}"]`;
const m = await p.evaluate(([i, c, j]) => S.courses[i].cats[c].items[j].m, [i, low.ci, low.j]);
await p.fill(inp, String(m));
g = await grade(); assert.ok(g.wi > g0.real, 'raising a score raises grade');
await p.evaluate(() => render());
await p.click(`button[data-act="reseti"][data-c="${low.ci}"][data-j="${low.j}"]`);
g = await grade(); assert.equal(g.wi, g0.real, 'reset score');

// 6) changing a category weight now changes the what-if grade
const multi = await p.evaluate(i => S.courses[i].cats.filter(c => c.items.length).length > 1, i);
if (multi) {
  const before = (await grade()).wi;
  await p.evaluate(i => { const k = S.courses[i], c = k.cats.find(c => c.items.length); c.w = +c.w + 30; render(); }, i);
  assert.notEqual((await grade()).wi, before, 'weight change moves grade');
  await p.click('button[data-act="clearwi"]');
}

// 7) GPA: what-if GPA card shows a hint when empty, and year GPA counts each class once
await p.evaluate(() => { S.open = null; S.gpaScope = 'year'; render(); });
const body = await p.textContent('#main');
assert.match(body, /Click a class below to try one/);
const yr = await p.evaluate(() => { const L = yearCourses(0); return { rows: L.length, names: new Set(L.map(k => norm(k.n))).size }; });
assert.equal(yr.rows, yr.names, 'one row per class');
// points-based class: Genesis grade equals total points -> what-if uses the same model
const pooledOk = await p.evaluate(() => {
  const k = { g: 80, cats: [{ n: 'A', w: 50, gw: 50, items: [{ s: 90, m: 100 }] }, { n: 'B', w: 50, gw: 50, items: [{ s: 70, m: 100 }, { s: 70, m: 100 }, { s: 70, m: 100 }] }] };
  // weighted model says 80, total points says 75; Genesis says 80 -> weighted
  k.cats[0].items.push({ s: 100, m: 100, h: 1 }); const a = gradeOf(k, 1);
  const k2 = structuredClone(k); k2.g = 75; const b = gradeOf(k2, 1);
  return { a: +a.toFixed(2), b: +b.toFixed(2) };
});
assert.deepEqual(pooledOk, { a: 82.5, b: 80 });
// newest grades: a score posted today for an old test comes first
const top = await p.evaluate(() => { const k = S.courses[S.courses.length - 1], it = k.cats.find(c => c.items.length).items[0]; it.due = '01/02/2020'; it.seen = Date.now(); return [newestGrades()[0].it.n, it.n]; });
assert.equal(top[0], top[1], 'just-posted score is newest');
// charts render without errors on both pages
await p.evaluate(i => { S.gpaScope = null; S.open = null; render(); S.open = i; render(); }, i);
assert.ok(await p.$('#cgr svg.ring'), 'grade ring');
// GPA shows three decimals on tap (phones) and hover (mouse)
await p.evaluate(() => { S.open = null; TAB = 'grades'; render(); });
const gv = p.locator('[data-v3]').first(), v2 = await gv.textContent(), v3 = await gv.getAttribute('data-v3');
assert.match(v3, /^\d\.\d{3}$/);
await gv.hover(); assert.equal(await gv.textContent(), v3, 'hover'); await p.locator('h2').first().hover(); assert.equal(await gv.textContent(), v2, 'hover off');
const tap = () => gv.dispatchEvent('pointerup', { pointerType: 'touch', bubbles: true });
await tap(); assert.equal(await gv.textContent(), v3, 'tap'); await tap(); assert.equal(await gv.textContent(), v2, 'tap again');
// shortcut URL opens a tab; Settings has Connect a watch
await p.goto('http://localhost:4180/app/?tab=grades'); await p.waitForTimeout(400);
assert.equal(await p.evaluate(() => TAB), 'grades');
await p.evaluate(() => { TAB = 'set'; render(); }); assert.match(await p.textContent('#main'), /Connect a watch/);
await p.click('button[data-act="pairwatch"]'); assert.match(await p.textContent('#pairmsg'), /6-digit/);
assert.deepEqual(errs, []);
console.log('whatif spec ok');
await b.close();
