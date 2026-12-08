# Sky-only photograph and historical world reference

## Native photographic sky

`aero-kloofendal48-upper.jpg` is the exact4096×1024 JPEG used by Frutiger Aqua. Derrick praised Aqua's sky in VR, and Coordinator434 approved this CC0 source for Aero. It is234395bytes, SHA256`611faeae3baf0d832743d8b12ca6bb7494234e27ce36eacdb69e100253023b7f`.

Source: Poly Haven's **Kloofendal48d Partly Cloudy (Pure Sky)**, photographed by Greg Zaal and edited by Jarod Guest. https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky. CC0: https://polyhaven.com/license. Aqua cropped the upper hemisphere from the8K tonemapped photograph and downsampled it to4096×1024. Aero copies those JPEG bytes unchanged. No generation, enlargement, additional JPEG encoding or GPU block compression occurs.

`src/sky.js` uses RGBA8, linear sampling, no mipmaps:16MiB. The sky shader matches Aqua's projection and colour grade. Yaw-only lookup aligns the sun to Aero's120-degree bearing while preserving a level horizon; lighting elevation45.9703degrees matches the photo.

**December7 sky-only candidate:** the photograph now supplies the sky at every elevation. The old18–26-degree blend and painted lower skyline are removed. Below real ground surfaces is only sky-coloured atmospheric haze, not painted land. Water reflects the same native sky. The small CPU-blurred glass environment uses the clean photograph and plain ground colours, never an inpainted world image.

## Historical V4d reference, not the runtime sky

`frutiger-aero-360-V4d.jpg` remains the4096×2048 source reference for landmark bearings, the rock's bounded upper crop and the original placement mask. It is **not** drawn on the sky, distant floor or water. All mountain/slope/city/bridge forms are independent real meshes in the December7 candidate. North is at image centre; east is right. V4d repaired the wrap seam, regenerated clouds above22degrees and removed the ghost tower and painted moving train. No humans or animals appear.

This reference was generated at2048×1024 with FLUX.2 klein4B and the360-degree LoRA, then enlarged with Lanczos. It is not native4K generation. No new generated art was used for the December7 iteration.

## Rejected compression candidates

An8192×4096 Lanczos/sharpened ETC1S candidate added no recovered detail and showed blocks in actual stereo. It used16MiB for the sky but107.46MiB across the whole page, exceeding96MiB. The original-detail4K UASTC candidate was superseded by Derrick's Aqua-pipeline request. Neither KTX2 candidate nor a Basis decoder ships. No learned upscaler ran; rejected assets remain only in the project review area.

## Validation

Review actual native stereo detail, zenith and wrap seam at30-degree field of view, with no doubled objects or patch boundaries. Check that all sky lookups are sky-only and the continuous real mountain/slope meets the floor/water from the allowed play area. Whole-page texture allocation remains limited to96MiB; downloads8MiB core/25MiB total. Declared size alone is not a sharpness verdict.

Previous-current multiview evidence is in project `.review/qa6qe-capture/cliff-multiview-dec7/`; the new candidate's actual QA is `.review/qa6qe-capture/sky-only-dec7/`. Source checks pass; final native QA, physical Quest, hardware timing and human art disposition are separate. See `.plans/2026-12-07-sky-only-world.md` for current results, not the superseded December6 photo-transition review.
