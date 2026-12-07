# Aero sky-only before/after review

This self-contained static bundle compares the prior qualified sky-only mountain with accepted art iteration 11. It preserves actual build captures, not a second scene renderer or a release.

- After producer: `50ed679d10f5d6774d0f4d63f1aa72f4a1d0fcbb`.
- Before producer: `b3040b241e121b35318d306924c258ef33b029f2` (the prior qualified bundle's exact after images).
- Entry: `index.html`.
- Local dependencies: `review.css`, `review.js`, `evidence-summary.json`, and all 17 PNGs in `images/`. No external libraries, fonts, image URLs or parent-document dependencies.
- Existing destination: `/review/aero-sky-only/`; existing index card: **Aero sky-only theme (before/after)**.
- Owning plan: `.plans/2026-12-07-aero-rock-art-loop.md`; parent-owned Bead `aerobeat-web-assembly-t0av1`.

## Qualified publisher handoff

The parent integrates and pushes this qualified bundle, then supplies its artifact pin to bsgen owner6364 under the existing C4-approved publication lane. Static-bundle validation does not prove the installed page. CSS is byte-exact, including the global 44px controls; layout, controls and seven gallery slots are unchanged.

After the parent authorizes the existing publication handoff, copy the complete bundle without changing PNG bytes or unrelated cards. The artifact commit identifies the bundle; the producer pin above identifies the rendered source. Published-page verification remains the publisher's job: five view choices, Before / After / Side-by-side controls, source labels, changing camera explanations, full-resolution originals, desktop/mobile layout, all local references and no page errors. No published-page verification was rerun in this static-only refresh.

## Read the pictures honestly

Iteration 11 replaces the old photo-versus-stylized split with coherent pale faceted stone, continuous supported turf and a thin opaque rooted contact. Fresh independent critics U66cd17a0 and V3560ecc8 ACCEPT at 8.5/10 and 8.1/10. Both report no significant formation/contact defect and no meaningful bounded improvement. This is independent art consensus, not human approval.

World-west and world-lateral have exact matching recorded eye positions, per-eye projections and view-projection matrices against the prior report's `baseline-pose-world-west/lateral`. Head poses are `(0,1.6,0,90,5)` and `(2,1.6,0,90,5)`; vertical FOV is 70°. Before time is 18s and after time is 20s. Camera-exact does not mean same-state or pixel-fidelity equality. Isolated front/side/TOP are independently fitted to each asset's bounds; their cameras differ and they are explicitly not pixel-aligned. Native frames place left/right eyes side by side. Inspection cameras may leave the playable envelope; open backing and conservatively pruned crown are intentional.

### Exact image mapping

Copy the OLD bundle `after-{west,lateral,front,side,top}.png` to corresponding `before-*` BEFORE replacing after files. These are b3040b2 originals, not relabeled 8e61577 baseline images. The old 8e61577 comparison and unfinished-art qualification remain historical in Git artifact `2b1ff688bb59e86b314b9e769131590f14daf954`.

New after images come unchanged from project `.review/qa6qe-capture/aero-rock-art/iteration-11/`:

| Bundle after image | Actual source PNG |
|---|---|
| west | world-west.png |
| lateral | world-lateral.png |
| front | mountain-front.png |
| side | mountain-side.png |
| top | mountain-TOP.png |
| endpoint | south-ground.png |
| low | ground-low.png |
| threequarter | mountain-threequarter.png |
| back | mountain-back.png |

`after-menu.png` is the unchanged `normal-menu-native.png` from `.review/qa6qe-capture/aero-rock-art/final-affected/`.

The original seventh BACK slot is preserved: `after-back.png` now uses the exact current iteration 11 `mountain-back.png`, recorded nonblank with GL0. It shows intentional open backing, not a closed solid or a new gameplay hole. No bridge slot is added.

`after-train-later.png` and `after-city-train.png` retain their original bytes and are individually labeled **PRIOR b3040b2 supplements**, not new iteration 11 proof. The prior 5s train was identifiable; the 18s north-facing train remains unproven. City three-quarter was blank/unusable; the full all-angle scenery gate remains pending under follow-up `aerobeat-web-assembly-yqnv0`. The old real-buffer train journey's 21 checks are historical, not rerun. No new train/city acceptance is inferred.

## Fresh checks and limits

Actual iteration 11: 22 nonblank native frames, GL0/errors[], four exact runtime source modules and eight post-update mist checks at frame123/time20. Final affected QA passes 432 finite same-iteration-generator cliff-only pruning references plus 432 exact current/current controls, with zero missing/added pixels or bad controls and matched actual eyes/state. Current 745 triangles =384front+320slope+41sides; unpruned824 =384+320+120; 79 removed and nine crown triangles retained. Finite samples do not prove every continuous pose; city/bridge/train were not rerun.

One normal-scene meter: 8.0952s /36 samples, 39,660 triangles, 77 enabled-visible mesh-instance proxy, 92,476,812 texture bytes (88.193MiB), 2,061,317 core bytes and 2,083,769 total asset bytes. All are strictly below the unchanged 100k /80 /96MiB /8MiB /25MiB caps. Separate raw engine draw diagnostic104 is NOT ≤80. See the self-contained `evidence-summary.json` for current results and distinct historical results.

This was shared CPUs8–15/8GiB/one OWN browser with permitted foreign Layouts work, not exclusive GPU timing. Physical Quest comfort, sharpness and timing; installed Root; human art approval; balloon/text follow-ups; default promotion and release remain separate. The historical 24.38ms GB10 proxy warning is not waived or relabeled a hardware pass.
