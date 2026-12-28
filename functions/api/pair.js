// Watch pairing, like signing in to a TV: the watch asks for a 6-digit code and shows it, the signed-in phone
// approves that code, and the watch's next poll collects its own sealed sign-in. The watch never types a password.
import { seal } from '../../lib/session.js';
import { savedLogin } from '../../lib/auth.js';
import { genesisBase } from '../../lib/schools.js';

const headers = { 'Cache-Control': 'no-store' };
const json = (data, status = 200) => Response.json(data, { status, headers });
const TTL = 10 * 60e3;
const hex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'Pairing needs the Pathwise database.' }, 503);
  try {
    const body = await request.json().catch(() => ({}));
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS watch_pairs (code TEXT PRIMARY KEY, pair_id TEXT NOT NULL, session TEXT, created INTEGER NOT NULL)').run();
    await env.DB.prepare('DELETE FROM watch_pairs WHERE created < ?').bind(Date.now() - TTL).run();

    if (body.action === 'start') {
      for (let i = 0; i < 5; i++) {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'), pairId = hex(16);
        const r = await env.DB.prepare('INSERT OR IGNORE INTO watch_pairs (code, pair_id, session, created) VALUES (?, ?, NULL, ?)').bind(code, pairId, Date.now()).run();
        if (r.meta?.changes) return json({ code, pairId, expiresIn: TTL / 1000 });
      }
      return json({ error: 'Try again in a moment.' }, 503);
    }

    if (body.action === 'approve') {
      const code = String(body.code || '').replace(/\D/g, '');
      if (code.length !== 6) return json({ error: 'Enter the 6-digit code shown on your watch.' }, 400);
      const { user, pass, school } = await savedLogin(request, env, body);
      if (!user || !pass) return json({ error: 'Sign in to Pathwise again, then connect the watch.' }, 401);
      const row = await env.DB.prepare('SELECT session FROM watch_pairs WHERE code = ?').bind(code).first();
      if (!row || row.session) return json({ error: 'That code is wrong or expired. Codes last 10 minutes.' }, 404);
      const session = await seal(env, user, pass, genesisBase(school));
      if (!session) return json({ error: 'Pathwise could not create a sign-in for the watch.' }, 503);
      await env.DB.prepare('UPDATE watch_pairs SET session = ? WHERE code = ? AND session IS NULL').bind(session, code).run();
      return json({ ok: true });
    }

    if (body.action === 'poll') {
      const pairId = String(body.pairId || '');
      if (!/^[0-9a-f]{32}$/.test(pairId)) return json({ error: 'Bad pairing request.' }, 400);
      const row = await env.DB.prepare('SELECT session FROM watch_pairs WHERE pair_id = ?').bind(pairId).first();
      if (!row) return json({ error: 'Code expired. Get a new one.', expired: true }, 404);
      if (!row.session) return json({ waiting: true });
      await env.DB.prepare('DELETE FROM watch_pairs WHERE pair_id = ?').bind(pairId).run();   // one pickup only
      return json({ session: row.session });
    }
    return json({ error: 'Unsupported action.' }, 400);
  } catch (e) {
    return json({ error: e.status ? e.message : 'Pairing failed. Try again.' }, e.status || 500);
  }
}
export async function onRequest({ request }) { if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST', ...headers } }); }
