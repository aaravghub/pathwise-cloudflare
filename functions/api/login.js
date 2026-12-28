import { pull } from '../../lib/genesis.js';
import { signIn } from '../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const { user, pass, school, quick } = body || {};
    if (typeof user !== 'string' || typeof pass !== 'string' || !user.trim() || !pass) return Response.json({ error: 'Username and password required' }, { status: 400, headers: { 'Cache-Control': 'no-store' } });
    const { g, headers, saved: kept } = await signIn(request, env, { user, pass, school });
    // Saved notes come back with the sign-in, so the app needn't log in to Genesis a second time for them.
    const personal = env.DB ? env.DB.prepare('SELECT data_json FROM student_data WHERE account_key = ?').bind(g.accountKey).first()
      .then(r => ({ data: r ? JSON.parse(r.data_json) : null }), () => null) : Promise.resolve(null);
    const [data, saved] = await Promise.all([pull(g, quick ? { quick: true, includeHistorical: false } : {}), personal]);
    if (saved) data.personal = saved;
    data.saved = kept;   // the sign-in itself travels only in an HttpOnly cookie
    return Response.json(data, { headers });
  } catch (e) {
    const message = String(e?.message || 'Could not sign in to Genesis');
    const status = e.status || (/rejected the login|could not find a student id|SSO|MFA|not a Genesis link/i.test(message) ? 401 : 502);
    return Response.json({ error: message }, { status, headers: { 'Cache-Control': 'no-store' } });
  }
}
export async function onRequest({ request }) { if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }); }
