import { pull } from '../../lib/genesis.js';
import { signIn } from '../../lib/auth.js';

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json().catch(() => ({}));
    const opts = body.quick ? { quick: true, includeHistorical: false } : { includeHistorical: !!body.full };
    let auth = await signIn(request, env, body), data;
    try { data = await pull(auth.g, opts); }
    catch (e) {
      if (!e.expired || !auth.resumed) throw e;
      auth = await signIn(request, env, body, { fresh: true });   // the Genesis session ended between the check and the pull
      data = await pull(auth.g, opts);
    }
    data.saved = auth.saved || undefined;
    data.session = auth.token;   // watches only: they have no cookies, so each sync hands back a renewed sign-in
    return Response.json(data, { headers: auth.headers });
  } catch (e) {
    const message = String(e?.message || 'Could not sync grades');
    return Response.json({ error: message }, { status: e.status || (/rejected the login/i.test(message) ? 401 : 502), headers: { 'Cache-Control': 'no-store' } });
  }
}
export async function onRequest({ request }) { if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }); }
