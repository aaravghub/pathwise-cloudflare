// Who is asking? Web pages prove it with HttpOnly cookies, watches with the sealed sign-in in the request body.
// Two cookies: the live Genesis session, and the login itself, which is opened only when that session has ended.
import { createHash } from 'node:crypto';
import { Genesis } from './genesis.js';
import { credentials, openJson, seal, sealJson } from './session.js';
import { genesisBase, accountSeed } from './schools.js';

// __Host- stops other aaravgupta.me subdomains from setting these.
const LOGIN = '__Host-pw-login', GENESIS = '__Host-pw-genesis';
const DAY = 86400, GENESIS_TTL = DAY / 2;
const cookie = (name, value, maxAge) => `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Strict`;
const readCookie = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(name + '='))?.slice(name.length + 1);
const fail = (message, status) => Object.assign(new Error(message), { status });
const hasOwnLogin = body => typeof body?.session === 'string' || (typeof body?.user === 'string' && typeof body?.pass === 'string');

export const clearCookies = () => [cookie(LOGIN, '', 0), cookie(GENESIS, '', 0)];

// SameSite treats every aaravgupta.me subdomain as the same site, so compare origins too. Watches send no Origin.
export function checkOrigin(request, required) {
  const origin = request.headers.get('origin');
  if (origin ? origin !== new URL(request.url).origin : required) throw fail('That request did not come from Pathwise.', 403);
}

export async function savedLogin(request, env, body) {
  checkOrigin(request, !hasOwnLogin(body));
  return credentials(env, hasOwnLogin(body) ? body : { session: readCookie(request, LOGIN) });
}

// Returns { g, headers, saved, token, resumed }. `token` is set only for watches; a page never gets its sign-in back.
export async function signIn(request, env, body, { fresh = false } = {}) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  checkOrigin(request, !hasOwnLogin(body));
  if (!fresh && !hasOwnLogin(body)) {
    const live = await openJson(env, readCookie(request, GENESIS));
    if (live?.jar) { const g = Genesis.restore(live); if (await g.alive()) return { g, headers, resumed: true }; }
  }
  const { user, pass, school } = await savedLogin(request, env, body);
  if (!user?.trim() || !pass) throw fail('Session is not available. Sign in to Genesis again.', 401);
  const base = genesisBase(school), g = new Genesis(base);
  g.school = base;
  g.accountKey = createHash('sha256').update(accountSeed(base, user)).digest('hex').slice(0, 24);
  await g.login(user.trim(), pass);
  const token = await seal(env, user.trim(), pass, base);   // renews the 30 days
  if (typeof body?.session === 'string' && !body.web) return { g, headers, token: token || undefined };
  if (!token) return { g, headers };
  headers.append('Set-Cookie', cookie(LOGIN, token, 30 * DAY));
  const live = await sealJson(env, g.dump(), GENESIS_TTL * 1000);
  // Browsers drop cookies over 4096 bytes. Without this one every request logs in, as before.
  headers.append('Set-Cookie', live.length < 3900 ? cookie(GENESIS, live, GENESIS_TTL) : cookie(GENESIS, '', 0));
  return { g, headers, saved: true };
}
