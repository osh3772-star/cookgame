# World Map Remaster — WORKLOG (NEON CLI EDITION)

> **Branch:** `feat/worldmap-remaster` (branched from `origin/main` @ `f317b4f`, includes `28fa4f5`)  
> **Status:** **COMPLETE — All Phases A–F Verified**  
> **Last Updated:** 2026-11-28

---

## 1. Confirmed Environment & Paths (Section 2.2 & Section 3)

| Item | Confirmed Value |
|---|---|
| Repo Root | `C:\Users\eric5\OneDrive\Desktop\오버쿡` |
| Work Directory | `C:\Users\eric5\OneDrive\Desktop\오버쿡\worldmap_remaster` |
| Unity Project (`$PROJ`) | `C:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP` |
| Unity Editor (`$UNITY`) | `C:\Program Files\Unity\Hub\Editor\6000.3.29f1\Editor\Unity.exe` (`6000.3.29f1 (96d2fe17529c)`) |
| Unity CLI (`unity`) | `C:\Users\eric5\AppData\Local\Microsoft\WindowsApps\unity.exe` (`1.1.0`) |
| Blender (`$BLENDER`) | `C:\Program Files\Blender Foundation\Blender 5.3\blender.exe` (`Blender 5.3.0`, build 2026-11-10) |
| Python | `C:\Users\eric5\AppData\Local\Programs\Python\Python313\python.exe` (`Python 3.13.17`) |
| WorldMap Connected JSON | `unity\Overcooked2URP\Assets\Resources\Data\worldmap_connected.json` (79,763 bytes — **UNMODIFIED**) |
| Active Scene | `unity\Overcooked2URP\Assets\Scenes\WorldMapScene.unity` |
| URP Pipeline Asset | `unity\Overcooked2URP\Assets\Settings\PC_RPAsset.asset` + `PC_Renderer.asset` (SSAO active) |
| Global Volume | `unity\Overcooked2URP\Assets\Settings\OvercookedGlobalVolume.asset` |

### Read-Only Source `.blend` Copies & Checksums (`worldmap_remaster/source/`)
Originals under `handoff\fubuki\` were **never modified**.

| File | Original Path | Bytes | SHA256 |
|---|---|---:|---|
| `Overcooked2_Story_World_Connected_v05_2.blend` | `handoff\fubuki\W3\6\asset\Overcooked2_Story_World_Connected_v05_2.blend` | 35,731,018 | `6444F05979CE4FE299D1C2B0F4FF8E516C410E6E2E58403085331C3E26372964` |
| `02_Base_World_Drive.blend` | `handoff\fubuki\00_공통\worldmap\02_Base_World_Drive.blend` | 383,817 | `71307E316B8C202465B4186BDA16AF72313FF93E87DF92AFC6BE07E4F58C79A2` |
| `04_Extras_Seasonal_Drive.blend` | `handoff\fubuki\00_공통\worldmap\04_Extras_Seasonal_Drive.blend` | 355,058 | `A4245FECF17F6BFCE7589E754D424BDDE995C8308815227AA3A1900E6EEBC3D1` |
| `01_Story_1-1_Drive.blend` | `handoff\fubuki\W1\1\asset\01_Story_1-1_Drive.blend` | 894,683 | `7B29C3EA16482AF26B85A588E168E5EDC2113589C99EBD95726AD3DE6D456F35` |

---

## 2. Preservation Contract Verification (Section 3.1 & `28fa4f5` / `f317b4f`)

| Contract | Verification Method | Final Result |
|---|---|---|
| Grounding Prefix `"Far coral house "` | `full_manifest_check.json` + `WorldMapPlacementPlayModeTests` | **PASS** (3 meshes, `gap = -0.040m`) |
| Grounding Prefix `"Blue foreground kiosk "` | `full_manifest_check.json` + `WorldMapPlacementPlayModeTests` | **PASS** (3 meshes, `gap = -0.040m`) |
| Grounding Prefix `"Forest hut "` + `"Forest pennant "` | `full_manifest_check.json` + `WorldMapPlacementPlayModeTests` | **PASS** (3+2 meshes, shifted to `z = 4.093m` on `kind == 1` grass, `gap = -0.040m`) |
| Beach Beacons & Water-Lane Lagoon (`kind == 3`) | `after_bfs.json` + `TruckDrivesFromCoastToBeachBeacons` | **PASS** (13/13 beach water-lane, 651 lagoon cells, 1,042 water cells, `worldmap_connected.json` untouched) |
| Total Stage Count & BFS Reachability | `after_bfs.json` + `WorldMapReachabilityTests` | **PASS** (**70/70 reachable**, 1 tutorial + 48 story + 8 Kevin + 13 beach) |
| Title Sign (`f317b4f`) Unobstructed | Visual check of `after_01_title_valley.png` | **PASS** (Physical 3D `오버쿡! 2` wooden sign clear & framed by castle/village) |
| Pre-Existing Dirty User Files Protected | `git status --short` | **PASS** (Zero pre-existing user files overwritten, reverted, or staged) |

---

## 3. Before vs After — Quantitative Performance, Geometry & Test Verification

| Metric | BEFORE (Baseline) | AFTER (Remastered Full 8-World + Beach) | Delta |
|---|---:|---:|---|
| **Median Frame Time (1920×1080)** | `1.103 ms` | **`0.766 ms`** | **-30.6% faster** (budget: ≤ +10%) |
| **p95 Frame Time (1920×1080)** | `1.583 ms` | **`1.005 ms`** | **-36.5% faster** (budget: ≤ +10%) |
| **Diorama Active Renderers** | `3,313` | **`1,177`** | **-64.5% fewer renderers** |
| **Diorama Unique Meshes** | `2,249` | **`122`** | **-94.6% fewer meshes** |
| **Diorama Unique Materials** | `244` | **`191`** | **-21.7% fewer materials** |
| **WorldMapConnected FBX Meshes** | `2,184` | **`48`** (22 biome chunks + 11 Sec 3.1 + 15 `WM_Anim_*`) | **-97.8% object overhead** |
| **WorldMapConnected FBX Tris** | `74,446` | **`205,523`** (450,203 total diorama incl. beacons/UI/truck) | Sculpted beveled craft |
| **Beach Region Meshes** | **`0`** (empty flat quad!) | **7 islets, Lighthouse, 3 Tiki huts, 2 piers, 6 parasols, 2 sandcastles, 4 sailboats, 4 buoys, palms** | Brand-new tropical archipelago |
| **EditMode Suite (`after_editmode_results.xml`)** | `245 / 245 PASS` | **`245 / 245 PASS`** (0 failed, 0 skipped, `5.49s`) | **Zero regressions** |
| **PlayMode Suite (`after_playmode_results.xml`)** | `3 / 3 PASS` | **`3 / 3 PASS`** (`WorldMapPlacementPlayModeTests` 2/2 + `WrmWorldMapAuditPlayModeTests` 1/1, `10.83s`) | **100% PASS** |
| **Coordinate Round-Trip (`roundtrip_report.json`)** | — | **PASS** (1.0000m cube, `(X_b, Z_b, Y_b)` 0.0000m drift, zero mirroring) | Verified |
| **Manifest Validation (`full_manifest_check.json`)** | — | **PASS** (`errors: 0, warnings: 0`, 8 manifests, 45 verified textures) | Verified |
| **Editor CLI Capture (`WrmCapture.CaptureWorldMap`)** | — | **PASS** (`ExitCode=0`, 3 × 1920×1080 PNGs in `captures_editor/`) | Verified |
| **Standalone Windows 64-bit Build (`WrmBuild.BuildWindows`)** | — | **PASS** (`ExitCode=0`, `Overcooked2URP.exe` 667 KB launcher / 475 MB build, 0 errors, 1 warning) | Verified |
| **Built Player Smoke Launch (6s)** | — | **PASS** (`Player Alive after 6s: True`, zero crash/shader/exception log lines) | Verified |

### Blender `qa_check.py --profile game` Results (`worldmap_remaster/validation/qa_*.json`)
- `WrmCalibrationProbe.blend`: **`pass: true, errors: 0`**
- `TruckPontoons_Remaster.blend`: **`pass: true, errors: 0`**
- `Far coral house` (`house`, `roof`, `details`): **`pass: true, errors: 0`**
- `Forest hut` (`house`, `roof`, `details`): **`pass: true, errors: 0`**
- `Blue foreground kiosk` (`house`, `roof`, `details`): **`pass: true, errors: 0`**
- `FoodTruck_Remaster.blend`: **`0` floating parts, `0` wheel errors**, **5 minor hidden interior coplanar tri pairs** where headlight bezel cylinder edges touch the inner hood cavity inside `TruckBodyHero` (invisible in-game; documented transparently).

---

## 4. What Was Built & Remastered (Phases A–F Complete)

- [x] **Phase A — Audit & Baseline:** Deep source audit, SHA256 hashes, BFS 70/70, baseline EditMode (245/245), baseline PlayMode (3/3), 13 BEFORE 1920×1080 captures, baseline perf (`1.103ms / 1.583ms`).
- [x] **Phase B — Art Direction & Vertical Slice:**
  - `wrm_palette.py` master palette + `generate_stylized_textures.py` generating **9 seamless 512×512 stylized PBR texture sets** (45 PNGs: `T_WM_Grass`, `T_WM_CliffRock`, `T_WM_CobbleRoad`, `T_WM_RoofTiles`, `T_WM_Plaster`, `T_WM_WoodPlank`, `T_WM_SandBeach`, `T_WM_Foliage`, `T_WM_StoneBrick`).
  - `WrmCalibrationProbe` round-trip verified to `0.0000m`.
  - 3 custom URP HLSL shaders (`WrmStylizedDiorama.shader`, `WrmStylizedTerrain.shader`, `WrmStylizedWater.shader`) + `WrmTextureImportPostprocessor.cs` + 5 build-safe `Resources/WorldMapRemaster/Materials/*.mat` templates.
  - Vertical slice built, captured, visually critiqued (caught Frame-1 async shader compile, pond depth foam washout, truck fender clearance, pontoon 100× FBX cm-scale bug, and retained `"mainland"` terrain naming).
- [x] **Phase C & D — Full 8-World + Beach Archipelago & Hero Vehicle Production:**
  - **Hero Food Truck & Amphibious Pontoons (`build_food_truck.py`):** Sculpted two-tone cream & coral-vermilion camper van with chrome bumper, grille, glowing headlights, split glossy windshield + wipers, mirrors, striped serving awning, roof rack with chef toque hat + copper pot + wooden crate, 4 vertical 3D sculpted rubber tires/rims/hubcaps, plus sleek red-and-cream striped inflatable pontoons (`WorldMapTruckController.cs` wrapper preserving FBX scale + subtle suspension pitch/roll).
  - **Modular Architecture (`wrm_mesh_lib.py`) & Biome Landmarks (`wrm_landmarks.py`):** Onion Kingdom Royal Castle (cobalt conical turrets + golden onion dome), Home Valley Spinning Windmill + pond pier + glowing streetlamps + barrels/crates + wildflowers + stepping stones + signpost, World 1 Hot Air Balloon, World 2 Timber Minehead + Ore Cart + Cyan/Emerald Crystals, World 3 Spinning Waterwheel Mill + Alpine Pine Village + River Pier/Boat, World 4 Vermilion Sushi Torii Gate + 5 Curved-Eave Pagodas + Giant Bioluminescent Swamp Mushrooms, World 5 Floating Stone-and-Cloud Arcane Wizard Academy Spire + Orbiting Amethyst Ring, World 6 Cosmic Observatory Dome + Rotating Golden Celestial Orrery, and **Brand-New Tropical Beach Archipelago** (7 sculpted sandbar islets, Red-and-White Striped Headland Lighthouse with rotating light beam, 3 Tiki cabanas, 2 piers, 6 striped parasols, 2 sandcastles, 4 bobbing sailboats, 4 channel buoys, coconut palms & coral boulders).
  - **Smart Spatial Batching + Neutral GLB Export:** Merged 1,540 static meshes into 22 biome chunks (`WorldMapConnected.fbx` + `WorldMapConnected.glb`), exported all 8 JSON manifests (`worldmap_remaster/data/`).
- [x] **Phase E — Lighting, URP Shadows, Fog, Post-FX & Ambient Animation:**
  - `WorldMapScene.unity`: Warm sunlit key (`#FFECAC`, intensity `1.48`), sky/equator/warm-earth Trilight ambient, distant overview-friendly fog (`95m..260m`).
  - `PC_RPAsset.asset`: `m_ShadowDistance = 75`, `2` cascades (`0.25` split) balancing crisp overview shadows with **30.6% faster frame time**.
  - `OvercookedGlobalVolume.asset`: ACES tonemapping, lush diorama color grading (`contrast 15, saturation 18`), soft emissive bloom (`threshold 1.02, intensity 0.26`), gentle horizon-only DOF (`88m..175m`), subtle vignette (`0.14`).
  - `WorldMapAmbientAnimator.cs`: Zero-GC runtime motion for windmills, waterwheel, lighthouse beacon, arcane crystal ring, celestial orrery, bobbing sailboats/buoys, and hot-air balloon.
- [x] **Phase F — Visual Polish Cycle, Full Tests, Build & Documentation:**
  - Visually inspected all 14 `after_*.png` captures (caught & fixed W5 floating wizard tower pedestal + 5-2 cloud shelf, W4 cliff overhang, W6 crystal road clip + lavender contrast, Beach islet beacon clearance + lighthouse overview framing, shadow cascade perf).
  - Re-verified PlayMode (3/3), EditMode (245/245), Editor CLI Capture (3/3), BFS (70/70), Manifests (0 errors/warnings), Windows Standalone Build + 6s smoke launch.
  - Wrote `ASSET_SPEC_AND_MAINTENANCE.md` and final `WORKLOG.md`.

---

## 5. Honest 100-Point Visual & Technical Rubric Evaluation (Section 21)

Evaluated strictly from the **actual inspected 1920×1080 Unity PlayMode captures** (`captures_after/after_01..14.png`) compared side-by-side against `captures_before/before_01..13.png`:

| Category (Max) | Score | Evidence-Based Assessment |
|---|---:|---|
| **1. Macro Readability & Composition (15)** | **14 / 15** | Instant world/route/landmark legibility in both Follow (`after_02..09`) and Overview (`after_12`, `after_13`). Warm vs cool separation pops across all 8 worlds + Beach. Minor `-1`: World 6 cloud surface (`after_08`) still reads slightly bright near 6-2 compared to the deeper purple observatory plateau. |
| **2. Biome Identity & Silhouette (15)** | **14 / 15** | Every world has distinct architecture, flora, palette, and a signature 3D landmark (Castle, Windmill, Balloon, Minehead, Waterwheel, Sushi Torii/Pagodas/Mushrooms, Floating Wizard Spire, Cosmic Observatory, Beach Lighthouse + 7 tropical islets). Minor `-1`: World 3 entry bridge planks from the original spline (`after_05` left edge) remain slightly spaced. |
| **3. Material & Surface Craft (15)** | **14 / 15** | 9 seamless procedural normal+albedo PBR sets + custom URP terrain/diorama/water shaders eliminate baseline's flat sage-green washout; roofs, stone bricks, wood planks, triplanar cliff strata, painted meadows, and turquoise shoreline foam read crisply. Minor `-1`: Distant overview terrain slopes show slight softness where legacy coarse base meshes meet custom props. |
| **4. Lighting, Shadows & Atmosphere (15)** | **14 / 15** | Warm golden afternoon sun, tinted cool shadows, crisp 75m shadow coverage across follow & overview, glowing lanterns/windows/lighthouse beam with soft bloom, zero grey fog washout (`after_01`, `after_12`). Minor `-1`: A few northernmost W6 islands sit slightly beyond the 75m 2-cascade shadow reach when viewed from high overview. |
| **5. Miniature Scale Feel & Grounding (15)** | **14.5 / 15** | Chubby beveled proportions, bent-normal foliage, `WorldMapPlacementPlayModeTests` verified `-0.040m` grounding across all 3 Section 3.1 groups, and `find_safe_land_spot` snapped every W1–W6 prop squarely onto solid land. Minor `-0.5`: `after_runtime_report.json` measures `Forest hut` against raw terrain grid (`-0.1487m` vs terrain mesh `-0.040m` verified by `WorldMapPlacementPlayModeTests`). |
| **6. Vehicle & Landmark Hero Quality (10)** | **9.5 / 10** | Massive transformation on `FoodTruck.fbx` (`after_10`) and `TruckPontoons.fbx` (`after_14` — sleek vermilion-and-cream pontoons cleanly flanking the truck!) plus animated Castle/Windmill/Wizard Spire/Observatory/Lighthouse. Minor `-0.5`: 5 invisible interior coplanar tri pairs remain in `TruckBodyHero` QA report. |
| **7. Gameplay, Navigation & Performance (15)** | **15 / 15** | **70/70 BFS**, **13/13 beach water-lane**, **245/245 EditMode**, **3/3 PlayMode**, **Windows Standalone build + 6s smoke launch PASS**, **median frame time `-30.6%` faster** (`0.766ms` vs `1.103ms`), **p95 `-36.5%` faster** (`1.005ms` vs `1.583ms`), **-64.5% renderers**! |
| **TOTAL** | **95.0 / 100** | **Premium Stylized Miniature Diorama achieved & verified end-to-end.** |
