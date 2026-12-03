# Focused copyright form browser QA

Owner: `dmca-public-form-qa`, Bead `aerobeat-web-assembly-f00q`.
Approved scope: the served anonymous desktop copyright page, public playlist locator UI, native required fields and keyboard focus, legal notice JSON, retry and pending-review receipt.

## Run

Use an existing parent-owned Playwright browser server and the actual website server. This runner does not launch Chromium or start a server. Supply the private endpoint through the environment, never in a committed file or retained log.

```sh
# Source a private, untracked environment file that provides DMCA_BROWSER_WS.
export DMCA_BASE_URL=http://127.0.0.1:5191
export PLAYWRIGHT_CLIENT_PACKAGE=/home/derrick/.dsh/projects/aerobeat/.wt-dmca-reader/package.json
export DMCA_BUILD="$(git rev-parse HEAD)"
node test/copyright-browser.mjs
node --test help/copyright/form.test.mjs auth/report-profile.test.mjs
```

Optional `DMCA_EVIDENCE_DIR` selects the output directory. The runner closes only its new browser context and connected client; the parent owns launcher/server/tunnel cleanup.

## Evidence boundaries

The HTML, CSS and JavaScript are loaded from the actual served repository. Only REST responses are intercepted. A fresh anonymous browser context has no injected identity, storage, module or DOM state. Synthetic legal fields are entered through normal controls.

REST fixtures are **local-built UI proof**, not installed public/API acceptance. The parent must still perform the actual public POST, authenticated operator review and synthetic-notice closure without network mocks. Shared-profile helper semantics are covered by its existing unit suite; these checks do not claim actual authenticated identity verification.

No design mockup was supplied. Screenshots are actual viewport captures and remain candidates, not approved goldens or a claimed design match.

## Coverage inventory

- Visual anchors: initial form at 1280×900; released-playlist checkboxes, HTTP 400 retained entries and pending-review receipt at 1600×1000.
- Interaction-covered: required inputs and declarations prevent POST; label click and Tab order; API error and receipt focus; repeated query hints and uncheck removal; selected/manual ID merge and deduplication; numeric BeatSaver catalog; unavailable/private manual fallback.
- Rule-covered: JavaScript MIME and script/CSP errors; anonymous API headers; legal JSON fields and total size; IDs-only context; no automatic action calls; no claimant echo in receipt.
- Explicit gap: installed public/API behavior and real operator review/closure remain parent-owned.

## Results — December 2, 2026

- Source build tested: `76f135bf0dc2174481a5337af7c4d4af7131f613` (copyright code from `b73ef529014a884f7fc688493b12e06f76d5a193`, plus landed shared profile helper).
- `node --test help/copyright/form.test.mjs auth/report-profile.test.mjs`: **16 passed, 0 failed, 0 skipped** (9 copyright and 7 shared-profile tests). Full TAP output: `source-tests.log`.
- `node --check test/copyright-browser.mjs`: passed. This checks runner syntax only.
- **Browser execution NOT RUN. No screenshots captured or inspected.** The private endpoint configuration became available to this session at the sampled time 22:45:16 Eastern, after the explicit 22:44 browser-use cutoff. No connection was opened, and the parent was immediately told it could stop/release the browser. The prepared runner's nine checks and all screenshot anchors remain unverified.
- No concrete product failure was observed. Browser behavior is unknown, not a pass. No avoidable complexity finding is asserted without observing one.
- Next real step: obtain a newly authorized existing-browser window and run the command above against the actual page; inspect all four generated screenshots. Parent still owns actual public POST, operator review and closure without mocks.

