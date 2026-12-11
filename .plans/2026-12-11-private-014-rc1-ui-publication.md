# Publish RC1 for UI feedback

Status: In progress. Owner: 6364. Bead: aerobeat-web-assembly-3f6vm.

## Decision and next check

C4 relays Derrick's request to publish immediately. Use the frozen RC1 build without rebuilding or changing its files. Follow the existing R10 private-candidate mechanism documented in `.plans/archive/2026-12-10-private-014-r10-republish.md`. Next: verify the supplied entry hash, record main/worker hashes and the full local file set, then publish only the private candidate.

Input: `/home/derrick/.dsh/projects/aerobeat/aerobeat-web-assembly-menu-integration/dist-dec11-paired-option-a-rc1`.
Source provenance: runtime1767df83, UI5ebed6be, VR Search row-sizing acbdbb3a, Option A client1a352267, SDK99c97b9; 1564 modules. These are supplied source pins, not permission to change Lead467's worktree or Git state.
Expected `integration.html` SHA256: `8111bd2a5085bc94008981a89d708aa98d1ec22a178d7d8a2b0d872a1704005f`. Main: `assets/integration-BXyB3ftc.js`. Worker: `assets/package-import-worker-BZQHjPBc.js`. Compute their full hashes from disk before cloud writes. Parent read the entry's relative script/style references.

## Steps

1. Publisher210 reads README/status and this plan; checkpoint and push the input pins/manifest before cloud writes. Reuse the existing publication procedure rather than adding a new framework or gate. Read the frozen directory only; do not rebuild, edit hashed assets, or modify the source worktree/Git.
2. Publish the exact file set under `/review/release/0.1.4/`, changed assets first and `integration.html` plus the normal ASIS `index.html` copy last. Retain old assets; no deletion or broad root deployment. Preserve MIME, cache policy and CSP. Refresh CloudFront ONLY `/review/release/0.1.4/*`.
3. As soon as upload and invalidation complete, send the playable integration URL plus actual deployed entry/main/worker full SHA256 values to the parent for C4. This early handoff precedes final documentation and Beads closure. Verify actual HTTP body correspondence for the frozen file set and aliases, and unchanged protected outside pages.
4. Record delivery results and known limits, collect jobs/own scratch, commit/push and verify upstream alignment. Parent normally closes the publication task and archives this plan after the agreed delivery checks. No further product or public writes after completion.

## Boundaries and evidence

Stable/root, latest, review hub, Home v2, Rail76 and every other review destination remain unchanged. No customer data, API/auth/mute settings, test actors, device claims or source files change. Protect foreign `.tmp`, dirty work and cited historical/failed evidence.

This is an RC1 **UI-feedback candidate**, not final Option A acceptance. Source-reported checks: 96/96 IWER space-key and VR Search row-0 passed. Attribute these to the source owner; HTTP hashes are not new functional, physical Quest, golden or performance proof. Option A BeatSaver Ogg Vorbis decoding fix is still in progress as RC2 under Lead467 and is NOT included. Do not wait for RC2 or start another browser/device test loop in this publication slice.

Documentation: update this plan and the existing publication evidence with actual hashes, counts, CDN result and unchanged boundaries. No public UI additions or README redesign are needed.

Daily maintenance is separate: Dec10 was checked; Dec11 is not due until the first admitted 09:00–12:00 America/New_York tick. Do not run it at07:04.
