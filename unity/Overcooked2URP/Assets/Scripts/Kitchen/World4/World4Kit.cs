using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// World 4 entry points used by KitchenCourseBuilder (environment) and KitchenMatchDirector (gimmick rig).
    /// Everything stage-specific lives in Story4XEnvironment / Story4XRig next to this file.
    /// </summary>
    public static class World4Kit
    {
        public static bool IsWorld4(KitchenCourseSpec course) => course != null && SwampWorldCourses.IsWorld4Theme(course.theme);

        public static void BuildEnvironment(GameObject root, KitchenCourseSpec course, Light keyLight, Light fillLight, Oc2AssetCatalog catalog)
        {
            if (course == null || root == null) return;
            World4EnvironmentBase env = course.theme switch
            {
                KitchenTheme.CityRoadSushi => root.AddComponent<Story41Environment>(),
                KitchenTheme.SwampRafts => root.AddComponent<Story42Environment>(),
                KitchenTheme.SwampCamp => root.AddComponent<Story43Environment>(),
                KitchenTheme.SwampRiver => root.AddComponent<Story44Environment>(),
                KitchenTheme.SushiCross => root.AddComponent<Story45Environment>(),
                KitchenTheme.MineDiner => root.AddComponent<Story46Environment>(),
                _ => null
            };
            env?.Build(course, keyLight, fillLight, catalog);
        }

        /// <summary>Creates and initializes the stage gimmick rig under <paramref name="levelRoot"/> (null if not World 4).</summary>
        public static IKitchenDynamicRig CreateRig(KitchenCourseSpec course, Transform levelRoot, KitchenMatchDirector director,
            Oc2AssetCatalog catalog, IList<KitchenStation> stations)
        {
            if (!IsWorld4(course)) return null;
            var go = new GameObject($"World4Rig_{course.stageId}");
            if (levelRoot != null) go.transform.SetParent(levelRoot, false);
            switch (course.theme)
            {
                case KitchenTheme.CityRoadSushi: { var r = go.AddComponent<Story41Rig>(); r.Initialize(director, catalog, stations); return r; }
                case KitchenTheme.SwampRafts: { var r = go.AddComponent<Story42Rig>(); r.Initialize(director, catalog, stations); return r; }
                case KitchenTheme.SwampCamp: { var r = go.AddComponent<Story43Rig>(); r.Initialize(director, catalog, stations); return r; }
                case KitchenTheme.SwampRiver: { var r = go.AddComponent<Story44Rig>(); r.Initialize(director, catalog, stations); return r; }
                case KitchenTheme.SushiCross: { var r = go.AddComponent<Story45Rig>(); r.Initialize(director, catalog, stations); return r; }
                case KitchenTheme.MineDiner: { var r = go.AddComponent<Story46Rig>(); r.Initialize(director, catalog, stations); return r; }
                default: UnityEngine.Object.Destroy(go); return null;
            }
        }
    }

    /// <summary>Small helpers shared by the six World 4 rigs.</summary>
    public static class World4RigUtil
    {
        /// <summary>
        /// Generic slide-along-walls clamp: keeps <paramref name="next"/> if walkable, otherwise tries each axis
        /// separately (so chefs slide along edges), otherwise stays at <paramref name="prev"/>.
        /// If even <paramref name="prev"/> is not walkable (a moving surface left the chef behind), returns the
        /// nearest walkable point found by <see cref="NearestWalkable"/>.
        /// </summary>
        public static Vector3 SlideClamp(Vector3 prev, Vector3 next, Func<float, float, bool> walkable)
        {
            if (walkable(next.x, next.z)) return next;
            if (walkable(next.x, prev.z)) return new Vector3(next.x, next.y, prev.z);
            if (walkable(prev.x, next.z)) return new Vector3(prev.x, next.y, next.z);
            if (walkable(prev.x, prev.z)) return prev;
            return NearestWalkable(prev, walkable);
        }

        /// <summary>Spiral search (0.08 m rings up to 2.4 m) for the closest walkable XZ point.</summary>
        public static Vector3 NearestWalkable(Vector3 p, Func<float, float, bool> walkable, float maxRadius = 2.4f)
        {
            if (walkable(p.x, p.z)) return p;
            for (float r = 0.08f; r <= maxRadius; r += 0.08f)
            {
                int steps = Mathf.Max(8, Mathf.CeilToInt(2f * Mathf.PI * r / 0.08f));
                for (int i = 0; i < steps; i++)
                {
                    float a = i * Mathf.PI * 2f / steps;
                    float x = p.x + Mathf.Cos(a) * r;
                    float z = p.z + Mathf.Sin(a) * r;
                    if (walkable(x, z)) return new Vector3(x, p.y, z);
                }
            }
            return p;
        }

        /// <summary>Re-parents every station whose id matches <paramref name="match"/> under <paramref name="pivot"/> (world pose kept).</summary>
        public static List<KitchenStation> AttachStations(IList<KitchenStation> stations, Func<string, bool> match, Transform pivot)
        {
            var list = new List<KitchenStation>();
            if (stations == null || pivot == null) return list;
            for (int i = 0; i < stations.Count; i++)
            {
                var st = stations[i];
                if (st == null || st.Spec == null) continue;
                if (!match(st.Spec.stationId ?? string.Empty)) continue;
                st.transform.SetParent(pivot, true);
                list.Add(st);
            }
            return list;
        }

        public static KitchenStation Find(IList<KitchenStation> stations, string id)
        {
            if (stations == null) return null;
            for (int i = 0; i < stations.Count; i++)
            {
                if (stations[i] != null && stations[i].Spec != null && stations[i].Spec.stationId == id) return stations[i];
            }
            return null;
        }

        /// <summary>Moves the item resting on <paramref name="from"/> onto <paramref name="to"/> if <paramref name="to"/> is empty.</summary>
        public static bool TryShiftItem(KitchenStation from, KitchenStation to)
        {
            if (from == null || to == null || from.ItemView == null || to.ItemView != null) return false;
            var view = from.TakeItemView();
            to.PlaceItemView(view);
            return true;
        }

        /// <summary>Translates every chef for which <paramref name="riding"/> is true by <paramref name="delta"/> (XZ only).</summary>
        public static void CarryRiders(IList<ChefController> chefs, Func<Vector3, bool> riding, Vector3 delta)
        {
            if (chefs == null || delta.sqrMagnitude < 1e-10f) return;
            for (int i = 0; i < chefs.Count; i++)
            {
                var c = chefs[i];
                if (c == null) continue;
                Vector3 p = c.transform.position;
                if (!riding(p)) continue;
                p.x += delta.x;
                p.z += delta.z;
                c.transform.position = p;
            }
        }

        /// <summary>Translates loose floor items lying on a moving surface.</summary>
        public static void CarryFloorItems(KitchenMatchDirector director, Func<Vector3, bool> riding, Vector3 delta)
        {
            if (director == null || delta.sqrMagnitude < 1e-10f) return;
            var items = director.FloorItems;
            for (int i = 0; i < items.Count; i++)
            {
                var fi = items[i];
                if (fi == null) continue;
                Vector3 p = fi.transform.position;
                if (!riding(p)) continue;
                p.x += delta.x;
                p.z += delta.z;
                fi.transform.position = p;
            }
        }
    }

    /// <summary>
    /// Base for the six World 4 environment builders: material cache, primitive helpers, FBX props
    /// (colliders stripped, URP-safe materials), BistroStool seating and per-frame ambient tickers.
    /// </summary>
    public abstract class World4EnvironmentBase : MonoBehaviour
    {
        protected KitchenCourseSpec Course { get; private set; }
        protected Oc2AssetCatalog Catalog { get; private set; }
        protected Light KeyLight { get; private set; }
        protected Light FillLight { get; private set; }

        private readonly Dictionary<Color, Material> _materials = new Dictionary<Color, Material>();
        private readonly List<Action<float>> _tickers = new List<Action<float>>();
        private Shader _shader;

        public void Build(KitchenCourseSpec course, Light keyLight, Light fillLight, Oc2AssetCatalog catalog)
        {
            Course = course;
            Catalog = catalog;
            KeyLight = keyLight;
            FillLight = fillLight;
            _shader = Shader.Find("Universal Render Pipeline/Lit");
            BuildStage();
        }

        /// <summary>Build the stage floor, walls, backdrop, decoration and lighting.</summary>
        protected abstract void BuildStage();

        /// <summary>Registers an ambient animation callback (receives Time.deltaTime; 0 while paused).</summary>
        protected void AddTicker(Action<float> tick)
        {
            if (tick != null) _tickers.Add(tick);
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            for (int i = 0; i < _tickers.Count; i++) _tickers[i](dt);
        }

        protected void SetLighting(string ambientSky, string ambientEquator, string ambientGround,
            string fogHex, float fogStart, float fogEnd, string keyHex, float keyIntensity, Vector3 keyEuler,
            string fillHex = "#C8DFEF", float fillIntensity = 0.52f)
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex(ambientSky);
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex(ambientEquator);
            RenderSettings.ambientGroundColor = Oc2Palette.Hex(ambientGround);
            RenderSettings.fog = !string.IsNullOrEmpty(fogHex);
            if (RenderSettings.fog)
            {
                RenderSettings.fogMode = FogMode.Linear;
                RenderSettings.fogColor = Oc2Palette.Hex(fogHex);
                RenderSettings.fogStartDistance = fogStart;
                RenderSettings.fogEndDistance = fogEnd;
            }
            if (KeyLight != null)
            {
                KeyLight.color = Oc2Palette.Hex(keyHex);
                KeyLight.intensity = keyIntensity;
                KeyLight.transform.rotation = Quaternion.Euler(keyEuler);
            }
            if (FillLight != null)
            {
                FillLight.color = Oc2Palette.Hex(fillHex);
                FillLight.intensity = fillIntensity;
            }
        }

        protected Material Mat(Color color, float smoothness = 0.28f)
        {
            if (_materials.TryGetValue(color, out var m)) return m;
            m = new Material(_shader != null ? _shader : Shader.Find("Universal Render Pipeline/Lit"));
            m.SetColor("_BaseColor", color);
            m.SetFloat("_Smoothness", smoothness);
            _materials.Add(color, m);
            return m;
        }

        protected Material Mat(string hex, float smoothness = 0.28f) => Mat(Oc2Palette.Hex(hex), smoothness);

        protected Transform Box(string label, float x, float y, float z, float w, float h, float d, Color color, Transform parent = null)
            => Shape(PrimitiveType.Cube, label, new Vector3(x, y, z), new Vector3(w, h, d), Mat(color), parent);

        protected Transform Box(string label, float x, float y, float z, float w, float h, float d, string hex, Transform parent = null)
            => Shape(PrimitiveType.Cube, label, new Vector3(x, y, z), new Vector3(w, h, d), Mat(hex), parent);

        protected Transform Box(string label, Vector3 pos, Vector3 size, Material mat, Transform parent = null)
            => Shape(PrimitiveType.Cube, label, pos, size, mat, parent);

        /// <summary>
        /// Cube on a shared textured surface (B6-2): the flat <see cref="Mat"/> material is applied
        /// first, then <see cref="Oc2SurfaceMats.TryApplyKey"/> swaps in the textured material with
        /// the hex kept as the surface's average color. When the key or its material is unavailable
        /// the cube simply stays flat. <paramref name="vertical"/> tiles the front face (x/y) for
        /// walls; <paramref name="texOffset"/> shifts the pattern per tile (UV units);
        /// <paramref name="rotate90"/> turns plank patterns 90 degrees for z-long plank boxes.
        /// </summary>
        protected Transform BoxTex(string label, float x, float y, float z, float w, float h, float d, string hex, string texKey, Transform parent = null, bool vertical = false, Vector2 texOffset = default, bool rotate90 = false)
            => BoxTex(label, new Vector3(x, y, z), new Vector3(w, h, d), hex, texKey, parent, vertical, texOffset, rotate90);

        protected Transform BoxTex(string label, Vector3 pos, Vector3 size, string hex, string texKey, Transform parent = null, bool vertical = false, Vector2 texOffset = default, bool rotate90 = false)
        {
            var t = Shape(PrimitiveType.Cube, label, pos, size, Mat(hex), parent);
            var r = t.GetComponent<Renderer>();
            if (r != null) Oc2SurfaceMats.TryApplyKey(r, texKey, size, Oc2Palette.Hex(hex), vertical, texOffset, rotate90);
            return t;
        }

        /// <summary>Cylinder: <paramref name="diameter"/> across XZ, <paramref name="height"/> along Y.</summary>
        protected Transform Cyl(string label, float x, float y, float z, float diameter, float height, string hex, Transform parent = null)
            => Shape(PrimitiveType.Cylinder, label, new Vector3(x, y, z), new Vector3(diameter, height * 0.5f, diameter), Mat(hex), parent);

        protected Transform Ball(string label, float x, float y, float z, float w, float h, float d, string hex, Transform parent = null)
            => Shape(PrimitiveType.Sphere, label, new Vector3(x, y, z), new Vector3(w, h, d), Mat(hex), parent);

        protected Transform Shape(PrimitiveType type, string label, Vector3 localPos, Vector3 localScale, Material mat, Transform parent = null)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = label;
            var col = go.GetComponent<Collider>();
            if (col != null)
            {
                col.enabled = false;
                if (Application.isPlaying) Destroy(col); else DestroyImmediate(col);
            }
            go.transform.SetParent(parent != null ? parent : transform, false);
            go.transform.localPosition = localPos;
            go.transform.localScale = localScale;
            if (mat != null) go.GetComponent<Renderer>().sharedMaterial = mat;
            return go.transform;
        }

        protected Transform Group(string label, Vector3 localPos, Transform parent = null)
        {
            var t = new GameObject(label).transform;
            t.SetParent(parent != null ? parent : transform, false);
            t.localPosition = localPos;
            return t;
        }

        /// <summary>Water/swamp surface slab (catalog stylized water if present, tinted via property block).</summary>
        protected Transform Water(string label, float x, float y, float z, float w, float d, string tintHex, Transform parent = null)
        {
            var mat = Catalog != null && Catalog.stylizedWaterMat != null ? Catalog.stylizedWaterMat : Mat(tintHex, 0.75f);
            var t = Shape(PrimitiveType.Cube, label, new Vector3(x, y, z), new Vector3(w, 0.04f, d), mat, parent);
            if (Catalog != null && Catalog.stylizedWaterMat != null)
            {
                var r = t.GetComponent<Renderer>();
                var mpb = new MaterialPropertyBlock();
                r.GetPropertyBlock(mpb);
                mpb.SetColor("_BaseColor", Oc2Palette.Hex(tintHex));
                r.SetPropertyBlock(mpb);
            }
            return t;
        }

        /// <summary>Instantiates an existing project FBX prefab as decoration (colliders stripped, URP-safe materials).</summary>
        protected GameObject Prop(GameObject prefab, string name, Vector3 localPos, float yawDeg, float scale, Material fallback = null, Transform parent = null)
        {
            if (prefab == null) return null;
            var go = Instantiate(prefab, parent != null ? parent : transform);
            go.name = name;
            Oc2RigMath.StripCollidersAndEnsureUrp(go, fallback != null ? fallback : Catalog?.crispPlateMat);
            go.transform.localPosition = localPos;
            go.transform.localRotation = Quaternion.Euler(0f, yawDeg, 0f);
            go.transform.localScale = Vector3.one * scale;
            foreach (var anim in go.GetComponentsInChildren<Animator>(true))
            {
                if (Catalog != null && Catalog.dinerAnimatorController != null) anim.runtimeAnimatorController = Catalog.dinerAnimatorController;
            }
            return go;
        }

        /// <summary>
        /// Project-standard BistroStool (Assets FBX, 1.25 scale like the World 1 terrace) with a tinted cushion.
        /// Returns null when the catalog has no stool.
        /// </summary>
        protected GameObject Stool(Vector3 localPos, Color cushion, Transform parent = null)
        {
            if (Catalog == null || Catalog.bistroStoolFbx == null) return null;
            var stool = Prop(Catalog.bistroStoolFbx, "BistroStool", localPos, 0f, 1.25f, Catalog.counterTimberMat, parent);
            foreach (var r in stool.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                for (int m = 0; m < mats.Length; m++)
                {
                    if (mats[m] == null || !mats[m].name.Contains("Cushion")) continue;
                    var mpb = new MaterialPropertyBlock();
                    r.GetPropertyBlock(mpb, m);
                    mpb.SetColor("_BaseColor", cushion);
                    r.SetPropertyBlock(mpb, m);
                }
            }
            return stool;
        }

        private int _dinerSeatCounter;

        /// <summary>Seated diner on a BistroStool, facing <paramref name="yawDeg"/>.
        /// Cycles across the upgraded Pixar customer cast when no specific prefab is requested.</summary>
        protected void SeatedDiner(Vector3 localPos, float yawDeg, Color cushion, GameObject visitorPrefab = null, Transform parent = null)
        {
            Stool(localPos, cushion, parent);
            int seatIdx = _dinerSeatCounter++;
            GameObject prefab = visitorPrefab;
            Material variantMat = null;

            if (prefab == null && Catalog != null)
            {
                switch (seatIdx % 5)
                {
                    case 0: prefab = Catalog.seatedCaramelVisitorFbx; break;
                    case 1: prefab = Catalog.bistroGrannyDinerFbx != null ? Catalog.bistroGrannyDinerFbx : Catalog.seatedCaramelVisitorFbx; break;
                    case 2: prefab = Catalog.skyAviatorDinerFbx != null ? Catalog.skyAviatorDinerFbx : Catalog.seatedCaramelVisitorFbx; break;
                    case 3:
                        prefab = Catalog.seatedCaramelVisitorFbx;
                        variantMat = Catalog.dinerBistroBlueMat;
                        break;
                    default:
                        prefab = Catalog.seatedCaramelVisitorFbx;
                        variantMat = Catalog.dinerBistroSageMat;
                        break;
                }
            }
            if (prefab == null) return;
            var diner = Prop(prefab, "SeatedDiner", localPos + new Vector3(0f, 0.01f, 0f), yawDeg, 1f, Catalog?.crispPlateMat, parent);
            if (diner != null)
            {
                if (variantMat != null) Oc2DinerLifeController.ApplyBodyMaterialVariant(diner, variantMat);
                SnapOverSeat(diner.transform, (parent != null ? parent : transform).TransformPoint(localPos));
                Oc2DinerLifeController.Attach(diner, Catalog?.dinerAnimatorController, seatIdx * 0.23f);
            }
        }

        /// <summary>
        /// Diner FBXs do not share a pivot convention (some sit offset from their origin), so after placement the
        /// mesh is re-centred over the stool when its rendered bounds drift more than 0.25 m away, and lifted if it
        /// would sink below the floor.
        /// </summary>
        private static void SnapOverSeat(Transform diner, Vector3 seatWorld)
        {
            var renderers = diner.GetComponentsInChildren<Renderer>(true);
            if (renderers.Length == 0) return;
            Bounds b = renderers[0].bounds;
            for (int i = 1; i < renderers.Length; i++) b.Encapsulate(renderers[i].bounds);
            Vector3 shift = Vector3.zero;
            Vector2 off = new Vector2(seatWorld.x - b.center.x, seatWorld.z - b.center.z);
            if (off.sqrMagnitude > 0.25f * 0.25f) shift += new Vector3(off.x, 0f, off.y);
            if (b.min.y < seatWorld.y - 0.02f) shift.y += seatWorld.y - b.min.y;
            if (shift.sqrMagnitude > 0f) diner.position += shift;
        }

        protected Light PointLight(string name, Vector3 localPos, Color color, float intensity, float range, Transform parent = null)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent != null ? parent : transform, false);
            go.transform.localPosition = localPos;
            var l = go.AddComponent<Light>();
            l.type = LightType.Point;
            l.color = color;
            l.intensity = intensity;
            l.range = range;
            l.shadows = LightShadows.None;
            return l;
        }

        protected virtual void OnDestroy()
        {
            foreach (var m in _materials.Values)
            {
                if (m == null) continue;
                if (Application.isPlaying) Destroy(m); else DestroyImmediate(m);
            }
            _materials.Clear();
        }
    }
}
