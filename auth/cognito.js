// @ts-check
// Amazon Cognito sign-in for the AeroBeat browser client.
//
// Implements the sign-in provider that `aerobeat-web-api` expects:
//   beginSignIn({provider?})  -> redirects to the hosted sign-in page
//   completeSignIn(url)       -> exchanges the returned code (PKCE) for tokens
//   getToken()                -> a current ID token, refreshed when near expiry
//   signOut()                 -> clears tokens and ends the hosted session
//
// The browser holds no secret: the app client is public and uses PKCE. Tokens are kept
// in the injected storage (localStorage by default) so a refresh survives reloads.

const KEY = "aerobeat.auth.cognito";

/**
 * @typedef {{getItem(k: string): string | null, setItem(k: string, v: string): void, removeItem(k: string): void}} StorageLike
 * @typedef {{idToken: string, refreshToken: string, expiresAt: number}} Tokens
 */

/** @param {Uint8Array} bytes */
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/** @param {number} n */
const random = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));

/** @param {string} verifier */
async function challenge(verifier) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

/**
 * @param {{domain: string, clientId: string, redirectUri: string, logoutUri: string,
 *   storage?: StorageLike, session?: StorageLike, navigate?: (url: string) => void,
 *   fetch?: typeof globalThis.fetch, now?: () => number}} o
 */
export function createCognitoSignIn(o) {
  const storage = o.storage ?? globalThis.localStorage;
  const session = o.session ?? globalThis.sessionStorage;
  const navigate = o.navigate ?? ((url) => { globalThis.location.assign(url); });
  const fetchFn = o.fetch ?? globalThis.fetch.bind(globalThis);
  const now = o.now ?? Date.now;
  const base = `https://${o.domain}`;

  /** @returns {Tokens | null} */
  const read = () => { try { return JSON.parse(storage.getItem(KEY) ?? "null"); } catch { return null; } };
  /** @param {Tokens | null} t */
  const write = (t) => { if (t) storage.setItem(KEY, JSON.stringify(t)); else storage.removeItem(KEY); };

  /** @param {Record<string, string>} form */
  async function token(form) {
    const res = await fetchFn(`${base}/oauth2/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: o.clientId, ...form }).toString(),
    });
    const body = /** @type {any} */ (await res.json());
    if (!res.ok) throw Object.assign(new Error(`sign-in failed: ${body.error ?? res.status}`), { code: "unauthenticated" });
    return body;
  }

  /** @param {string} idToken */
  const expiry = (idToken) => JSON.parse(atob(idToken.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).exp * 1000;

  return {
    /**
     * @param {{provider?: "Google", returnPath?: string}} [opts]  returnPath: the same-origin page to come
     *   back to when redirectUri is the shared /auth/callback forwarder. It rides in `state` as
     *   `<random>.<base64url(path)>`; the forwarder accepts same-origin paths only.
     */
    async beginSignIn(opts = {}) {
      const verifier = random(48);
      const state = opts.returnPath ? `${random(16)}.${b64url(new TextEncoder().encode(opts.returnPath))}` : random(16);
      session.setItem(`${KEY}.pkce`, JSON.stringify({ verifier, state }));
      const q = new URLSearchParams({
        client_id: o.clientId, response_type: "code", scope: "openid email profile",
        redirect_uri: o.redirectUri, state, code_challenge: await challenge(verifier), code_challenge_method: "S256",
        ...(opts.provider ? { identity_provider: opts.provider } : {}),
      });
      navigate(`${base}/oauth2/authorize?${q}`);
    },

    /** @param {string} url the redirect URL the sign-in page returned to */
    async completeSignIn(url) {
      const p = new URL(url).searchParams;
      const saved = JSON.parse(session.getItem(`${KEY}.pkce`) ?? "null");
      session.removeItem(`${KEY}.pkce`);
      if (p.get("error")) throw Object.assign(new Error(`sign-in cancelled: ${p.get("error")}`), { code: "unauthenticated" });
      if (!saved || p.get("state") !== saved.state || !p.get("code")) {
        throw Object.assign(new Error("sign-in response did not match this browser"), { code: "unauthenticated" });
      }
      const t = await token({ grant_type: "authorization_code", code: /** @type {string} */ (p.get("code")), redirect_uri: o.redirectUri, code_verifier: saved.verifier });
      write({ idToken: t.id_token, refreshToken: t.refresh_token, expiresAt: expiry(t.id_token) });
    },

    /** A current ID token, or null when signed out. Refreshes within 2 minutes of expiry. */
    async getToken() {
      const t = read();
      if (!t) return null;
      if (t.expiresAt - now() > 120_000) return t.idToken;
      try {
        const r = await token({ grant_type: "refresh_token", refresh_token: t.refreshToken });
        write({ idToken: r.id_token, refreshToken: t.refreshToken, expiresAt: expiry(r.id_token) });
        return r.id_token;
      } catch {
        write(null); // refresh token revoked or expired: signed out
        return null;
      }
    },

    async signOut() {
      const t = read();
      write(null);
      if (t) await fetchFn(`${base}/oauth2/revoke`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ client_id: o.clientId, token: t.refreshToken }).toString() }).catch(() => {});
      navigate(`${base}/logout?${new URLSearchParams({ client_id: o.clientId, logout_uri: o.logoutUri })}`);
    },

    isSignedIn() { return read() !== null; },
  };
}

/** AeroBeat's live pool, for convenience. */
export const AEROBEAT_COGNITO = Object.freeze({
  domain: "aerobeat-workouts.auth.us-east-1.amazoncognito.com",
  clientId: "5muqonff85cduklpdd0941qftn",
});
