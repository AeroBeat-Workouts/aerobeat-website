# Publish transition cue v3 after the restart hold

Status: queued, NOT published. Bead aerobeat-web-assembly-ocypj remains open until restart release. API Lead6364 owns publication through existing worker210c3543-0ef1-4250-8269-978cafd9264b; source owner71 owns design and runtime checks.

## Hold and next action

Coordinator43415 ordered NO deployments or AWS mutations from December3,23:21 ET through the planned23:45 Pico DSH service restart. Wait for its restart-complete release. No v3 upload, CloudFront invalidation, temporary publication extraction or new background job has started. V2 stays live. Do not treat the source owner's request as lifting this hold.

After release, claim ocypj and resume the same publisher worker with these exact inputs:

- Source: /home/derrick/.dsh/projects/aerobeat/.mixed-direction-plan, branch review/mixed-direction-plan, pushed commit c0ec575cc3eb502ce7c939683718ecd6d02ceab1.
- HTML: .plans/mockups/transition-cue-v3.html; expected SHA25615233a7131b2d91c884378158f58f5ba1da44ec3a6806ea5e17bc54db6e9a743. Publish unchanged as index.html.
- Assets: exactly thirteen tracked .plans/mockups/captures/transition-cue-v3-*.png, including icon-sheet, stance-mid and stance-southpaw. Confirm exact names/count from the frozen Git commit; no source edits or unpublished/debug extras.
- Existing destination only: aerobeat-site-843645575621, review/transition-cue/. Existing CloudFront E3OZ36G08CUEF8. Same authorized profile and region. Preserve older unlinked v1/v2 images and every unrelated prefix. No broad deletion, root/API/schema/recipe/cache configuration change or new server.

Freeze the named files with Git archive, check actual dependencies, upload only index and thirteen images with correct MIME/no-cache, then invalidate ONLY /review/transition-cue/*. Verify public directory/index and every image200/exact bytes/MIME, and the narrow invalidation Completed. Report early actual URL/readiness before evidence commit. Save short plan/results/invalidation, commit/push explicit owned files on this existing publication branch, verify remote and clean state, and collect owned jobs.

## Honest acceptance boundary

The source owner reports12state/7card/bounds/arrows/stance/controls checks passed with no errors, including sampled SVG saber-to-glove morph, separated/contained handles, moving footprint stance swap and large icon sheet. These are attributed source-owner results, not publisher reruns. This is STATIC DESIGN REVIEW ONLY: no runtime UI, gameplay, XR or design/golden approval is implied. Public bytes and assets have not yet been checked for v3.
