import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildNotice, queryContext, playlistSongs, beatsaverPlaylist, LIMITS } from "./form.mjs";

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
  assert.deepEqual(queryContext("?category=copyright&playlistId=daily-test&songKey=beatsaver:abc&songKey=youtube:123&email=private&name=private&token=secret"), { playlistSource: "aerobeat", playlistId: "daily-test", songKeys: ["beatsaver:abc", "youtube:123"] });
  assert.deepEqual(queryContext("?playlist=unused&song=unused"), { playlistSource: "aerobeat", playlistId: "", songKeys: [] });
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

test("canonical repeated song hints stay editable and merge with selected songs", () => {
  const hints = queryContext("?playlistId=daily-test&songKey=beatsaver:abc&songKey=youtube:123");
  const result = buildNotice({ ...notice(), ...hints, songKey: hints.songKeys.join("\n") }, [{ key: "beatsaver:abc", title: "Selected song" }]);
  assert.deepEqual(result.context.songKeys, ["beatsaver:abc", "youtube:123"]);
  assert.match(result.locations, /Selected song/);
  assert.match(result.locations, /Song ID: youtube:123/);
  assert.throws(() => buildNotice({ ...notice(), songKey: "x".repeat(257) }), /at most 256/);
  assert.throws(() => buildNotice({ ...notice(), songKey: Array.from({ length: 101 }, (_, i) => `beatsaver:${i}`).join("\n") }), /at most 100/);
});

test("source delegates profile to shared helper and uses anonymous legal locator", async () => {
  const source = await readFile(new URL("./form.mjs", import.meta.url), "utf8");
  assert.match(source, /import\("\/auth\/report-profile\.js"\)/);
  assert.match(source, /auth\.getSignedInProfile\(\)/);
  assert.match(source, /!emailEdited && !field\("email"\)\.value/);
  assert.doesNotMatch(source, /localStorage|refreshToken|authorization|\/v1\/me|\/v1\/playlists\//);
  assert.match(source, /\/v1\/dmca\/playlists\//);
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
  assert.doesNotMatch(html, /Pending registration|not a claim that a designated agent has been registered/);
  assert.match(html, /How to send a counter-notice/);
  assert.match(html, /mailto:gambitgamesllc@gmail.com/);
});

test("registered agent copy uses the approved public details without street address or phone", async () => {
  const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
  const agent = html.split("<h2>Designated agent contact</h2>")[1].split('<p><a href="/legal/terms/">')[0];
  assert.match(agent, /Derrick Barra, Gambit Games LLC/);
  assert.match(agent, /DMCA-1088185/);
  assert.match(agent, /active, effective December 2, 2026/);
  assert.match(agent, /href="mailto:gambitgamesllc@gmail.com"/);
  assert.match(agent, /href="https:\/\/dmca\.copyright\.gov\/osp\/"/);
  assert.doesNotMatch(agent, /<address|tel:|street|telephone|phone/i);
});

test("published policy describes reviewed confirmed strikes, retained put-back and review targets", async () => {
  const html = await readFile(new URL("./index.html", import.meta.url), "utf8");
  assert.match(html, /Three active, confirmed infringements within 365 days result in account\s+termination after human review/);
  assert.match(html, /unreviewed notice alone is\s+not a confirmed infringement/);
  assert.match(html, /10–14 business days/);
  assert.match(html, /retain the affected content\s+in restricted storage/);
  assert.match(html, /without requiring another upload/);
  assert.match(html, /remove its audio and generated\s+charts from active service, keeping inaccessible copies/);
  assert.match(html, /while the removal is in effect/);
  assert.doesNotMatch(html, /We delete its stored audio and generated charts/);
  assert.match(html, /reviewed by our\s+designated agent within two business days/);
  assert.match(html, /excluding weekends and U\.S\. federal observed holidays/);
  assert.match(html, /reinstatement\s+also requires a separate human review/);
  assert.doesNotMatch(html, /begin review within four hours|including weekends|24\/7|staffed 24/i);
  assert.doesNotMatch(html, /turn off uploads for the account|Deleted audio is not recovered|must add the\s+file again/);
});
