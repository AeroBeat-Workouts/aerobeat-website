import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildNotice, queryContext, playlistSongs, beatsaverPlaylist, cachedToken, verifiedSession, LIMITS } from "./form.mjs";

const notice = () => ({ name: "Synthetic Claimant", email: "rights@example.invalid", address: "1 Test Street", phone: "+1 202 555 0100", work: "Synthetic work", locations: "AeroBeat daily playlist, synthetic song", signature: "Synthetic Claimant", goodFaith: true, accuracyAuthority: true });

test("anonymous notice produces the separate public DMCA contract without an account", () => {
  const result = buildNotice(notice());
  assert.deepEqual(result, {
    claimant: { name: "Synthetic Claimant", email: "rights@example.invalid", address: "1 Test Street", phone: "+1 202 555 0100" },
    work: "Synthetic work", locations: "AeroBeat daily playlist, synthetic song", signature: "Synthetic Claimant",
    statements: { goodFaith: true, accuracyAuthority: true }
  });
});

test("all required legal fields and affirmative statements are enforced", () => {
  for (const key of ["name", "email", "address", "phone", "work", "locations", "signature"]) {
    assert.throws(() => buildNotice({ ...notice(), [key]: "   " }), /required/);
    assert.throws(() => buildNotice({ ...notice(), [key]: "x".repeat(LIMITS[key] + 1) }), /too long/);
  }
  for (const key of ["goodFaith", "accuracyAuthority"]) {
    assert.throws(() => buildNotice({ ...notice(), [key]: false }), /both required statements/);
    assert.throws(() => buildNotice({ ...notice(), [key]: "true" }), /both required statements/);
  }
});

test("query prefill accepts locator hints only, not profile/email/token fields", () => {
  assert.deepEqual(queryContext("?category=copyright&playlistId=daily-test&songKey=beatsaver:abc&email=private&name=private&token=secret"), { playlistSource: "aerobeat", playlistId: "daily-test", songKey: "beatsaver:abc" });
  assert.deepEqual(queryContext("?playlist=legacy&song=youtube:123"), { playlistSource: "aerobeat", playlistId: "legacy", songKey: "youtube:123" });
  assert.equal(queryContext(`?playlistId=${"x".repeat(300)}`).playlistId.length, 256);
});

test("public playlist identifiers are normalized and selected songs are understandable in locations", () => {
  const songs = playlistSongs({ songs: [{ provider: "beatsaver", mapId: "ABC", title: "Test song" }, { provider: "beatsaver", mapId: "abc" }, { provider: "youtube", mapId: "ID", title: "Other song" }, null] });
  assert.deepEqual(songs, [{ key: "beatsaver:abc", title: "Test song" }, { key: "youtube:ID", title: "Other song" }]);
  const result = buildNotice({ ...notice(), playlistId: "daily-test" }, songs.slice(0, 1));
  assert.deepEqual(result.context, { playlistId: "daily-test", playlistSource: "aerobeat", songKeys: ["beatsaver:abc"] });
  assert.match(result.locations, /AeroBeat playlist: daily-test\nSong: Test song \(beatsaver:abc\)/);
  assert.doesNotMatch(result.locations, /Other song/);
  assert.throws(() => buildNotice({ ...notice(), locations: "x".repeat(LIMITS.locations), playlistId: "daily-test" }, songs), /including selected songs/);
  assert.throws(() => buildNotice(notice(), Array(101).fill(songs[0])), /at most 100/);
});

test("BeatSaver playlist namespace uses the existing public catalog response", () => {
  assert.equal(queryContext("?playlistSource=beatsaver&playlistId=1262082").playlistSource, "beatsaver");
  assert.equal(queryContext("?playlistSource=https://untrusted.invalid").playlistSource, "aerobeat");
  const playlist = beatsaverPlaylist({ playlist: { name: "Catalog playlist" }, maps: [{ map: { id: "ABC", metadata: { songName: "Catalog song" } } }, null] });
  const result = buildNotice({ ...notice(), playlistId: "1262082", playlistSource: "beatsaver" }, playlistSongs(playlist));
  assert.deepEqual(result.context, { playlistId: "1262082", playlistSource: "beatsaver", songKeys: ["beatsaver:abc"] });
  assert.match(result.locations, /BeatSaver playlist: 1262082/);
});

const storageWith = (entries) => ({ getItem: (key) => entries[key] ? JSON.stringify(entries[key]) : null });
const current = (idToken) => ({ idToken, refreshToken: "synthetic-refresh", expiresAt: Date.now() + 60000 });
test("cached token uses actual session shape and never crosses device/Cognito identities", () => {
  const entries = { "aerobeat.auth.device": current("device-user"), "aerobeat.auth.cognito": current("other-user") };
  assert.equal(cachedToken(storageWith(entries)), "device-user");
  entries["aerobeat.auth.device"].expiresAt = 1;
  assert.equal(cachedToken(storageWith(entries)), null);
  delete entries["aerobeat.auth.device"];
  assert.equal(cachedToken(storageWith(entries)), "other-user");
  assert.equal(cachedToken({ getItem() { throw new Error("blocked storage"); } }), null);
});

test("prefill verifies the selected session at /v1/me, with no token refresh or alternate identity", async () => {
  const storage = storageWith({ "aerobeat.auth.device": current("device-user"), "aerobeat.auth.cognito": current("other-user") });
  const calls = [];
  const session = await verifiedSession(storage, async (url, options) => {
    calls.push(url);
    assert.equal(options.headers.authorization, "Bearer device-user");
    assert.equal(options.credentials, "omit");
    return { ok: true, json: async () => ({ athleteId: "device-user", email: "device@example.invalid", friends: { handle: "Athlete#1234" } }) };
  });
  assert.deepEqual(calls, ["https://api.aerobeat-workouts.com/v1/me"]);
  assert.equal(session.me.email, "device@example.invalid");
  assert.equal(await verifiedSession(storage, async () => ({ ok: false })), null);
  assert.equal(await verifiedSession(storageWith({}), async () => { throw new Error("must not fetch for guest"); }), null);
});

test("total UTF-8 JSON bytes stay within the API 64 KiB limit", () => {
  assert.throws(() => buildNotice({ ...notice(), work: "漢".repeat(8000), locations: "漢".repeat(12000), address: "漢".repeat(2000) }), /64 KiB total limit/);
});

test("form has native constraints, associated labels and separate response messages", async () => {
  const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
  for (const name of ["name", "email", "address", "phone", "work", "locations", "signature"]) {
    const control = html.match(new RegExp(`<(?:input|textarea) [^>]*name="${name}"[^>]*>`))?.[0];
    assert.ok(control, name);
    assert.match(control, /required/);
    assert.ok(control.includes(`maxlength="${LIMITS[name]}"`), name);
    const id = control.match(/id="([^"]+)"/)[1];
    assert.ok(html.includes(`for="${id}"`), name);
  }
  assert.match(html, /role="alert"/);
  assert.match(html, /id="form-status" role="status"/);
  assert.match(html, /Pending registration/);
  assert.match(html, /How to send a counter-notice/);
  assert.match(html, /mailto:aerobeat.workouts@gmail.com/);
});
