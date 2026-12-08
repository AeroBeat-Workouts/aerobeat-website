# Actual viewer loading timeout — bounded diagnosis

## Exact observed failure

First actual public desktop run timed out: `page.waitForFunction: Timeout 120000ms exceeded` at viewer readiness, before any GL/image assertions. Independent20second status capture also stayed loading, with no __compReady/__aeroViewer. Pageerrors, console and page-target Log entries were empty. Entry/module/engine/sky/Basis glue/WASM/albedo KTX2/blob-worker responses were200. Normal/rough KTX2 was not requested. This is not proof of CSP failure yet.

## Expected behavior

Published viewer should load actual new maps/decoder, expose ready live world, render nonblank and accept real drag/touch. HTTP200 alone is insufficient installed acceptance.

## Execution path

Actual public HTML → viewer.js → createWorld(theme) → theme cliff.loadRockTextures(ctx) → basisInitialize(blobworker, local glue+WASM) → await albedo Asset load → await normal/rough Asset load → ready world handle. Requests stop after albedo+worker; source cliff.js428–470 awaits asset load/error, so a silent worker rejection could leave this promise unsettled.

## Most likely root cause / alternatives

Root cause NOT yet established. Leading boundary is worker decoder initialization/transcode: albedo request and decoder200 but no subsequent normal map request or ready world. Possibilities: worker rejection/dynamic-eval restriction; decoder initialization bug; software compression/transcode issue. Actual CSP ALLOWS wasm-unsafe-eval/worker blob but does not allow general unsafe-eval. This narrows a hypothesis, not a policy change recommendation. NetworkHTTPstatus failure contradicted by all observed200; still verify exact81closure independently. Headless incompatibility remains possible, not assumed productfailure.

## Previous fixes

None. No source/CSP/product changes, no retries disguised as fixes. First bounded diagnostic added observational console/Log capture only and reproduced loading state.

## Unknowns and proposed verification

A second short diagnostic attached read-only error/rejection listeners to the actual spawned worker: these also remain empty. No cause was established. Independentcomparison/81file closure subsequently passed all81exactHTTP files and30states. Parent/source owner must now distinguish decoder initialization/transcode/software behavior; no more speculative retry or policy widening by QA.

## Minimal reproduction

Open actual `/review/aero-sky-only/vr/` in assigned contained ARMsoftwareChromium; wait for existing __compReady/statuserror. It remains loading120seconds. Native hardware and source local-built success conditions are not independently established here.

## Recommended fix

None yet; report observed boundary to source owner. Any fix belongs in source or explicitly authorized publication policy after actualcause is known, not a silent QA bypass.

## Debugging record

Problem: current public viewer not ready.
Observed symptom:120sloading;albedo+decoder200,no normalKTX2/ready.
Root cause:unknown;worker initialization/transcode boundary suspected.
Evidence:attempt1/result.json;viewer-loading-diagnostic.json/png;cliff.js428–470.
Failed approaches:none;diagnostics only.
Corrective action:observe actualworker errors;continueindependentcomparison.
Verification test:workerrejection vs decode progress;then affected public viewer only.
Related components:PlayCanvasBasisworker/localrockKTX2/loadRockTextures/createWorld.
Remaining uncertainty:policy vs decoder vs software path; no physicalQuestclaim.
