// Actual served page/owned Cognito prefill check. No mocked API responses.
// Backend-success/admin-review acceptance remains pending release lane-clear.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
const require = createRequire(import.meta.url);
if (!process.env.AEROBEAT_E2E_BROWSER_WS || !process.env.AEROBEAT_PLAYWRIGHT_MODULE) {
  throw new Error('Explicit owned browser WS and existing Playwright module required; no local-browser fallback.');
}
const { chromium } = require(process.env.AEROBEAT_PLAYWRIGHT_MODULE);
const base = process.env.AEROBEAT_REPORT_BASE || 'http://localhost:5173';
const out = process.env.AEROBEAT_REPORT_OUT || '.tmp/report-local';
await mkdir(out, { recursive: true });
const aws = (...args) => {
  try { return JSON.parse(execFileSync('aws', [...args, '--output', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, AWS_PROFILE: 'aerobeat', AWS_REGION: 'us-east-1', AWS_PAGER: '' } }) || '{}'); }
  catch { throw new Error(`Owned fixture AWS operation failed: ${args.slice(0, 2).join(' ')} (details withheld)`); }
};
const pool = 'us-east-1_5vfqfRKzQ';
const email = `e2e-report-${Date.now()}-${randomBytes(3).toString('hex')}@aerobeat-workouts.com`;
let created = false, browser;
let checks = 0;
const check = (condition, message) => { assert.ok(condition, message); checks++; console.log(`PASS ${message}`); };
try {
  const clientId = JSON.parse(aws('secretsmanager', 'get-secret-value', '--secret-id', 'aerobeat-dev-accounts').SecretString).clientId;
  aws('cognito-idp', 'admin-create-user', '--user-pool-id', pool, '--username', email, '--message-action', 'SUPPRESS', '--user-attributes', JSON.stringify([
    { Name: 'email', Value: email }, { Name: 'email_verified', Value: 'true' }, { Name: 'name', Value: 'Report QA' },
  ]));
  created = true;
  const password = `Report-${randomBytes(16).toString('hex')}9a`;
  aws('cognito-idp', 'admin-set-user-password', '--user-pool-id', pool, '--username', email, '--password', password, '--permanent');
  const tokens = aws('cognito-idp', 'initiate-auth', '--client-id', clientId, '--auth-flow', 'USER_PASSWORD_AUTH', '--auth-parameters', `USERNAME=${email},PASSWORD=${password}`).AuthenticationResult;
  const claims = JSON.parse(Buffer.from(tokens.IdToken.split('.')[1], 'base64url'));
  const session = { idToken: tokens.IdToken, refreshToken: tokens.RefreshToken, expiresAt: claims.exp * 1000 };
  browser = await chromium.connect(process.env.AEROBEAT_E2E_BROWSER_WS);
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  let posts = 0;
  page.on('request', r => { if (r.method() === 'POST' && r.url().endsWith('/v1/reports')) posts++; });
  await page.goto(`${base}/help/report/?category=broken&playlistSource=beatsaver&playlistId=12345&songKey=bs%3Aqa-one&songKey=bs%3Aqa-two`);
  await page.locator('#report-form').waitFor({ state: 'visible' });
  check(await page.locator('#category').inputValue() === 'broken', 'category from actual link');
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
  const details = 'Synthetic da54-8wk local page check: no action requested. Existing backend is held.';
  await page.locator('#details').fill(details);
  const received = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith('/v1/reports'));
  await page.locator('#submit-button').click();
  const response = await received;
  check(response.status() === 401, 'real held API rejects anonymous request (not submission acceptance)');
  const request = response.request();
  const body = request.postDataJSON();
  check(body.category === 'broken' && body.context.playlistSource === 'beatsaver' && body.context.songKeys.length === 2 && !body.contact, 'actual request has bounded context and no empty contact');
  check(!request.headers().authorization && !('token' in body), 'anonymous request has no bearer/body credentials');
  await page.locator('#form-error').filter({ hasText: 'HTTP 401' }).waitFor();
  check(await page.locator('#details').inputValue() === details && await page.locator('#submit-button').isEnabled(), 'real server error retains edits and releases pending control');
  check(!new URL(page.url()).searchParams.has('email') && !new URL(page.url()).searchParams.has('token'), 'contact and credentials never added to URL');
  await page.screenshot({ path: `${out}/held-api-error.png`, fullPage: true });
  for (const category of ['offensive', 'other']) {
    await page.goto(`${base}/help/report/?category=${category}`);
    check(await page.locator('#category').inputValue() === category, `${category} category uses same accessible form`);
  }
  check(errors.length === 0, 'no page errors in actual anonymous page');
  await context.close();

  const signed = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await signed.addInitScript(s => localStorage.setItem('aerobeat.auth.cognito', JSON.stringify(s)), session);
  const signedPage = await signed.newPage();
  await signedPage.goto(`${base}/help/report/?category=offensive`);
  await signedPage.waitForFunction(() => document.querySelector('#contact-email').value !== '');
  check(await signedPage.locator('#contact-email').inputValue() === email, 'genuine owned Cognito session supplies its exact editable email');
  check(await signedPage.locator('#contact-name').inputValue() === (claims.name || ''), 'name uses only available issued profile claim, never an invented name');
  await signedPage.locator('#contact-name').fill('Manual correction');
  check(await signedPage.locator('#contact-name').inputValue() === 'Manual correction', 'prefilled contact stays editable');
  await signedPage.screenshot({ path: `${out}/owned-profile-prefill.png`, fullPage: true });
  await signed.close();

  const delayed = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  await delayed.addInitScript(s => localStorage.setItem('aerobeat.auth.cognito', JSON.stringify(s)), session);
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  // Delay the real helper asset only; route continues with its actual served bytes.
  await delayed.route('**/auth/report-profile.js', async route => { await gate; await route.continue(); });
  const editPage = await delayed.newPage();
  await editPage.goto(`${base}/help/report/`, { waitUntil: 'domcontentloaded' });
  await editPage.locator('#contact-name').fill('Manual correction');
  await editPage.locator('#contact-email').fill('temporary-qa@example.invalid');
  await editPage.locator('#contact-email').fill('');
  release();
  await editPage.waitForResponse(r => r.url().endsWith('/auth/report-profile.js'));
  await editPage.waitForLoadState('networkidle');
  check(await editPage.locator('#contact-name').inputValue() === 'Manual correction' && await editPage.locator('#contact-email').inputValue() === '', 'late genuine profile preserves manual name and cleared known email');
  await delayed.close();
  console.log(`LOCAL PAGE PASS ${checks}/${checks}; anonymous public success/admin review still PENDING backend release-clear`);
} finally {
  if (browser) await browser.close();
  if (created) { aws('cognito-idp', 'admin-delete-user', '--user-pool-id', pool, '--username', email); console.log('Owned Cognito fixture deleted; no /v1/me or athlete creation used.'); }
}
