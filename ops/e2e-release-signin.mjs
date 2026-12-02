// Live E2E: sign in through the game menu's real Settings → Sign in on a release build
// (unregistered page): hosted page → /auth/callback forwarder → back on the release page,
// signed in (the menu shows "Sign out" with the account tier). Throwaway user, cleaned up.
//   AWS_PROFILE=aerobeat node ops/e2e-release-signin.mjs https://www.aerobeat-workouts.com/review/release/0.1.1/
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const URL0 = process.argv[2]; const AWS = process.env.AWS ?? "aws", POOL = "us-east-1_5vfqfRKzQ";
const aws = (...a) => execFileSync(AWS, [...a, "--region", "us-east-1"], { encoding: "utf8" });
const email = `pico-test+rel${Date.now()}@aerobeat-workouts.com`, pw = `T${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}!9`;
aws("cognito-idp", "admin-create-user", "--user-pool-id", POOL, "--username", email, "--user-attributes", `Name=email,Value=${email}`, "Name=email_verified,Value=true", "--message-action", "SUPPRESS");
aws("cognito-idp", "admin-set-user-password", "--user-pool-id", POOL, "--username", email, "--password", pw, "--permanent");
// PW_WS_ENDPOINT permits a Spark-hosted browser while AWS credentials stay on the runner.
const b = process.env.PW_WS_ENDPOINT ? await chromium.connect(process.env.PW_WS_ENDPOINT) : await chromium.launch({ args: ["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
let pass = 0, fail = 0; const ok = (c, m, d = "") => { c ? pass++ : fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}${c ? "" : ` ${d}`}`); };
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const ev = (f, a) => p.evaluate(f, a);
const logs = []; p.on("console", (m) => logs.push(`${m.type()}: ${m.text().slice(0, 160)}`)); p.on("pageerror", (e) => logs.push(`pageerror: ${e.message.slice(0, 160)}`)); p.on("popup", (w) => logs.push(`popup: ${w.url()}`)); p.on("framenavigated", (f) => { if (f === p.mainFrame()) logs.push(`nav: ${f.url().slice(0, 120)}`); });
const until = async (f, a, ms = 20000) => { const t = Date.now(); for (;;) { if (await ev(f, a).catch(() => false)) return true; if (Date.now() - t > ms) return false; await p.waitForTimeout(200); } };
const idle = () => until(() => { const m = window.__integration?.menu; if (!m || m.destroyed) return false; const on = m.hands.targetsOnScreen(); return !m.moving && m.targets.filter((o) => o.visible).every((o) => on[o.name]); }, null, 30000);
const press = async (name) => { await idle(); await p.waitForTimeout(250); const r = (await ev(() => window.__integration.menu.hands.targetsOnScreen()))[name]; if (!r) throw new Error(`no target ${name}`); await p.mouse.click((r.left + r.right) / 2, (r.top + r.bottom) / 2); await p.mouse.move(1250, 360); };
const screen = (id) => until((i) => window.__integration?.menu?.screen.id === i && !window.__integration.menu.moving, id);
try {
  await p.goto(URL0, { waitUntil: "load", timeout: 90000 });
  await until(() => Boolean(window.__integration?.menu), null, 90000); await ev(() => window.__integration.authReady); await screen("home");
  const go = async (name, check, a) => { for (let k = 0; k < 4; k++) { await press(name).catch(() => {}); if (await until(check, a, 6000)) return true; } throw new Error(`pressing ${name} did nothing`); };
  const on = (id) => window.__integration?.menu?.screen.id === id && !window.__integration.menu.moving;
  await go("more", on, "more"); await go("bubble-1", on, "settings");
  const i = await ev(() => window.__integration.settingsPlace().items.findIndex((it) => it.action === "sign-in"));
  ok(i >= 0, "guest sees Settings → Sign in");
  for (let k = 0; k < 4 && !p.url().includes("amazoncognito.com"); k++) { await press(`bubble-${i + 1}`).catch(() => {}); await p.waitForURL(/amazoncognito\.com/, { timeout: 8000 }).catch(() => {}); }
  await p.waitForURL(/amazoncognito\.com/, { timeout: 5000 });
  const q = new URL(p.url()); ok(q.searchParams.get("redirect_uri") === "https://www.aerobeat-workouts.com/auth/callback", "hosted page uses the shared /auth/callback", q.searchParams.get("redirect_uri"));
  await p.locator('input[name="username"], input[type="email"]').first().fill(email);
  if (await p.locator('input[type="password"]').count() === 0) await p.getByRole("button", { name: /^(next|sign in)$/i }).first().click();
  await p.locator('input[type="password"]').first().fill(pw);
  await p.getByRole("button", { name: /^(sign in|continue)$/i }).first().click();
  const expected = new URL(URL0);
  await p.waitForURL((u) => u.origin === expected.origin && u.pathname === expected.pathname && u.search === expected.search, { timeout: 40000 });
  ok(true, `back on the release page (${new URL(p.url()).pathname})`);
  await until(() => Boolean(window.__integration?.menu), null, 90000); await ev(() => window.__integration.authReady);
  const signedIn = await until(() => window.__integration.settingsPlace().items.some((it) => it.action === "sign-out"), null, 20000);
  const tier = await ev(() => window.__integration.state.athleteTier ?? null);
  ok(signedIn && tier === "free", "menu shows Sign out; athlete tier loaded from /v1/me", JSON.stringify({ signedIn, tier }));
  await p.screenshot({ path: "/tmp/release-signin.png" });
} catch (e) { ok(false, "flow", e.message); console.log(logs.slice(-15).join("\n")); await p.screenshot({ path: "/tmp/release-signin.png" }).catch(() => {}); }
finally {
  await b.close();
  const sub = aws("cognito-idp", "admin-get-user", "--user-pool-id", POOL, "--username", email, "--query", "UserAttributes[?Name=='sub'].Value|[0]", "--output", "text").trim();
  aws("cognito-idp", "admin-delete-user", "--user-pool-id", POOL, "--username", email);
  const aid = aws("dynamodb", "get-item", "--table-name", "aerobeat-athletes", "--key", JSON.stringify({ athleteId: { S: `ident#cognito:${sub}` } }), "--query", "Item.target.S", "--output", "text").trim();
  for (const k of [aid, `ident#cognito:${sub}`, `email#${email.toLowerCase()}`]) if (k && k !== "None") aws("dynamodb", "delete-item", "--table-name", "aerobeat-athletes", "--key", JSON.stringify({ athleteId: { S: k } }));
}
console.log(`release sign-in E2E: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
