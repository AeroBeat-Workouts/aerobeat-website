import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// Load this browser ES module without requiring a package.json or Node flags.
const source = await readFile(new URL('./report.js', import.meta.url), 'utf8');
const { buildReport, readReportContext, prefillContact, sendReport, mountReportForm, REPORT_ENDPOINT } = await import(`data:text/javascript;base64,${Buffer.from(source).toString('base64')}`);

test('URL input allows only category and ordinary context; unknown category defaults to other', () => {
  assert.deepEqual(readReportContext('?category=broken&playlistId=p&songKey=a&songKey=b&email=private&token=secret'), { category: 'broken', playlistSource: '', playlistId: 'p', songKeys: 'a\nb' });
  for (const category of ['copyright', '', 'OFFENSIVE']) assert.equal(readReportContext(`?category=${category}`).category, 'other');
  assert.equal(readReportContext('?category=offensive').category, 'offensive');
});

test('playlist namespace is allowlisted and canonical IDs are not replaced by aliases', () => {
  for (const playlistSource of ['aerobeat', 'beatsaver']) {
    const context = readReportContext(`?playlistSource=${playlistSource}&playlistId=123&songKey=s&playlist=wrong&song=wrong`);
    assert.equal(context.playlistSource, playlistSource);
    assert.deepEqual(buildReport({ ...context, details: 'd' }).context, { playlistSource, playlistId: '123', songKeys: ['s'] });
  }
  for (const playlistSource of ['', 'unknown', 'BeatSaver']) {
    assert.equal(readReportContext(`?playlistSource=${playlistSource}`).playlistSource, '');
    assert.equal(buildReport({ details: 'd', playlistSource }).context, undefined);
  }
  assert.deepEqual(readReportContext('?playlist=alias&song=alias'), { category: 'other', playlistSource: '', playlistId: '', songKeys: '' });
});

test('minimal body omits empty optional fields, arbitrary data and tokens', () => {
  assert.deepEqual(buildReport({ details: ' Problem ', name: ' ', email: '', playlistId: ' ', songKeys: '\n', token: 'secret', athlete: 'ignored' }), { category: 'other', details: 'Problem' });
  assert.deepEqual(buildReport({ category: 'offensive', details: 'Problem', name: ' A ', email: 'a@example.com', playlistId: 'p', songKeys: 'a\r\nb\n' }), {
    category: 'offensive', details: 'Problem', context: { playlistId: 'p', songKeys: ['a', 'b'] }, contact: { name: 'A', email: 'a@example.com' },
  });
});

test('details required; all specified character/count limits enforced at boundaries', () => {
  for (const details of ['', ' \n ']) assert.throws(() => buildReport({ details }), /describe/);
  const valid = { details: 'd'.repeat(4000), name: 'n'.repeat(100), email: `${'e'.repeat(250)}@a.b`, playlistId: 'p'.repeat(256), songKeys: Array(20).fill('s'.repeat(256)).join('\n') };
  assert.equal(buildReport(valid).context.songKeys.length, 20);
  for (const key of ['details', 'name', 'email', 'playlistId']) assert.throws(() => buildReport({ ...valid, [key]: valid[key] + 'x' }), /characters or fewer/);
  assert.throws(() => buildReport({ details: 'd', songKeys: 's'.repeat(257) }), /256/);
  assert.throws(() => buildReport({ details: 'd', songKeys: Array(21).fill('s').join('\n') }), /20/);
  assert.throws(() => buildReport({ details: 'd', email: 'not-an-email' }), /valid email/);
});

test('profile suggestions never overwrite edited, cleared or autofilled contact', () => {
  const fields = { name: { value: '' }, email: { value: '' } };
  prefillContact(fields, new Set(['name']), { name: 'Suggested', email: 'a@example.com' });
  assert.equal(fields.name.value, '');
  assert.equal(fields.email.value, 'a@example.com');
  fields.name.value = 'Autofilled';
  prefillContact(fields, new Set(), { name: 'Suggested', email: 'b@example.com' });
  assert.equal(fields.name.value, 'Autofilled');
  assert.equal(fields.email.value, 'a@example.com');
  prefillContact(fields, new Set(), null);
});

test('real request contract uses fixed API, optional bearer header, never body credentials', async () => {
  const body = buildReport({ details: 'd' });
  for (const token of [undefined, 'example-token']) {
    await sendReport(body, token, async (url, options) => {
      assert.equal(url, REPORT_ENDPOINT);
      assert.equal(url, 'https://api.aerobeat-workouts.com/v1/reports');
      assert.equal(options.method, 'POST');
      assert.equal(options.credentials, 'omit');
      assert.equal(options.headers.Authorization, token ? `Bearer ${token}` : undefined);
      assert.deepEqual(JSON.parse(options.body), body);
      return { ok: true, json: async () => ({ reported: true }) };
    });
  }
});

test('HTTP error, network error and absent or non-true receipt never succeed', async () => {
  await assert.rejects(sendReport({}, null, async () => ({ ok: false, status: 401 })), /HTTP 401/);
  await assert.rejects(sendReport({}, null, async () => { throw new TypeError('network'); }), /network/);
  for (const receipt of [{}, { reported: false }, { reported: 'true' }, null]) {
    await assert.rejects(sendReport({}, null, async () => ({ ok: true, json: async () => receipt })), /did not confirm/);
  }
  await assert.rejects(sendReport({}, null, async () => ({ ok: true, json: async () => { throw new Error('not JSON'); } })), /did not confirm/);
});

function element(value = '') {
  const listeners = {};
  return { value, textContent: '', disabled: false, hidden: true, listeners,
    addEventListener(type, callback) { listeners[type] = callback; },
    focus() { this.focused = true; }, setAttribute() {}, removeAttribute() {},
  };
}
function formFixture() {
  const fields = Object.fromEntries(['category', 'details', 'playlistSource', 'playlistId', 'songKeys', 'name', 'email'].map(key => [key, element()]));
  const form = element();
  form.elements = { namedItem: key => fields[key] };
  form.reportValidity = () => true;
  const ids = { 'report-form': form, 'form-error': element(), 'form-status': element(), 'submit-button': element() };
  return { fields, form, ids, document: { getElementById: key => ids[key] } };
}
const submit = fixture => fixture.form.listeners.submit({ preventDefault() {} });

test('controller guards duplicate pending requests, retains values and visibly handles held API rejection', async () => {
  const fixture = formFixture();
  let complete;
  let calls = 0;
  const original = globalThis.fetch;
  globalThis.fetch = () => { calls++; return new Promise(resolve => { complete = resolve; }); };
  try {
    mountReportForm(fixture.document, '?category=broken&playlistId=p&songKey=s', async () => null);
    fixture.fields.details.value = 'Keep this report';
    assert.equal(fixture.form.hidden, false);
    assert.equal(fixture.fields.playlistId.value, 'p');
    const first = submit(fixture);
    assert.equal(fixture.ids['submit-button'].disabled, true);
    await submit(fixture);
    assert.equal(calls, 1);
    complete({ ok: false, status: 401 });
    await first;
    assert.match(fixture.ids['form-error'].textContent, /HTTP 401/);
    assert.equal(fixture.ids['form-status'].textContent, '');
    assert.equal(fixture.fields.details.value, 'Keep this report');
    assert.equal(fixture.ids['submit-button'].disabled, false);
  } finally { globalThis.fetch = original; }
});

test('controller preserves edits made while profile loads and shows success only on reported:true', async () => {
  const fixture = formFixture();
  let resolveProfile;
  const profile = new Promise(resolve => { resolveProfile = resolve; });
  mountReportForm(fixture.document, '', () => profile);
  fixture.fields.name.listeners.input(); // User typed and then cleared the field.
  resolveProfile({ token: 'token', name: 'Suggestion', email: 'suggested@example.com' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(fixture.fields.name.value, '');
  assert.equal(fixture.fields.email.value, 'suggested@example.com');
  fixture.fields.details.value = 'Details';
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({ ok: true, json: async () => ({ reported: true }) });
  try {
    await submit(fixture);
    assert.match(fixture.ids['form-status'].textContent, /Report received/);
    assert.equal(fixture.ids['form-error'].textContent, '');
  } finally { globalThis.fetch = original; }
});

test('profile lookup failure leaves anonymous submission usable; invalid details never send', async () => {
  const fixture = formFixture();
  mountReportForm(fixture.document, '', async () => { throw new Error('not signed in'); });
  await new Promise(resolve => setImmediate(resolve));
  await submit(fixture);
  assert.match(fixture.ids['form-error'].textContent, /describe/);
  assert.equal(fixture.ids['submit-button'].disabled, false);
});

test('HTML uses native labeled controls, constraints, local CSS and module; no mandatory sign-in', async () => {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  for (const id of ['category', 'details', 'playlist-source', 'playlist-id', 'song-keys', 'contact-name', 'contact-email']) {
    assert.match(html, new RegExp(`<label for="${id}">`));
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /href="\/legal\/legal.css"/);
  assert.match(html, /type="module" src=".\/report.js"/);
  assert.match(html, /name="details"[^>]*maxlength="4000" required/);
  assert.match(html, /role="alert"/);
  assert.doesNotMatch(html, /name="(?:name|email)"[^>]*required/);
});
