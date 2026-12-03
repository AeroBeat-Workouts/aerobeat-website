// Optional editable contact suggestions from the existing same-origin sign-in.
// This is not identity verification: servers must authorize using the bearer token.
import { createCognitoSignIn, AEROBEAT_COGNITO } from './cognito.js';

/** Decode display claims only. Never place the returned token or contact in a URL. */
export function profileFromToken(token) {
  if (typeof token !== 'string' || !token) return null;
  try {
    const part = token.split('.')[1];
    const encoded = part.replace(/-/g, '+').replace(/_/g, '/');
    const bytes = Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), c => c.charCodeAt(0));
    const claims = JSON.parse(new TextDecoder().decode(bytes));
    const text = value => typeof value === 'string' ? value.trim() : '';
    return {
      token,
      name: text(claims.name) || [text(claims.given_name), text(claims.family_name)].filter(Boolean).join(' '),
      email: text(claims.email),
    };
  } catch { return null; }
}

/** No redirects, new storage or required account. Missing/expired sessions stay anonymous. */
export async function getSignedInProfile(auth, storage) {
  try {
    // The game gives device sessions precedence over Cognito, possibly for another
    // athlete. Until a shared device-profile seam exists, leave contact manual.
    // Do not refresh/read the other cached Cognito identity or invent device email.
    storage ??= globalThis.localStorage;
    if (storage?.getItem('aerobeat.auth.device')) return null;
    auth ??= createCognitoSignIn({
      ...AEROBEAT_COGNITO,
      redirectUri: `${location.origin}/auth/callback`,
      logoutUri: `${location.origin}/`,
    });
    return profileFromToken(await auth.getToken());
  } catch { return null; }
}
