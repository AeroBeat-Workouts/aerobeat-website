// Shared sign-in landing page for every AeroBeat build (releases, review copies).
// Cognito can only redirect to registered URLs, so all builds use this one. It finishes the
// sign-in here (the PKCE verifier and tokens live in this origin's storage, shared with every
// page) and then returns to the page the athlete started from. That page rides in `state` as
// <random>.<base64url(path)> and must be a same-origin path; anything else goes to "/".
import { createCognitoSignIn, AEROBEAT_COGNITO } from "./cognito.js";

const here = new URL(location.href);
function returnPath() {
  const enc = (here.searchParams.get("state") ?? "").split(".")[1];
  if (!enc) return "/";
  try {
    const path = new TextDecoder().decode(Uint8Array.from(atob(enc.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
    const target = new URL(path, location.origin);
    if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\") || target.origin !== location.origin) return "/";
    return target.pathname + target.search + target.hash;
  } catch { return "/"; }
}
const back = returnPath();
const auth = createCognitoSignIn({ ...AEROBEAT_COGNITO, redirectUri: `${location.origin}/auth/callback`, logoutUri: `${location.origin}/` });
try {
  await auth.completeSignIn(location.href);
  location.replace(back);
} catch (e) {
  document.getElementById("m").textContent = `Sign-in didn't finish (${e.message}). Returning…`;
  setTimeout(() => location.replace(back), 2500);
}
