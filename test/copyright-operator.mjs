// Pico-only operator half. Uses existing AWS identity; token stays in process memory.
// Never calls action, resolve, purge, DELETE, or any other notice's endpoint.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
const output = resolve(process.env.DMCA_EVIDENCE_DIR || 'evidence/public-dmca/installed');
const base = 'https://api.aerobeat-workouts.com/v1/admin/dmca/notices/';
const actor = 'dmca-public-e2e';
const reason = 'synthetic public-intake acceptance; no removal requested';
const raw = execFileSync('aws', ['secretsmanager', 'get-secret-value', '--profile', 'aerobeat', '--secret-id', 'aerobeat-admin-token', '--query', 'SecretString', '--output', 'text'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
let token = raw;
try { const parsed = JSON.parse(raw); token = typeof parsed === 'string' ? parsed : parsed.token ?? parsed.adminToken ?? parsed.value; } catch {}
assert.equal(typeof token, 'string', 'Existing admin secret must contain a token.');
const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json', 'x-aerobeat-actor': actor };
if (process.argv.includes('--check-auth')) {
  const response = await fetch(base + 'synthetic-public-e2e-auth-check-not-a-notice', { headers });
  assert.equal(response.status, 404, 'Protected absent-ID read must authenticate, then return404.');
  console.log('Existing Pico operator identity authenticated; no notice read or written.');
} else {
  const browser = JSON.parse(await readFile(resolve(output, 'public-browser-results.json'), 'utf8'));
  assert.equal(browser.receipt?.status, 'received');
  assert.match(browser.tag, /^SYNTHETIC-DMCA-QA-/);
  const id = browser.receipt.id;
  const url = base + encodeURIComponent(id);
  const result = { evidenceLevel: 'installed', build: browser.build, id, actor, reason, calls: [], status: 'pending' };
  async function request(method, suffix = '', body) {
    const response = await fetch(url + suffix, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
    result.calls.push({ method, suffix, status: response.status });
    assert.equal(response.status, 200, `${method} own synthetic notice must succeed.`);
    return response.json();
  }
  try {
    const received = await request('GET');
    assert.equal(received.id, id); assert.equal(received.source, 'public-web');
    for (const key of ['name', 'email', 'address', 'phone']) assert.equal(received.claimant[key], browser.fields[key]);
    for (const key of ['work', 'locations', 'signature']) assert.equal(received[key], browser.fields[key]);
    assert.ok(received.work.includes(browser.tag));
    assert.deepEqual(received.items, []); assert.deepEqual(received.context, {});
    assert.equal(received.statements.goodFaith, 'I have a good-faith belief that use of the material in the manner complained of is not authorized by the copyright owner, its agent, or the law.');
    assert.equal(received.statements.accuracyAuthority, 'The information in this notice is accurate and, under penalty of perjury, I am the owner, or am authorized to act on behalf of the owner, of an exclusive right that is allegedly infringed.');
    assert.equal(received.actionedAt, undefined); assert.equal(received.result, undefined);
    assert.ok(!received.log.some(event => event.action === 'actioned'));
    if (received.status === 'closed') {
      const prior = JSON.parse(await readFile(resolve(output, 'operator-results.json'), 'utf8'));
      assert.equal(prior.id, id); assert.equal(prior.received.status, 'received');
      result.received = prior.received;
      result.priorRun = { status: prior.status, calls: prior.calls, error: prior.error };
    } else {
      assert.equal(received.status, 'received'); result.received = received;
    }
    await writeFile(resolve(output, 'operator-results.json'), JSON.stringify(result, null, 2) + '\n');
    if (received.status === 'received') await request('POST', '/reject', { reason });
    const closed = received.status === 'closed' ? received : await request('GET');
    assert.equal(closed.status, 'closed'); assert.equal(closed.id, id);
    assert.deepEqual(closed.items, []); assert.equal(closed.actionedAt, undefined);
    assert.equal(closed.rejectedReason, reason);
    assert.ok(closed.log.some(event => event.action === 'rejected' && event.by === actor && event.reason === reason));
    assert.ok(!closed.log.some(event => event.action === 'actioned'));
    result.closed = closed; result.status = 'pass';
    result.checks = ['Protected GET reviewed every legal field and both exact attestations in the received record.', 'No removal items/action audit; only this synthetic record was rejected with a labeled reason.', 'Protected final GET confirms closed status, rejected audit and retained receipt/legal fields.'];
    console.log(`Operator reviewed ${id}; rejected with audit retained. No action or DELETE called.`);
  } catch (error) { result.status = 'fail'; result.error = error.message; console.error(error.message); process.exitCode = 1; }
  finally { result.finishedAt = new Date().toISOString(); await writeFile(resolve(output, 'operator-results.json'), JSON.stringify(result, null, 2) + '\n'); }
}
