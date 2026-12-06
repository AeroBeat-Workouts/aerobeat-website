# Publish existing AeroBeat app icon as PNG

Status: APPROVED C4 GO11:43; execute one additive asset. Owner6364/Beados9lp, current review/legal-policy-publication-1610348 branch. Backend2 needs the URL for Kai iconUrl. No new art, game build, API, policy, CSP or other public-path change.

Use the existing canonical assets/favicon/favicon.ico, byte-identical to current public favicon.ico (12114B/SHA5e8ac126cbef7a8a82b00b86c91ea656b61ea34d2afb1bd445c3edfe594ddc65). Extract its largest existing frame and resize that same square art to512×512 PNG with available ffmpeg; no drawing or model. Publish only /icon-512.png after confirming the S3 target is not another owner's object. File must be below5MB and actual HTTPS200/image/png, exact local bytes/hash and512×512.

Concrete persistence issue: normal ops/deploy.sh root sync uses --delete and would remove a new root object absent from game-build staging. Simplest preservation is one ordinary copy of the tracked website icon into normal deployment staging before the existing root sync. No new exclusion, upload branch or gate is needed. No full deploy runs here; bash syntax check only. This avoids a broken Kai icon URL on the next ordinary deployment, not a new framework/gate.

Checkpoint this plan before conversion/code changes. Track icon-512.png plus scoped deploy/README updates, source/icon metadata and safe HTTP result. Upload exactly one S3 object with image/png/normal cache, invalidate only /icon-512.png, verify actual PNG dimensions/hash/MIME and unchanged favicon. Immediately send the working URL to C4 and Backend2 before final bookkeeping. No browser/hardware/model or broad protected-path audit is needed for this single static image. Close Bead, archive plan and commit/push all intended files; preserve foreign.tmp.
