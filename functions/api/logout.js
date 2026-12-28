import { checkOrigin, clearCookies } from '../../lib/auth.js';

export async function onRequestPost({ request }) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  try { checkOrigin(request, true); } catch (e) { return Response.json({ error: e.message }, { status: e.status, headers }); }
  for (const c of clearCookies()) headers.append('Set-Cookie', c);
  return Response.json({ ok: true }, { headers });
}
export async function onRequest({ request }) { if (request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST', 'Cache-Control': 'no-store' } }); }
