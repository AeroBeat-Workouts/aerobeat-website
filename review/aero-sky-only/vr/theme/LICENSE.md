# Licence

## Theme code

Licence pending. Do not publish or redistribute this theme as a released package until the AeroBeat web licence decision is recorded.

## Third-party assets

| File | What | Source | Licence |
|---|---|---|---|
| `fonts/selawk.woff2`, `fonts/selawksb.woff2`, `fonts/selawkb.woff2` | Selawik Regular, Semibold and Bold: Microsoft's open, metric-compatible fallback for Segoe UI, the Windows Vista/7 system face | GitHub `microsoft/Selawik`, release 1.01, `Selawik_Release.zip`: https://github.com/microsoft/Selawik/releases/tag/1.01 | SIL Open Font License 1.1, Reserved Font Name "Selawik". Full text: `fonts/SELAWIK-OFL.txt` (from the repo's `LICENSE.txt`) |
| `assets/sky/aero-kloofendal48-upper.jpg` | Native4096×1024 photographic upper sky, copied byte-for-byte from Frutiger Aqua | Poly Haven, Kloofendal48d Partly Cloudy (Pure Sky), Greg Zaal (photo) and Jarod Guest (sky edits). https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky. Aqua cropped/downsampled the8K tonemapped JPEG. Aero does not re-encode or enlarge it. | CC0 1.0, https://polyhaven.com/license |
| `assets/sky/frutiger-aero-360-V4d.jpg` | Generated composition and CPU geometry/placement mask. Current rock color and sky/glass reflection do not use this painting. | Generated for this project with FLUX.2 klein 4B and a 360° panorama LoRA; painted train and a ghost tower removed, wrap seam and upper sky regenerated with the LoRA; Lanczos 2× upscale (`aerobeat-web-assembly/design/theme-concepts/frutiger-aero-360-v4/`) | Models: FLUX.2 klein 4B Apache-2.0; 360° LoRA Apache-2.0 |
| `assets/train/train.png` | Historical alpha train side view, not the current three-car geometry | Generated for this project with FLUX.2 klein 4B (`aerobeat-web-assembly/design/theme-concepts/frutiger-aero-360-v4/train/`) | Model: FLUX.2 klein 4B Apache-2.0 |
| `assets/rock/rock_face_03_*` | Rock Face03 photographic albedo, OpenGL normal and roughness inputs; two compressed runtime KTX2 maps | Poly Haven, Dario Barresi (photography), Rico Cilliers (processing), https://polyhaven.com/a/rock_face_03. Exact downloads, transformations and runtime/input distinction: `assets/rock/README.md`. | CC0 1.0, https://polyhaven.com/license |
| `assets/rock/basis/basis.wasm.js`, `basis.wasm.wasm` | Local Basis Universal texture decoder, byte-identical to the PlayCanvas2.21.4 example decoder | Binomial LLC, https://github.com/BinomialLLC/basis_universal. Exact versions/hashes: `assets/rock/README.md`. | Apache License2.0. Full notice and terms: `assets/rock/basis/LICENSE`. |
| `docs/iteration-2-reference/` | Original photographs and board used only for modelling comparisons, not pasted onto runtime models | Per-photo authors, source URLs and license links in the main, architecture and nature `SOURCES.md` files | Per-photo licenses apply; see those source lists. |
| `assets/cards/`, `assets/cards-recommended/` | Scenery cards | FLUX.1-schnell concept images generated for this project; cutouts by BiRefNet | Apache-2.0 / MIT |

Apart from the listed assets, geometry and effects are built in code at startup:

- Separate shaders draw the photographic sky and the bounded land/water meshes. The cliff is a deep open-backed indexed mesh; flowers use real stems, petals and domed centres. No grass/flower atlas is rendered.
- Canvas 2D paints the existing hot-air balloons and panel content (cover art and Selawik type).
- GLSL shaders draw the frosted-glass panels and the Play gel, the waterfall, ripples, the ambient soap bubbles with their pop (droplets and ring) and the wrist dew drops.
- The water noise texture is built from periodic sines.

## Runtime content and dependencies

- Playlist names, song names and covers are content supplied by the game at runtime (the demo uses the prototype BeatSaver playlists from `aerobeat-web-assembly/design/hand-ui/assets`).
- PlayCanvas (MIT) is a development dependency passed in by the shared menu runtime. The standalone review viewer bundles pinned PlayCanvas2.21.4 and its MIT license at `lib/PLAYCANVAS-LICENSE`.
- `iwer` (Immersive Web Emulation Runtime, Meta, MIT) is a test-only development dependency used by `tools/xr.mjs` to emulate a Quest 3; it is injected into the test page and never shipped.
