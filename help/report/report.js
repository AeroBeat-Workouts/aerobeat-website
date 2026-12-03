export const REPORT_ENDPOINT = 'https://api.aerobeat-workouts.com/v1/reports';

export function normalizeCategory(value) {
  return ['offensive', 'broken', 'other'].includes(value) ? value : 'other';
}

export function normalizePlaylistSource(value) {
  return ['aerobeat', 'beatsaver'].includes(value) ? value : '';
}

// Only locator fields are read from the URL. Contact and credentials never are.
export function readReportContext(search) {
  const params = new URLSearchParams(search);
  return {
    category: normalizeCategory(params.get('category')),
    playlistSource: normalizePlaylistSource(params.get('playlistSource')),
    playlistId: params.get('playlistId') || '',
    songKeys: params.getAll('songKey').join('\n'),
  };
}

export function buildReport(values) {
  const bounded = (key, label, max) => {
    const value = String(values[key] ?? '');
    if (value.length > max) throw new Error(`${label} must be ${max} characters or fewer.`);
    return value.trim();
  };
  const details = bounded('details', 'Details', 4000);
  if (!details) throw new Error('Please describe the problem in Details.');
  const playlistSource = normalizePlaylistSource(values.playlistSource);
  const playlistId = bounded('playlistId', 'Playlist ID', 256);
  const name = bounded('name', 'Name', 100);
  const email = bounded('email', 'Email address', 254);
  if (email && !/^[^\s@]+@[^\s@]+$/.test(email)) throw new Error('Please enter a valid email address or leave it blank.');
  const songKeys = String(values.songKeys ?? '').split(/\r?\n/).map(value => value.trim()).filter(Boolean);
  if (songKeys.length > 20) throw new Error('Include no more than 20 song IDs.');
  if (songKeys.some(value => value.length > 256)) throw new Error('Each song ID must be 256 characters or fewer.');
  const body = { category: normalizeCategory(values.category), details };
  if (playlistSource || playlistId || songKeys.length) {
    body.context = {};
    if (playlistSource) body.context.playlistSource = playlistSource;
    if (playlistId) body.context.playlistId = playlistId;
    if (songKeys.length) body.context.songKeys = songKeys;
  }
  if (name || email) {
    body.contact = {};
    if (name) body.contact.name = name;
    if (email) body.contact.email = email;
  }
  return body;
}

// An edited field remains the user's choice, including when they clear it.
export function prefillContact(fields, edited, profile) {
  for (const [key, max] of [['name', 100], ['email', 254]]) {
    if (!edited.has(key) && !fields[key].value && typeof profile?.[key] === 'string') {
      fields[key].value = profile[key].slice(0, max);
    }
  }
}

export async function sendReport(body, token, fetcher = globalThis.fetch) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetcher(REPORT_ENDPOINT, {
    method: 'POST', headers, body: JSON.stringify(body), credentials: 'omit',
  });
  if (!response.ok) throw new Error(`The report was not accepted (HTTP ${response.status}). Your entries are still here; please try again later.`);
  let receipt;
  try { receipt = await response.json(); } catch { /* A missing receipt is not success. */ }
  if (receipt?.reported !== true) throw new Error('The server did not confirm receipt. Your entries are still here; please try again later.');
  return receipt;
}

export function mountReportForm(document, search, loadProfile) {
  const form = document.getElementById('report-form');
  const fields = Object.fromEntries(['category', 'details', 'playlistSource', 'playlistId', 'songKeys', 'name', 'email'].map(key => [key, form.elements.namedItem(key)]));
  const error = document.getElementById('form-error');
  const status = document.getElementById('form-status');
  const submit = document.getElementById('submit-button');
  const context = readReportContext(search);
  for (const key of ['category', 'playlistSource', 'playlistId', 'songKeys']) fields[key].value = context[key];
  const edited = new Set();
  for (const key of ['name', 'email']) fields[key].addEventListener('input', () => edited.add(key));
  let token;
  let pending = false;
  form.hidden = false;
  // Optional profile lookup never blocks anonymous use, even if sign-in is unavailable.
  Promise.resolve().then(loadProfile).then(profile => {
    token = profile?.token;
    prefillContact(fields, edited, profile);
  }).catch(() => {});
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (pending) return;
    error.textContent = '';
    status.textContent = '';
    let body;
    try {
      body = buildReport(Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, field.value])));
    } catch (failure) {
      error.textContent = failure.message;
      error.focus();
      return;
    }
    if (!form.reportValidity()) return;
    pending = true;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    status.textContent = 'Sending report…';
    try {
      await sendReport(body, token);
      status.textContent = 'Report received. Thank you. It will be reviewed; this does not automatically remove content.';
      status.focus();
    } catch (failure) {
      status.textContent = '';
      error.textContent = failure instanceof TypeError
        ? 'Could not send the report. Check your connection and try again. Your entries are still here.'
        : failure.message;
      error.focus();
    } finally {
      pending = false;
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });
}

if (typeof document !== 'undefined') {
  mountReportForm(document, window.location.search, async () => {
    const { getSignedInProfile } = await import('/auth/report-profile.js');
    return getSignedInProfile();
  });
}
