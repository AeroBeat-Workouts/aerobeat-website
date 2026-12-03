# Ordinary problem reports

This folder provides the plain, anonymous-capable `/help/report/` form. It reuses
`/legal/legal.css` with folder-local styles and a browser JavaScript module.
Copyright claims stay separate at `/help/copyright/`.

## Contract

Links accept only `category=offensive|broken|other`, optional `playlistId`, optional
`playlistSource=aerobeat|beatsaver`, and repeated `songKey` parameters. No aliases
are read. Unknown categories become `other`; unknown playlist sources are omitted.
The source identifies the playlist ID namespace: a numeric BeatSaver playlist ID
is not necessarily an AeroBeat API playlist ID. Context is shown in editable
fields, including a simple source select; songs use one ID per line. Name, email, and tokens are never
read from the URL, written into a URL, or saved in browser storage by this form.
Generated links must contain only the category and locator fields.

The optional same-origin `/auth/report-profile.js` module exports async
`getSignedInProfile()`, returning null or `{token, name, email}`. Suggestions fill
only blank contact fields that the user has not edited while loading. Clearing a
field counts as an edit. Existing autofilled values are preserved. Profile lookup
failure does not prevent anonymous use. There is no new sign-in flow. The helper
uses the existing Cognito provider's `getToken()`. If any existing
`aerobeat.auth.device` record is present, it conservatively returns null rather
than suggesting another cached Cognito athlete's details. Device contact remains
manual. Missing name/email claims are never invented.

The form sends JSON to `https://api.aerobeat-workouts.com/v1/reports`:

```json
{
  "category": "broken",
  "details": "Describe the problem",
  "context": { "playlistSource": "beatsaver", "playlistId": "optional-id", "songKeys": ["optional-song-id"] },
  "contact": { "name": "Optional name", "email": "optional@example.com" }
}
```

Details are required, at most 4,000 characters. Name is optional, at most 100;
email is optional, at most 254. Playlist IDs are at most 256 characters. At most
20 nonblank song IDs are accepted, each at most 256 characters. Empty contact and
context properties are omitted. An existing token goes only in the optional
`Authorization: Bearer …` header, never in the body. Contact is for follow-up,
not marketing or SMS.

A pending submission disables the submit button and ignores duplicate submits.
Network/server errors remain visible and preserve all field values. A receipt is
shown only after an HTTP success response whose JSON has `reported: true`.
No response means no claimed success. Submission is not automatic removal.

## Focused source validation

From the website root:

```sh
node --test auth/report-profile.test.mjs help/report/report.test.mjs
node --check auth/report-profile.js
node --check help/report/report.js
node --check help/report/e2e.mjs
```

Actual source result December2: **18 passed, 0 failed, 0 skipped** (11 form and
7 shared-profile tests); JavaScript syntax checks passed. Coverage includes URL
namespaces, bounds/omissions, profile/device precedence, edit preservation,
headers, strict receipts, pending duplicates, retained values and native labeling.
These unit tests use explicit stubs and are source-only.

## Actual local page result

At22:28 Eastern December2, the real static page passed **18/18 browser checks**
on a fresh authorized CPU-only Spark-C Chromium1234/Playwright1.62.1 session.
The page was served from the website root at the normal localhost:5173 origin.
All three categories, namespaced/repeated context, native required and whitespace
validation, actual anonymous API401/error retention, genuine owned Cognito email
prefill and late-profile preservation of a cleared email passed. The helper asset
was delayed and then continued unchanged for the late-prefill check; no API
response was mocked. Four actual screenshots were inspected. This is local page
proof, **not public submission or moderation acceptance**.

Evidence: `.tmp/report-local-20261202-2228.log` and the four PNGs in
`.tmp/report-local-20261202-2228/`. The initial run's name expectation was wrong:
the existing fixture Cognito client can read only email/email_verified, so it
cannot issue the administrative name attribute. Corrected the runner to the real
issued claims, not the product. Diagnosis: `.tmp/report-prefill-debug.md`.
Both runs deleted their owned Cognito fixtures; no athlete was created. Browser,
tunnel and local server stopped; shared Spark-C slot returned early22:29.

The repeatable real-page script is `help/report/e2e.mjs`. It requires an explicit
owner-booked browser WS, an existing Playwright package path and AWS access on
Pico; it has no local-browser fallback and never logs or writes credentials to files.
It bootstraps only its genuine owned session in an isolated ephemeral browser context.
It creates a suppressed Cognito fixture, verifies its own canonical athlete before
setting that owned record's admin tier, and deletes the exact report, final-decision
claim, athlete/identity/email rows and Cognito fixture in `finally`, with absence reads.
Launch only in an authorized browser window; the default target is now the public page:

```sh
AEROBEAT_E2E_BROWSER_WS="$OWNED_WS" \
AEROBEAT_PLAYWRIGHT_MODULE="$EXISTING_PLAYWRIGHT_PACKAGE" \
AEROBEAT_REPORT_BASE=https://www.aerobeat-workouts.com \
AEROBEAT_REPORT_OUT=.tmp/report-public \
node help/report/e2e.mjs
```

## Actual installed public result

At10:22 Eastern December3, the public page passed **24/24 genuine browser/API checks**:
one anonymous browser POST returned201/minimal receipt and a visible success message;
five direct API requests proved the same stored report/context, authenticated admin
close with its server-derived actor, and durable closed status. All three categories,
native/whitespace validation without POST, empty contact, genuine owned Cognito email,
editable/cleared late prefill and credential-free URLs passed. No page errors occurred.
Exact report/final-decision, athlete/identity/email and suppressed Cognito fixture
cleanup passed actual absence reads. There was no burst test or dispatch/flag change.

Installed pins: website `ecb39af752a5f16824a43829ce148bb8faf64e8e` (the three report
assets match76f135bf), service `f088ab941e7b7bab53c8ac63f6d62bae71f035bd`, vendor
`be2fc958117616db31f269008e4e7ff90648c74d`, template58. The API owner published
these; this Lead did not self-deploy. Initial public folder403 was resolved by the
owner's scoped upload/cache invalidation before this successful run.

Evidence: `.tmp/report-public-20261203-1022.log`, matching `result.json` and four
parent-inspected screenshots. Durable candidates and manifest are under
`help/report/goldens/`. Prior actual local captures compare at0.00%,0.00% and0.0493%
for anonymous/validation/prefill, respectively: full resolution, channel>40, no masks,
within5%. The successful receipt is a **first candidate**, not a self-comparison or
approved design. Compare a future genuine run without changing references:

```sh
python3 help/report/compare-goldens.py .tmp/report-public help/report/goldens/candidates --out .tmp/report-public/diffs
```

This uses the existing Pillow tooling. Shared copyright pages/README, frozen game QA,
privacy/birthday publication and email/SMS delivery settings remain separate.

## Scope and simplicity

This is a native labeled form with small pure validation/request helpers and one
controller; no framework, playlist-fetch widget, storage, new authentication, or
moderation workflow was added. The optional profile import is isolated so its
absence cannot disable the form. Relevant self-review found no concrete redundant
mechanism needing a separate cleanup; browser/transport behavior remains for the
parent's real-page check rather than another simulated acceptance layer.
