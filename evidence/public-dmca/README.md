# Focused copyright form browser QA

Owner: `dmca-public-form-qa`, Bead `aerobeat-web-assembly-f00q`.
Approved scope: the served anonymous desktop copyright page, public playlist locator UI, native required fields and keyboard focus, legal notice JSON, retry and pending-review receipt.

## Run

Use an existing parent-owned Playwright browser server and the actual website server. This runner does not launch Chromium or start a server. Supply the private endpoint through the environment, never in a committed file or retained log.

```sh
# Set DMCA_BROWSER_ENV_FILE to the owner's private launcher environment file.
set -a
. "$DMCA_BROWSER_ENV_FILE"
set +a
export DMCA_BASE_URL=http://127.0.0.1:5191
export PLAYWRIGHT_CLIENT_PACKAGE=/home/derrick/.dsh/projects/aerobeat/.wt-dmca-reader/package.json
export DMCA_BUILD="$(git rev-parse HEAD)"
node test/copyright-browser.mjs
node --test help/copyright/form.test.mjs auth/report-profile.test.mjs
```

Optional `DMCA_EVIDENCE_DIR` selects the output directory. The runner closes only its new browser context and connected client; the parent owns launcher/server/tunnel cleanup.

## Evidence boundaries

The HTML, CSS and JavaScript are loaded from the actual served repository. Only REST responses are intercepted. A fresh anonymous browser context has no injected identity, storage, module or DOM state. Synthetic legal fields are entered through normal controls.

REST fixtures are **local-built UI proof**, not installed public/API acceptance. The separate December3 installed check below performed the actual public POST, authenticated operator review and synthetic-notice closure without network mocks. Shared-profile helper semantics are covered by its existing unit suite; these checks do not claim actual authenticated identity verification.

No design mockup was supplied. Screenshots are actual viewport captures and remain candidates, not approved goldens or a claimed design match.

## Coverage inventory

- Visual anchors: initial form at 1280×900; released-playlist checkboxes, HTTP 400 retained entries and pending-review receipt at 1600×1000.
- Interaction-covered: required inputs and declarations prevent POST; label click and Tab order; API error and receipt focus; repeated query hints and uncheck removal; selected/manual ID merge and deduplication; numeric BeatSaver catalog; unavailable/private manual fallback.
- Rule-covered: JavaScript MIME and script/CSP errors; anonymous API headers; legal JSON fields and total size; IDs-only context; no automatic action calls; no claimant echo in receipt.
- Boundary: these local-built checks do not prove public/API behavior. The parent-owned installed result is recorded separately below.

## Results — December 2, 2026

- Source build tested: `76f135bf0dc2174481a5337af7c4d4af7131f613` (copyright code from `b73ef529014a884f7fc688493b12e06f76d5a193`, plus landed shared profile helper).
- `node --test help/copyright/form.test.mjs auth/report-profile.test.mjs`: **16 passed, 0 failed, 0 skipped** (9 copyright and 7 shared-profile tests). Full TAP output: `source-tests.log`.
- `node --check test/copyright-browser.mjs`: passed. This checks runner syntax only.
- Parent ran the unchanged `c812d0f` runner on the actual served page at22:49:55–22:50:04 Eastern: **9 passed, 0 failed**. Output: `browser-test.log` and `browser-results.json`. Runtime build tag: `ui-b73ef52_auth-76f135b_api-567d5ab`. REST responses were fixtures, not a public submission.
- Parent inspected all four actual PNGs: `01-initial-form.png`, `02-playlist-checkboxes.png`, `03-http400-retained.png`, `04-received-pending-review.png`. Labels, selected context, declaration/signature controls and both messages are readable without overlap. No supplied mockup or golden comparison is claimed.
- No concrete product failure or avoidable complexity was observed. No product change was needed during QA. This is complete local-built desktop form proof, not authenticated copyright identity verification or installed API acceptance.
- Cleanup: exact owned Spark-C launcher1916459 stopped at22:50 and was verified absent; SSH/tunnels completed0, local static server stopped, private revoked endpoint file removed, Center notified. No other lane's browser was touched.
- That local-built phase ended while publication was release-held. The December3 result below supersedes the hold; the local9/9 evidence remains explicitly fixture-backed.

## Installed public check — December3, 2026

**PASS:** actual public form submission → authenticated operator review → rejection/closure with audit retained. Coordinator explicitly cleared publication at08:29 Eastern. Publisher installed website `0aec7ab6f6f9e990fcd40312923775185fd78325` (unchanged copyright `b73ef52` and shared helper `76f135b`) and API `39d501bc2443bbc3853b9b5e282dc98304da68a6`, including reviewed DMCA `567d5ab/370fb70`. Only the copyright HTML/CSS/module and shared profile helper were uploaded; CloudFront invalidation `I3S3A3Q1JCYC4V95V0I5D11API` completed. No game/root assets changed. Publisher owns the separate final service-wide deploy guard; these results are the legal feature's actual affected-boundary check.

- At08:43–08:44, a fresh anonymous Chromium context loaded the actual public modules with200/JavaScript MIME. No network routes, identity, storage or DOM state were injected.
- Real anonymous locator `daily-2026-12-03` returned200 with only ID/title and four songs' artist/mapId/provider/title; all four checkboxes rendered. No Authorization. The test then navigated to a clean form so no real playlist/song was attached to its synthetic notice.
- Exactly **one** clearly labeled synthetic POST returned201 and only `{id,status:"received"}`: `n-20261203-417471`. Actual UI displayed the reference, pending-review/no-automatic-action message and disabled repeat submission. Every contact/material value is fictional; no real claimant or alleged infringement is represented.
- Pico's existing operator identity GET200 reviewed the complete legal fields, exact attestations, source/public-web, empty removal items and absence of action data. POST `/reject`200 used reason `synthetic public-intake acceptance; no removal requested`. Final GET confirms **statusclosed**, `rejected` audit by `dmca-public-e2e`, exact reason and retained legal fields. No resolution/action/tombstone/DELETE occurred.
- The new operator runner initially expected the wrong status string (`rejected` instead of existing `closed`). Only that runner was corrected. One fresh GET-only recheck passed at08:47; no second public POST or rejection. The result retains the original received snapshot and initial failed assertion/calls; diagnosis is `installed/operator-check-correction.md`. No product fix was needed.
- Parent inspected `installed/public-form.png`, `public-locator.png`, and `public-received.png`: readable labels/controls/receipt without overlap. These are actual screenshots, not approved goldens. Public results: `installed/public-browser-results.json`; complete received/closed synthetic audit: `installed/operator-results.json`.
- Existing source234/234 API and16/16 website/helper cases cover bounds, protected/unresolved actions, unavailable/private locator behavior and rate limits. Those negative cases remain source-only; the prior9/9 UI error/keyboard/context cases remain local-built. No real signed-in copyright identity proof is claimed. Native acceptance owner is the parent session, current build `site-0aec7ab_api-39d501b`, required row keys listed in the owning plan.
- Cleanup: owned Spark-C launcher548799 stopped/verified absent, SSH/tunnel824 completed0 and private endpoint file removed; Center notified08:48, well before09:00 allocation end. Read-only menu-int runtime and other lanes were untouched. No active owned browser/server remains. Agent registration stays pending.

### Manual repeat instructions

These commands create a new public test record. Run only with fresh Coordinator publication/test clearance, actual installed pins, a newly assigned remote browser window, and Pico operator cleanup readiness. Never blindly repeat an accepted or uncertain POST. Keep the admin token on Pico; the operator script obtains it in memory through the existing AWS profile and never sends it to the browser/Spark.

```sh
set -a
. "$DMCA_BROWSER_ENV_FILE"
set +a
export PLAYWRIGHT_CLIENT_PACKAGE=/home/derrick/.dsh/projects/aerobeat/.wt-dmca-reader/package.json
# Use actual installed pins and an already-released playlist ID supplied by publisher.
export DMCA_BUILD=site-0aec7ab_api-39d501b
export DMCA_RELEASED_PLAYLIST_ID=daily-2026-12-03
node test/copyright-operator.mjs --check-auth
node test/copyright-public.mjs
node test/copyright-operator.mjs
```

The browser script never mocks APIs and never retries a POST. It saves the server receipt immediately. The operator script touches only that exact synthetic ID after matching all submitted fields; an already-closed record is verified read-only using its saved received snapshot. The parent must still stop its exact launcher/tunnels and remove the private endpoint configuration afterward.

