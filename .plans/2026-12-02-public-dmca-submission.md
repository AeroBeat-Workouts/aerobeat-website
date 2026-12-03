# Submit a copyright notice from the desktop website

Status: source and actual local-built desktop QA complete; scoped publisher review passed; awaiting Release clearance, not deployed. Owner: DMCA Task Lead session-8f8f563e-547b-49b1-ab48-49ff357f5109, reporting to Coordinator session-43415b9f-d800-4133-977e-393b093a76a8. Bead aerobeat-web-assembly-mocm in the game repo's existing ledger. Website has no Beads database; do not initialize one.

## Approved outcome

Coordinator22:02 Eastern December2 assigned the public legal notice workflow for0.1.3. Derrick's22:05 refinement adds a preview ⚠ Issue chooser with offensive, broken, copyright and other categories, matching website forms in new tabs, optional signed-in profile/email suggestions, and playlist song checkboxes. Formal DMCA stays separate from community reports. The form is a plain desktop legal page, never a3D game form. Agent registration remains pending until Derrick supplies it; generated copy is not counsel approval or a safe-harbor certification.

Coordinator22:17 approved a narrow, rate-limited public locator for already-released playlist titles/artists/provider/song IDs only. Never disclose audio, charts, private/unreleased data or operator fields. Preserve normal archive authorization and manual-location fallback.

## Next executable check

Await Coordinator/Release clearance after0.1.2 promotion; this is dependency waiting, not a terminal blocker. Publisher reviewed only API567d5ab atop53880f6 in isolation, pushed review/public-dmca-intake370fb70, and passed npm run check234/234 plus seams. Older reader changes are excluded from that scoped chain; main/production remain untouched. Once cleared, publisher deploys that API and only the copyright/shared-auth website files. Parent then obtains a remote browser window, submits one clearly synthetic notice on the actual public page without fixtures, reviews the protected record as operator and closes it with audit retained. No game redeploy or takedown.

## Product contract

- External folder-local script/style and native labeled required controls, keyboard focus, visible error/retry and pending-review receipt. Retain counter-notice guidance and support-email fallback. Anonymous rights holders can submit.
- Required claimant name, email, postal address, telephone, copyrighted work, reasonably sufficient material locations, electronic signature, good-faith belief and accuracy/authority-under-penalty-of-perjury statements. Never enroll contact details in marketing or SMS.
- POST https://api.aerobeat-workouts.com/v1/dmca/notices JSON `{claimant:{name,email,address,phone},work,locations,signature,statements:{goodFaith:true,accuracyAuthority:true},context?:{playlistId?,playlistSource?,songKeys?}}`. Context is editable locator information, not removal authority. Bounds: name/signature200,email320,address2000,phone80,work8000,locations12000; playlist ID/song keys256, at most100 songs; total serialized UTF-8 JSON64KiB.
- Public intake reuses the existing notice store with received status and server ID; receipt returns only ID/status. No public listing, claimant-data read, client ID/status control or action. Human-readable locations need not contain internal hashes. Only protected operator PATCH resolves items; unresolved plan/action fails, and separate action remains required after review.
- Canonical URL context: category, playlistId, repeated songKey, allowlisted playlistSource=aerobeat|beatsaver (identifier namespace). No aliases, profile/email/token/opener handoff. AeroBeat uses GET /v1/dmca/playlists/:id; BeatSaver uses its existing public playlist resolver. The locator reuses the shared minute counter, globally60/minute, with no IP collection/new store.
- Existing shared `/auth/report-profile.js` uses the existing Cognito provider; copyright does not duplicate authentication. Optional email suggestions never overwrite edited values. Profile name is context, not a legal-name assertion. Any device session conservatively stays manual rather than borrowing another Cognito identity. Missing/expired/blocked sessions stay manual.

## Ownership and source state

1. Frontend coder4862c9df-7049-420f-b162-bcbb723182b8 completed mklk: website commits1426356,d9646b8,7071268,b73ef52; only help/copyright files, focused tests and README. No deployment. Latest source checks9/9 plus7 shared-helper cases,16/16 total.
2. Parent owns API changes in `.wt-dmca-reader-api`, branch dmca-notice-id, preserving d35e2a5 reader content and merging publisher main53880f6. Owning API plan `.plans/2026-12-02-public-dmca-intake.md`. Final complete suite234/234, syntax/diff checks pass; scoped source/docs/evidence pushed clean as567d5ab. Stored statement text now exactly matches the accepted form text; only the canonical plural songKeys JSON list is retained. Publisher's scoped review chain excludes the older reader commit.
3. Integration Lead4672642e owns preview chooser/new-tab links on new kit after0.1.2 ships. FriendsLeadce35fc1e owns ordinary `/help/report/?category=offensive|broken|other` forms and the shared profile helper. Copyright path is `/help/copyright/?category=copyright`; all use the same canonical IDs/source. Sibling artifact handoffs do not transfer ownership.
4. QA worker owns only normal project browser runner/local evidence; parent owns installed public check, native acceptance, docs and final delivery. Publisher bsgen6364dc40 owns API deploy and folder/file-targeted publication. New `/auth/report-profile.js` dependency must be included with its existing Cognito dependency; never publish unrelated game/root artifacts.

## Completed local-built check

QA worker prepared the normal project runner in websitec812d0f and verified16/16 source tests. Parent executed it unchanged at22:49:55–22:50:04 on the actual page through the allocated CPU-only Spark browser:9/9 checks passed. Four actual PNGs were inspected for readable initial form, playlist checkboxes, retained error and pending receipt; no overlap or product defect observed, no source fix needed. Evidence and repeat instructions: evidence/public-dmca/README.md, browser-test.log, browser-results.json and four PNGs. These use REST fixtures and are not installed public acceptance. No approved mockup exists.

Child f00q is closed with that exact boundary. Launcher1916459 stopped at22:50 and was verified absent, SSH/tunnels436 completed0, local server434 stopped, revoked private endpoint file removed and Center notified. No active worker or owned browser/server remains. Continue from publisher clearance, not another local audit or rerun. Ordinary auth/helper and report artifacts remain sibling-owned.

## Acceptance and cleanup

Native acceptance owner is this Lead session; row keys: public-intake-pending, public-legal-locator, desktop-copyright-form, shared-profile-context, public-submission-review-close. Source/local-built evidence is distinct from installed public acceptance. New screenshots are actual-page evidence, not approved mockups or repinned goldens. No extra CAPTCHA, custody/provenance layer, queue/dashboard or unrelated audit gate.

Use real keyboard/mouse submission and relevant existing API/local-store tests. Verify required fields, selected IDs, errors/retry, bounded receipt and no automatic takedown. After publication, submit one clearly synthetic notice on the actual public page without network mocks. Authenticated operator GET must show complete legal fields in received status; no removal action is performed. Coordinator22:10 explicitly approved cleanup by rejecting/closing with a synthetic reason and retaining its audit. Do not physically delete or add a public rehearsal flag. Existing DELETE is documented for rehearsal cleanup; this flow does not call it.

Update website/API README and exact source/deployment/evidence status, commit/push explicit owned files, and report only questions, ready-for-publication or completion milestones. Previous reader vbch remains completed3/3 at native snapshot81011 and its closed Bead/plan, not reopened by this scope. Memory search22:33 succeeded with local-vector; only unrelated historical results, so current repo/Coordinator facts govern.
