# Rock Face 03 — photographic material and compressed runtime package

Real photographic scan maps, not generated artwork or a scene photograph pasted on a mesh. The approved geological reshaping preserves the mountain placement, seven original joins and three rock draws. Packing/source checks alone do not prove realism, GLSL linking, VR appearance or the full-theme memory cap.

## Source and license

- Asset: [Rock Face 03, Poly Haven](https://polyhaven.com/a/rock_face_03).
- Maps: **CC0 1.0 Universal**, public-domain dedication. [Poly Haven license](https://polyhaven.com/license); [CC0 legal code](https://creativecommons.org/publicdomain/zero/1.0/legalcode).
- Photography: **Dario Barresi**. Processing: **Rico Cilliers**.
- [Asset metadata](https://api.polyhaven.com/info/rock_face_03); [file metadata/download API](https://api.polyhaven.com/files/rock_face_03).
- Retrieved December 7, 2026. Weathered, cracked rock patch approximately **2.7 × 2.7 m**. Published maximum resolution16384².
- Poly Haven's [FAQ](https://docs.polyhaven.com/en/faq) explains photographic methods and excludes procedural/generative-AI textures. Its [scan workflow](https://blog.polyhaven.com/photoscanned-texture-creation-process/) describes the collection's capture process, not an asset-specific capture report.

Downloadable assets are CC0. Website screenshots, logos and example renders are not automatically CC0; no website render is shipped here.

## Retained photographic inputs — NOT runtime duplicates

The reference board points to the diffuse JPEG and the packer needs these genuine inputs. **Do not copy these JPEGs into the production viewer package.** None is referenced by the production loader.

| Input | Pixels | Retained JPEG bytes |
|---|---:|---:|
| `rock_face_03_diff_2k.jpg` | 2048² | 1,949,698 |
| `rock_face_03_nor_gl_2k.jpg` | 2048² | 2,459,046 |
| `rock_face_03_rough_1k.jpg` | 1024² | 288,389 |
| Total reference/input JPEGs | | 4,697,133 |

JPEGs were reencoded with Pillow, quality92, 4:4:4 (`subsampling=0`), optimized Huffman coding. No resize, recoloring, painting, synthesis or normal-channel changes. Original downloads and API-verified MD5:

- [2k diffuse](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_face_03/rock_face_03_diff_2k.jpg), 3,814,362B; `657add9e8a8dffaeed19bdfc58078b59`.
- [2k GL normal](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/rock_face_03/rock_face_03_nor_gl_2k.jpg), 4,473,242B; `279b33e71ae6275cafa24e6597024c98`.
- [1k roughness](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rock_face_03/rock_face_03_rough_1k.jpg), 638,904B; `bbb2c7dafde3f81808fa7404d4527a56`.

## Production runtime files

Copy exactly these four binary/code files, preserving paths, plus the decoder license in distribution notices. No JPEG/PNG fallback is loaded.

| Runtime file | Format / dimensions / mips | Download bytes | Compressed GPU mip bytes |
|---|---|---:|---:|
| `rock_face_03_albedo_2k.ktx2` | ETC1S+BasisLZ, RGB2048²,12mips | 847,653 | 2,796,216 at4bpp |
| `rock_face_03_normal_rough_2k.ktx2` | UASTC RDO+Zstd, RGBA2048²,12mips | 4,480,325 | 5,592,432 at8bpp |
| `basis/basis.wasm.js` | CSP-safe Basis WASM glue | 58,657 | CPU code, not GPU texture |
| `basis/basis.wasm.wasm` | Basis transcoder WASM | 611,602 | CPU code, not GPU texture |
| **Runtime total** | | **5,998,237** | **8,388,648** |

Mip counts include minimum4×4 blocks at1×1 and2×2, not a rounded4/3 estimate. Albedo transcodes to ETC2_RGB/ETC1 or BC1/DXT1. Normal+roughness transcodes to ASTC4×4, ETC2_RGBA or BC3/DXT5. All supported combinations have the table's memory total. Temporary decoder CPU heaps are not GPU textures; actual runtime still needs the engine meter.

All three GL normal channels remain at2k resolution (lossy compression precision is measured below). Alpha contains actual1k roughness, Lanczos-filtered to the normal's2k grid; no new roughness detail is claimed. Shader reads alpha from the same normal samples, reducing total triplanar scan reads9→6. Normal mips are renormalized, roughness filtered linearly. Encoder flips all channels together once (`-y_flip`) to bottom-origin UVs for OpenGL+Y normals. Compressed textures use `flipY:false`; no green-channel inversion.

Albedo packing/mips use sRGB metrics/filtering. Normal/roughness use `-linear -normal_map -renorm -mip_renorm`. Both runtime textures use **linear GPU formats / `srgb:false`**: the custom shader manually decodes albedo and encodes final color. Normal/roughness never receive gamma decoding. This avoids double-sRGB conversion across Quest and software Vulkan.

## Loader and budget contract

`loadRockTextures(ctx)` keeps its public API. It uses PlayCanvas2.21.4 `pc.basisInitialize`, `pc.Asset` and **existing** `ctx.app.assets`, `ctx.device`, `ctx.pc`. Shared menu and viewer adapters both expose these; no context addition. All URLs are local `new URL(..., import.meta.url)` dependencies. Loader rejects missing WASM, devices without ETC2/S3TC, unsupported/uncompressed formats, changed dimensions or oversized per-map allocations. It never falls back to JPEGs or uncompressed16/32bpp textures.

Await once in theme loading; pass returned `{albedo,normal,roughness}` as `textures` to `buildRockCliff`. **`roughness === normal`**: two channels share one allocation. Caller owns disposal; destroy only unique textures: `new Set(Object.values(textures)).forEach(t => t.destroy())`. Loader Asset entries are removed after loading; lifetime transfers to the theme. Three rock parts share one material/two unique textures.

**8MiB core,25MiB viewer total and96MiB GPU caps remain hard.** Rate-distortion optimization (RDO) plus stronger lossless Zstd reduces the normal package by **808,750B**, from5,289,075B to4,480,325B, without removing channels, dimensions or mips. The four runtime data/code files total5,998,237B; this README and decoder license are also counted. The immutable fifth review build has59files/core8,089,187B/total13,550,800B before final documentation/preview refresh. The normal builder must recount the final payload. Reference JPEGs never enter runtime downloads.

RDO reduces download bytes, **not GPU allocation**. The actual fifth full-menu8.270second resource check passes:63,559triangles,76canonical enabled-visible mesh instances and99,292,596allocated texture bytes (94.692799MiB), with errors[]/GL0 and two actual nonblank eyes.36samples is the observed count, not a required minimum. All63allocated GL textures sum exactly to the engine counter. Rock maps use native2k/DXT1+DXT5,12mips each:2,796,216+5,592,432=8,388,648B. Total texture headroom is1,370,700B after the existing RGBA8-to-R8 mask optimization. C4 clarified that these shared terrain maps bind the96MiB total cap, not the8MiB standalone-hero-prop cap; no bytes are rounded away and no mip tail is removed. This resource check is IWER/software Vulkan, not physical-headset timing or final coverage/publication acceptance.

## Reproduce packing / decoder provenance

Run `python3 tools/pack-rock.py /absolute/path/to/basisu`. Requires Pillow and **Basis Universal1.16.3**. Used the Linux x64 SSE binary from [@gpu-tex-enc/basis1.16.4](https://registry.npmjs.org/@gpu-tex-enc/basis/-/basis-1.16.4.tgz), Apache2.0; no encoder/package dependency at runtime. The tool records flags, combines normalRGB+roughnessA and checks2k/12mip KTX2 headers. No source JPEG is resized down. Final normal flags add `-uastc_rdo_l 4.0 -uastc_rdo_d 8192 -uastc_rdo_b 20 -uastc_rdo_m -ktx2_zstandard_level 19`. The larger smooth-block error scale protects low-frequency regions; single-thread RDO is deterministic. Zstd itself adds no pixel loss. Bounded trials at lambda0.5 and2.0 saved198,637B and480,207B respectively, insufficient for requested payload headroom; lambda4.0 met the target. RDO is lossy: the measured precision below is the tradeoff, not a claim of identical pixels.

The original decoder came from the project's retained `.review/qa6qe-basis` pair, matching PlayCanvas2.21.4 engine [glue](https://raw.githubusercontent.com/playcanvas/engine/v2.21.4/examples/assets/wasm/basis/basis.wasm.js) and [WASM](https://raw.githubusercontent.com/playcanvas/engine/v2.21.4/examples/assets/wasm/basis/basis.wasm.wasm). Basis Universal, Copyright2019–2022 Binomial LLC, **Apache License2.0**; full license remains in `basis/LICENSE`. [Upstream source](https://github.com/BinomialLLC/basis_universal).

**Modified file notice, December8,2026:** AeroBeat locally modified `basis.wasm.js` to support the existing strict Content Security Policy. Three Embind/Emval string-generated binding functions now use ordinary closures, retaining argument checks, receivers, conversions, return values, cleanup and constructor semantics. Global lookup uses existing global objects instead of compiling a function; the obsolete construction helper was removed. The modified file carries its own prominent notice. This is a local glue patch, not a claim of byte identity with upstream or a new upstream build. WASM, maps, loader, formats, all12mips, materials, geometry and policy remain unchanged. `tools/pack-rock.py` writes only maps and does not overwrite this decoder.

Verified decoder SHA256:

- Original retained/upstream glue(60,106B): `82143c2193310331a3186530cc1615950f5ddd4d308aa6a25d82ad1d5933c624`.
- Modified CSP-safe glue(58,657B): `c2e44bc1aba740a85d260fc79d409387c82972050ab61b9bf8783ce584859422`.
- Unchanged WASM(611,602B): `70ed1e72dea7132706ee4e8637d9fc1e348ea03bb3a46644372f309067c47eef`.

Focused source regression: original retained glue with JS string compilation allowed initializes; patched glue with string compilation disabled and WASM allowed initializes AND transcodes all12mips of both existing2048² maps. Every compressed mip is byte-identical to the original for albedo DXT1/ETC1-compatible ETC2_RGB and normal/roughness DXT5/ETC2_RGBA/ASTC4×4:60exact mip comparisons, preserving2,796,216/5,592,432B per-map allocations. Additional old/new closure comparisons cover16invoker cases (arity/name/receiver/returns/conversions/direct+stack cleanup and exceptions), method caller/cache/packed offsets, and4constructor cases (zero/multiple arguments, class prototype and returned-object behavior). Syntax and scoped whitespace checks pass. This proves decoder source compatibility/output equality, **not successful public startup**; parent must still rebuild and verify desktop/mobile viewers under the unchanged production policy. No new regression framework or decoder download was added.

A second full packing run produced byte-identical SHA256 for both files (albedo `959542f0c4749ad22c38d0743fdc476cf947311cb210260c2aee598e545b46ca`, normal/roughness `dc1c21552fa399ccc335383b97a2a863e233f45977c5c3065c95db83e5632dec`).

Actual CPU validation: vendored WASM transcoded every12mips to ETC1/BC1 for albedo and ETC2_RGBA/BC3/ASTC4×4 for normal+roughness. All succeeded; output bytes equal the table. Final RDO top-mip CPU decode versus actual flipped JPEG input measured normal angular error mean3.218°,95th-percentile9.985°, max39.143°; roughness-alpha mean absolute error2.697/255, max45/255. The earlier non-RDO package measured mean2.125°/p954.573° and roughnessMAE2.544/255: the size reduction trades some high-frequency normal precision, not resolution or channels.

Actual low-frequency check: after applying the same Gaussian8px filter to real source and decoded pixels, normal direction error is mean0.486°,p951.042°,max5.086°. Roughness-alpha low-frequency MAE is0.1515/255; global mean208.6636 source versus208.6566 decoded. Thus broad normal/roughness variation remains close while fine detail incurs the stated RDO error. This is a numeric packing comparison, **not visual acceptance or BC3/ETC2 artifact approval**. Runtime QA owns target-format precision, lighting and actual memory.

## Approved geological shape / runtime handoff

C4 approved rock reshaping on December7 at23:31 (Bead `aerobeat-web-assembly-xbzs5`). Real N4 informs supported bedding and weathered recesses; N5 informs the steep drop and spray, not dusk color. The editable model remains the existing JS generator. No additional model pipeline or texture assets.

The December8 02:45 native candidate was rejected by critic F for long diagonal shelves and a thin wedge-like ledge. The previous planar-cap change still tied each bed to a fraction of the changing column height. This correction is Bead `aerobeat-web-assembly-cfxvg`; its pre-edit causal diagnosis and source results are in the parent's `corrective-fourth` review folder. The new source is **not yet visually accepted**.

The dry front now uses nine short, staggered outcrop regions at explicit meter elevations. Thick planar risers, short undercuts, differently eroded caps and narrow offset fractures replace the connected height-relative courses. They are connected portions of this same shell, not added rock props, noise or a texture change. Internal column strips receive only the height samples needed for real corners and join without cracks. The original control grid/API remains; its rows no longer dictate dry-face bedding. Shared normals and supported soil/meadow fields remain coherent.

Overall placement, entire basal footprint, all seven exact western joins, full side/crown geometry and q>=0.89crest rows remain unchanged. Rear slope form/material/buffers are untouched in this macroform pass; its remaining visible terrain issue is parent-coordinated separately. The accepted12.8m physical lip,2m shallow feeder, complete ballistic water output and mist profile remain unchanged. Four curved boundary strips and height-aware rear depth remain.

The control grid stays48rock+20slope columns,16rows. Internal dry-face refinement adds224corner samples. Actual runtime front is1975triangles/5925indices; slope640/1920; sides314/942; total2929rock triangles in the same3opaque draws. This is +439triangles/+1317vertices/+44,778GPU buffer bytes versus02:45. The full-reference front has1984triangles; nine new cap triangles have nonpositive standing-plane bounds and are omitted, not retained as invisible diagnostic faces. Every newly constructed retained face has a positive bound (minimum0.1174056m). Normals and soil/meadow values on every retained vertex are exactly the same as the full reference.

Fresh bounds still cover all544crown candidates:486removed,58retained. Retention is strictly `maxFacing>0` over fullR2m/y0.6..2.2standing area, with no hidden-roof exception. Physical feed support is checked against this same generator's full reference before pruning. Elevated outside-envelope crest/back inspection documents intentional omissions; it does not authorize restoring backs. `geometry.shellRings` still exposes five actual boundary rings. Parent native standing coverage remains required.

Signed world triplanar scale stays2.7m with no per-face rotations; projection exponent6 and normal strength0.38 remain. Rock UV.x is continuous supported soil; UV.y is now continuous meadow potential, not a photo lookup or per-draw ID. The genuine grassy shoulder uses the current meadow recipe at all heights, with gentle normal response; the bare main face keeps stone. The actual native unique-colour rear capture conclusively identifies the entire brown foreground wedge as `rock-cliff-slope` (mesh6/640tri), not the separate wind hills. Its artificial2.4/1.8m mid-slope outcrops are removed; the measured ridge, broad concave foot, rounded rise and exact seven joins remain. No overlay or replacement ground hides it. Parent must rerender that same standing rear pose to judge the resulting form/material continuity. Attribution of the separate main-face dark oval remains uncertain. Restrained wet darkening/roughness remain bound to the actual flow/lip/impact/stone toe.

`buildRockCliff` computes water before the shared material. Params remain `uFallTop`(vec3), `uFallFoot`(vec3), `uFallWidth`(float), plus the same `uRockAlbedo`/`uRockNormal` objects. No additional map, material or draw; disposal API unchanged. Receiving-water foam is parent-owned.

Actual summit/lip is[-25.01025345185315,12.8,-4.489691708551288], column51. New pool foot is[-22.725842893950556,0,-4.0796079338911655]. Required full-width launch0.886733m/s plus0.55clearance gives1.436733m/s, flight1.615420s/throw2.320927m. The64-step,3.4m curtain remains continuous; three approach strips share its mesh/material. Total884vertices/1608triangles/4824indices. `centers` remains65gravity points; new `approachCenters` has four ordered feed-to-lip points and `approachLength` is2m. The shallow feed surface begins12.83m and falls3cm to the lip; all39feed vertices have rock beneath in the same generator's full reference before static pruning, with1.93..11.48cm water depth.

F4's targeted material correction is in the active `FS_CREST_FALL`, not legacy `FS_FALL`. Existing RG channels encode wave slopes, not independent density; their old .08+.60*broken opacity made transparent channels dominate the column. The fragment now keeps a coherent cross-width body, with a separately scaled/warped existing-noise sample varying aeration and restrained surface contrast. Unattenuated opacity is.73..85 in the core and.46..58 toward the outer region; the existing soft side/feed masks and progressive impact breakup still attenuate it. Premultiplied output is unchanged. This adds one lookup on the same texture, not a map or draw. Actual normal standing/near/crest/impact stereo judgment remains pending.

The same three rising, spreading depth-tested mist volumes remain: widths8.6/6.2/8m, heights4.6/6/4.8m, centerY1.6/2.4/2.1m and alpha0.40/0.36/0.28. Entire geometry/trajectory/feed/mist output is deep-identical to the frozen fourth macro pass. No new mist draws, colored whole-cliff veil or depth bypass.

CPU/source geometric checks pass: finite/nondegenerate geometry, unit/coherent normals, manifold edge winding, one connected component, entire shared seam, buried endpoints and seven exact original joins; all544fresh crown bounds; every new retained face potentially standing-visible; full-reference retained-vertex normals/soil/meadow equality; zero non-source water/rock crossings. Entire water output, entire slope/side buffers, boundary/basal rows, first columns, protected fall corridor and q>=0.89crest remain exactly unchanged. The parent's unedited test still expects the old fixed front/total counts; those legitimate topology fixtures and front-pruning subset checks need independent parent inspection/update, not weaker geometric gates. Rock buffers are298,758B and water37,936B, combined336,694B (+44,778B versus02:45). Map allocations remain8,388,648B;3rock+1fall+3mist construction stays. Parent owns normal build, whole-theme budgets, GLSL/GL, native multiview/stereo and fresh independent art judgment.

Use retained diffuse JPEG/original download as photographic surface reference. Poly Haven material thumbnails/interactive previews are **renders**, not a whole-mountain photo or scene golden. Capture-process photos are not the approved silhouette. Parent reference board owns whole-formation photography/direction. Critics must inspect actual theme stereo captures beside the unchanged photographic sky and scan references. Packing/source tests grant no art/GLSL/VR/GPU pass.
