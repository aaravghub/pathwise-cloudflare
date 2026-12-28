// Watch pairing end to end against SQLite standing in for D1: start -> approve with the phone's session -> poll.
// node lib/pair.test.mjs
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { onRequestPost } from '../functions/api/pair.js';
import { seal, credentials } from './session.js';

const db = new DatabaseSync(':memory:');
const stmt = (sql, args = []) => ({
  bind: (...a) => stmt(sql, a),
  run: async () => { const r = db.prepare(sql).run(...args); return { meta: { changes: Number(r.changes) } }; },
  first: async () => db.prepare(sql).get(...args) ?? null,
});
const env = { DB: { prepare: sql => stmt(sql) }, SESSION_SECRET: 'test-secret' };
const call = async body => { const r = await onRequestPost({ request: new Request('https://x/api/pair', { method: 'POST', headers: { origin: 'https://x' }, body: JSON.stringify(body) }), env }); return { status: r.status, json: await r.json() }; };

const SB = 'https://parents.sbschools.org/genesis';
const phone = await seal(env, 'student1', 'pw1', SB);

const start = await call({ action: 'start' });
assert.equal(start.status, 200); assert.match(start.json.code, /^\d{6}$/); assert.match(start.json.pairId, /^[0-9a-f]{32}$/);
assert.deepEqual((await call({ action: 'poll', pairId: start.json.pairId })).json, { waiting: true });

assert.equal((await call({ action: 'approve', code: start.json.code })).status, 401, 'approve needs a signed-in phone');
assert.equal((await call({ action: 'approve', code: '000000x', session: phone })).status, 404, 'wrong code');
assert.equal((await call({ action: 'approve', code: start.json.code.slice(0, 3) + ' ' + start.json.code.slice(3), session: phone })).status, 200, 'spaces allowed');
assert.equal((await call({ action: 'approve', code: start.json.code, session: phone })).status, 404, 'code used once');

const got = await call({ action: 'poll', pairId: start.json.pairId });
assert.ok(got.json.session && got.json.session !== phone, 'watch gets its own sealed sign-in');
const creds = await credentials(env, { session: got.json.session });
assert.deepEqual([creds.user, creds.pass, creds.school], ['student1', 'pw1', SB]);
assert.equal((await call({ action: 'poll', pairId: start.json.pairId })).status, 404, 'one pickup only');
assert.equal((await call({ action: 'poll', pairId: 'nothex' })).status, 400);
console.log('pair ok');
