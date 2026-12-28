// /f/<token> — open a friend's invite link. Sign in or sign up (Cognito hosted UI, PKCE, via the
// shared /auth/callback forwarder, which returns here), answer the age step if the account is new,
// then send the friend request by invite. A brand-new account is also referred by the inviter
// (first month of Pro free); the server decides that, not this page.
import { createCognitoSignIn, AEROBEAT_COGNITO } from "/auth/cognito.js";
import { tokenFromPath, emailFromToken, requestOutcome, agePayload } from "./invite-core.js";

const API = "https://api.aerobeat-workouts.com";
const KEY = "aerobeat.invite.token", PENDING = "aerobeat.invite.pending";
const auth = createCognitoSignIn({ ...AEROBEAT_COGNITO, redirectUri: `${location.origin}/auth/callback`, logoutUri: `${location.origin}/` });
const $ = (id) => document.getElementById(id);
const status = (m, bad = false) => { $("status").textContent = m; $("status").className = bad ? "bad" : "good"; };

// Keep the token across the sign-in round trip. The forwarder returns to /f/<token>; the saved copy
// is used only for a bare /f/ while a sign-in started here is still pending.
const fromPath = tokenFromPath(location.pathname);
if (fromPath) sessionStorage.setItem(KEY, fromPath);
const invite = fromPath || (sessionStorage.getItem(PENDING) ? sessionStorage.getItem(KEY) : "") || "";
const here = invite ? `/f/${invite}` : "/f/";

const api = async (path, method, token, body) => {
  const r = await fetch(`${API}${path}`, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => ({})) };
};

/** Sign in, coming back here to carry straight on so the athlete taps once. */
async function signIn() { sessionStorage.setItem(PENDING, "1"); await auth.beginSignIn({ returnPath: here }); }

async function join() {
  sessionStorage.removeItem(PENDING);
  $("join").disabled = true;
  const token = await auth.getToken();
  if (!token) { await signIn(); return; }
  $("who").textContent = emailFromToken(token) ? `Signed in as ${emailFromToken(token)}` : "";
  status("Sending friend request…");
  let r;
  try { r = await api("/v1/friends/requests", "POST", token, { invite }); }
  catch { $("join").disabled = false; status("Couldn't reach AeroBeat. Check your connection and try again.", true); return; }
  const o = requestOutcome(r.status, r.body);
  if (o.kind === "done") {
    sessionStorage.removeItem(KEY);
    $("join").hidden = true; $("age").hidden = true; $("play").hidden = false;
    status(o.text);
  } else if (o.kind === "age") {
    $("join").hidden = true; $("age").hidden = false; status(o.text);
  } else if (o.kind === "signin") {
    // The API refused this session: forget it, and let the athlete tap again (no automatic loop).
    localStorage.removeItem("aerobeat.auth.cognito");
    $("who").textContent = "";
    $("join").disabled = false; status(o.text, true);
  } else {
    $("join").disabled = false; status(o.text, true);
  }
}

if (!invite) {
  $("intro").textContent = "This invite link is incomplete. Ask your friend to send it again.";
} else {
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  for (const [i, m] of months.entries()) $("month").append(new Option(m, String(i + 1)));
  $("year").max = String(new Date().getFullYear());
  $("year").min = String(new Date().getFullYear() - 120);
  $("join").hidden = false;
  $("join").onclick = join;
  $("age").onsubmit = async (ev) => {
    ev.preventDefault();
    const body = agePayload($("month").value, $("year").value);
    if (!body) { status("Choose your birth month and year.", true); return; }
    const token = await auth.getToken();
    if (!token) { await signIn(); return; }
    $("save").disabled = true;
    const r = await api("/v1/me/age", "PUT", token, body).catch(() => null);
    $("save").disabled = false;
    if (!r || r.status !== 200) { status(r?.body?.message ? `${r.body.message}.` : "Couldn't save that. Try again.", true); return; }
    if (r.body?.band === "under13") {
      sessionStorage.removeItem(KEY);
      $("age").hidden = true;
      localStorage.removeItem("aerobeat.auth.cognito"); // the server removed the account; drop its session here
      status("Sorry — AeroBeat accounts are for people 13 and older.", true);
      return;
    }
    $("age").hidden = true; $("join").hidden = false;
    await join();
  };
  const token = await auth.getToken();
  if (token && emailFromToken(token)) $("who").textContent = `Signed in as ${emailFromToken(token)}`;
  // Back from sign-in: carry straight on.
  if (token && sessionStorage.getItem(PENDING)) await join();
}
