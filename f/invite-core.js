// Pure helpers for the /f/<token> friend-invite page (no DOM, no network), so they can be unit tested.

/** Invite tokens are base64url (the service makes 16 characters). */
const TOKEN = /^[A-Za-z0-9_-]{8,64}$/;

/** The token from a path like /f/<token> or /f/<token>/, or "" when there is none. @param {string} path */
export function tokenFromPath(path) {
  const m = /^\/f\/([^/?#]+)\/?$/.exec(path ?? "");
  return m && TOKEN.test(m[1]) ? m[1] : "";
}

/** Display claims from an ID token, for "Signed in as …" only. @param {string | null} token */
export function emailFromToken(token) {
  try {
    const part = String(token).split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const claims = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(part.padEnd(Math.ceil(part.length / 4) * 4, "=")), (c) => c.charCodeAt(0))));
    return typeof claims.email === "string" ? claims.email : "";
  } catch { return ""; }
}

export const PLAY = "open AeroBeat to play";

/**
 * What to show after POST /v1/friends/requests {invite}.
 * kind: "done" (success), "age" (ask birth month/year, then retry), "signin" (session gone), "error".
 * @param {number} status @param {any} body
 * @returns {{kind: "done" | "age" | "signin" | "error", text: string}}
 */
export function requestOutcome(status, body) {
  const b = body ?? {};
  if (status >= 200 && status < 300) {
    if (b.friends) return { kind: "done", text: `You're now friends — ${PLAY}.` };
    if (b.already) return { kind: "done", text: `You're already friends — ${PLAY}.` };
    return { kind: "done", text: `Friend request sent — ${PLAY}.` };
  }
  if (status === 401 || b.code === "unauthenticated") return { kind: "signin", text: "Please sign in again." };
  if (b.code === "age_required") return { kind: "age", text: "One quick step: enter your birth month and year." };
  if (b.code === "expired_token") return { kind: "error", text: "This invite link has expired or been used up. Ask your friend for a new one." };
  const m = typeof b.message === "string" ? b.message : "";
  if (/your own code/i.test(m)) return { kind: "error", text: "This is your own invite link. Send it to a friend instead." };
  if (/turn Friends on/i.test(m)) return { kind: "error", text: "Friends is turned off on your account. Turn it on in AeroBeat (Account → Friends), then open this link again." };
  if (status === 429) return { kind: "error", text: m ? `${m[0].toUpperCase()}${m.slice(1)}.` : "Too many requests. Try again later." };
  if (m) return { kind: "error", text: `${m[0].toUpperCase()}${m.slice(1)}.` };
  return { kind: "error", text: "That didn't work. Try again in a moment." };
}

/** Body for PUT /v1/me/age, or null when the choice is incomplete or out of the server's range.
 * @param {string} month @param {string} year @param {number} [thisYear] */
export function agePayload(month, year, thisYear = new Date().getFullYear()) {
  const m = Number(month), y = Number(year);
  return Number.isInteger(m) && m >= 1 && m <= 12 && Number.isInteger(y) && y >= thisYear - 120 && y <= thisYear ? { month: m, year: y } : null;
}
