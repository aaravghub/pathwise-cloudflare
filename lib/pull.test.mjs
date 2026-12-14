// pull() against a fake Genesis: same data as before, at most 4 requests in flight, quick mode skips assignment pages.
// node lib/pull.test.mjs
import assert from 'node:assert/strict';
import { Genesis, pull } from './genesis.js';

const N = 7, DELAY = 60;
let inFlight = 0, maxInFlight = 0, assignCalls = 0;
const box = i => `<div><span onclick="goToCourseSummary('C${i}','1','MP2')">Class ${i}</span><div style="font-style:oblique">Teacher ${i}</div>
<table><tr><td><div>MP1</div></td><td><div>MP2</div></td><td>FG</td></tr><tr><td>9${i}</td><td>8${i}</td><td></td></tr></table></div>`;
const gradebook = `<html><body>${Array.from({ length: N }, (_, i) => box(i)).join('')}</body></html>`;
const assignments = code => `<table><tr><td>Due</td><td>Assignment</td><td>Grade</td></tr>
<tr><td>12/01/2026</td><td><b>Test ${code}</b><div style="font-style:italic">Tests</div></td><td>9 / 10</td></tr></table>`;
globalThis.fetch = async (u, opts) => {
  inFlight++; maxInFlight = Math.max(maxInFlight, inFlight);
  try {
    await new Promise(r => setTimeout(r, DELAY));
    const url = new URL(u), q = url.searchParams;
    let html = '<html>studentid=123</html>';
    if (q.get('tab3') === 'weeklysummary') html = gradebook;
    else if (q.get('tab3') === 'coursesummary') { assignCalls++; html = assignments(q.get('courseCode')); }
    else if (q.get('tab2') === 'studentsummary') html = '<html></html>';
    return new Response(html, { status: 200, headers: { 'content-type': 'text/html' } });
  } finally { inFlight--; }
};

async function run(opts) {
  const g = new Genesis('https://parents.example.org/genesis'); await g.login('u', 'p');
  inFlight = maxInFlight = assignCalls = 0;
  const t = Date.now(), d = await pull(g, opts);
  return { d, ms: Date.now() - t, max: maxInFlight, assign: assignCalls };
}

const full = await run({});
assert.equal(full.d.courses.length, N);
assert.ok(full.d.courses.every(k => k.cats.length === 1 && k.cats[0].items.length === 1), 'assignments read for every class');
assert.deepEqual(full.d.courses.map(k => k.n), Array.from({ length: N }, (_, i) => 'Class ' + i), 'order kept');
assert.ok(full.max <= 4, 'at most 4 requests at once, got ' + full.max);
assert.ok(full.ms < N * 2 * DELAY + 2000, 'parallel: ' + full.ms + 'ms');

const quick = await run({ quick: true, includeHistorical: false });
assert.equal(quick.assign, 0, 'quick mode reads no assignment pages');
assert.equal(quick.d.quick, true);
assert.equal(quick.d.courses.length, N);
console.log('pull ok', { fullMs: full.ms, fullMax: full.max, assignPages: full.assign, quickMs: quick.ms });
