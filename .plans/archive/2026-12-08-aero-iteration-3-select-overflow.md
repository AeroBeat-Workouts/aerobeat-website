# Fix the iteration3 mobile view selector

## Complete — actual browser fix accepted December8,12:54ET

Source-owned SparkD QA.29 confirms the real375px document now stays375px rather than396px. Precise focused proof is `published-1185391/attempt-1247/report.json` under the Aero `.review/aero-iteration-3/` evidence root: the browser fetched1776B CSS/SHAec7a892e82b0dfb2e60b20c755e1d13fe0cc818fd351cc53d6b6a3f2e9be4e4e on both navigations; mobile controls/label/select16…359/343px, select44px high, border-box and visible page/root overflow. West/front/top selections, loaded images, all three mode buttons and index navigation passed. Desktop1440→1440/select44px also passed. Attempt1228 independently captured the corrected main and all five views/six mode states; its later unrelated helper failure does not erase those results.

Original attempt1215's396px failure is retained. Parent read focused1247 and accepted result.md, and opened the real corrected1228 mobile image beside the original failure. The source owner opened both precise1247 screenshots. All8QA units are inactive/not-found/dead, browsers closed/jobs collected. No new tests, art, images, source/renderer/CSP or other product changes are required. Close bug1i7na.1 normally before publication1i7na; archive this completed plan. Public CSS remains the same87-byte mobile-only correction, with44px targets and desktop layout preserved.

## CSS delivered12:26 — actual source SparkD recheck pending

Checkpoint5b82e6c was committed/pushed before code. Exact requested mobile-only constraints are implemented in @media(max-width:700px): direct controls label and select each get min-width0/max-width100%. Removing these87added bytes restores the prior CSS exactly; global border-box,44px targets, desktop rules and natural inline wrapping are unchanged. No overflow-x:hidden or other symptom masking was added.

Source3d20b6e was committed/pushed before the single review.css PUT. Actual CSS URL returns200/1776bytes/SHAec7a892e82b0dfb2e60b20c755e1d13fe0cc818fd351cc53d6b6a3f2e9be4e4e/textCSSUTF8/no-cache. Early pins and CSS-only purge receipt were sent immediately for existing QA to continue. CF I9K1SQYQBFS0F8DHOK1B5U6PC3 completed for ONLY /review/aero-sky-only/review.css. Main HTML remains3420bytes/900097d0…; all four entry/index hashes and CSP are unchanged. Scoped Git diff confirms no other product file changed; no full233inventory/browser/renderer was run.

Preserve attempt1215's actual375/396overflow failure. This delivery proves source/HTTP correspondence, not corrected installed width. Sourcef68's existing SparkD QA.29 must remeasure375px control/document bounds, longest option selection/navigation and desktop spot-check. Its unaffected viewer/BALLOON cases continue against unchanged65/viewer/packet. No optional precision images, JSON, source/caption/art/policy/private/default changes. Bug1i7na.1 remains parent-owned/read-only; do not close or claim PASS until the actual result.

Evidence: evidence/aero-iteration3-four-page-publication/mobile-select-fix/{before,early-live,invalidation,public-results}.json. All current/historical/cited artifacts and private packets remain intact. No owned browser/scratch resources were created.

Owner6364; bug1i7na.1 under publication1i7na. Sourcef68 requests the smallest main-page CSS fix. Actual public recheck stays with source's SparkD QA.29; do not start another browser. Checkpoint this plan before editing code. Commit/push the CSS before publishing only that affected file. Record its actual URL/SHA and scoped purge for focused375px selector/navigation and desktop spot-check, then close/archive after the real result.

## Exact observed failure

Actual SparkD attempt1215: `Error: main horizontal overflow mobile`; viewport375, document width396. Parent sourcef68 opened main-mobile.png and identifies the View select extending right. Desktop four-page/assets/index checks passed; other mobile content fits. Actual report is `.review/aero-iteration-3/published-1185391/attempt-1215/report.json` in the Aero project.

## Expected behavior

The control must fit the375px page, remain selectable with a44px touch target, and leave desktop layout unchanged. No image, source/frame/caption, viewer65 or CSP change.

## Execution path and root cause

Main index.html loads review.css. The controls are a wrapping flex container whose direct label contains inline “View” text plus a native select. The new long current/historical option labels give that select a large intrinsic width. Neither its flex-item label nor the select has a width/shrink constraint. At375px, main's16px side padding leaves343px content; native control sizing can exceed that space despite parent flex-wrap. This matches the reported right-edge overflow. Universal border-box already exists, so adding it again would not address the missing intrinsic-width constraint.

## Alternatives and prior fixes

An oversized image or unbroken paragraph is less likely: figures hide overflow, images are100% wide, and the actual report/source-parent inspection isolates the select. Padding alone cannot explain one control escaping the content box. No previous fix has been attempted.

## Unknowns and minimal reproduction

Exact computed native select/label widths are not yet measured by this Lead. Reopen the actual public main page at375px in the existing source QA browser and measure document/control bounds; the preserved failure is the baseline. Desktop1440 does not show the defect.

## Proposed verification and smallest correction

Constrain only the mobile direct label to min-width0/max-width100% and its select to min-width0/max-width100%, allowing the existing inline label whitespace to wrap when needed. Retain current44px minimum height and all desktop rules. The existing global border-box includes padding/borders in the cap. Source QA should verify document width375, actual select bounds, changing the longest option, comparison mode/navigation and desktop spot-check. If native inline wrapping still prevents fitting, use an explicit wrapped label layout rather than hiding horizontal overflow. Do not mask with overflow-x:hidden.

## Debugging record

Problem: mobile main control exceeds viewport.
Observed symptom:375px viewport/396px document width.
Root cause: unconstrained intrinsic select width inside an automatic-minimum flex label.
Evidence: actual attempt1215, long option text and existing review.css rules.
Failed approaches: none.
Corrective action: mobile-only label/select shrink and max-width bounds.
Verification test: source-owned actual public375px select/navigation plus desktop spot-check.
Related files: review/aero-sky-only/index.html and review.css.
Remaining uncertainty: real computed widths and actual post-fix browser result.
