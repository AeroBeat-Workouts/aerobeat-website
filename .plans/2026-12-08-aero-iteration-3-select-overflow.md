# Fix the iteration3 mobile view selector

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
