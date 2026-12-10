import { SB_BASE } from './genesis.js';

// Turns what the browser sent (nothing, 'sb', or a district's Genesis address) into a Genesis base URL.
// Only real Genesis portals are allowed, so the server can't be pointed at an arbitrary host with someone's password.
export function genesisBase(school) {
  if (!school || school === 'sb') return SB_BASE;
  let u;
  try { u = new URL(String(school)); } catch { throw new Error('That school address is not a Genesis link.'); }
  const first = u.pathname.split('/').filter(Boolean)[0] || '';
  const host = u.hostname.toLowerCase();
  const okHost = /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && !/^\d+(\.\d+)+$/.test(host) && !/(^|\.)(localhost|local|internal)$/.test(host);
  const okPath = /^[a-z0-9_-]{2,40}$/i.test(first) && (host.endsWith('.genesisedu.net') || /^(parents|genesis)\./.test(host) || first.toLowerCase() === 'genesis');
  if (u.protocol !== 'https:' || u.username || u.password || u.port || !okHost || !okPath) throw new Error('That school address is not a Genesis link.');
  return `https://${host}/${first}`;
}
// Accounts keep their old key at South Brunswick; other districts get the district in the key so two
// students with the same username in different districts never share saved data.
export const accountSeed = (base, user) => (base === SB_BASE ? '' : base + '|') + user.trim().toLowerCase();
