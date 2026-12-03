import test from 'node:test';
import assert from 'node:assert/strict';
import { profileFromToken, getSignedInProfile } from './report-profile.js';
const jwt = claims => `test.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.unit-only`;

test('optional Unicode contact comes from token claims and stays editable display data', () => {
  const token = jwt({ name: ' Zoë QA ', email: 'qa@example.invalid' });
  assert.deepEqual(profileFromToken(token), { token, name: 'Zoë QA', email: 'qa@example.invalid' });
});
test('given/family name fallback, never subject or Cognito username as a contact name', () => {
  assert.equal(profileFromToken(jwt({ given_name: 'Test', family_name: 'Reporter' })).name, 'Test Reporter');
  assert.deepEqual(profileFromToken(jwt({ sub: 'not-a-name', 'cognito:username': 'not-a-name' })),
    { token: jwt({ sub: 'not-a-name', 'cognito:username': 'not-a-name' }), name: '', email: '' });
});
test('missing, malformed and unexpected claims are harmless anonymous/missing suggestions', () => {
  for (const value of [null, '', 1, 'malformed', 'x.bad!.y', jwt(null)]) assert.equal(profileFromToken(value), null);
  assert.equal(profileFromToken(jwt({ name: {}, email: 123 })).email, '');
});
test('existing provider supplies/refreshed token; no new storage or navigation', async () => {
  const token = jwt({ email: 'qa@example.invalid' });
  let calls = 0;
  assert.equal((await getSignedInProfile({ getToken: async () => { calls++; return token; } })).email, 'qa@example.invalid');
  assert.equal(calls, 1);
});
test('device session takes precedence: never suggest or refresh another cached Cognito account', async () => {
  let calls = 0;
  const auth = { getToken: async () => { calls++; return jwt({ email: 'other-account@example.invalid' }); } };
  const deviceStorage = { getItem: key => key === 'aerobeat.auth.device' ? 'stored-device-session' : null };
  assert.equal(await getSignedInProfile(auth, deviceStorage), null);
  assert.equal(calls, 0);
});
test('unavailable storage safely leaves optional contact manual', async () => {
  assert.equal(await getSignedInProfile({ getToken: async () => jwt({ email: 'qa@example.invalid' }) },
    { getItem() { throw new Error('storage unavailable'); } }), null);
});
test('signed-out/revoked/error sessions do not require sign-in for reporting', async () => {
  assert.equal(await getSignedInProfile({ getToken: async () => null }), null);
  assert.equal(await getSignedInProfile({ getToken: async () => { throw new Error('expired'); } }), null);
});
