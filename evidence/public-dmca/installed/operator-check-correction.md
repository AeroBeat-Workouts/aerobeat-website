# Operator runner expectation correction

## Exact observed failure
The operator check expected `rejected`, but its final authenticated GET returned `closed`. The preceding GET, POST `/reject` and final GET all returned200. The received legal record was saved before closure.

## Expected behavior
The approved outcome is rejection/closure with audit retained, not a particular new status name. The existing domain uses status `closed` and audit action `rejected`.

## Execution path
One real browser submission returned received ID `n-20261203-417471`. Pico authenticated and reviewed its complete legal fields, then POSTed the approved synthetic rejection reason. The final GET succeeded, but the new runner asserted the wrong status string.

## Root cause
This is a runner-only assumption, not a product defect. Existing `reject` in API567d5ab already sets `status: "closed"`, `rejectedReason`, and a `rejected` audit event. The observed live status matches that source.

## Alternatives
A failed rejection is contradicted by POST200 and the final closed state. A deployment contract drift is contradicted by the same closed-state source contract. The ID and synthetic fields match the browser receipt, excluding an unrelated notice.

## Previous fixes
None. No rejection or public submission has been repeated.

## Unknowns
A fresh read must still verify the retained rejection reason, actor, legal fields and audit event after the assertion correction.

## Minimal reproduction
Reject one received notice through the existing protected endpoint, then incorrectly assert that its returned status is `rejected`.

## Proposed verification
Read only the already-closed synthetic ID. Confirm status `closed`, audit action `rejected`, the exact actor/reason and unchanged legal fields/items. Preserve the previously captured received-state record; do not POST again.

## Recommended fix
Correct the runner's expected state to `closed`. For a closed-record recheck, preserve its initial received snapshot from the previous result and perform no mutation. No product code change is needed.

## Debugging record
Problem: new operator test used the wrong existing status name.
Observed symptom: expected rejected, actual closed after successful rejection.
Root cause: test assumption, not API failure.
Evidence: three200 responses, saved received record, existing reject source.
Failed approaches: none.
Corrective action: expect closed plus rejected audit; read-only recheck.
Verification test: authenticated GET of this synthetic ID only.
Related components: copyright-operator.mjs; existing DMCA reject.
Remaining uncertainty: resolved by the08:47 read-only recheck; CLOSED state, exact rejection actor/reason, original legal fields and audit all passed. The captured initial received record and first failed check/calls are preserved in operator-results.json. No second rejection or public submission occurred.
