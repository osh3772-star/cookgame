using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Extracts, centers, strips colliders, and scales sub-meshes from staged FBX libraries
    /// (Equipment, Appliances, BaseIngredients, SaladProps, and the shared ingredient crate).
    /// </summary>
    public sealed class KitchenModelFactory
    {
        private const string IngredientCrateModel = "SharedIngredientCrate";
        private readonly Oc2AssetCatalog _catalog;
        private readonly GameObject _bench;
        private readonly Dictionary<string, Transform> _submeshCache = new Dictionary<string, Transform>(StringComparer.OrdinalIgnoreCase);

        internal KitchenServingMenu ServingMenu { get; }

        public KitchenModelFactory(Oc2AssetCatalog catalog, GameObject bench = null, KitchenCourseSpec course = null)
        {
            ServingMenu = new KitchenServingMenu(course);
            _bench = bench;
            _catalog = catalog;
            IndexFbx(_catalog != null ? _catalog.choppingBoardKnifeFbx : null);
            if (_catalog != null && _catalog.choppingBoardKnifeFbx != null)
            {
                // Unity's FBX importer flattens the GLB's empty assembly root
                // (anchor_station_chopping_board) into the prefab root, so the
                // assembly is cached under a synthetic key pointing at the
                // prefab root itself (surface + BoardKnifeRest children).
                _submeshCache["fubuki_chopping_assembly"] = _catalog.choppingBoardKnifeFbx.transform;
            }
            IndexFbx(_catalog != null ? _catalog.equipmentFbx : null);
            IndexFbx(_catalog != null ? _catalog.appliancesFbx : null);
            // Ingredient visual overrides (KayKit/Kenney combined FBX): indexed
            // BEFORE the base library so its {id}_*_surface nodes win the
            // first-registered cache slots; every other node falls through to
            // the staged libraries unchanged. Process logic is untouched.
            IndexFbx(_catalog != null ? _catalog.ingredientOverrideFbx : null);
            IndexFbx(_catalog != null ? _catalog.winterFoodPackFbx : null);
            if (_catalog != null && _catalog.winterMugFbx != null)
            {
                _submeshCache["winter_mug_surface"] = _catalog.winterMugFbx.transform;
            }
            if (_catalog != null && _catalog.winterButtonPedestalFbx != null)
            {
                _submeshCache["winter_button_pedestal"] = _catalog.winterButtonPedestalFbx.transform;
            }
            if (_catalog != null && _catalog.winterCannonFbx != null)
            {
                _submeshCache["winter_cannon_assembly"] = _catalog.winterCannonFbx.transform;
            }
            IndexFbx(_catalog != null ? _catalog.baseIngredientsFbx : null);
            IndexFbx(_catalog != null ? _catalog.dlcIngredientsFbx : null);
            IndexFbx(_catalog != null ? _catalog.saladPropsFbx : null);
            if (catalog != null && catalog.ingredientCrateFbx != null)
            {
                _submeshCache[IngredientCrateModel] = catalog.ingredientCrateFbx.transform;
            }
            if (catalog != null && catalog.joystickFbx != null)
            {
                // Standalone Tripo arcade-stick FBX (B5 follow-up): like the
                // chopping assembly, the whole prefab root is the spawnable
                // unit - it carries JoystickBase plus the JoystickLeverPivot
                // the drive tilt animates.
                _submeshCache["tripo_joystick_assembly"] = catalog.joystickFbx.transform;
            }
        }

        private void IndexFbx(GameObject fbx)
        {
            if (fbx == null) return;
            foreach (var t in fbx.GetComponentsInChildren<Transform>(true))
            {
                if (t == fbx.transform) continue;
                if (!_submeshCache.ContainsKey(t.name))
                {
                    _submeshCache[t.name] = t;
                }
            }
        }

        public GameObject SpawnCenteredSubmesh(string nodeName, Transform parent, float targetWidth = -1f, Material overrideMaterial = null)
        {
            if (!_submeshCache.TryGetValue(nodeName, out var src) || src == null) return null;

            // Construct temporarily at world origin so preserved FBX localRotation (Blender Z-up -> Y-up)
            // is measured accurately without parent offset/rotation interference.
            var wrapper = new GameObject($"Model_{nodeName}");
            wrapper.transform.position = Vector3.zero;
            wrapper.transform.rotation = Quaternion.identity;
            wrapper.transform.localScale = Vector3.one;

            var inst = UnityEngine.Object.Instantiate(src.gameObject, wrapper.transform);
            inst.name = nodeName;
            inst.transform.localPosition = Vector3.zero;
            // Use accumulated rotation within FBX hierarchy (fixes nested anchor rotations in Appliances.fbx)
            inst.transform.localRotation = src.rotation;
            inst.transform.localScale = src.lossyScale;

            // Remove imported MeshColliders/Colliders so explicit box triggers/colliders own collision
            foreach (var c in inst.GetComponentsInChildren<Collider>(true))
            {
                UnityEngine.Object.DestroyImmediate(c);
            }

            if (TryComputeLocalBoundsInWrapper(wrapper.transform, out var b))
            {
                inst.transform.localPosition -= new Vector3(b.center.x, b.min.y, b.center.z);
                if (targetWidth > 0f && Mathf.Max(b.size.x, b.size.z) > 0.01f)
                {
                    float scale = targetWidth / Mathf.Max(b.size.x, b.size.z);
                    wrapper.transform.localScale = Vector3.one * scale;
                }
            }

            wrapper.transform.SetParent(parent, false);

            foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
            {
                if (overrideMaterial != null)
                {
                    r.sharedMaterial = overrideMaterial;
                }
                else
                {
                    EnsureValidUrpMaterials(r);
                }
            }
            return wrapper;
        }

        /// <summary>
        /// Height-fit variant of SpawnCenteredSubmesh for tall, narrow props.
        /// Width-fitting the fire extinguisher mesh (0.35 wide x 0.60 tall)
        /// to a plate-like width inflated it to ~0.84m tall - a column that
        /// hid the carrying chef - so this variant fits the bounds height to
        /// the target and lets the width follow the authored aspect ratio.
        /// </summary>
        public GameObject SpawnCenteredSubmeshByHeight(string nodeName, Transform parent, float targetHeight, Material overrideMaterial = null)
        {
            if (!_submeshCache.TryGetValue(nodeName, out var src) || src == null) return null;

            var wrapper = new GameObject($"Model_{nodeName}");
            wrapper.transform.position = Vector3.zero;
            wrapper.transform.rotation = Quaternion.identity;
            wrapper.transform.localScale = Vector3.one;

            var inst = UnityEngine.Object.Instantiate(src.gameObject, wrapper.transform);
            inst.name = nodeName;
            inst.transform.localPosition = Vector3.zero;
            inst.transform.localRotation = src.rotation;
            inst.transform.localScale = src.lossyScale;

            foreach (var c in inst.GetComponentsInChildren<Collider>(true))
            {
                UnityEngine.Object.DestroyImmediate(c);
            }

            if (TryComputeLocalBoundsInWrapper(wrapper.transform, out var b))
            {
                inst.transform.localPosition -= new Vector3(b.center.x, b.min.y, b.center.z);
                if (targetHeight > 0f && b.size.y > 0.01f)
                {
                    float scale = targetHeight / b.size.y;
                    wrapper.transform.localScale = Vector3.one * scale;
                }
            }

            wrapper.transform.SetParent(parent, false);

            foreach (var r in inst.GetComponentsInChildren<Renderer>(true))
            {
                if (overrideMaterial != null)
                {
                    r.sharedMaterial = overrideMaterial;
                }
                else
                {
                    EnsureValidUrpMaterials(r);
                }
            }
            return wrapper;
        }

        internal static bool TryComputeLocalBoundsInWrapper(Transform wrapper, out Bounds bounds)
        {
            bounds = default;
            bool has = false;
            var worldToLocal = wrapper.worldToLocalMatrix;
            foreach (var mf in wrapper.GetComponentsInChildren<MeshFilter>(true))
            {
                if (mf.sharedMesh == null) continue;
                var mat = worldToLocal * mf.transform.localToWorldMatrix;
                Bounds mb = mf.sharedMesh.bounds;
                for (int sx = -1; sx <= 1; sx += 2)
                    for (int sy = -1; sy <= 1; sy += 2)
                        for (int sz = -1; sz <= 1; sz += 2)
                        {
                            Vector3 corner = mb.center + Vector3.Scale(mb.extents, new Vector3(sx, sy, sz));
                            Vector3 pt = mat.MultiplyPoint3x4(corner);
                            if (!has) { bounds = new Bounds(pt, Vector3.zero); has = true; }
                            else bounds.Encapsulate(pt);
                        }
            }
            return has;
        }

        public GameObject SpawnIngredientMesh(string ingredientId, IngredientPrepState state, Transform parent)
        {
            if (ingredientId == "dough") return SpawnPizzaBase(parent, state, false);

            // B4 (2026-11-27): the finished batter-path products have no staged
            // model (no cake_*/pancake_* nodes exist in either ingredient
            // library), so they used to fall through to the tinted-sphere
            // fallback. Route them to the World5 baking procedurals instead -
            // the same SpawnCake the flour-base plate path already uses.
            if (ingredientId is "cake_chocolate" or "cake_honey" or "cake_carrot")
            {
                var cake = World5BakingModels.SpawnCake(parent, state, ingredientId == "cake_chocolate", _catalog);
                if (cake != null) return cake;
            }
            if (ingredientId is "pancake" or "pancake_chocolate")
            {
                var pancake = World5BakingModels.SpawnPancake(parent, state, ingredientId == "pancake_chocolate", _catalog);
                if (pancake != null) return pancake;
            }

            // Residual cleanup 3 (2026-11-27): the mixed batters have no
            // staged model either, and the generic lookup below fell through
            // to the tinted-sphere fallback - one pale sphere for all four
            // variants, reading as a whole egg in the bowl. Route them to
            // the dedicated procedural batter mound instead.
            if (Oc2RecipeEngine.IsBatterId(ingredientId))
            {
                var batter = World5BakingModels.SpawnBatter(parent, state, ingredientId, _catalog);
                if (batter != null) return batter;
            }

            // B4: flour in its baked states keeps the procedural sponge - it
            // IS the cake base (flour:cooked / flour:burnt), and the staged
            // flour_cooking model is a pile of raw lumps, not a baked sponge.
            // Every other flour state, and egg / chocolate in all states but
            // one, use the staged real models via the generic lookup below.
            if (ingredientId == "flour" && state is IngredientPrepState.Cooked or IngredientPrepState.Burnt
                && World5BakingModels.TrySpawn(ingredientId, state, parent, _catalog, out var bakedFlour))
                return bakedFlour;

            // B4: chopped chocolate keeps the procedural chunks. The staged
            // chocolate_prepared model's segment tops render pale (they read
            // as white chocolate), inconsistent with the dark whole bar.
            if (ingredientId == "chocolate" && state == IngredientPrepState.Chopped
                && World5BakingModels.TrySpawn(ingredientId, state, parent, _catalog, out var chocChunks))
                return chocChunks;

            string suffix = state switch
            {
                IngredientPrepState.Chopped => "prepared",
                IngredientPrepState.Cooked => "cooked",
                IngredientPrepState.Prepared => "prepared",
                IngredientPrepState.Mixed => "prepared",
                IngredientPrepState.Steamed => "prepared",
                IngredientPrepState.Burnt => "ruined",
                _ => "whole"
            };

            // Egg pickup color fix (2026-12-01): crates dispense eggs in the
            // Prepared logic state (Oc2RecipeEngine.DefaultCrateState), but
            // the egg has no prep step of its own and the staged
            // egg_prepared model is a flat yellow cracked-egg puddle - so a
            // freshly picked egg read as "turned yellow" next to the whole
            // egg shown on its crate. Keep the whole-egg visual for the
            // dispensed state; states a process actually produces (cooked,
            // burnt) keep their own models.
            if (ingredientId == "egg" && state == IngredientPrepState.Prepared)
                suffix = "whole";

            string candidateSurface = $"{ingredientId}_{suffix}_surface";
            string fallbackPrepared = state == IngredientPrepState.Cooked ? $"{ingredientId}_prepared_surface" : null;
            string fallbackSalad = $"{ingredientId}_{(state == IngredientPrepState.Chopped ? "chopped" : "whole")}";

            GameObject go = SpawnCenteredSubmesh(candidateSurface, parent, -1f)
                ?? (fallbackPrepared != null ? SpawnCenteredSubmesh(fallbackPrepared, parent, -1f) : null)
                ?? SpawnCenteredSubmesh(fallbackSalad, parent, -1f)
                ?? SpawnCenteredSubmesh($"{ingredientId}_whole_surface", parent, -1f);

            if (go != null)
            {
                go.transform.localScale *= 1.45f;
                return go;
            }

            // Last-resort styled sphere/capsule with Oc2Palette tint (never Default-Material)
            var fallback = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            fallback.name = $"IngFallback_{ingredientId}";
            UnityEngine.Object.DestroyImmediate(fallback.GetComponent<Collider>());
            fallback.transform.SetParent(parent, false);
            fallback.transform.localScale = new Vector3(0.28f, 0.22f, 0.28f);
            fallback.transform.localPosition = new Vector3(0f, 0.11f, 0f);
            var ren = fallback.GetComponent<Renderer>();
            if (_catalog != null && _catalog.crispPlateMat != null) ren.sharedMaterial = _catalog.crispPlateMat;
            var mpb = new MaterialPropertyBlock();
            mpb.SetColor("_BaseColor", ColorForIngredient(ingredientId, state));
            ren.SetPropertyBlock(mpb);
            return fallback;
        }

        public GameObject SpawnStationVisual(StationKind kind, KitchenTheme theme, float cellWidth, Transform parent)
        {
            if (kind is StationKind.ServingPass or StationKind.TrashBin or StationKind.Sink)
            {
                string model = kind switch
                {
                    StationKind.TrashBin => "PedalBin",
                    StationKind.Sink => "ScullerySink",
                    _ => "ServiceHatch"
                };
                var prop = StageWorkshop.Spawn(StageWorkshop.Load(model), parent, Vector3.zero,
                    new Vector3(cellWidth * 0.96f, 1f, cellWidth * 0.96f));
                if (prop != null) return prop;
            }
            if (kind == StationKind.Counter && _bench != null)
            {
                var bench = UnityEngine.Object.Instantiate(_bench, parent, false);
                // Same footprint and worktop height as the original counter at every grid size.
                bench.transform.localScale = Vector3.Scale(bench.transform.localScale,
                    new Vector3(0.96f / 0.984f, 0.80f / 0.742f, 0.9265f / 0.984f) * cellWidth);
                return bench;
            }
            if (kind == StationKind.PizzaOven)
            {
                // Real oven model from the staged Equipment library (component/UI
                // pilot 2026-11-26): the anchor was authored with the rest of the
                // station set but never wired. The procedural copper oven stays
                // as fallback when the anchor cannot be spawned.
                var ovenModel = SpawnCenteredSubmesh("anchor_station_oven_surface", parent, cellWidth * 0.96f);
                if (ovenModel != null)
                {
                    ApplyThemeCounterTint(ovenModel, kind, theme);
                    return ovenModel;
                }
                return SpawnPizzaOven(parent, cellWidth);
            }
            if (kind == StationKind.Mixer)
            {
                // Real stand-mixer model from the same library; the procedural
                // block mixer stays as fallback (same pilot as the oven above).
                var mixerModel = SpawnCenteredSubmesh("anchor_station_stand_mixer_surface", parent, cellWidth * 0.96f);
                if (mixerModel != null)
                {
                    ApplyThemeCounterTint(mixerModel, kind, theme);
                    return mixerModel;
                }
                return SpawnMixerStation(parent, cellWidth);
            }
            if (kind == StationKind.Blender)
            {
                // Real blender model from the staged Appliances library
                // (component/UI batch B2 2026-11-26): the anchor was authored
                // with the rest of the station set but never wired, so the
                // beach blender ran on a plain counter. The counter visual
                // below stays as fallback when the anchor cannot be spawned.
                var blenderModel = SpawnCenteredSubmesh("anchor_station_blender_surface", parent, cellWidth * 0.96f);
                if (blenderModel != null)
                {
                    ApplyThemeCounterTint(blenderModel, kind, theme);
                    return blenderModel;
                }
            }
            if (kind == StationKind.Barbecue)
            {
                // Real grill model from the same Appliances library (batch
                // B2, as the blender above). The counter visual below stays
                // as fallback; BeachBarbecueStation.BuildGrillAccent detects
                // the real model and drops its duplicate procedural grate,
                // keeping only the heat flame above the model's own grate.
                var grillModel = SpawnCenteredSubmesh("anchor_station_grill_surface", parent, cellWidth * 0.96f);
                if (grillModel != null)
                {
                    ApplyThemeCounterTint(grillModel, kind, theme);
                    return grillModel;
                }
            }
            if (kind == StationKind.Steamer)
            {
                // Real bamboo steamer model from the staged Equipment library
                // (component/UI batch B5 2026-11-27): the anchor was authored
                // with the rest of the station set but never wired, so the
                // Kevin / beach-13 steamer stations ran on the procedural
                // tiers below. The procedural bamboo steamer stays as
                // fallback when the anchor cannot be spawned.
                var steamerModel = SpawnCenteredSubmesh("anchor_station_steamer_surface", parent, cellWidth * 0.96f);
                if (steamerModel != null)
                {
                    ApplyThemeCounterTint(steamerModel, kind, theme);
                    return steamerModel;
                }
                return SpawnSteamerStation(parent, cellWidth);
            }
            if (kind == StationKind.Joystick)
            {
                // Real arcade-stick model (Tripo H2.5 text generation, B5
                // follow-up 2026-11-27): B5's full asset search found no
                // lever/joystick in any staged library or the Fubuki handoff,
                // so the model ships as its own catalog FBX. Its
                // JoystickLeverPivot node (and the procedural fallback's
                // matching pivot group) is bound to a JoystickLeverAnimator
                // so the lever visibly tilts with the drive input; the
                // procedural lever stays as fallback when the model cannot
                // be spawned.
                // The staged model is the controller unit only (no counter
                // body), so it mounts on the same slate pedestal the
                // procedural fallback builds, seated at the pedestal top
                // (0.80) and scaled to the fallback's overall silhouette
                // (ball top ~1.35).
                var joyRoot = new GameObject("JoystickStation");
                joyRoot.transform.SetParent(parent, false);
                CraftPart(joyRoot.transform, "LeverPedestal", PrimitiveType.Cube, new Vector3(0f, 0.4f, 0f),
                    new Vector3(cellWidth * 0.62f, 0.8f, cellWidth * 0.62f), Oc2Palette.Hex("#37424E"));
                var joyModel = SpawnCenteredSubmesh("tripo_joystick_assembly", joyRoot.transform, cellWidth * 0.66f);
                if (joyModel != null)
                {
                    joyModel.transform.localPosition += new Vector3(0f, 0.80f, 0f);
                    BindJoystickAnimator(parent, joyRoot);
                    return joyRoot;
                }
                UnityEngine.Object.Destroy(joyRoot);
                var joyFallback = SpawnJoystickStation(parent, cellWidth);
                BindJoystickAnimator(parent, joyFallback);
                return joyFallback;
            }

            if (kind == StationKind.WinterButton)
            {
                var btn = SpawnCenteredSubmesh("winter_button_pedestal", parent, cellWidth * 0.96f);
                if (btn != null)
                {
                    WinterEnvironment.EnsureUrpLitPreservingMaterials(btn, _catalog);
                    return btn;
                }
                var fb = new GameObject("WinterButtonFallback");
                fb.transform.SetParent(parent, false);
                CraftPart(fb.transform, "CounterBase", PrimitiveType.Cube, new Vector3(0f, 0.4f, 0f), new Vector3(cellWidth * 0.9f, 0.8f, cellWidth * 0.9f), Oc2Palette.Hex("#8A4C2A"));
                CraftPart(fb.transform, "ButtonCap", PrimitiveType.Cylinder, new Vector3(0f, 0.88f, 0f), new Vector3(cellWidth * 0.5f, 0.08f, cellWidth * 0.5f), Oc2Palette.Hex("#F02A38"));
                return fb;
            }
            if (kind == StationKind.ChefCannon)
            {
                var cannon = SpawnCenteredSubmesh("winter_cannon_assembly", parent, cellWidth * 1.65f);
                if (cannon != null)
                {
                    WinterEnvironment.EnsureUrpLitPreservingMaterials(cannon, _catalog);
                    return cannon;
                }
                var fb = new GameObject("WinterCannonFallback");
                fb.transform.SetParent(parent, false);
                CraftPart(fb.transform, "CannonBody", PrimitiveType.Cylinder, new Vector3(0f, 0.55f, 0f), new Vector3(0.55f, 0.65f, 0.55f), Oc2Palette.Hex("#2E6FD9"));
                return fb;
            }
            if (kind == StationKind.BackpackStand)
            {
                var stand = new GameObject("BackpackStandVisual");
                stand.transform.SetParent(parent, false);
                // Waist-high chalet timber display pedestal so the wearable backpack rests flush on top!
                CraftPart(stand.transform, "StandFoot", PrimitiveType.Cylinder, new Vector3(0f, 0.06f, 0f), new Vector3(cellWidth * 0.80f, 0.06f, cellWidth * 0.80f), Oc2Palette.Hex("#6C3F22"));
                CraftPart(stand.transform, "StandPillar", PrimitiveType.Cube, new Vector3(0f, 0.38f, 0f), new Vector3(cellWidth * 0.56f, 0.62f, cellWidth * 0.56f), Oc2Palette.Hex("#8A4C2A"));
                CraftPart(stand.transform, "StandTop", PrimitiveType.Cube, new Vector3(0f, 0.72f, 0f), new Vector3(cellWidth * 0.74f, 0.08f, cellWidth * 0.74f), Oc2Palette.Hex("#B88454"));
                CraftPart(stand.transform, "StandSnowRim", PrimitiveType.Cube, new Vector3(0f, 0.76f, 0f), new Vector3(cellWidth * 0.78f, 0.03f, cellWidth * 0.78f), Oc2Palette.Hex("#E4F1FC"));
                return stand;
            }

            if (kind == StationKind.ChoppingBoard)
            {
                // Fubuki chopping-board + knife assembly: the board surface plus
                // real blade/handle meshes resting in the BoardKnifeRest node.
                // Replaces the board-only spawn and the temporary procedural
                // knife when the asset is wired; otherwise falls through to
                // the previous behaviour below.
                var assembly = SpawnCenteredSubmesh("fubuki_chopping_assembly", parent, cellWidth * 0.96f);
                if (assembly != null)
                {
                    ApplyThemeCounterTint(assembly, kind, theme);
                    if (WinterCourses.IsWinterTheme(theme)) ApplyWinterStationSnowCapTrim(assembly.transform, kind, theme, cellWidth);
                    return assembly;
                }
            }

            string meshName = kind switch
            {
                StationKind.Crate => IngredientCrateModel,
                StationKind.ChoppingBoard => "anchor_station_chopping_board_surface",
                StationKind.StovePot => "anchor_station_hob_surface",
                StationKind.StovePan => "anchor_station_pan_hob_surface",
                StationKind.Fryer => "anchor_station_deep_fryer_surface",
                StationKind.ServingPass => "anchor_station_serving_surface",
                StationKind.PlateReturn => "anchor_station_return_surface",
                StationKind.Sink => "anchor_station_sink_surface",
                StationKind.TrashBin => "anchor_station_trash_bin_surface",
                _ => "anchor_station_counter_surface"
            };

            GameObject spawned = SpawnCenteredSubmesh(meshName, parent, cellWidth * 0.96f);

            if (spawned == null)
            {
                // Two-piece fallback counter (body + worktop slab + front plinth)
                // instead of a single flat cube, so a missing FBX anchor still reads
                // as furniture. The slab top lands at 0.81, matching the station
                // surface height used for items.
                spawned = new GameObject($"StationFallback_{kind}");
                spawned.transform.SetParent(parent, false);
                Material bodyMat = _catalog != null
                    ? (theme == KitchenTheme.Bistro ? _catalog.counterTimberMat : _catalog.counterSageMat)
                    : null;

                var body = GameObject.CreatePrimitive(PrimitiveType.Cube);
                body.name = "CounterBody";
                UnityEngine.Object.DestroyImmediate(body.GetComponent<Collider>());
                body.transform.SetParent(spawned.transform, false);
                body.transform.localScale = new Vector3(cellWidth * 0.92f, 0.74f, cellWidth * 0.92f);
                body.transform.localPosition = new Vector3(0f, 0.37f, 0f);
                if (bodyMat != null) body.GetComponent<Renderer>().sharedMaterial = bodyMat;

                var slab = GameObject.CreatePrimitive(PrimitiveType.Cube);
                slab.name = "CounterTopSlab";
                UnityEngine.Object.DestroyImmediate(slab.GetComponent<Collider>());
                slab.transform.SetParent(spawned.transform, false);
                slab.transform.localScale = new Vector3(cellWidth * 0.99f, 0.07f, cellWidth * 0.99f);
                slab.transform.localPosition = new Vector3(0f, 0.775f, 0f);
                var slabRen = slab.GetComponent<Renderer>();
                if (_catalog != null && _catalog.slateTopMat != null) slabRen.sharedMaterial = _catalog.slateTopMat;
                else if (bodyMat != null) slabRen.sharedMaterial = bodyMat;

                var plinth = GameObject.CreatePrimitive(PrimitiveType.Cube);
                plinth.name = "CounterPlinth";
                UnityEngine.Object.DestroyImmediate(plinth.GetComponent<Collider>());
                plinth.transform.SetParent(spawned.transform, false);
                plinth.transform.localScale = new Vector3(cellWidth * 0.94f, 0.09f, 0.05f);
                plinth.transform.localPosition = new Vector3(0f, 0.045f, -cellWidth * 0.44f);
                var plinthRen = plinth.GetComponent<Renderer>();
                if (_catalog != null && _catalog.brassGoldMat != null) plinthRen.sharedMaterial = _catalog.brassGoldMat;
                else if (bodyMat != null) plinthRen.sharedMaterial = bodyMat;
            }

            ApplyThemeCounterTint(spawned, kind, theme);
            if (WinterCourses.IsWinterTheme(theme))
            {
                ApplyWinterStationSnowCapTrim(spawned.transform, kind, theme, cellWidth);
            }
            if (kind == StationKind.ChoppingBoard) SpawnChoppingKnife(parent, cellWidth);
            return spawned;
        }

        /// <summary>
        /// §1 Decision 4 (Station Winter Partial Modification): keeps the original
        /// functional station body intact for crisp gameplay readability while adding
        /// snow-cap trim strips along the counter worktop perimeter.
        /// </summary>
        private void ApplyWinterStationSnowCapTrim(Transform root, StationKind kind, KitchenTheme theme, float cellWidth)
        {
            if (root == null) return;
            // Skip cylindrical/specialty silhouettes (TrashBin, ServingPass, PlateReturn, Button, Cannon, Stand)
            if (kind is StationKind.TrashBin or StationKind.ServingPass or StationKind.PlateReturn
                or StationKind.WinterButton or StationKind.ChefCannon or StationKind.BackpackStand)
                return;

            Color snowCap = Oc2Palette.Hex("#E4F0FC");
            float half = cellWidth * 0.45f;
            CraftPart(root, "WinterSnowTrimF", PrimitiveType.Cube, new Vector3(0f, 0.77f, -half),
                new Vector3(cellWidth * 0.92f, 0.05f, 0.06f), snowCap);
            CraftPart(root, "WinterSnowTrimB", PrimitiveType.Cube, new Vector3(0f, 0.77f, half),
                new Vector3(cellWidth * 0.92f, 0.05f, 0.06f), snowCap);
            if (kind == StationKind.ToppingStation)
            {
                CraftPart(root, "ToppingRibbonBand", PrimitiveType.Cube, new Vector3(0f, 0.44f, -half - 0.01f),
                    new Vector3(cellWidth * 0.90f, 0.14f, 0.04f), Oc2Palette.Hex("#D92632"));
            }
        }

        private void SpawnChoppingKnife(Transform parent, float width)
        {
            var knife = new GameObject("ChoppingKnife");
            knife.transform.SetParent(parent, false);
            knife.transform.localPosition = new Vector3(width * 0.24f, 0.822f, -width * 0.20f);
            knife.transform.localRotation = Quaternion.Euler(0f, -24f, 0f);
            Transform t = knife.transform;
            // Steel blade resting flat on the board, wooden handle toward the front edge.
            CraftPart(t, "KnifeBlade", PrimitiveType.Cube, new Vector3(-0.062f, 0f, 0f),
                new Vector3(0.20f, 0.012f, 0.046f), Oc2Palette.Hex("#D8DFE8"));
            CraftPart(t, "KnifeEdge", PrimitiveType.Cube, new Vector3(-0.062f, -0.004f, 0.024f),
                new Vector3(0.20f, 0.006f, 0.006f), Oc2Palette.Hex("#F2F6FA"));
            CraftPart(t, "KnifeHandle", PrimitiveType.Cube, new Vector3(0.088f, 0.003f, 0f),
                new Vector3(0.095f, 0.022f, 0.030f), Oc2Palette.Hex("#5B3A24"));
        }

        private void ApplyThemeCounterTint(GameObject root, StationKind kind, KitchenTheme theme)
        {
            if (root == null) return;
            Color bodyTint = kind switch
            {
                StationKind.Crate => Oc2Palette.CrateAmberWood,
                StationKind.ServingPass => Oc2Palette.ServingBeltsDark,
                StationKind.PlateReturn => Oc2Palette.RoyalGoldTrim,
                StationKind.TrashBin => Oc2Palette.CounterTopSlate,
                _ => theme switch
                {
                    KitchenTheme.Bistro or KitchenTheme.WatersidePier or KitchenTheme.RiverRafts or KitchenTheme.World3Water => Oc2Palette.CounterTimberBody,
                    KitchenTheme.World3Castle => Oc2Palette.Hex("#377875"),
                    KitchenTheme.NightSushiMarket or KitchenTheme.ConveyorBistro => Oc2Palette.Hex("#394356"),
                    KitchenTheme.SkyBalloon or KitchenTheme.SkyGondola or KitchenTheme.SkyGondola22 or KitchenTheme.SkyShuttle23 => Oc2Palette.Hex("#3C6D9B"),
                    KitchenTheme.MineChasm or KitchenTheme.CrystalMine or KitchenTheme.MineTurntable => Oc2Palette.Hex("#6B4423"),
                    KitchenTheme.CityRoadSushi or KitchenTheme.SushiCross => Oc2Palette.Hex("#C98B4E"),
                    KitchenTheme.SwampRafts or KitchenTheme.SwampCamp or KitchenTheme.SwampRiver => Oc2Palette.Hex("#6E5A3A"),
                    KitchenTheme.MineDiner => Oc2Palette.Hex("#7A4E2A"),
                    KitchenTheme.WinterMarket => Oc2Palette.Hex("#A8562C"),
                    KitchenTheme.WinterWonderland => Oc2Palette.Hex("#6C8AB2"),
                    _ => Oc2Palette.CounterSageBody
                }
            };

            foreach (var r in root.GetComponentsInChildren<Renderer>(true))
            {
                EnsureValidUrpMaterials(r);
                // Keep specialized props/emblems unoverridden, tint plain counter shells subtly via MaterialPropertyBlock
                string n = r.name.ToLowerInvariant();
                if (n.Contains("counter") || n.Contains("return") || n.Contains("serving"))
                {
                    var mpb = new MaterialPropertyBlock();
                    r.GetPropertyBlock(mpb);
                    // Only tint the first material slot subtly if no texture
                    if (r.sharedMaterial != null && r.sharedMaterial.GetTexture("_BaseMap") == null)
                    {
                        mpb.SetColor("_BaseColor", Color.Lerp(r.sharedMaterial.GetColor("_BaseColor"), bodyTint, 0.35f));
                        r.SetPropertyBlock(mpb);
                    }
                }
            }
        }

        internal GameObject SpawnPizzaBase(Transform parent, IngredientPrepState state, bool sauced)
        {
            var root = new GameObject("PizzaDough");
            root.transform.SetParent(parent, false);
            float width = sauced ? 0.36f : 0.29f;

            // B4 (2026-11-27): the staged BaseIngredients set carries the pizza
            // base under the pizza_dough prefix while every logic id (crates,
            // recipes, plate tokens, saves) stays "dough" - the alias lives at
            // this model lookup only. State mapping: raw -> prepared (the
            // rolled base; pizza_dough_whole is an unrolled dough ball),
            // baked -> cooking (golden, raised edge), burnt -> ruined. The
            // procedural crust below stays as fallback, and the sauce disc is
            // re-seated on the model's real top surface.
            string node = state switch
            {
                IngredientPrepState.Burnt => "pizza_dough_ruined_surface",
                IngredientPrepState.Cooked => "pizza_dough_cooking_surface",
                _ => "pizza_dough_prepared_surface"
            };
            var model = SpawnCenteredSubmesh(node, root.transform, width);
            if (model != null)
            {
                if (sauced)
                {
                    float topY = MeasureTopY(root.transform);
                    CraftPart(root.transform, "PizzaSauce", PrimitiveType.Cylinder, new Vector3(0f, topY + 0.004f, 0f),
                        new Vector3(width * 0.82f, 0.008f, width * 0.82f),
                        state == IngredientPrepState.Burnt ? Oc2Palette.Hex("#483029") : Oc2Palette.Hex("#C9482C"));
                }
                return root;
            }

            Color crust = state switch
            {
                IngredientPrepState.Cooked => Oc2Palette.Hex("#D58839"),
                IngredientPrepState.Burnt => Oc2Palette.Hex("#302721"),
                _ => Oc2Palette.Hex("#EEC997")
            };
            CraftPart(root.transform, "RolledCrust", PrimitiveType.Cylinder, new Vector3(0f, 0.028f, 0f),
                new Vector3(width, 0.022f, width), crust);
            if (sauced)
                CraftPart(root.transform, "PizzaSauce", PrimitiveType.Cylinder, new Vector3(0f, 0.051f, 0f),
                    new Vector3(width * 0.82f, 0.008f, width * 0.82f),
                    state == IngredientPrepState.Burnt ? Oc2Palette.Hex("#483029") : Oc2Palette.Hex("#C9482C"));
            return root;
        }

        /// <summary>
        /// Top surface height of a built visual subtree, in the subtree root's
        /// local space. Used to seat pizza toppings / sauce on whichever base
        /// (real model or procedural crust) was actually spawned.
        /// </summary>
        public float MeasureTopY(Transform root)
        {
            return TryComputeLocalBoundsInWrapper(root, out var b) ? b.max.y : 0f;
        }

        private GameObject SpawnMixerStation(Transform parent, float width)
        {
            var root = new GameObject("StandMixerStation");
            root.transform.SetParent(parent, false);
            Transform t = root.transform;
            CraftPart(t, "CounterBase", PrimitiveType.Cube, new Vector3(0f, 0.4f, 0f),
                new Vector3(width * 0.92f, 0.8f, width * 0.92f), Oc2Palette.Hex("#5B4A8A"));
            // Stand mixer silhouette: pedestal column, tilting head arm, and bowl cradle.
            CraftPart(t, "MixerColumn", PrimitiveType.Cube, new Vector3(0f, 1.0f, width * 0.3f),
                new Vector3(width * 0.2f, 0.42f, width * 0.18f), Oc2Palette.Hex("#7C5CBF"));
            CraftPart(t, "MixerHead", PrimitiveType.Cube, new Vector3(0f, 1.22f, width * 0.08f),
                new Vector3(width * 0.24f, 0.16f, width * 0.58f), Oc2Palette.Hex("#8B6FD8"));
            CraftPart(t, "MixerBeater", PrimitiveType.Cylinder, new Vector3(0f, 1.05f, -width * 0.08f),
                new Vector3(0.035f, 0.2f, 0.035f), Oc2Palette.Hex("#D9D9D9"));
            return root;
        }

        private GameObject SpawnJoystickStation(Transform parent, float width)
        {
            // Final QA step 4: platform control lever — a pedestal with a
            // tilted stick and a brass ball top, readable from across the room.
            var root = new GameObject("JoystickStation");
            root.transform.SetParent(parent, false);
            Transform t = root.transform;
            CraftPart(t, "LeverPedestal", PrimitiveType.Cube, new Vector3(0f, 0.4f, 0f),
                new Vector3(width * 0.62f, 0.8f, width * 0.62f), Oc2Palette.Hex("#37424E"));
            CraftPart(t, "LeverCollar", PrimitiveType.Cylinder, new Vector3(0f, 0.83f, 0f),
                new Vector3(width * 0.30f, 0.06f, width * 0.30f), Oc2Palette.Hex("#8A6D3B"));
            // Stick + ball grouped under a pivot at the collar top so the
            // fallback tilts exactly like the real model (same node name,
            // same rest pose - the parts keep their world offsets relative
            // to the pivot).
            var leverPivot = new GameObject("JoystickLeverPivot");
            leverPivot.transform.SetParent(t, false);
            leverPivot.transform.localPosition = new Vector3(0f, 0.86f, 0f);
            CraftPart(leverPivot.transform, "LeverStick", PrimitiveType.Cylinder, new Vector3(0f, 0.16f, 0f),
                new Vector3(0.055f, 0.42f, 0.055f), Oc2Palette.Hex("#22282B"));
            CraftPart(leverPivot.transform, "LeverBall", PrimitiveType.Sphere, new Vector3(0f, 0.40f, 0f),
                new Vector3(0.17f, 0.17f, 0.17f), Oc2Palette.Hex("#C9403D"));
            return root;
        }

        private static void BindJoystickAnimator(Transform stationParent, GameObject visual)
        {
            if (stationParent == null || visual == null) return;
            Transform pivot = null;
            foreach (var t in visual.GetComponentsInChildren<Transform>(true))
            {
                if (t.name == "JoystickLeverPivot") { pivot = t; break; }
            }
            if (pivot == null) return;
            var animator = stationParent.GetComponent<JoystickLeverAnimator>();
            if (animator == null) animator = stationParent.gameObject.AddComponent<JoystickLeverAnimator>();
            animator.Bind(pivot);
        }

        private GameObject SpawnSteamerStation(Transform parent, float width)
        {
            var root = new GameObject("BambooSteamerStation");
            root.transform.SetParent(parent, false);
            Transform t = root.transform;
            CraftPart(t, "HobBase", PrimitiveType.Cube, new Vector3(0f, 0.4f, 0f),
                new Vector3(width * 0.92f, 0.8f, width * 0.92f), Oc2Palette.Hex("#3E4A42"));
            CraftPart(t, "BurnerRing", PrimitiveType.Cylinder, new Vector3(0f, 0.815f, 0f),
                new Vector3(width * 0.52f, 0.03f, width * 0.52f), Oc2Palette.Hex("#22282B"));
            // Stacked bamboo steamer tiers with a lid.
            CraftPart(t, "SteamerTier1", PrimitiveType.Cylinder, new Vector3(0f, 0.87f, 0f),
                new Vector3(width * 0.62f, 0.09f, width * 0.62f), Oc2Palette.Hex("#C9A06C"));
            CraftPart(t, "SteamerTier2", PrimitiveType.Cylinder, new Vector3(0f, 0.965f, 0f),
                new Vector3(width * 0.6f, 0.09f, width * 0.6f), Oc2Palette.Hex("#D4AF77"));
            CraftPart(t, "SteamerLid", PrimitiveType.Cylinder, new Vector3(0f, 1.05f, 0f),
                new Vector3(width * 0.56f, 0.06f, width * 0.56f), Oc2Palette.Hex("#B98F57"));
            return root;
        }

        private GameObject SpawnPizzaOven(Transform parent, float width)
        {
            var oven = new GameObject("CopperPizzaOven");
            oven.transform.SetParent(parent, false);
            Transform t = oven.transform;
            CraftPart(t, "CounterBase", PrimitiveType.Cube, new Vector3(0f, 0.21f, 0f),
                new Vector3(width * 0.92f, 0.42f, width * 0.92f), Oc2Palette.Hex("#3A635C"));
            CraftPart(t, "BakedEnamelShell", PrimitiveType.Cube, new Vector3(0f, 0.62f, 0f),
                new Vector3(width * 0.99f, 0.44f, width * 0.96f), Oc2Palette.Hex("#B8663C"));
            float front = -width * 0.494f;
            CraftPart(t, "CastIronDoor", PrimitiveType.Cube, new Vector3(0f, 0.62f, front),
                new Vector3(width * 0.76f, 0.275f, 0.05f), Oc2Palette.Hex("#25343A"));
            CraftPart(t, "FiredGlassWindow", PrimitiveType.Cube, new Vector3(0f, 0.63f, front - 0.035f),
                new Vector3(width * 0.53f, 0.105f, 0.022f), Oc2Palette.Hex("#DE8839"));
            CraftPart(t, "BrassHandle", PrimitiveType.Cube, new Vector3(0f, 0.74f, front - 0.055f),
                new Vector3(width * 0.43f, 0.028f, 0.06f), Oc2Palette.Hex("#F4BD6E"));
            CraftPart(t, "HearthSlab", PrimitiveType.Cube, new Vector3(0f, 0.82f, 0f),
                new Vector3(width * 1.02f, 0.065f, width * 1.01f), Oc2Palette.Hex("#DBAD81"));
            return oven;
        }

        private void CraftPart(Transform parent, string name, PrimitiveType type, Vector3 position, Vector3 size, Color color)
        {
            var part = GameObject.CreatePrimitive(type);
            part.name = name;
            UnityEngine.Object.DestroyImmediate(part.GetComponent<Collider>());
            part.transform.SetParent(parent, false);
            part.transform.localPosition = position;
            part.transform.localScale = size;
            var renderer = part.GetComponent<Renderer>();
            if (_catalog != null && _catalog.crispPlateMat != null) renderer.sharedMaterial = _catalog.crispPlateMat;
            var properties = new MaterialPropertyBlock();
            properties.SetColor("_BaseColor", color);
            renderer.SetPropertyBlock(properties);
        }

        private void EnsureValidUrpMaterials(Renderer r)
        {
            if (r == null) return;
            var mats = r.sharedMaterials;
            bool changed = false;
            for (int i = 0; i < mats.Length; i++)
            {
                if (mats[i] == null || mats[i].shader == null || !mats[i].shader.name.Contains("Universal Render Pipeline"))
                {
                    mats[i] = _catalog != null && _catalog.crispPlateMat != null
                        ? _catalog.crispPlateMat
                        : mats[i];
                    changed = true;
                }
            }
            if (changed) r.sharedMaterials = mats;
        }

        public static Color ColorForIngredient(string ingredientId, IngredientPrepState state)
        {
            if (state == IngredientPrepState.Burnt) return Oc2Palette.Hex("#261F1C");
            string lowered = ingredientId?.ToLowerInvariant();
            if (lowered != null && lowered.StartsWith("dumpling_", StringComparison.Ordinal)) return Oc2Palette.Hex("#F5DEB3");
            return lowered switch
            {
                "lettuce" => Oc2Palette.Hex("#6FD14F"),
                "tomato" => Oc2Palette.Hex("#EA4235"),
                "cucumber" => Oc2Palette.Hex("#37B24D"),
                "fish" => Oc2Palette.Hex("#F28466"),
                "shrimp" => Oc2Palette.Hex("#FB923C"),
                "rice" or "cooked_rice" => Oc2Palette.HudParchment,
                "pasta" => Oc2Palette.Hex("#FACC15"),
                "nori" => Oc2Palette.Hex("#1E3A2B"),
                "chicken" => Oc2Palette.Hex("#F9A8D4"),
                "potato" => Oc2Palette.Hex("#EAB308"),
                "mushroom" => Oc2Palette.Hex("#D6B99B"),
                "pepperoni" => Oc2Palette.Hex("#9E2B25"),
                "tortilla" => Oc2Palette.Hex("#F5DEB3"),
                "burger_bun" => Oc2Palette.Hex("#D97706"),
                "cheese" => Oc2Palette.Hex("#FACC15"),
                "beef" => Oc2Palette.Hex("#B91C1C"),
                "carrot" => Oc2Palette.Hex("#F97316"),
                "honey" => Oc2Palette.Hex("#F5B921"),
                "batter" or "batter_chocolate" or "batter_honey" or "batter_carrot" => Oc2Palette.Hex("#F7E3B0"),
                "pancake" or "pancake_chocolate" => Oc2Palette.Hex("#E0A458"),
                "cake_chocolate" or "cake_honey" or "cake_carrot" => Oc2Palette.Hex("#C98A4B"),
                "flour" => Oc2Palette.Hex("#F3E9D2"),
                "milk" => Oc2Palette.Hex("#EAF4FF"),
                "chocolate" => Oc2Palette.Hex("#613622"),
                "hot_chocolate" => Oc2Palette.Hex("#5B2E18"),
                "whipped_cream" => Oc2Palette.Hex("#FFFDF7"),
                "marshmallow" => Oc2Palette.Hex("#FFCEE4"),
                "dried_fruit" => Oc2Palette.Hex("#9B2846"),
                "orange" => Oc2Palette.Hex("#FA8218"),
                "batter_xmas_cookie" => Oc2Palette.Hex("#D9A05B"),
                "batter_xmas_pudding" => Oc2Palette.Hex("#7E4629"),
                "xmas_cookie" => Oc2Palette.Hex("#D69348"),
                "xmas_pudding" => Oc2Palette.Hex("#5C2E1B"),
                _ => Oc2Palette.AccentGold
            };
        }
    }
}
