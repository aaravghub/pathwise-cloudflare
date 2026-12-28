# Pathwise — Cloudflare Pages

Built by [Aarav Gupta](https://aaravgupta.me).

This is a separate Cloudflare Pages version of Pathwise. The original Vercel repository and deployment are not modified.

## Deploy

1. In Cloudflare, create a Pages project connected to this repository (not a static-only upload).
2. Framework preset: None. Build command: `npm install`. Build output directory: `public`.
3. Ensure Node.js compatibility is enabled via the included `wrangler.toml`.
4. Add a secret named `SESSION_SECRET` (Settings > Variables and Secrets, type Secret) with a long random value. Without it, sign-in works but a page reload needs a fresh sign-in to sync.
5. Deploy, then test the homepage and `/api/login` using only an account you are authorized to use.

## Notes and limitations

- `public/_headers` sets the Content-Security-Policy. It lists a hash for each inline script, so run `node scripts/headers.mjs` after editing one, and `npm test` before pushing.
- `functions/api/login.js` and `functions/api/sync.js` are Cloudflare Pages Functions replacing Vercel's `api/*.js` handlers.
- Genesis integration is carried over from the original repository. Cloudflare compatibility and the district's login/parser behavior still need verification; a successful build does not prove live login works.
- Do not test with a real password until you trust the deployment. Credentials are sent to this project's API over HTTPS. The API returns them encrypted in an `HttpOnly` cookie (30 days) next to a cookie with the current Genesis session (12 hours); the password is decrypted only when that session has ended. Watches have no cookies and send their encrypted sign-in with each sync. Frontend Pathwise data may remain in browser localStorage.
- Do not put student passwords, tokens, or secrets in GitHub files. If Genesis requires SSO/MFA, stop rather than trying to bypass it.
- The frontend's grade calculator and A/B-day schedule UI are copied from the source repository, not rewritten.