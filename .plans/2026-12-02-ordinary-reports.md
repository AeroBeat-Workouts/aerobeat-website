# Ordinary website issue reports

Status: client complete; backend locally verified and handed to the API owner for review/deployment. Coordinator cleared backend implementation at 08:27 ET December 3, 2026. Owner Friends Lead session-ce35fc1e-a1ed-4f9f-a4e3-7aca101cac2f; Bead da54-8wk remains in progress for public acceptance. Source client76f135b and backend5a5849860179a1df2a3cce651a3c7e420d1accc3 are pushed. This is not a deployed-submission claim. Privacy5723980 remains locally verified, awaiting Integration's published0.1.3 target.

## Outcome and next check

Provide a small accessible desktop page at /help/report/ for offensive/profanity, broken map/song and other reports. Reuse existing legal-page styling. Integration owns the game's Issue chooser/new-tab entry. DMCA Lead8f8f563e owns /help/copyright/ and the shared website README; do not edit either. Formal copyright notices stay separate from ordinary reports and review.

Client implemented and actual local page verified22:28 ET:18/18 source tests and18/18 real browser checks, four screenshots inspected. Real anonymous API401 is correctly shown as an error, not submission success. Genuine owned Cognito email prefills; absent name remains unknown; delayed real helper does not overwrite a user-cleared email. Initial runner wrongly assumed name was readable from the existing email-only fixture client; corrected only the runner after read-only permission inspection. Both owned fixtures deleted. Spark-C browser/tunnel/server stopped and slot returned early22:29.

Client and backend are ready for publisher integration. Backend5a58498 passed npm check269/269 plus132 checks over104 genuine local HTTP requests through the actual handler/domain/file stores. The anonymous receipt, stored optional contact/context, protected admin read/close and legacy reports passed. Evidence is local source-runtime, not AWS/installed or website-to-public success. Next: API owner review/cherry-pick/deploy, then the authorized public website submission/admin review and owned cleanup. No successful public submission is claimed yet.

## Shared link and request contract

- Ordinary link: /help/report/?category=offensive|broken|other&playlistId=<id>&songKey=<id>. Repeat songKey for multiple selected songs. Optional allowlisted playlistSource=aerobeat|beatsaver identifies the actual ID namespace: Integration observed numeric BeatSaver IDs are not necessarily API playlist IDs. Preserve namespace in context; no new playlist lookup. Only category/locator fields belong in generated URLs; never email/name/contact/tokens. Unknown category defaults to other. Copyright links go to /help/copyright/ with canonical context instead.
- Read existing same-origin Cognito session through /auth/cognito.js createCognitoSignIn(...AEROBEAT_COGNITO).getToken(), using existing shared callback configuration. The thin /auth/report-profile.js helper returns optional {token,name,email}; the name/email are editable local suggestions, never authorization. A stored device session takes precedence over possibly different cached Cognito identity: the helper safely returns null/manual contact without a new device-auth implementation. No new sign-in flow or mandatory account. DMCA reuses this helper without sending its token.
- Ordinary POST to existing API /v1/reports: additive content-report body {category,details,context?:{playlistSource?,playlistId?,songKeys?},contact?:{name?,email?}}. Optional existing bearer token goes only in Authorization. Details required, bounded4000; optional name100/email254; at most20 song keys, each256; playlist256. Contact is optional, explicitly for follow-up, not marketing/SMS.
- Last public check required authentication and {athlete,reason}. Approved backend5a58498 now distinguishes content bodies locally, preserves legacy athlete reports and admin protection, reuses report storage, and returns a minimal receipt. It remains unpublished until the API owner integrates it. No new queue/dashboard, automatic takedown, automatic restriction or copyright action. The existing moderation API's explicit conduct decisions are a separately approved Friends behavior, not automatic punishment for submitting ordinary feedback.

## Implementation ownership

1. Ordinary worker: help/report/index.html, folder-local CSS/JS, focused Node tests, folder README. No deploy, shared README, copyright, auth helper or backend changes.
2. Parent: shared optional profile helper and focused tests, contract coordination, actual page/browser check, server additive extension after clearance, admin review/public proof/cleanup, docs and explicit own-file commits/push.
3. Integration Lead4672642e: game's Issue selection/new-tab links and acceptance in its actual build. DMCA Lead owns copyright separately.

## Acceptance and validation

No approved mockup exists. Actual desktop screenshots are functionality/regression evidence, not design truth. Named anchor states: blank anonymous form; signed-in editable prefill/context; validation/error; submitted receipt once backend is ready. Use existing plain legal styles and external scripts/styles compatible with CSP. Browser runs use owned coordinated CPU browser, no local concurrent Pico Chromium or inherited expired grant.

Native tracker in the owning Lead session is authoritative: required installed row ordinary-report-public-flow, with local evidence attached while pending. Local source/unit tests do not satisfy public delivery. Actual local log .tmp/report-local-20261202-2228.log and four screenshots in its matching directory prove only the client/held-error boundary. After publisher deployment, prove a public anonymous report and authenticated moderation read/close with owned synthetic record cleanup. Existing historical Friends acceptance remains distinct.

Use Node's built-in tests for bounded form/request/profile parsing. Do not add a framework, CAPTCHA, provenance mechanism or extra gate. Report network/server errors visibly, keep typed values, disable duplicate submits while pending, and never claim success for an error or SKIP. Stop once agreed checks pass.

## Documentation and handoff

Document URL/body/auth contract and exact actual build/result in help/report/README.md, preserving copyright worker's shared README edits. Update owning backend docs only when server implementation is authorized. Commit/push only explicit owned files; preserve foreign work. Hand off ready-for-publication artifacts and actual results to Coordinator43415b9f. Do not overwrite frozen0.1.2 game QA or change email/SMS flags.
