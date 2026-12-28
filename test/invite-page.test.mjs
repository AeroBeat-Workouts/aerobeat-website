import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { tokenFromPath, emailFromToken, requestOutcome, agePayload } from "../f/invite-core.js";

const jwt = (claims) => `h.${Buffer.from(JSON.stringify(claims)).toString("base64url")}.s`;

test("token comes from /f/<token> only", () => {
  assert.equal(tokenFromPath("/f/Ab3_-xYz12345678"), "Ab3_-xYz12345678");
  assert.equal(tokenFromPath("/f/Ab3_-xYz12345678/"), "Ab3_-xYz12345678");
  for (const p of ["/f/", "/f", "/f/index.html", "/f/a/b", "/link/Ab3xYz12345678", "/f/<script>", "/f/short"]) assert.equal(tokenFromPath(p), "", p);
});

test("signed-in email is display only and tolerates bad tokens", () => {
  assert.equal(emailFromToken(jwt({ email: "qa@example.invalid" })), "qa@example.invalid");
  for (const t of [null, "", "x", "a.!!.b", jwt({ email: 3 })]) assert.equal(emailFromToken(t), "");
});

test("request outcomes: success, already, crossing", () => {
  assert.deepEqual(requestOutcome(200, { sent: true }), { kind: "done", text: "Friend request sent — open AeroBeat to play." });
  assert.equal(requestOutcome(200, { sent: true, already: true }).text, "You're already friends — open AeroBeat to play.");
  assert.equal(requestOutcome(200, { sent: true, friends: true }).text, "You're now friends — open AeroBeat to play.");
});

test("request outcomes: expired or used up, own invite, Friends off, age step, signed out", () => {
  assert.deepEqual(requestOutcome(400, { code: "expired_token", message: "x" }).kind, "error");
  assert.match(requestOutcome(400, { code: "expired_token" }).text, /expired or been used up/);
  assert.match(requestOutcome(400, { code: "invalid_request", message: "that's your own code" }).text, /your own invite link/);
  assert.match(requestOutcome(400, { code: "invalid_request", message: "turn Friends on first" }).text, /Friends is turned off/);
  assert.equal(requestOutcome(403, { code: "age_required", message: "age is required first" }).kind, "age");
  assert.equal(requestOutcome(401, { code: "unauthenticated" }).kind, "signin");
  assert.equal(requestOutcome(429, { code: "rate_limited", message: "too many requests today" }).text, "Too many requests today.");
  assert.equal(requestOutcome(500, null).kind, "error");
});

test("age payload needs a month and a plausible year; never a day", () => {
  assert.deepEqual(agePayload("3", "1990", 2026), { month: 3, year: 1990 });
  assert.deepEqual(agePayload("3", "1906", 2026), { month: 3, year: 1906 });
  for (const [m, y] of [["", "1990"], ["13", "1990"], ["3", ""], ["3", "19x0"], ["3", "1905"], ["3", "2027"]]) assert.equal(agePayload(m, y, 2026), null);
});

// The viewer-request function is shipped from ops/deploy.sh; run the exact code it publishes.
test("CloudFront viewer function serves /f/<token> as /f/index.html and keeps other routes", async () => {
  const sh = await readFile(new URL("../ops/deploy.sh", import.meta.url), "utf8");
  const code = /^FN_CODE='(.*)'$/m.exec(sh)[1];
  const handler = new Function(`${code}; return handler;`)();
  const run = (uri, host = "www.aerobeat-workouts.com") => handler({ request: { uri, headers: { host: { value: host } } } });
  for (const u of ["/f/Ab3_-xYz12345678", "/f/Ab3_-xYz12345678/", "/f/", "/f"]) assert.equal(run(u).uri, "/f/index.html", u);
  for (const u of ["/f/invite.js", "/f/invite-core.js", "/f/f.css", "/f/index.html"]) assert.equal(run(u).uri, u, u);
  assert.equal(run("/link/").uri, "/link/index.html");
  assert.equal(run("/legal/privacy/").uri, "/legal/privacy/index.html");
  assert.equal(run("/assets/x.js").uri, "/assets/x.js");
  assert.equal(run("/faq").uri, "/faq");
  const r = run("/f/abc12345", "aerobeat-workouts.com");
  assert.equal(r.statusCode, 301);
  assert.equal(r.headers.location.value, "https://www.aerobeat-workouts.com/f/abc12345");
});

test("page wiring: main button, success link, shared sign-in, no inline script", async () => {
  const html = await readFile(new URL("../f/index.html", import.meta.url), "utf8");
  assert.match(html, />Join and add friend</);
  assert.match(html, /href="https:\/\/www\.aerobeat-workouts\.com\/"/);
  assert.match(html, /href="\/link\/link\.css"/);
  assert.doesNotMatch(html, /<script>(?!<\/script>)/);
  const js = await readFile(new URL("../f/invite.js", import.meta.url), "utf8");
  assert.match(js, /\/auth\/callback/);
  assert.match(js, /"\/v1\/friends\/requests", "POST", token, \{ invite \}/);
  assert.match(js, /sessionStorage\.setItem\(KEY/);
});

test("497g: the signed-in line wraps instead of running off a phone screen", async () => {
  const css = await readFile(new URL("../f/f.css", import.meta.url), "utf8");
  assert.match(css, /#who[^{]*\{[^}]*overflow-wrap:\s*anywhere/);
});
