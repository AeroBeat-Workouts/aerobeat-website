// One real, clearly synthetic public submission. No routes, identity, or DOM injection.
// Run manually only after publication clearance, installed pins, and operator cleanup readiness.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const require = createRequire(process.env.PLAYWRIGHT_CLIENT_PACKAGE || resolve('package.json'));
const { chromium } = require('playwright');
const endpoint = process.env.DMCA_BROWSER_WS;
assert.ok(endpoint, 'Supply the private parent-owned browser endpoint through the environment.');
const base = 'https://www.aerobeat-workouts.com';
const api = 'https://api.aerobeat-workouts.com';
const playlistId = process.env.DMCA_RELEASED_PLAYLIST_ID;
assert.ok(playlistId, 'Supply one known already-released playlist ID for the live locator check.');
const output = resolve(process.env.DMCA_EVIDENCE_DIR || 'evidence/public-dmca/installed');
await mkdir(output, { recursive: true });
const tag = `SYNTHETIC-DMCA-QA-${new Date().toISOString().replace(/[:.]/g, '-')}`;
const fields = {
  name: 'Synthetic AeroBeat QA - not a real claimant',
  email: 'copyright-qa@example.invalid',
  address: '123 Synthetic Test Street, Example City, ZZ 00000 (fictional test address)',
  phone: '+1 202 555 0147',
  work: `${tag}. Synthetic workflow validation only, NOT an actual copyright claim. No real work or rights dispute is alleged. Operator must close this test without removal or other action.`,
  locations: `${tag}. Synthetic test material at https://example.invalid/aerobeat-dmca-qa . No real song, playlist or person is accused; no takedown is requested.`,
  signature: 'Synthetic AeroBeat QA - authorized workflow validation only',
};
const result = { evidenceLevel: 'installed', restFixtures: false, tag, website: base,
  build: process.env.DMCA_BUILD || 'unspecified', fields, posts: 0, modules: [], errors: [], checks: [], receipt: null };
let browser, context;
try {
  browser = await chromium.connect(endpoint, { timeout: 15000 });
  context = await browser.newContext({ viewport: { width: 1600, height: 1000 }, locale: 'en-US', timezoneId: 'America/New_York' });
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror', error => result.errors.push(error.message));
  page.on('response', response => {
    if (/\/(form\.mjs|report-profile\.js|cognito\.js)$/.test(new URL(response.url()).pathname))
      result.modules.push({ path: new URL(response.url()).pathname, status: response.status(), mime: response.headers()['content-type'] });
  });
  page.on('request', request => {
    if (request.url() === `${api}/v1/dmca/notices` && request.method() === 'POST') {
      result.posts++;
      result.authorizationPresent = Boolean(request.headers().authorization);
      result.submitted = request.postDataJSON();
    }
  });
  await page.goto(`${base}/help/copyright/`);
  const form = page.locator('#copyright-form');
  await form.waitFor({ state: 'visible' });
  await page.waitForLoadState('networkidle');
  for (const path of ['/help/copyright/form.mjs', '/auth/report-profile.js', '/auth/cognito.js']) {
    const module = result.modules.find(item => item.path === path);
    assert.ok(module, `module loaded: ${path}`);
    assert.equal(module.status, 200); assert.match(module.mime, /javascript|ecmascript/);
  }
  assert.equal(await form.locator('[name="email"]').inputValue(), '');
  result.checks.push('Actual public page and JavaScript modules load in a fresh anonymous context.');
  await page.screenshot({ path: resolve(output, 'public-form.png') });
  const locatorUrl = `${api}/v1/dmca/playlists/${encodeURIComponent(playlistId)}`;
  const locatorResponsePromise = page.waitForResponse(response => response.url() === locatorUrl, { timeout: 30000 });
  const query = new URLSearchParams({ playlistId, playlistSource: 'aerobeat' });
  await page.goto(`${base}/help/copyright/?${query}`);
  const locatorResponse = await locatorResponsePromise;
  assert.equal(locatorResponse.status(), 200);
  assert.equal(Boolean(locatorResponse.request().headers().authorization), false);
  const located = await locatorResponse.json();
  assert.deepEqual(Object.keys(located).sort(), ['id', 'songs', 'title']);
  assert.equal(located.id, playlistId); assert.ok(located.songs.length > 0);
  for (const song of located.songs) assert.deepEqual(Object.keys(song).sort(), ['artist', 'mapId', 'provider', 'title']);
  await form.locator('[name="selectedSong"]').first().waitFor({ state: 'visible' });
  assert.equal(await form.locator('[name="selectedSong"]').count(), located.songs.length);
  await page.locator('#playlist-songs').scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(output, 'public-locator.png') });
  result.locator = { id: playlistId, status: 200, songs: located.songs.length, metadataOnly: true, authorizationPresent: false };
  result.checks.push('The deployed anonymous released-only locator returns metadata only and renders real song checkboxes.');
  // Do not attach the real playlist to the synthetic claim. Start a clean form.
  await page.goto(`${base}/help/copyright/`);
  await form.waitFor({ state: 'visible' });
  for (const [name, value] of Object.entries(fields)) await form.locator(`[name="${name}"]`).fill(value);
  await form.locator('[name="goodFaith"]').check();
  await form.locator('[name="accuracyAuthority"]').check();
  const responsePromise = page.waitForResponse(response => response.url() === `${api}/v1/dmca/notices` && response.request().method() === 'POST', { timeout: 45000 });
  await page.locator('#submit-button').click();
  const response = await responsePromise;
  result.httpStatus = response.status();
  result.receipt = await response.json();
  // Save the receipt immediately: never blindly repeat a possibly accepted POST.
  await writeFile(resolve(output, 'public-browser-results.json'), JSON.stringify(result, null, 2) + '\n');
  assert.equal(response.status(), 201);
  assert.deepEqual(Object.keys(result.receipt).sort(), ['id', 'status']);
  assert.equal(typeof result.receipt.id, 'string'); assert.equal(result.receipt.status, 'received');
  await page.locator('#form-status').filter({ hasText: result.receipt.id }).waitFor();
  result.receiptText = await page.locator('#form-status').innerText();
  assert.match(result.receiptText, /Pending review: no automatic takedown/);
  assert.equal(result.posts, 1); assert.equal(result.authorizationPresent, false);
  assert.deepEqual(result.submitted.claimant, Object.fromEntries(['name', 'email', 'address', 'phone'].map(key => [key, fields[key]])));
  assert.equal(result.submitted.work, fields.work); assert.equal(result.submitted.locations, fields.locations);
  assert.equal(result.submitted.signature, fields.signature);
  assert.deepEqual(result.submitted.statements, { goodFaith: true, accuracyAuthority: true });
  assert.equal(result.submitted.context, undefined);
  assert.equal(new URL(page.url()).search, '');
  assert.equal(await page.locator('#submit-button').isDisabled(), true);
  assert.deepEqual(result.errors, []);
  await page.locator('#form-status').scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(output, 'public-received.png') });
  result.checks.push('One unmocked anonymous POST returned201 with only server ID/received status; UI shows pending review and disables repeat submission.');
  result.status = 'pass';
  console.log(`Public receipt ${result.receipt.id}: received; operator review/closure still required.`);
} catch (error) {
  result.status = 'fail';
  result.error = String(error?.message || error).replace(/wss?:\/\/[^\s)]+/g, '[private browser endpoint]');
  console.error(result.error); process.exitCode = 1;
} finally {
  if (context) await context.close();
  if (browser) await browser.close();
  result.finishedAt = new Date().toISOString();
  await writeFile(resolve(output, 'public-browser-results.json'), JSON.stringify(result, null, 2) + '\n');
}
