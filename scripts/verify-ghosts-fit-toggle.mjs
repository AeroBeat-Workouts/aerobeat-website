// Public functional check only. Requires parent LIVE pins and C4's dedicated browser window.
// No browser launch, server, routes, auth, DOM mutation, renderer, or golden matcher.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const required = name => {
  assert.ok(process.env[name], `Required assigned handoff: ${name}`);
  return process.env[name];
};
const liveSha = required('GHOST_FIT_LIVE_HTML_SHA');
const machine = required('GHOST_FIT_BROWSER_MACHINE');
const claim = required('GHOST_FIT_BROWSER_CLAIM');
const window = required('GHOST_FIT_BROWSER_WINDOW');
const endpoint = required('GHOST_FIT_BROWSER_WS');
const pins = JSON.parse(await readFile(required('GHOST_FIT_PNG_PINS'), 'utf8'));
const require = createRequire(import.meta.url);
const { chromium } = require(required('AEROBEAT_PLAYWRIGHT_MODULE'));
const output = resolve(required('GHOST_FIT_QA_OUT'));
const base = 'https://www.aerobeat-workouts.com';
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
assert.match(liveSha, /^[a-f0-9]{64}$/);
for (const pose of ['flow', 'boxing']) {
  for (const state of ['ghost-only', 'with-reference']) {
    assert.match(pins[`${pose}-${state}.png`], /^[a-f0-9]{64}$/, 'Four filename-to-SHA pins required');
  }
}
await mkdir(output, { recursive: true });
const result = {
  build: liveSha, reference: 'source-packet-cf974807', evidenceLevel: 'installed',
  target: `${base}/review/ghosts-fit/`, machine, claim, window,
  started: new Date().toISOString(), status: 'fail', viewports: [],
  note: 'Functional/screenshot candidates only; no golden, new rendering, fit metric or 83% verification.',
};
let browser;
try {
  browser = await chromium.connect(endpoint, { timeout: 15000 });
  for (const [name, width, height] of [['desktop', 1280, 900], ['mobile', 390, 844]]) {
    const run = { name, width, height, status: 'fail', failures: [], checks: [], screenshots: [] };
    result.viewports.push(run);
    const context = await browser.newContext({
      viewport: { width, height }, deviceScaleFactor: 1,
      isMobile: name === 'mobile', hasTouch: name === 'mobile',
      locale: 'en-US', timezoneId: 'America/New_York',
    });
    try {
      const page = await context.newPage();
      page.setDefaultTimeout(20000);
      const imageBodies = new Map();
      page.on('pageerror', error => run.failures.push(`page: ${error.message}`));
      page.on('console', message => {
        if (message.type() === 'error') run.failures.push(`console: ${message.text()}`);
      });
      page.on('requestfailed', request => run.failures.push(`request: ${request.url()} ${request.failure()?.errorText}`));
      page.on('response', response => {
        if (response.status() >= 400) run.failures.push(`HTTP ${response.status()}: ${response.url()}`);
        if (new URL(response.url()).pathname.endsWith('.png')) {
          imageBodies.set(response.url(), response.body().then(sha256, error => ({ error: error.message })));
        }
      });
      await page.goto(`${base}/review/`, { waitUntil: 'networkidle' });
      assert.equal(await page.locator('a.card').count(), 19, 'Existing index keeps 19 cards');
      const link = page.getByRole('link', { name: 'Ghost body fit (83%)', exact: true });
      assert.equal(await link.getAttribute('href'), '/review/ghosts-fit/');
      const navigation = page.waitForNavigation({ waitUntil: 'networkidle' });
      await link.click();
      const html = await navigation;
      assert.equal(page.url(), result.target);
      assert.equal(html.status(), 200);
      run.htmlSha = sha256(await html.body());
      assert.equal(run.htmlSha, liveSha, 'Actual navigation response matches parent LIVE HTML SHA');
      const caption = await page.locator('main').innerText();
      assert.ok(caption.includes('Ghost only shows the white, untextured runtime fitting silhouette. With reference overlays concept B; this is not the final shader or particle output.'), 'Exact approved honest fitting caption');
      run.caption = caption;
      run.checks.push('Exact existing index card -> actual public page; LIVE HTML SHA and honest fitting caption');
      const sections = Object.fromEntries(['Flow', 'Boxing'].map(pose => [pose,
        page.locator('section').filter({ has: page.getByRole('heading', { name: pose, exact: true }) })]));
      const snapshot = async pose => {
        const image = sections[pose].locator('img');
        await image.evaluate(img => img.decode());
        return image.evaluate(img => {
          const rect = img.getBoundingClientRect();
          return { currentSrc: img.currentSrc, naturalWidth: img.naturalWidth, naturalHeight: img.naturalHeight,
            box: { x: rect.x + scrollX, y: rect.y + scrollY, width: rect.width, height: rect.height } };
        });
      };
      const verifyImage = async (pose, expectedState) => {
        const image = await snapshot(pose);
        assert.equal(image.naturalWidth, 1024);
        assert.equal(image.naturalHeight, 1024);
        const filename = `${pose.toLowerCase()}-${expectedState}.png`;
        assert.equal(image.currentSrc, `${result.target}${filename}`);
        assert.ok(imageBodies.has(image.currentSrc), 'Actual browser image response captured');
        image.sha256 = await imageBodies.get(image.currentSrc);
        assert.equal(image.sha256, pins[filename], `Approved source bytes: ${filename}`);
        return image;
      };
      // Check both default sources, whatever the published default state is.
      for (const pose of ['Flow', 'Boxing']) {
        assert.equal(await sections[pose].count(), 1);
        const image = await snapshot(pose);
        const state = image.currentSrc.endsWith('-ghost-only.png') ? 'ghost-only' : 'with-reference';
        await verifyImage(pose, state);
      }
      for (const pose of ['Flow', 'Boxing']) {
        const other = pose === 'Flow' ? 'Boxing' : 'Flow';
        for (const [label, state] of [['Ghost only', 'ghost-only'], ['With reference', 'with-reference']]) {
          const before = await snapshot(pose);
          const otherBefore = await snapshot(other);
          const button = sections[pose].getByRole('button', { name: label, exact: true });
          assert.equal(await button.evaluate(node => node.tagName), 'BUTTON');
          await button.click();
          await page.waitForFunction(({ pose, suffix }) => {
            const section = [...document.querySelectorAll('section')].find(s => s.querySelector('h2')?.textContent.trim() === pose);
            const img = section?.querySelector('img');
            return img?.complete && img.currentSrc.endsWith(suffix) && img.naturalWidth === 1024;
          }, { pose, suffix: `${pose.toLowerCase()}-${state}.png` });
          const after = await verifyImage(pose, state);
          assert.equal(await button.getAttribute('aria-pressed'), 'true');
          assert.equal(await sections[pose].locator('button[aria-pressed="true"]').count(), 1);
          assert.ok((await button.boundingBox()).height >= 44, 'Native target at least 44px high');
          assert.equal(after.box.width, after.box.height, 'Square image frame');
          assert.deepEqual(after.box, before.box, `${pose} framing stable`);
          assert.deepEqual(await snapshot(other), otherBefore, `${other} unchanged by ${pose}`);
          if (name === 'mobile') assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal phone overflow');
          run.checks.push({ pose, state, ...after, otherPoseUnchanged: true });
          if ((pose === 'Flow' && state === 'ghost-only') || (pose === 'Boxing' && state === 'with-reference')) {
            const filename = `${name}-${pose.toLowerCase()}-${state}.png`;
            await page.screenshot({ path: resolve(output, filename), fullPage: true });
            run.screenshots.push(filename);
          }
        }
      }
      await page.waitForLoadState('networkidle');
      assert.deepEqual(run.failures, [], 'No page, console, request or HTTP failures');
      run.status = 'pass';
      console.log(`PASS ${name} ${width}x${height}: both poses, both states, exact bytes, independent framing, caption, clean requests`);
    } catch (error) {
      run.error = error.stack;
      throw error;
    } finally {
      await context.close();
    }
  }
  result.status = 'pass';
} catch (error) {
  result.error = error.stack;
  process.exitCode = 1;
  console.error(error.message);
} finally {
  // A connected Playwright client closes only its connection; owned contexts are closed above.
  if (browser) await browser.close();
  result.finished = new Date().toISOString();
  await writeFile(resolve(output, 'results.json'), `${JSON.stringify(result, null, 2)}\n`);
}
