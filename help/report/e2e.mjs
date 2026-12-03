// Genuine public page -> installed API -> owned admin review. No mocked responses.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
const require = createRequire(import.meta.url);
if (!process.env.AEROBEAT_E2E_BROWSER_WS || !process.env.AEROBEAT_PLAYWRIGHT_MODULE) throw new Error('Explicit owned browser WS and existing Playwright module required; no local-browser fallback.');
const { chromium } = require(process.env.AEROBEAT_PLAYWRIGHT_MODULE);
const base = process.env.AEROBEAT_REPORT_BASE || 'https://www.aerobeat-workouts.com';
const out = process.env.AEROBEAT_REPORT_OUT || '.tmp/report-public';
const apiBase = 'https://api.aerobeat-workouts.com';
await mkdir(out, { recursive: true });
const aws = (...args) => {
  try { return JSON.parse(execFileSync('aws', [...args, '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, AWS_PROFILE: 'aerobeat', AWS_REGION: 'us-east-1', AWS_PAGER: '' } }) || '{}'); }
  catch { throw new Error(`Owned fixture AWS operation failed: ${args.slice(0, 2).join(' ')} (details withheld)`); }
};
const pool = 'us-east-1_5vfqfRKzQ';
const email = `e2e-report-${Date.now()}-${randomBytes(3).toString('hex')}@aerobeat-workouts.com`;
let created = false, browser, athlete, ownedReport;
let checks = 0, apiRequests = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; console.log(`PASS ${message}`); };
const key = (athleteId) => JSON.stringify({ athleteId: { S: athleteId } });
const socialKey = (pk, sk) => JSON.stringify({ pk: { S: pk }, sk: { S: sk } });
async function api(path, token, method = 'GET', body) {
  apiRequests++;
  const response = await fetch(`${apiBase}${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body ? { 'content-type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json();
  assert.equal(response.status, 200, `${method} ${path} returned HTTP ${response.status}`);
  return result;
}
try {
  const clientId = JSON.parse(aws('secretsmanager', 'get-secret-value', '--secret-id', 'aerobeat-dev-accounts').SecretString).clientId;
  aws('cognito-idp', 'admin-create-user', '--user-pool-id', pool, '--username', email, '--message-action', 'SUPPRESS', '--user-attributes', JSON.stringify([{ Name: 'email', Value: email }, { Name: 'email_verified', Value: 'true' }, { Name: 'name', Value: 'Report QA' }]));
  created = true;
  const password = `Report-${randomBytes(16).toString('hex')}9a`;
  aws('cognito-idp', 'admin-set-user-password', '--user-pool-id', pool, '--username', email, '--password', password, '--permanent');
  const tokens = aws('cognito-idp', 'initiate-auth', '--client-id', clientId, '--auth-flow', 'USER_PASSWORD_AUTH', '--auth-parameters', `USERNAME=${email},PASSWORD=${password}`).AuthenticationResult;
  const claims = JSON.parse(Buffer.from(tokens.IdToken.split('.')[1], 'base64url'));
  const session = { idToken: tokens.IdToken, refreshToken: tokens.RefreshToken, expiresAt: claims.exp * 1000 };
  const me = await api('/v1/me', tokens.IdToken);
  check(me.email === email && typeof me.athleteId === 'string', 'genuine owned token resolves to its own canonical athlete');
  athlete = aws('dynamodb', 'get-item', '--table-name', 'aerobeat-athletes', '--key', key(me.athleteId), '--consistent-read').Item;
  check(athlete?.email?.S === email && athlete.kind.S === 'athlete', 'admin fixture ownership checked before modifying its own standing');
  aws('dynamodb', 'update-item', '--table-name', 'aerobeat-athletes', '--key', key(me.athleteId), '--update-expression', 'SET tier = :t', '--condition-expression', 'email = :e AND kind = :k', '--expression-attribute-values', JSON.stringify({ ':t': { S: 'admin' }, ':e': { S: email }, ':k': { S: 'athlete' } }));
  check((await api('/v1/me', tokens.IdToken)).tier === 'admin', 'actual canonical admin tier is honored by the installed API');
  browser = await chromium.connect(process.env.AEROBEAT_E2E_BROWSER_WS);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let posts = 0;
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/v1/reports')) posts++; });
  await page.goto(`${base}/help/report/?category=broken&playlistSource=beatsaver&playlistId=12345&songKey=bs%3Aqa-one&songKey=bs%3Aqa-two`);
  await page.locator('#report-form').waitFor({ state: 'visible' });
  check(await page.locator('#category').inputValue() === 'broken', 'category from actual public link');
  check(await page.locator('#playlist-source').inputValue() === 'beatsaver' && await page.locator('#playlist-id').inputValue() === '12345', 'BeatSaver namespace retained without API playlist lookup');
  check(await page.locator('#song-keys').inputValue() === 'bs:qa-one\nbs:qa-two', 'repeated canonical song IDs displayed');
  check(await page.locator('#contact-name').inputValue() === '' && await page.locator('#contact-email').inputValue() === '', 'anonymous contact remains optional/blank');
  await page.screenshot({ path: `${out}/anonymous-context.png`, fullPage: true });
  await page.locator('#submit-button').click();
  check(await page.locator('#details').evaluate(e => e.validity.valueMissing) && posts === 0, 'native required validation sends nothing');
  await page.locator('#details').fill('   ');
  await page.locator('#submit-button').click();
  await page.locator('#form-error').filter({ hasText: 'Please describe' }).waitFor();
  check(posts === 0, 'whitespace-only details visibly rejected without request');
  await page.screenshot({ path: `${out}/validation.png`, fullPage: true });
  const details = 'Synthetic da54-8wk installed public page check: no real action requested; owned record will be removed.';
  await page.locator('#details').fill(details);
  const received = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/v1/reports'));
  await page.locator('#submit-button').click();
  const response = await received;
  const receipt = await response.json();
  if (typeof receipt.id === 'string') ownedReport = receipt.id;
  check(response.status() === 201 && receipt.reported === true && !!ownedReport, 'one genuine public anonymous submission receives its installed API receipt');
  const request = response.request(), body = request.postDataJSON();
  check(body.category === 'broken' && body.context.playlistSource === 'beatsaver' && body.context.songKeys.length === 2 && !body.contact, 'actual request preserves bounded context and omits empty contact');
  check(!request.headers().authorization && !('token' in body), 'anonymous request has no bearer/body credentials');
  await page.locator('#form-status').filter({ hasText: /received|submitted|thank/i }).waitFor();
  check(posts === 1 && await page.locator('#form-error').textContent() === '', 'real success is visible and no duplicate submission was sent');
  check(!new URL(page.url()).searchParams.has('email') && !new URL(page.url()).searchParams.has('token'), 'contact and credentials never added to URL');
  await page.screenshot({ path: `${out}/submitted-receipt.png`, fullPage: true });
  const findOwned = async () => (await api('/v1/admin/reports', tokens.IdToken)).reports.find(r => r.id === ownedReport);
  const stored = await findOwned();
  check(stored?.details === details && stored.reporter === null && stored.context.playlistSource === 'beatsaver' && stored.context.songKeys.length === 2, 'actual admin list reads the same anonymous browser report and context');
  const closed = await api(`/v1/admin/reports/${encodeURIComponent(ownedReport)}`, tokens.IdToken, 'POST', { status: 'dismissed', reason: 'Owned synthetic public proof only; no action requested.' });
  check(closed.status === 'dismissed' && closed.finalDecision.actor === me.athleteId, 'actual authenticated admin closes this exact report with its server-derived actor');
  check((await findOwned()).status === 'dismissed', 'admin close is durably readable from the installed API');
  for (const category of ['offensive', 'other']) { await page.goto(`${base}/help/report/?category=${category}`); check(await page.locator('#category').inputValue() === category, `${category} category uses the same actual public form`); }
  check(errors.length === 0, 'no page errors in the actual public anonymous journey');
  await context.close();
  const signed = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await signed.addInitScript(s => localStorage.setItem('aerobeat.auth.cognito', JSON.stringify(s)), session);
  const signedPage = await signed.newPage();
  await signedPage.goto(`${base}/help/report/?category=offensive`);
  await signedPage.waitForFunction(() => document.querySelector('#contact-email').value !== '');
  check(await signedPage.locator('#contact-email').inputValue() === email, 'genuine owned Cognito session supplies its exact editable email');
  check(await signedPage.locator('#contact-name').inputValue() === (claims.name || ''), 'name uses only the actually issued claim, never an invented name');
  await signedPage.locator('#contact-name').fill('Manual correction');
  check(await signedPage.locator('#contact-name').inputValue() === 'Manual correction', 'prefilled contact remains editable');
  await signedPage.screenshot({ path: `${out}/owned-profile-prefill.png`, fullPage: true });
  await signed.close();
  const delayed = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await delayed.addInitScript(s => localStorage.setItem('aerobeat.auth.cognito', JSON.stringify(s)), session);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  await delayed.route('**/auth/report-profile.js', async route => { await gate; await route.continue(); });
  const editPage = await delayed.newPage();
  await editPage.goto(`${base}/help/report/`, { waitUntil: 'domcontentloaded' });
  await editPage.locator('#contact-name').fill('Manual correction');
  await editPage.locator('#contact-email').fill('temporary-qa@example.invalid');
  await editPage.locator('#contact-email').fill('');
  release();
  await editPage.waitForResponse(r => r.url().endsWith('/auth/report-profile.js'));
  await editPage.waitForLoadState('networkidle');
  check(await editPage.locator('#contact-name').inputValue() === 'Manual correction' && await editPage.locator('#contact-email').inputValue() === '', 'late genuine profile preserves manual name and a cleared email');
  await delayed.close();
  await writeFile(`${out}/result.json`, JSON.stringify({ status: 'pass', checks, apiRequests, browserPosts: posts, base, website: 'ecb39af752a5f16824a43829ce148bb8faf64e8e', service: 'f088ab941e7b7bab53c8ac63f6d62bae71f035bd', vendor: 'be2fc958117616db31f269008e4e7ff90648c74d', template: 58 }, null, 2));
  console.log(`INSTALLED PUBLIC PAGE PASS ${checks}/${checks}; browserPosts=${posts}; direct API requests=${apiRequests}`);
} finally {
  if (browser) await browser.close();
  if (ownedReport) for (const [pk, sk] of [[`report#${ownedReport}`, 'report'], [`moderation-report#${ownedReport}`, 'key']]) {
    aws('dynamodb', 'delete-item', '--table-name', 'aerobeat-social', '--key', socialKey(pk, sk));
    assert.ok(!aws('dynamodb', 'get-item', '--table-name', 'aerobeat-social', '--key', socialKey(pk, sk), '--consistent-read').Item, 'owned report row cleanup verified');
  }
  if (athlete) {
    const ids = [athlete.athleteId.S, `email#${email.toLowerCase()}`, ...athlete.identities.L.map(i => `ident#${i.S}`)];
    for (const id of ids) { aws('dynamodb', 'delete-item', '--table-name', 'aerobeat-athletes', '--key', key(id)); assert.ok(!aws('dynamodb', 'get-item', '--table-name', 'aerobeat-athletes', '--key', key(id), '--consistent-read').Item, 'owned athlete row cleanup verified'); }
  }
  if (created) { aws('cognito-idp', 'admin-delete-user', '--user-pool-id', pool, '--username', email); const remaining = aws('cognito-idp', 'list-users', '--user-pool-id', pool, '--filter', `email = "${email}"`); assert.equal(remaining.Users.length, 0, 'owned Cognito cleanup verified'); }
  console.log('Owned report, final-decision claim, athlete/identity/email and suppressed Cognito fixture cleanup verified. No global flags or dispatch changed.');
}
