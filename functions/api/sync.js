import { createHash } from 'node:crypto';
import { Genesis, pull } from '../../lib/genesis.js';
import { credentials, seal } from '../../lib/session.js';
import { genesisBase, accountSeed } from '../../lib/schools.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const { user, pass, school } = await credentials(env, body);
    if (typeof user !== 'string' || typeof pass !== 'string' || !user.trim() || !pass) return Response.json({ error: 'Session is not available. Sign in again.' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
    const base = genesisBase(school);
    const g = new Genesis(base);
    g.school = base;
    g.accountKey = createHash('sha256').update(accountSeed(base, user)).digest('hex').slice(0, 24);
    await g.login(user.trim(), pass);
    const data = await pull(g, body.quick ? { quick: true, includeHistorical: false } : { includeHistorical: !!body.full });
    // Every successful sync renews the sign-in, so a phone or watch that syncs at least once a month stays signed in.
    data.session = await seal(env, user.trim(), pass, base) || undefined;
    return Response.json(data, { headers: { 'Cache-Control': 'no-store' } });
  } catch (e) {
    const message = String(e?.message || 'Could not sync grades');
    return Response.json({ error: message }, { status: /rejected the login/i.test(message) ? 401 : 502, headers: { 'Cache-Control': 'no-store' } });
  }
}
export async function onRequest({ request }) { if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }); }
