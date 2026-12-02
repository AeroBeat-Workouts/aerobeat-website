// Live E2E: sign-in from an unregistered page (release / review copy) returns to that page
// signed in, via the shared /auth/callback forwarder. Throwaway Cognito user, cleaned up after.
//   AWS_PROFILE=aerobeat node ops/e2e-auth-callback.mjs
import { chromium } from "playwright";
import { execFileSync } from "node:child_process";
const AWS = process.env.AWS ?? "aws", POOL = "us-east-1_5vfqfRKzQ", W = "https://www.aerobeat-workouts.com";
const aws = (...a) => execFileSync(AWS, [...a, "--region", "us-east-1"], { encoding: "utf8" });
const email = `pico-test+cb${Date.now()}@aerobeat-workouts.com`, pw = `T${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}!9`;
aws("cognito-idp", "admin-create-user", "--user-pool-id", POOL, "--username", email, "--user-attributes", `Name=email,Value=${email}`, "Name=email_verified,Value=true", "--message-action", "SUPPRESS");
aws("cognito-idp", "admin-set-user-password", "--user-pool-id", POOL, "--username", email, "--password", pw, "--permanent");
const browser = await chromium.launch(); let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log(`${c ? "ok  " : "FAIL"} ${m}`); };
try {
  for (const start of ["/review/latest/", "/releases/0.1.0/?x=1"]) {
    const ctx = await browser.newContext(); const p = await ctx.newPage();
    await p.goto(W + start);
    // Start sign-in exactly as the game will: the shared vendor module with returnPath.
    await p.evaluate(async (rp) => {
      const { createCognitoSignIn, AEROBEAT_COGNITO } = await import("/auth/cognito.js");
      await createCognitoSignIn({ ...AEROBEAT_COGNITO, redirectUri: `${location.origin}/auth/callback`, logoutUri: `${location.origin}/` }).beginSignIn({ returnPath: rp });
    }, start);
    await p.waitForURL(/amazoncognito\.com/);
    await p.locator('input[name="username"], input[type="email"]').first().fill(email);
    if (await p.locator('input[type="password"]').count() === 0) await p.getByRole("button", { name: /^(next|sign in)$/i }).first().click();
    await p.locator('input[type="password"]').first().fill(pw);
    await p.getByRole("button", { name: /^(sign in|continue)$/i }).first().click();
    await p.waitForURL((u) => u.pathname + u.search === start, { timeout: 30000 });
    ok(true, `${start}: landed back on the start page`);
    const tok = await p.evaluate(() => JSON.parse(localStorage.getItem("aerobeat.auth.cognito") ?? "null")?.idToken ?? null);
    const me = tok ? await (await fetch("https://api.aerobeat-workouts.com/v1/me", { headers: { authorization: `Bearer ${tok}` } })).json() : {};
    ok(me.email === email.toLowerCase(), `${start}: signed in as the test athlete (/v1/me)`);
    await ctx.close();
  }
  // Open-redirect guard: a foreign return path goes to "/".
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  const evil = Buffer.from("//evil.example/x").toString("base64url");
  await p.goto(`${W}/auth/callback?code=bad&state=abc.${evil}`); await p.waitForURL((u) => u.pathname === "/", { timeout: 15000 });
  ok(new URL(p.url()).host === "www.aerobeat-workouts.com", "foreign return path refused (sent to /)");
  await ctx.close();
} finally {
  await browser.close();
  const sub = aws("cognito-idp", "admin-get-user", "--user-pool-id", POOL, "--username", email, "--query", "UserAttributes[?Name=='sub'].Value|[0]", "--output", "text").trim();
  aws("cognito-idp", "admin-delete-user", "--user-pool-id", POOL, "--username", email);
  const aid = aws("dynamodb", "get-item", "--table-name", "aerobeat-athletes", "--key", JSON.stringify({ athleteId: { S: `ident#cognito:${sub}` } }), "--query", "Item.target.S", "--output", "text").trim();
  for (const k of [aid, `ident#cognito:${sub}`, `email#${email.toLowerCase()}`]) if (k && k !== "None") aws("dynamodb", "delete-item", "--table-name", "aerobeat-athletes", "--key", JSON.stringify({ athleteId: { S: k } }));
}
console.log(`auth callback E2E: ${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
