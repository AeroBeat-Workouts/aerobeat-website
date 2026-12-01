// /link/ — approve a headset's device code. Sign in (hosted UI, PKCE), enter or confirm the
// code from the QR link, approve. The headset then receives its session token.
import { createCognitoSignIn, AEROBEAT_COGNITO } from "./cognito.js";

const API = "https://api.aerobeat-workouts.com";
const here = `${location.origin}/link/`;
const auth = createCognitoSignIn({ ...AEROBEAT_COGNITO, redirectUri: here, logoutUri: here });
const $ = (id) => document.getElementById(id);
const status = (m, bad = false) => { $("status").textContent = m; $("status").className = bad ? "bad" : "good"; };

// Keep the code across the sign-in round trip.
const q = new URLSearchParams(location.search);
if (q.get("user_code")) sessionStorage.setItem("aerobeat.link.code", q.get("user_code"));
if (q.get("code") && q.get("state")) {
  try { await auth.completeSignIn(location.href); } catch (e) { status(e.message, true); }
  history.replaceState(null, "", "/link/");
}
const saved = sessionStorage.getItem("aerobeat.link.code") ?? "";
$("code").value = saved;

const token = await auth.getToken();
if (!token) {
  $("signin").hidden = false;
  $("signin").onclick = () => auth.beginSignIn();
} else {
  const me = await (await fetch(`${API}/v1/me`, { headers: { authorization: `Bearer ${token}` } })).json().catch(() => ({}));
  $("who").textContent = me.email ? `Signed in as ${me.email}` : "";
  $("form").hidden = false;
  $("form").onsubmit = async (ev) => {
    ev.preventDefault();
    $("approve").disabled = true;
    const r = await fetch(`${API}/v1/auth/device/approve`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ userCode: $("code").value }) });
    const b = await r.json().catch(() => ({}));
    if (r.ok) { sessionStorage.removeItem("aerobeat.link.code"); $("form").hidden = true; status("Done! Your headset will sign in within a few seconds."); }
    else { $("approve").disabled = false; status(b.message ?? "That didn't work. Check the code and try again.", true); }
  };
}
