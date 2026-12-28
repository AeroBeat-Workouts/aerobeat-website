# Invite activation — Dec 28

Derrick via bb75 at 2:01 PM ET: “Turn on invites”. Owner a647. Goal cap Maximum safe integer.

**Latest Game: invites enabled.** At 3:47 PM ET 81cf confirmed all six installed files matched Assembly 655af273a / UI 819fdec4 (WLkBa9Kf). Keep the disabled Account build 6f853b012 (CQeyVhPy) with 81cf for rollback. No API rollback, site sync or RC/Live promotion.

At 3:48 PM ET a1c9 passed the single read-only Chip check. The signed-in Account → Friends & invites menu showed Invite friends and My friends. A synthetic token link loaded “You're invited” and “Join and add friend” at 1280×800 and 390×844. Sign-out verified. No invite created or redeemed; the share sheet and copy action were not tested. No rollback needed. Evidence: `.bfbg33-lane/bfbg45/evidence/live1/` under the AeroBeat workspace (log.jsonl, summary.json and three PNGs).

Installed QA reviewer 5d0bfeea-7f2d-4a2e-be38-735ba5c1918f (verified running, finished GO) checked the three captures and summary for visible controls. Desktop Share and both landing actions were fully visible. No clipping, overlap or actionable mismatch.

## Execution history

1. bfbg.42: prevent root sync from deleting auth/report-profile.js. The staged auth list omits the tracked module used by report forms. Verify staging offline and run profile tests. No full deploy or distribution changes. Template parity remains separate.
   Website main verified b0d4f38 at 2:09 PM ET. Offline staged helper matched byte for byte, invite page present, shell syntax and 7/7 profile tests passed. Independent reviewer confirmed the tracked copy before sync and reran 7/7. No deployment. The pre-existing chained staging commands can continue to sync after an intermediate failure; address separately before a full deploy.
2. bfbg.46: Latest base 1d806670d lacks the handler. Account/Progress dd83bc9b4 includes it and the shorter toast, disabled. At 2:11 PM ET bb75 directed activation on the next Account/Progress restack only. 81cf supplied Assembly 6f853b012 and UI 819fdec4. Account already includes the row, dispatch, share handler and friend-code fallback. Activation 655af273a on review/bfbg46-enable-invites changes the switch, comments and focused test only. After fresh review and separate bb75 GO, 81cf must confirm Account installed first and retain that disabled build for rollback. Keep the previous Game build for rollback through 81cf.
3. a1c9 verifies the visible entry and synthetic token landing read-only on Chip. On failure disable again. Report results and record commits. No new invites or redemptions during verification.

Activation QA d921ea29-103d-4e99-a2a5-58dfb5e05096 verified running, finished source GO. Traced Account → Friends & invites → Invite friends through dispatch and fallback; 7/7 invite tests passed independently. Parent ran syntax, diff and 15/15 Account + invite checks. Friends suite with archived UI 819fdec4 and offline Aqua: 23/24 on both unmodified parent and candidate. Test 24's isolated menu fixture lacks bindMenuTypeface (assembly e02jf); not a new failure. bb75 approved 655af273a at 2:20 PM ET as a separate Latest step after Account/Progress. Handed to 81cf for install with disabled rollback and a1c9 for the read-only check. Installed results above. Fix e02jf separately to restore the missing test coverage; the fixture fails consistently but does not affect the running Game.

Website staging QA 60c23b14-6495-4b98-a20a-f03d1b97c7d4 verified running, finished GO. Follow-up aerobeat-web-ui-5853 covers failed intermediate copies before full sync.

Superseded isolated draft on 1d806670d: seven invite tests passed. `node --test test/integration-friends.test.js` failed before any Friends assertions with `ERR_MODULE_NOT_FOUND` for `@aerobeat/web-ui` during Node module linking. The detached worktree lacks the UI package; this is not a handler assertion or runtime failure. No code fix attempted. The matching dependencies were used for the restacked tests above. The draft was discarded.
