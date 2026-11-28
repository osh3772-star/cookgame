# World Map Remaster — Asset Specification & Maintenance Guide

> **Project:** Overcooked 2 URP (`unity/Overcooked2URP`) — Premium Stylized Miniature Diorama World Map Remaster  
> **Toolchain:** Blender 5.3.0 (headless `bpy`) · Unity 6.3 LTS (`6000.3.29f1`, URP 17) · Python 3.13  
> **Git Branch:** `feat/worldmap-remaster` (branched from `origin/main` @ `f317b4f`)

---

## 1. Coordinate, Scale & FBX Import Contract (Verified to 0.0000m)

All Blender sources are authored in **1 Blender Unit = 1 Meter** (`METRIC`, `scale_length = 1.0`, Right-Handed Z-up).  
All FBX exports use the verified Unity preset (`WrmCalibrationProbe` round-trip verified in `worldmap_remaster/validation/roundtrip_report.json`):

- `global_scale = 1.0`, `apply_unit_scale = True`, `apply_scale_options = "FBX_SCALE_NONE"`
- `use_space_transform = True`, `bake_space_transform = False`
- `axis_forward = "-Z"`, `axis_up = "Y"`
- `mesh_smooth_type = "FACE"`, `use_triangles = True`, `use_tspace = True`, `colors_type = "SRGB"`

Combined with `WorldMapDirector.cs` (`WorldMapConnected.transform.localRotation = Quaternion.Euler(0, 180, 0)`):

```
Blender World (X_b, Y_b, Z_b)  --->  Unity World (X_b, Z_b, Y_b)
```

This is a **1:1 exact match** with `worldmap_connected.json` (`JsonPosToUnity`) with **zero mirroring** and **zero scale drift**.

### Unity `ModelImporter` Rules (`WrmCapture.ReimportWorldMapAssets`)
- `WorldMapConnected.fbx`, `FoodTruck.fbx`, `TruckPontoons.fbx`:
  - `isReadable = true` (**MANDATORY** for `WorldMapDirector.GroundGroupOnTerrain` triangle sampling)
  - `importNormals = Import` (preserves spherical bent normals on foliage/clouds and crisp architectural creases)
  - `importTangents = CalculateMikk`
- **NEVER delete or replace `.fbx.meta` files** — `Oc2AssetCatalog` binds FBX assets by GUID.

---

## 2. Hard Preservation Contracts (Section 3.1 — DO NOT BREAK)

1. **Exact Grounding Object Prefixes in `WorldMapConnected.fbx`:**
   - `"Far coral house "` (`3` objects: `house`, `roof`, `details`) at Blender `(-9.059, -0.907, 0.0)`
   - `"Blue foreground kiosk "` (`3` objects: `house`, `roof`, `details`) at Blender `(5.294, -3.503, 0.0)`
   - `"Forest hut "` (`3` objects: `house`, `roof`, `details`) at Blender `(-4.588, 2.34, 0.24)`
   - `"Forest pennant "` (`2` objects: `pole`, `fabric`) at Blender `(-5.02, 2.48, 0.24)`
   - **Why:** `WorldMapDirector.ApplyHomeValleyPlacementFixes` shifts `"Forest hut "` + `"Forest pennant "` by `+2.13m` in Unity Z (`z ≈ 4.47`, centered squarely on `kind == 1` `0.18m` grass shelf) and seats all 3 groups onto terrain triangles with exact `-0.040m` embed. `WorldMapPlacementPlayModeTests` asserts `gap ∈ [-0.12, -0.01]` and `hutBounds.center.z > 3.2f`.
   - **Rule:** Never merge these prefixed objects into biome chunks! `merge_static_chunks(protected)` explicitly skips them.

2. **Navigation Grid & Stage Count (`Assets/Resources/Data/worldmap_connected.json`):**
   - **Read-only gameplay contract** — never alter stage IDs, counts (`70` stages: 1 tutorial + 48 story + 8 Kevin + 13 beach), or beach lagoon water-lane cells (`kind == 3`, 651 lagoon cells).
   - Always verify `check_bfs.py` reports **70/70 reachable** and **13/13 beach water-lane**.

3. **Animated Landmark & Prop Naming (`WorldMapAmbientAnimator.cs`):**
   - `merge_static_chunks` skips all objects starting with `WM_Anim_`.
   - Supported runtime prefixes:
     - `WM_Anim_WindmillBlades_*` (rotates around local Z)
     - `WM_Anim_Waterwheel_*` (rotates around local X)
     - `WM_Anim_LighthouseBeacon_*` (rotates around world Y)
     - `WM_Anim_ArcaneRing_*` (rotates around world Y)
     - `WM_Anim_Orrery_*` (rotates around world Y)
     - `WM_Anim_Boat_*` / `WM_Anim_Buoy_*` (gentle sinusoidal water bob + roll)
     - `WM_Anim_Balloon_*` (gentle vertical hover)

4. **Hero Vehicle Contracts (`WorldMapTruckController.cs`):**
   - `FoodTruck.fbx` must keep root `vehicle_root`, hero body `TruckBodyHero` (signals controller to skip legacy half-disc cylinder replacement), and 4 wheel pivots `Wheel_L_fore`, `Wheel_R_fore`, `Wheel_L_aft`, `Wheel_R_aft` spinning around local X. Forward direction is Blender `+Y` → Unity `+Z`.
   - `TruckPontoons.fbx` contains two streamlined pontoons (`W2 truck flotation pontoon -1`, `W2 truck flotation pontoon 1`). `WorldMapTruckController.BuildPontoons` wraps each prefab child inside a `PontoonSlot_*` pivot to preserve FBX cm→m import `localScale` and `localRotation`.

---

## 3. Shader, Material & Texture Pipeline

### Custom URP HLSL Shaders (`Assets/Art/Shaders/WorldMap/`)
1. **`Overcooked/WrmStylizedDiorama`**: Half-Lambert wrap diffuse + cool/warm shadow tint + tangent-space normal map + vertex-color AO + SSAO + soft Blinn-Phong specular + sunlit Fresnel rim + emissive accents + vertex-color-masked canopy wind sway (`_WindStrength`, works cleanly inside merged biome chunks!).
2. **`Overcooked/WrmStylizedTerrain`**: World-space low-frequency painted meadow variation + biome vertex-color blending + triplanar geological cliff strata on steep slopes (`_CliffSlopeStart..End`) + wet sandy shoreline rim near sea level + URP shadows & SSAO.
3. **`Overcooked/WrmStylizedWater`**: `_CameraDepthTexture` linear eye-depth gradient (`_ShallowColor` → `_MidColor` → `_DeepColor`), dual-layer animated wave caustics, open-ocean Wind-Waker wave crest streaks, depth-scaled animated shoreline foam rings (`_FoamWidth`), and sunlit glints.

### Build-Safe Template Materials (`Assets/Resources/WorldMapRemaster/Materials/`)
Generated deterministically via `WrmCapture.GenerateWorldMapMaterials()`:
- `WrmDioramaBase.mat` (`Overcooked/WrmStylizedDiorama` — energy-conserving wrap diffuse + vertex AO + wind sway)
- `WrmTerrainMain.mat` (`Overcooked/WrmStylizedTerrain` — triplanar cliff normals + cliff-rim overhang + wet shoreline)
- `WrmTerrainBeachSand.mat` (`Overcooked/WrmStylizedTerrain`)
- `WrmStylizedWater.mat` (`Overcooked/WrmStylizedWater` — Voronoi lagoon caustics + dual surf foam + Wind-Waker crests)
- `WrmPondWater.mat` (`Overcooked/WrmStylizedWater` — inland ponds/rivers, `_FoamWidth = 0.06`)
- `WrmSoftParticle.mat` (`Universal Render Pipeline/Particles/Unlit` — atmospheric cherry petals, chimney smoke, fireflies, starlight motes)

Keeping these `.mat` assets in `Resources/` guarantees all custom shaders are always compiled into Standalone Windows builds. `Oc2MaterialStyler.StyleWorldMapMaterials()` routes `MAT_WM_*`, `MAT_Truck_*`, and `MAT_Pontoon_*` FBX material slots onto cached styled instances at runtime.

### Texture Import Rules (`WrmTextureImportPostprocessor.cs`)
All **12 seamless 1024×1024 stylized PBR texture sets** (`T_WM_Grass`, `T_WM_CliffRock`, `T_WM_CobbleRoad`, `T_WM_RoofTiles`, `T_WM_Plaster`, `T_WM_WoodPlank`, `T_WM_SandBeach`, `T_WM_Foliage`, `T_WM_StoneBrick`, `T_WM_Thatch`, `T_WM_StarStone`, `T_WM_MossyStone`) under `Assets/Resources/WorldMapRemaster/Textures/` are auto-configured on import:
- `*_BaseColor.png`: `sRGBTexture = true`, `Default`, Trilinear, Aniso 4, Repeat
- `*_Normal.png`: `textureType = NormalMap`, `sRGBTexture = false` (OpenGL Y+ green channel)
- `*_URP_MetSmooth.png` / `*_AO.png`: `sRGBTexture = false`, `Default`

---

## 4. Directory Layout & Reproducible CLI Rebuild Cookbook

```
worldmap_remaster/
├── WORKLOG.md                         # Execution history, metrics, rubric evaluation
├── ASSET_SPEC_AND_MAINTENANCE.md      # This maintenance specification
├── data/                              # 8 validated JSON manifests (schema 1.0.0)
├── source/                            # Editable .blend sources + read-only originals
├── exports/
│   ├── fbx/                           # Unity-ready FBX exports
│   ├── gltf/                          # Neutral GLB export (WorldMapConnected.glb)
│   └── textures/                      # 45 procedural seamless 512x512 PBR PNGs
├── scripts/
│   ├── blender/                       # Deterministic seeded bpy generators
│   ├── unity/                         # Unity C# & HLSL master copies
│   └── tools/                         # check_bfs.py, validate_manifests.py
└── validation/                        # Captures (before/slice/after/editor), XML, QA JSON
```

### One-Command Deterministic Rebuild (PowerShell)

```powershell
$BLENDER = 'C:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$UNITY   = 'C:\Program Files\Unity\Hub\Editor\6000.3.29f1\Editor\Unity.exe'
$PYTHON  = 'C:\Users\eric5\AppData\Local\Programs\Python\Python313\python.exe'
$ROOT    = 'c:\Users\eric5\OneDrive\Desktop\오버쿡\worldmap_remaster'
$PROJ    = 'c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP'

# 1. Regenerate 9 seamless PBR texture sets (45 PNGs)
& $BLENDER --background --factory-startup --python "$ROOT\scripts\blender\generate_stylized_textures.py" -- `
  --out-dir "$ROOT\exports\textures" --manifest "$ROOT\data\textures_manifest.json"

# 2. Regenerate Food Truck + Pontoons
& $BLENDER --background --factory-startup --python "$ROOT\scripts\blender\build_food_truck.py" -- `
  --truck-blend "$ROOT\source\FoodTruck_Remaster.blend" --truck-fbx "$ROOT\exports\fbx\FoodTruck.fbx" `
  --pontoon-blend "$ROOT\source\TruckPontoons_Remaster.blend" --pontoon-fbx "$ROOT\exports\fbx\TruckPontoons.fbx" `
  --tex-dir "$ROOT\exports\textures"

# 3. Regenerate Full 8-World + Beach Archipelago WorldMapConnected (.blend + .fbx + .glb + manifests)
& $BLENDER --background --factory-startup --python "$ROOT\scripts\blender\build_worldmap_remaster.py" -- `
  --mode full --source-blend "$ROOT\source\Overcooked2_Story_World_Connected_v05_2.blend" `
  --wm-json "$PROJ\Assets\Resources\Data\worldmap_connected.json" `
  --tex-dir "$ROOT\exports\textures" `
  --blend-out "$ROOT\source\WorldMapConnected_Remaster.blend" `
  --fbx-out "$ROOT\exports\fbx\WorldMapConnected.fbx" `
  --glb-out "$ROOT\exports\gltf\WorldMapConnected.glb" `
  --data-dir "$ROOT\data"

# 4. Validate Manifests & BFS Reachability
& $PYTHON "$ROOT\scripts\tools\validate_manifests.py" --wrm-dir "$ROOT" --wm-json "$PROJ\Assets\Resources\Data\worldmap_connected.json" --out "$ROOT\validation\full_manifest_check.json"
& $PYTHON "$ROOT\scripts\tools\check_bfs.py" --json "$PROJ\Assets\Resources\Data\worldmap_connected.json" --out "$ROOT\validation\after_bfs.json"

# 5. Stage FBXs into Unity (preserving .meta GUIDs) and Reimport + Verify (run Unity SERIALLY!)
Copy-Item -Force "$ROOT\exports\fbx\FoodTruck.fbx" "$PROJ\Assets\Art\Models\WorldMap\FoodTruck.fbx"
Copy-Item -Force "$ROOT\exports\fbx\TruckPontoons.fbx" "$PROJ\Assets\Art\Models\WorldMap\TruckPontoons.fbx"
Copy-Item -Force "$ROOT\exports\fbx\WorldMapConnected.fbx" "$PROJ\Assets\Art\Models\WorldMap\WorldMapConnected.fbx"

Start-Process -FilePath $UNITY -Wait -ArgumentList @('-batchmode','-nographics','-quit','-projectPath',$PROJ,'-executeMethod','Overcooked.WorldMapRemaster.Editor.WrmCapture.PrepareWorldMapRemaster')
Start-Process -FilePath $UNITY -Wait -ArgumentList @('-batchmode','-projectPath',$PROJ,'-runTests','-testPlatform','PlayMode','-testFilter','WorldMapPlacementPlayModeTests;WrmWorldMapAuditPlayModeTests','-testResults',"$ROOT\validation\after_playmode_results.xml")
Start-Process -FilePath $UNITY -Wait -ArgumentList @('-batchmode','-nographics','-projectPath',$PROJ,'-runTests','-testPlatform','EditMode','-testResults',"$ROOT\validation\after_editmode_results.xml")
```

---

## 5. Adding New Props or Editing a Biome

- **Modular Buildings:** Call `build_stylized_building(...)` in `worldmap_remaster/scripts/blender/wrm_mesh_lib.py` wrapped inside `find_safe_land_spot(grid, x, y)` so no building ever clips a road, beacon, or cliff edge.
- **Landmarks:** Add builders to `worldmap_remaster/scripts/blender/wrm_landmarks.py`; prefix animated sub-parts with `WM_Anim_*` and register the prefix in `WorldMapAmbientAnimator.cs`.
- **Palette Changes:** Update `PALETTE_HEX` in `worldmap_remaster/scripts/blender/wrm_palette.py` and re-run step 3 above.
- **RAM Safety (16GB Workstation):** Never invoke two `Unity.exe` processes simultaneously; always check `Get-Process -Name Unity` before launching batchmode CLI runs.
