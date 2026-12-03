# Ordinary website issue reports

Status: approved client implementation, Coordinator confirmation22:11 Eastern December2,2026. Owner Friends Lead session-ce35fc1e-a1ed-4f9f-a4e3-7aca101cac2f; Bead da54-8wk in the existing AeroBeat root ledger. Server source/deployment remain held until0.1.2 promotion and explicit lane-clear. Privacy controls remain priority1: already local34/34 and pushed5723980, waiting Integration0.1.3 publication for this Lead's public journey.

## Outcome and next check

Provide a small accessible desktop page at /help/report/ for offensive/profanity, broken map/song and other reports. Reuse existing legal-page styling. Integration owns the game's Issue chooser/new-tab entry. DMCA Lead8f8f563e owns /help/copyright/ and the shared website README; do not edit either. Formal copyright notices stay separate from ordinary reports and review.

Client implemented and actual local page verified22:28 ET:18/18 source tests and18/18 real browser checks, four screenshots inspected. Real anonymous API401 is correctly shown as an error, not submission success. Genuine owned Cognito email prefills; absent name remains unknown; delayed real helper does not overwrite a user-cleared email. Initial runner wrongly assumed name was readable from the existing email-only fixture client; corrected only the runner after read-only permission inspection. Both owned fixtures deleted. Spark-C browser/tunnel/server stopped and slot returned early22:29.

Client source is ready for handoff. Remaining executable product step waits release lane-clear: extend the existing-report server contract, coordinate publisher deployment, then prove actual public submission/admin review and owned cleanup. No successful submission is claimed yet.

## Shared link and request contract

- Ordinary link: /help/report/?category=offensive|broken|other&playlistId=<id>&songKey=<id>. Repeat songKey for multiple selected songs. Optional allowlisted playlistSource=aerobeat|beatsaver identifies the actual ID namespace: Integration observed numeric BeatSaver IDs are not necessarily API playlist IDs. Preserve namespace in context; no new playlist lookup. Only category/locator fields belong in generated URLs; never email/name/contact/tokens. Unknown category defaults to other. Copyright links go to /help/copyright/ with canonical context instead.
- Read existing same-origin Cognito session through /auth/cognito.js createCognitoSignIn(...AEROBEAT_COGNITO).getToken(), using existing shared callback configuration. The thin /auth/report-profile.js helper returns optional {token,name,email}; the name/email are editable local suggestions, never authorization. A stored device session takes precedence over possibly different cached Cognito identity: the helper safely returns null/manual contact without a new device-auth implementation. No new sign-in flow or mandatory account. DMCA reuses this helper without sending its token.
- Ordinary POST to existing API /v1/reports: additive content-report body {category,details,context?:{playlistSource?,playlistId?,songKeys?},contact?:{name?,email?}}. Optional existing bearer token goes only in Authorization. Details required, bounded4000; optional name100/email254; at most20 song keys, each256; playlist256. Contact is optional, explicitly for follow-up, not marketing/SMS.
- Current endpoint is observed to require authentication and {athlete,reason}; it cannot yet accept this body or anonymous callers. Future server extension must distinguish content bodies without changing legacy athlete reports, preserve existing admin-only review/close, reuse report storage, and return a minimal receipt. No new queue/dashboard, automatic takedown, restriction or DMCA action. Backend implementation and public publication must wait lane-clear/publisher.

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
