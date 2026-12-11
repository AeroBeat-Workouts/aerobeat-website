# Add the approved latest-build review buttons

Status: Executing after872's ready handoff. Owner6364. Bead aerobeat-web-assembly-pq442.

872 confirms both destinations actualHTTP200 at13:20 handoff: latest-game integration entry3830f332…0502e3 (gameca903ee2/UIa2ceca28); latest-ui entryacd81e2c…98004 (mock9b8ebd20/UIa2ceca28). Hashes change automatically; URLs are fixed. Both pages carry latest/untested commit labels. The publisher will read each once before hub mutation, not pin their changing bodies as permanent hub requirements. Use concise first labels 'Latest game (untested)' and 'Latest UI review (untested)', with supplied auto-build warning descriptions. Retain RC disclaimer; fourth 'Latest UI review (checked/WIP)' identifies the existing pinned WIP review, not clean acceptance. Website lane free/current194d8b2 after A3 completion.

## Current decision

C4 at12:10 confirms Derrick now approves FOUR hub cards, superseding his earlier two-button rule. New pipeline Lead872 exclusively owns `/review/latest-game/` and `/review/latest-ui/`. Use these separate prefixes to avoid the existing release writer's `review/latest/ --delete` conflict. No repair watcher or shared-prefix race.

Do not edit or publish the hub until872 confirms BOTH new destinations return actual HTTP200. No polling required; await its addressed ready handoff. Current website Git lane free after Home WIP archive5730c7a. Existing hub is1472B/3c0eddc2 with two links; inspect it again before editing.

## Approved order and labels

Use existing `card` class, no style/layout redesign:
1. Latest game (latest, untested) → `https://www.aerobeat-workouts.com/review/latest-game/integration.html`.
2. Latest UI review (latest, untested) → `https://www.aerobeat-workouts.com/review/latest-ui/`, no query, default Home.
3. Existing Latest release candidate → existing absolute0.1.4 integration URL. Preserve its internal-review/public-not-access-controlled/physical-review disclaimer.
4. Existing Latest UI review (checked/WIP) → existing Home v2 review query. Identify the distinction honestly; current Home is WIP, not clean acceptance.

Source872's proposed latest pair description: rebuilt automatically from newest pushes, may be broken; tests run after each update. Use this only as the pipeline's explicitly supplied behavior, not proof of a test pass. Do not add archive/footer links. Keep old destination pages untouched.

## Execution after ready handoff

1. Read README/status/current hub. Checkpoint and push the plan before changing product HTML. Insert the two latest cards first and retain the two existing destinations in the approved order, with the WIP distinction. No CSS, destination or API changes.
2. Verify source parser exactly4anchors/order/absoluteURLs/latest-untested/WIP wording. Push coherent source before ONEhubHTML upload. Preserve MIME/cache/CSP. Narrow CF only `/review/` and `/review/index.html`, not wildcard.
3. Send actual hub URL and four-link result to C4 and872 early. Verify actual200 body correspondence/aliases and untouched RC1, separateRC2, Home WIP, Rail76, root/stable/other pages. Do not add browser/native/performance acceptance gates to this navigation-only slice.
4. Update this plan/documentation, collect own jobs/scratch, commit/push/upstream verify. Close pq442 and archive this plan when scoped delivery checks pass.

Pipeline code, builds, credentials and automatic uploads remain872-owned. This task only changes the hub after destinations are live. No new credential placement/export, root promotion, RC replacement, public UI redesign or historical deletion. Protect foreignWIP/.tmp/privatefailedhistory. DailyDec11 already completed; Backend2 owns discrepancy follow-up pibkd, no repeat.
