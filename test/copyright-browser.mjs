// Local-built UI regression against the real served page. REST fixtures are NOT
// public/installed API acceptance. Never put browser capability URLs in this file.
// DMCA_BROWSER_WS=<private endpoint> DMCA_BASE_URL=http://... node test/copyright-browser.mjs
// Optional: PLAYWRIGHT_CLIENT_PACKAGE=/absolute/package.json, DMCA_EVIDENCE_DIR=...
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const endpoint = process.env.DMCA_BROWSER_WS;
const base = process.env.DMCA_BASE_URL;
if (!endpoint || !base) throw new Error('Set DMCA_BROWSER_WS and DMCA_BASE_URL privately.');
const require = createRequire(process.env.PLAYWRIGHT_CLIENT_PACKAGE || resolve('package.json'));
const { chromium } = require('playwright');
const output = resolve(process.env.DMCA_EVIDENCE_DIR || 'evidence/public-dmca');
await mkdir(output, { recursive: true });
const results = [];
const errors = [];
const posts = [];
const requests = [];
const scripts = [];
let browser, context;
const api = 'https://api.aerobeat-workouts.com';
const synthetic = {
  name: 'Synthetic Copyright QA', email: 'copyright-qa@example.invalid',
  address: '123 Synthetic Test Street, Example City, ZZ 00000', phone: '+1 202 555 0147',
  work: 'Synthetic QA work; no real rights claim.',
  locations: 'Synthetic UI fixture only; no action requested.', signature: 'Synthetic Copyright QA',
};
async function check(name, fn) {
  await fn(); results.push({ name, status: 'pass' }); console.log(`PASS ${name}`);
}
async function shot(page, name, target) {
  if (target) await page.locator(target).scrollIntoViewIfNeeded();
  await page.screenshot({ path: resolve(output, `${name}.png`) });
}
try {
  browser = await chromium.connect(endpoint, { timeout: 15000 });
  context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: 'en-US', timezoneId: 'America/New_York' });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /script|module|CSP|content security|MIME|refused/i.test(message.text())) errors.push(message.text());
  });
  page.on('response', response => {
    if (/\/(form\.mjs|report-profile\.js|cognito\.js)(?:\?|$)/.test(response.url())) {
      scripts.push({ path: new URL(response.url()).pathname, status: response.status(), mime: response.headers()['content-type'] });
    }
  });
  let noticeStatus = 400;
  await context.route(`${api}/**`, async route => {
    const request = route.request();
    const url = new URL(request.url());
    requests.push({ path: url.pathname, method: request.method(), authorization: Boolean(request.headers().authorization) });
    assert.equal(request.headers().authorization, undefined, 'anonymous API must not carry Authorization');
    if (url.pathname === '/v1/dmca/playlists/qa-released') {
      return route.fulfill({ json: { id: 'qa-released', title: 'Synthetic released playlist', songs: [
        { provider: 'beatsaver', mapId: 'ABC12', title: 'Synthetic First Song', artist: 'QA Artist' },
        { provider: 'upload', mapId: 'qa-second', title: 'Synthetic Second Song', artist: 'QA Artist' },
      ] } });
    }
    if (url.pathname === '/v1/dmca/playlists/qa-private') return route.fulfill({ status: 404, json: { error: 'not found' } });
    if (url.pathname === '/v1/dmca/notices' && request.method() === 'POST') {
      posts.push({ payload: request.postDataJSON(), headers: { contentType: request.headers()['content-type'], authorization: Boolean(request.headers().authorization) } });
      return route.fulfill({ status: noticeStatus, json: noticeStatus === 201 ? { id: 'qa-fixture-received', status: 'received' } : { error: 'invalid notice' } });
    }
    errors.push(`Unexpected API request: ${request.method()} ${url.pathname}`);
    return route.fulfill({ status: 500, json: { error: 'unexpected fixture request' } });
  });
  await context.route('https://api.beatsaver.com/**', async route => {
    assert.equal(route.request().headers().authorization, undefined);
    assert.equal(new URL(route.request().url()).pathname, '/playlists/id/12345/0');
    return route.fulfill({ json: { playlist: { name: 'Synthetic BeatSaver playlist' }, maps: [{ map: { id: 'DEF34', metadata: { songName: 'Synthetic Catalog Song' } } }] } });
  });
  const form = page.locator('#copyright-form');
  const field = name => form.locator(`[name="${name}"]`);
  await check('anonymous real page loads modules with JavaScript MIME and no relevant errors', async () => {
    await page.goto(new URL('/help/copyright/', base).href);
    await form.waitFor({ state: 'visible' });
    await page.locator('script[src="./form.mjs"]').count().then(count => assert.equal(count, 1));
    // Wait for the real optional profile import rather than mocking identity.
    await page.waitForLoadState('networkidle');
    assert.equal(await field('email').inputValue(), '');
    assert.equal(await page.locator('#profile-status').innerText(), '');
    for (const path of ['/help/copyright/form.mjs', '/auth/report-profile.js', '/auth/cognito.js']) {
      const response = scripts.find(item => item.path === path);
      assert.ok(response, `module response ${path}`);
      assert.equal(response.status, 200);
      assert.match(response.mime, /javascript|ecmascript/);
    }
    assert.deepEqual(errors, []);
    await shot(page, '01-initial-form');
  });
  await check('native required controls prevent POST and labels support keyboard focus', async () => {
    for (const [name, value] of Object.entries(synthetic)) await field(name).fill(value);
    await field('goodFaith').check(); await field('accuracyAuthority').check();
    for (const [name, value] of Object.entries(synthetic)) {
      await field(name).fill(''); await page.locator('#submit-button').click();
      assert.equal(posts.length, 0);
      assert.equal(await field(name).evaluate(el => document.activeElement === el), true, `required focus ${name}`);
      assert.equal(await field(name).evaluate(el => el.labels.length > 0), true);
      await field(name).fill(value);
    }
    for (const name of ['goodFaith', 'accuracyAuthority']) {
      await field(name).uncheck(); await page.locator('#submit-button').click();
      assert.equal(posts.length, 0); await field(name).check();
    }
    await page.getByText('Full legal name', { exact: true }).click();
    assert.equal(await field('name').evaluate(el => document.activeElement === el), true);
    await page.keyboard.press('Tab');
    assert.equal(await field('email').evaluate(el => document.activeElement === el), true);
  });
  await check('canonical repeated query hints only and released locator checkboxes', async () => {
    const query = new URLSearchParams({ playlistId: 'qa-released', playlistSource: 'aerobeat', email: 'ignored@example.invalid', name: 'Ignored URL Name', token: 'not-a-real-token' });
    query.append('songKey', 'beatsaver:abc12'); query.append('songKey', 'manual:query');
    await page.goto(new URL(`/help/copyright/?${query}`, base).href);
    await page.getByText('Synthetic First Song (beatsaver:abc12)', { exact: true }).waitFor();
    assert.equal(await field('name').inputValue(), ''); assert.equal(await field('email').inputValue(), '');
    assert.equal(await field('songKey').inputValue(), 'beatsaver:abc12\nmanual:query');
    assert.equal(await field('selectedSong').count(), 2);
    assert.equal(await page.getByLabel('Synthetic First Song (beatsaver:abc12)', { exact: true }).isChecked(), true);
    await page.setViewportSize({ width: 1600, height: 1000 });
    await shot(page, '02-playlist-checkboxes', '#playlist-songs');
    await page.getByLabel('Synthetic First Song (beatsaver:abc12)', { exact: true }).uncheck();
    assert.equal(await field('songKey').inputValue(), 'manual:query');
    await page.getByLabel('Synthetic Second Song (upload:qa-second)', { exact: true }).check();
    await field('songKey').fill('manual:query\nupload:qa-second\nmanual:query');
  });
  await check('synthetic legal fields produce bounded IDs-only anonymous JSON', async () => {
    for (const [name, value] of Object.entries(synthetic)) await field(name).fill(value);
    await field('goodFaith').check(); await field('accuracyAuthority').check();
    await page.locator('#submit-button').click();
    await page.getByText(/The server could not accept this notice/).waitFor();
    assert.equal(posts.length, 1);
    const { payload, headers } = posts[0];
    assert.deepEqual(payload.claimant, Object.fromEntries(['name', 'email', 'address', 'phone'].map(key => [key, synthetic[key]])));
    assert.equal(payload.work, synthetic.work); assert.equal(payload.signature, synthetic.signature);
    assert.deepEqual(payload.statements, { goodFaith: true, accuracyAuthority: true });
    assert.deepEqual(payload.context, { playlistId: 'qa-released', playlistSource: 'aerobeat', songKeys: ['manual:query', 'upload:qa-second'] });
    assert.match(payload.locations, /Synthetic Second Song \(upload:qa-second\)/);
    assert.match(payload.locations, /Song ID: manual:query/);
    assert.doesNotMatch(payload.locations, /Synthetic First Song|beatsaver:abc12/);
    assert.ok(Buffer.byteLength(JSON.stringify(payload)) <= 65536);
    assert.equal(headers.contentType, 'application/json'); assert.equal(headers.authorization, false);
  });
  await check('HTTP 400 is visible, focuses error, retains entries and enables retry', async () => {
    assert.equal(await page.locator('#form-error').evaluate(el => document.activeElement === el), true);
    assert.match(await page.locator('#form-error').innerText(), /entries are still here/);
    for (const [name, value] of Object.entries(synthetic)) assert.equal(await field(name).inputValue(), value);
    assert.equal(await page.locator('#submit-button').isEnabled(), true);
    await shot(page, '03-http400-retained', '#form-error');
  });
  await check('201 receipt is pending review without claimant echo or automatic action', async () => {
    noticeStatus = 201; await page.locator('#submit-button').click();
    await page.getByText(/Notice received. Reference: qa-fixture-received/).waitFor();
    const receipt = await page.locator('#form-status').innerText();
    assert.match(receipt, /Pending review: no automatic takedown/);
    for (const value of Object.values(synthetic)) assert.equal(receipt.includes(value), false);
    assert.equal(await page.locator('#form-status').evaluate(el => document.activeElement === el), true);
    assert.equal(await page.locator('#submit-button').isDisabled(), true);
    assert.equal(posts.length, 2); assert.deepEqual(posts[1].payload, posts[0].payload);
    assert.ok(requests.every(request => request.path.startsWith('/v1/dmca/playlists/') || request.path === '/v1/dmca/notices'));
    await shot(page, '04-received-pending-review', '#form-status');
  });
  await check('BeatSaver numeric namespace renders existing catalog response', async () => {
    await page.goto(new URL('/help/copyright/?playlistSource=beatsaver&playlistId=12345&songKey=beatsaver:def34', base).href);
    const song = page.getByLabel('Synthetic Catalog Song (beatsaver:def34)', { exact: true });
    await song.waitFor(); assert.equal(await song.isChecked(), true);
    assert.equal(await field('playlistSource').inputValue(), 'beatsaver');
  });
  await check('unavailable private locator keeps manual anonymous submission usable', async () => {
    await page.goto(new URL('/help/copyright/?playlistId=qa-private', base).href);
    await page.getByText(/This playlist is unavailable to this session/).waitFor();
    for (const [name, value] of Object.entries(synthetic)) await field(name).fill(value);
    await field('songKey').fill('manual:private-song');
    await field('goodFaith').check(); await field('accuracyAuthority').check();
    await page.locator('#submit-button').click();
    await page.getByText(/Notice received. Reference: qa-fixture-received/).waitFor();
    assert.equal(posts.length, 3);
    assert.deepEqual(posts[2].payload.context, { playlistId: 'qa-private', playlistSource: 'aerobeat', songKeys: ['manual:private-song'] });
    assert.match(posts[2].payload.locations, /Song ID: manual:private-song/);
  });
  await check('no script/CSP errors or unexpected authenticated/action requests', async () => {
    assert.deepEqual(errors, []); assert.ok(requests.every(request => !request.authorization));
  });
} catch (error) {
  // Avoid serializing connection errors containing a private WebSocket endpoint.
  const message = String(error?.message || error).replaceAll(endpoint, '[private browser endpoint]').replace(/wss?:\/\/[^\s)]+/g, '[private browser endpoint]');
  results.push({ name: 'browser regression', status: 'fail', message });
  console.error(message); process.exitCode = 1;
} finally {
  if (context) await context.close();
  if (browser) await browser.close(); // Disconnects this Playwright client; launcher remains parent-owned.
  await writeFile(resolve(output, 'browser-results.json'), JSON.stringify({
    evidenceLevel: 'local-built', restFixtures: true, installedAcceptance: false,
    build: process.env.DMCA_BUILD || 'unspecified', capturedAt: new Date().toISOString(),
    page: new URL('/help/copyright/', base).href, viewports: ['1280x900', '1600x1000'],
    results, passed: results.filter(result => result.status === 'pass').length,
    failed: results.filter(result => result.status === 'fail').length,
    moduleResponses: scripts, relevantErrors: errors, apiRequests: requests,
  }, null, 2) + '\n');
}
