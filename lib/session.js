// Sealed sign-in sessions: the Genesis login is encrypted with SESSION_SECRET (a Cloudflare secret),
// so the browser can stay signed in across reloads without ever holding the password in readable form.
// Rotating SESSION_SECRET signs everyone out.
const DAYS = 30;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = bytes => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
// SESSION_SECRET wins when set. Otherwise the app makes its own random key once and keeps it in D1,
// so staying signed in works with no manual setup. Deleting that row signs everyone out.
async function secretOf(env) {
  if (env?.SESSION_SECRET) return env.SESSION_SECRET;
  if (!env?.DB) return '';
  try {
    await env.DB.prepare('CREATE TABLE IF NOT EXISTS app_secrets (name TEXT PRIMARY KEY, value TEXT NOT NULL)').run();
    const read = () => env.DB.prepare("SELECT value FROM app_secrets WHERE name = 'session'").first();
    let row = await read();
    if (!row) {
      await env.DB.prepare("INSERT OR IGNORE INTO app_secrets (name, value) VALUES ('session', ?)").bind(b64(crypto.getRandomValues(new Uint8Array(32)))).run();
      row = await read();   // re-read: a parallel first sign-in may have won the insert
    }
    return row?.value || '';
  } catch { return ''; }
}
const keyFor = async secret => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', enc.encode(secret)), 'AES-GCM', false, ['encrypt', 'decrypt']);

export const seal = (env, user, pass, school = '') => sealJson(env, { u: user, p: pass, s: school }, DAYS * 864e5);

export async function sealJson(env, data, ttl) {
  const secret = await secretOf(env);
  if (!secret) return '';   // no secret and no database: sign-in still works, it just won't survive a reload
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const body = enc.encode(JSON.stringify({ ...data, exp: Date.now() + ttl }));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await keyFor(secret), body));
  const out = new Uint8Array(iv.length + ct.length); out.set(iv); out.set(ct, iv.length);
  return b64(out);
}

// Returns {user, pass, school} from either plain credentials or a sealed session; empty strings when neither is valid.
export async function credentials(env, body) {
  if (typeof body?.user === 'string' && typeof body?.pass === 'string') return { user: body.user, pass: body.pass, school: body.school };
  const { u, p, s } = await openJson(env, body?.session) || {};
  return typeof u === 'string' && typeof p === 'string' ? { user: u, pass: p, school: s } : { user: '', pass: '' };
}

export async function openJson(env, token) {
  if (typeof token !== 'string' || !token || token.length > 4096) return null;
  const secret = await secretOf(env);
  if (!secret) return null;
  try {
    const raw = unb64(token);
    const data = JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, await keyFor(secret), raw.slice(12))));
    return data.exp > Date.now() ? data : null;
  } catch { return null; }   // tampered, wrong secret or malformed: treat as signed out
}
