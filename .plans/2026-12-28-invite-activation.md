# Invite activation — Dec 28

Derrick via bb75 at 2:01 PM ET: “Turn on invites”. Owner a647. Goal cap Maximum safe integer.

1. bfbg.42: prevent root sync from deleting auth/report-profile.js. The staged auth list omits the tracked module used by report forms. Verify staging offline and run profile tests. No full deploy or distribution changes. Template parity remains separate.
   Website main verified b0d4f38 at 2:09 PM ET. Offline staged helper matched byte for byte, invite page present, shell syntax and 7/7 profile tests passed. Independent reviewer confirmed the tracked copy before sync and reran 7/7. No deployment. The pre-existing chained staging commands can continue to sync after an intermediate failure; address separately before a full deploy.
2. bfbg.46: Latest base 1d806670d lacks the handler. Account/Progress dd83bc9b4 includes it and the shorter toast, disabled. At 2:11 PM ET bb75 directed activation on the next Account/Progress restack only. Wait for 81cf's exact assembly and UI pins, verify the inherited handler and row, update the switch and test, then obtain fresh review and separate bb75 GO. Keep the previous Game build for rollback through 81cf.
3. a1c9 verifies the visible entry and synthetic token landing read-only on Chip. On failure disable again. Report results and record commits. No new invites or redemptions during verification.

Website staging QA 60c23b14-6495-4b98-a20a-f03d1b97c7d4 verified running, finished GO. Follow-up aerobeat-web-ui-5853 covers failed intermediate copies before full sync.

Superseded isolated draft on 1d806670d: seven invite tests passed. `node --test test/integration-friends.test.js` failed before any Friends assertions with `ERR_MODULE_NOT_FOUND` for `@aerobeat/web-ui` during Node module linking. The detached worktree lacks the UI package; this is not a handler assertion or runtime failure. No code fix attempted. Use the restacked tuple's matching dependencies and rerun both tests to determine actual compatibility. Do not publish the draft.
