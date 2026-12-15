using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    /// <summary>
    /// Builds the world-map title sign as real geometry that stands in the
    /// Onion Kingdom valley: five individual beveled planks (real thickness,
    /// real gaps) on two posts with back rails and a top cap, a raised dark
    /// plaque on standoffs, and our own extruded logo letters
    /// (Prefabs/TitleLogoLetters, modelled for this project in the Jua typeface)
    /// mounted proud of the plaque. Small hand-built props (chili, fish,
    /// splash drops) accent the board.
    ///
    /// This replaces the old title treatment, which was a single flat UI
    /// sprite: a reference title-screen image (planks + logo + decorations
    /// baked into one picture) pasted onto the canvas. The reference is for
    /// comparison only - it does not ship in the product.
    ///
    /// The sign root is placed at a fixed valley spot; WorldMapDirector
    /// yaw-faces it toward the orbiting title camera and toggles it with the
    /// Title state, exactly like the title overlay it replaces.
    /// </summary>
    public static class TitleSignBuilder
    {
        // Valley spot just left of the title-orbit centre (-2.6, -0.6): the
        // nearest stage node (1-1 at ~(0.1, -0.4)) stays clear of the posts.
        public const float SignX = -2.7f;
        public const float SignZ = -1.2f;

        private const float PlankWidth = 5.3f;
        private const float PlankHeight = 0.335f;
        private const float PlankDepth = 0.11f;
        private const float PlankGap = 0.028f;
        private const float PlankBevel = 0.028f;
        private const float FirstPlankY = 1.70f;
        private const int PlankCount = 5;

        private const float PlaqueWidth = 4.4f;
        private const float PlaqueHeight = 1.30f;
        private const float PlaqueY = 2.43f;
        private const float PlaqueFrontZ = 0.195f;

        public static GameObject Build(Oc2AssetCatalog catalog, WorldMapTerrainSampler sampler, Transform parent)
        {
            float groundY = 0f;
            if (sampler != null)
            {
                groundY = sampler.Sample(SignX, SignZ).heightY - 0.04f;
            }

            var root = new GameObject("TitleSign");
            if (parent != null) root.transform.SetParent(parent, false);
            root.transform.position = new Vector3(SignX, groundY, SignZ);
            root.transform.rotation = Quaternion.identity;

            var woodTex = Resources.Load<Texture2D>("Textures/title_sign_wood");
            var mats = new SignMaterials(catalog, woodTex);

            BuildPostsAndRails(root.transform, mats);
            BuildPlanks(root.transform, mats);
            BuildCap(root.transform, mats);
            BuildPlaque(root.transform, mats);
            BuildLetters(root.transform, mats);
            BuildChili(root.transform, mats);
            BuildFish(root.transform, mats);
            BuildSplash(root.transform, mats);

            return root;
        }

        // ------------------------------------------------------------------
        // Construction
        // ------------------------------------------------------------------

        private static void BuildPostsAndRails(Transform root, SignMaterials mats)
        {
            // Posts: front face touches the back rails (stacked joinery:
            // planks [-0.055..0.055], rails [-0.105..-0.055], posts behind).
            AddBeveledBox(root, "SignPost_L", new Vector3(-1.95f, 1.40f, -0.225f),
                new Vector3(0.24f, 3.80f, 0.24f), 0.03f, mats.Post);
            AddBeveledBox(root, "SignPost_R", new Vector3(1.95f, 1.40f, -0.225f),
                new Vector3(0.24f, 3.80f, 0.24f), 0.03f, mats.Post);
            AddBeveledBox(root, "SignRail_Top", new Vector3(0f, 2.86f, -0.08f),
                new Vector3(4.9f, 0.24f, 0.05f), 0.015f, mats.Post);
            AddBeveledBox(root, "SignRail_Bottom", new Vector3(0f, 2.02f, -0.08f),
                new Vector3(4.9f, 0.24f, 0.05f), 0.015f, mats.Post);
        }

        private static void BuildPlanks(Transform root, SignMaterials mats)
        {
            for (int i = 0; i < PlankCount; i++)
            {
                float y = FirstPlankY + i * (PlankHeight + PlankGap);
                AddBeveledBox(root, $"Plank_{i}", new Vector3(0f, y, 0f),
                    new Vector3(PlankWidth, PlankHeight, PlankDepth), PlankBevel, mats.Plank(i));
            }
        }

        private static void BuildCap(Transform root, SignMaterials mats)
        {
            AddBeveledBox(root, "SignCap", new Vector3(0f, 3.375f, -0.02f),
                new Vector3(5.55f, 0.10f, 0.34f), 0.03f, mats.Post);
        }

        private static void BuildPlaque(Transform root, SignMaterials mats)
        {
            // Plaque slab, held off the planks on four short standoff pegs.
            AddBeveledBox(root, "LogoPlaque", new Vector3(0f, PlaqueY, 0.15f),
                new Vector3(PlaqueWidth, PlaqueHeight, 0.09f), 0.03f, mats.Plaque);
            var pegPositions = new[]
            {
                new Vector3(-2.02f, PlaqueY + 0.50f, 0.08f), new Vector3(2.02f, PlaqueY + 0.50f, 0.08f),
                new Vector3(-2.02f, PlaqueY - 0.50f, 0.08f), new Vector3(2.02f, PlaqueY - 0.50f, 0.08f),
            };
            foreach (var p in pegPositions)
            {
                var peg = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                peg.name = "PlaquePeg";
                peg.transform.SetParent(root, false);
                peg.transform.localPosition = p;
                peg.transform.rotation = Quaternion.Euler(90f, 0f, 0f);
                peg.transform.localScale = new Vector3(0.055f, 0.05f, 0.055f);
                FinishRenderer(peg, mats.Post);
                // Bolt head on the plaque face above each peg.
                var bolt = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                bolt.name = "PlaqueBolt";
                bolt.transform.SetParent(root, false);
                bolt.transform.localPosition = new Vector3(p.x, p.y, PlaqueFrontZ + 0.012f);
                bolt.transform.rotation = Quaternion.Euler(90f, 0f, 0f);
                bolt.transform.localScale = new Vector3(0.07f, 0.012f, 0.07f);
                FinishRenderer(bolt, mats.Brass);
            }
        }

        private static void BuildLetters(Transform root, SignMaterials mats)
        {
            var prefab = Resources.Load<GameObject>("Prefabs/TitleLogoLetters");
            if (prefab == null)
            {
                BuildLettersFallbackQuad(root, mats);
                return;
            }

            var letters = Object.Instantiate(prefab, root);
            letters.name = "TitleLogoLetters";
            letters.transform.localPosition = Vector3.zero;
            letters.transform.localRotation = Quaternion.identity;
            letters.transform.localScale = Vector3.one * 0.92f;

            foreach (var renderer in letters.GetComponentsInChildren<MeshRenderer>())
            {
                string n = renderer.gameObject.name;
                renderer.sharedMaterial = n.StartsWith("LogoBack") ? mats.LetterBack
                    : n.StartsWith("LogoDigit") ? mats.LetterDigit
                    : mats.LetterFace;
                renderer.shadowCastingMode = ShadowCastingMode.On;
                renderer.receiveShadows = false;
            }

            // The FBX importer applies its own unit scale (the lettering
            // was modelled 3.9 m wide but imports at centimetre scale).
            // Normalise by the measured bounds so the mounted lettering
            // always ends up at the designed world width.
            Bounds rawBounds;
            if (TryGetBounds(letters, out rawBounds) && rawBounds.size.x > 0.001f)
            {
                float s = letters.transform.localScale.x * (3.59f / rawBounds.size.x);
                letters.transform.localScale = Vector3.one * s;
            }

            // Centre the lettering on the plaque and rest its back on the
            // plaque face, measured from the imported bounds so FBX axis /
            // scale conventions cannot drift the placement.
            Bounds bounds;
            if (!TryGetBounds(letters, out bounds)) return;
            Vector3 rootPos = root.position;
            float localCenterX = bounds.center.x - rootPos.x;
            float localCenterY = bounds.center.y - rootPos.y;
            float localMinZ = bounds.min.z - rootPos.z;
            letters.transform.localPosition = new Vector3(
                -localCenterX,
                PlaqueY - localCenterY,
                (PlaqueFrontZ + 0.004f) - localMinZ);
        }

        private static void BuildLettersFallbackQuad(Transform root, SignMaterials mats)
        {
            // Only used if the letter prefab is missing: our own drawn logo
            // artwork (Jua lettering, drawn for this project) on the plaque.
            var tex = Resources.Load<Texture2D>("Textures/title_logo_ours");
            if (tex == null) return;
            var mat = mats.Plain("TitleLogoFallback");
            mat.SetTexture("_BaseMap", tex);
            mat.SetFloat("_Surface", 1f);
            mat.SetOverrideTag("RenderType", "Transparent");
            mat.EnableKeyword("_SURFACE_TYPE_TRANSPARENT");
            mat.renderQueue = 3000;
            var quad = GameObject.CreatePrimitive(PrimitiveType.Quad);
            quad.name = "TitleLogoFallback";
            quad.transform.SetParent(root, false);
            quad.transform.localPosition = new Vector3(0f, PlaqueY, PlaqueFrontZ + 0.006f);
            quad.transform.localScale = new Vector3(3.9f, 1.13f, 1f);
            var renderer = quad.GetComponent<MeshRenderer>();
            renderer.sharedMaterial = mat;
            renderer.shadowCastingMode = ShadowCastingMode.Off;
            renderer.receiveShadows = false;
            var collider = quad.GetComponent<Collider>();
            if (collider != null) Object.DestroyImmediate(collider);
        }

        private static void BuildChili(Transform root, SignMaterials mats)
        {
            // Curved tapered tube hanging from the cap at the board's top
            // right, with a small green calyx + stem.
            var chili = new GameObject("ChiliProp");
            chili.transform.SetParent(root, false);
            chili.transform.localPosition = new Vector3(2.42f, 3.36f, 0.10f);
            chili.transform.rotation = Quaternion.Euler(0f, 0f, -0.30f);

            var spine = new[]
            {
                new Vector3(0f, 0f, 0f), new Vector3(0.02f, -0.10f, 0.005f),
                new Vector3(0.07f, -0.19f, 0.01f), new Vector3(0.15f, -0.25f, 0.015f),
                new Vector3(0.22f, -0.27f, 0.02f),
            };
            var radii = new[] { 0.050f, 0.047f, 0.034f, 0.016f, 0.002f };
            var body = new GameObject("ChiliBody");
            body.transform.SetParent(chili.transform, false);
            var bodyRenderer = body.AddComponent<MeshRenderer>();
            body.AddComponent<MeshFilter>().sharedMesh = CreateTube(spine, radii, 10);
            bodyRenderer.sharedMaterial = mats.Chili;
            bodyRenderer.shadowCastingMode = ShadowCastingMode.On;

            var stem = new GameObject("ChiliStem");
            stem.transform.SetParent(chili.transform, false);
            var stemRenderer = stem.AddComponent<MeshRenderer>();
            stem.AddComponent<MeshFilter>().sharedMesh = CreateTube(
                new[] { new Vector3(0f, -0.01f, 0f), new Vector3(-0.015f, 0.05f, 0f), new Vector3(-0.04f, 0.085f, 0f) },
                new[] { 0.020f, 0.016f, 0.010f }, 8);
            stemRenderer.sharedMaterial = mats.Leaf;
            stemRenderer.shadowCastingMode = ShadowCastingMode.On;

            var calyx = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            calyx.name = "ChiliCalyx";
            calyx.transform.SetParent(chili.transform, false);
            calyx.transform.localPosition = new Vector3(0f, 0.005f, 0f);
            calyx.transform.localScale = new Vector3(0.105f, 0.045f, 0.105f);
            FinishRenderer(calyx, mats.Leaf);
        }

        private static void BuildFish(Transform root, SignMaterials mats)
        {
            // Simple mounted fish at the plaque's lower left: flattened body
            // sphere, tail sphere, dot eye.
            var fish = new GameObject("FishProp");
            fish.transform.SetParent(root, false);
            fish.transform.localPosition = new Vector3(-2.02f, 1.94f, 0.10f);
            fish.transform.rotation = Quaternion.Euler(0f, -0.12f, 0.24f);

            var body = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            body.name = "FishBody";
            body.transform.SetParent(fish.transform, false);
            body.transform.localScale = new Vector3(0.36f, 0.22f, 0.085f);
            FinishRenderer(body, mats.Fish);

            var tail = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            tail.name = "FishTail";
            tail.transform.SetParent(fish.transform, false);
            tail.transform.localPosition = new Vector3(-0.21f, 0.03f, 0f);
            tail.transform.rotation = Quaternion.Euler(0f, 0f, -0.5f);
            tail.transform.localScale = new Vector3(0.17f, 0.21f, 0.05f);
            FinishRenderer(tail, mats.Fish);

            var eye = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            eye.name = "FishEye";
            eye.transform.SetParent(fish.transform, false);
            eye.transform.localPosition = new Vector3(0.115f, 0.035f, 0.038f);
            eye.transform.localScale = Vector3.one * 0.042f;
            FinishRenderer(eye, mats.Dark);

            var eyeGlint = GameObject.CreatePrimitive(PrimitiveType.Sphere);
            eyeGlint.name = "FishEyeGlint";
            eyeGlint.transform.SetParent(fish.transform, false);
            eyeGlint.transform.localPosition = new Vector3(0.122f, 0.048f, 0.052f);
            eyeGlint.transform.localScale = Vector3.one * 0.015f;
            FinishRenderer(eyeGlint, mats.LetterFace);
        }

        private static void BuildSplash(Transform root, SignMaterials mats)
        {
            // Arc of droplet spheres above the board's top-left corner.
            var splash = new GameObject("SplashProp");
            splash.transform.SetParent(root, false);
            splash.transform.localPosition = new Vector3(-2.42f, 3.44f, 0.10f);
            var drops = new[]
            {
                (new Vector3(0f, 0f, 0f), 0.055f), (new Vector3(-0.10f, 0.075f, 0f), 0.042f),
                (new Vector3(0.09f, 0.09f, 0f), 0.046f), (new Vector3(-0.18f, 0.01f, 0f), 0.034f),
                (new Vector3(0.17f, 0.015f, 0f), 0.036f), (new Vector3(-0.03f, 0.14f, 0f), 0.030f),
            };
            foreach (var (pos, r) in drops)
            {
                var drop = GameObject.CreatePrimitive(PrimitiveType.Sphere);
                drop.name = "SplashDrop";
                drop.transform.SetParent(splash.transform, false);
                drop.transform.localPosition = pos;
                drop.transform.localScale = new Vector3(r * 2f, r * 2.5f, r * 2f);
                FinishRenderer(drop, mats.Splash);
            }
        }

        // ------------------------------------------------------------------
        // Geometry helpers
        // ------------------------------------------------------------------

        private static void AddBeveledBox(Transform parent, string name, Vector3 center, Vector3 size, float bevel, Material mat)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            go.transform.localPosition = center;
            var filter = go.AddComponent<MeshFilter>();
            filter.sharedMesh = CreateBeveledBox(size.x, size.y, size.z, bevel);
            var renderer = go.AddComponent<MeshRenderer>();
            renderer.sharedMaterial = mat;
            renderer.shadowCastingMode = ShadowCastingMode.On;
            renderer.receiveShadows = true;
        }

        private static void FinishRenderer(GameObject go, Material mat)
        {
            var renderer = go.GetComponent<MeshRenderer>();
            if (renderer != null)
            {
                renderer.sharedMaterial = mat;
                renderer.shadowCastingMode = ShadowCastingMode.On;
                renderer.receiveShadows = false;
            }
            var collider = go.GetComponent<Collider>();
            if (collider != null) Object.DestroyImmediate(collider);
        }

        private static bool TryGetBounds(GameObject go, out Bounds bounds)
        {
            bounds = default;
            bool has = false;
            foreach (var renderer in go.GetComponentsInChildren<Renderer>())
            {
                if (!has) { bounds = renderer.bounds; has = true; }
                else bounds.Encapsulate(renderer.bounds);
            }
            return has;
        }

        /// <summary>
        /// Chamfered box mesh: 6 inset faces + 12 edge bevels + 8 corner
        /// triangles, flat-shaded, with planar UVs in world units so the
        /// wood grain keeps a consistent scale across every part.
        /// </summary>
        private static Mesh CreateBeveledBox(float w, float h, float d, float bevel)
        {
            float hw = w * 0.5f, hh = h * 0.5f, hd = d * 0.5f;
            float b = Mathf.Min(bevel, Mathf.Min(hw, Mathf.Min(hh, hd)) * 0.9f);
            float iw = hw - b, ih = hh - b, id = hd - b;

            // Point groups per face (indexed [sign][a][c] style lookups).
            // X faces: (±hw, sy*ih, sz*id)   key: (sy,sz)
            // Y faces: (sx*iw, ±hh, sz*id)   key: (sx,sz)
            // Z faces: (sx*iw, sy*ih, ±hd)   key: (sx,sy)
            Vector3 Xp(int sy, int sz) => new Vector3(hw, sy * ih, sz * id);
            Vector3 Xn(int sy, int sz) => new Vector3(-hw, sy * ih, sz * id);
            Vector3 Yp(int sx, int sz) => new Vector3(sx * iw, hh, sz * id);
            Vector3 Yn(int sx, int sz) => new Vector3(sx * iw, -hh, sz * id);
            Vector3 Zp(int sx, int sy) => new Vector3(sx * iw, sy * ih, hd);
            Vector3 Zn(int sx, int sy) => new Vector3(sx * iw, sy * ih, -hd);

            var faces = new List<Vector3[]>();
            // Main faces (cyclic order; winding fixed by the normal check).
            faces.Add(new[] { Xp(1, 1), Xp(1, -1), Xp(-1, -1), Xp(-1, 1) });
            faces.Add(new[] { Xn(1, -1), Xn(1, 1), Xn(-1, 1), Xn(-1, -1) });
            faces.Add(new[] { Yp(1, 1), Yp(-1, 1), Yp(-1, -1), Yp(1, -1) });
            faces.Add(new[] { Yn(1, -1), Yn(-1, -1), Yn(-1, 1), Yn(1, 1) });
            faces.Add(new[] { Zp(1, 1), Zp(-1, 1), Zp(-1, -1), Zp(1, -1) });
            faces.Add(new[] { Zn(1, -1), Zn(-1, -1), Zn(-1, 1), Zn(1, 1) });
            // Face accessors by sign: index 0 = negative, 1 = positive.
            var xF = new System.Func<int, int, Vector3>[] { Xn, Xp };
            var yF = new System.Func<int, int, Vector3>[] { Yn, Yp };
            var zF = new System.Func<int, int, Vector3>[] { Zn, Zp };
            int idx(int s) => (s + 1) / 2;
            // Edge bevels: X<->Y
            foreach (int sx in new[] { -1, 1 })
            foreach (int sy in new[] { -1, 1 })
            {
                var xf = xF[idx(sx)];
                var yf = yF[idx(sy)];
                faces.Add(new[] { xf(sy, -1), xf(sy, 1), yf(sx, 1), yf(sx, -1) });
            }
            // Edge bevels: X<->Z
            foreach (int sx in new[] { -1, 1 })
            foreach (int sz in new[] { -1, 1 })
            {
                var xf = xF[idx(sx)];
                var zf = zF[idx(sz)];
                faces.Add(new[] { xf(-1, sz), xf(1, sz), zf(sx, 1), zf(sx, -1) });
            }
            // Edge bevels: Y<->Z
            foreach (int sy in new[] { -1, 1 })
            foreach (int sz in new[] { -1, 1 })
            {
                var yf = yF[idx(sy)];
                var zf = zF[idx(sz)];
                faces.Add(new[] { yf(-1, sz), yf(1, sz), zf(1, sy), zf(-1, sy) });
            }
            // Corners
            foreach (int sx in new[] { -1, 1 })
            foreach (int sy in new[] { -1, 1 })
            foreach (int sz in new[] { -1, 1 })
            {
                faces.Add(new[] { xF[idx(sx)](sy, sz), yF[idx(sy)](sx, sz), zF[idx(sz)](sx, sy) });
            }

            var verts = new List<Vector3>();
            var normals = new List<Vector3>();
            var uvs = new List<Vector2>();
            var indices = new List<int>();
            foreach (var face in faces)
            {
                Vector3 center = Vector3.zero;
                foreach (var p in face) center += p;
                center /= face.Length;
                Vector3 n = Vector3.Cross(face[1] - face[0], face[2] - face[0]);
                if (n.sqrMagnitude < 1e-10f) continue;
                n.Normalize();
                int[] order = face.Length == 4 ? new[] { 0, 1, 2, 0, 2, 3 } : new[] { 0, 1, 2 };
                if (Vector3.Dot(n, center) < 0f)
                {
                    order = face.Length == 4 ? new[] { 0, 2, 1, 0, 3, 2 } : new[] { 0, 2, 1 };
                    n = -n;
                }
                int baseIndex = verts.Count;
                foreach (var p in face)
                {
                    verts.Add(p);
                    normals.Add(n);
                    uvs.Add(PlanarUv(p, n));
                }
                foreach (int oi in order) indices.Add(baseIndex + oi);
            }

            var mesh = new Mesh { name = "BeveledBox" };
            mesh.SetVertices(verts);
            mesh.SetNormals(normals);
            mesh.SetUVs(0, uvs);
            mesh.SetIndices(indices, MeshTopology.Triangles, 0);
            mesh.RecalculateBounds();
            return mesh;
        }

        private static Vector2 PlanarUv(Vector3 p, Vector3 n)
        {
            // Project on the plane of the dominant normal axis; UV in world
            // units over a 2.6 m texture span so grain scale is uniform.
            const float span = 2.6f;
            Vector3 an = new Vector3(Mathf.Abs(n.x), Mathf.Abs(n.y), Mathf.Abs(n.z));
            if (an.x >= an.y && an.x >= an.z) return new Vector2(p.z / span, p.y / span);
            if (an.y >= an.x && an.y >= an.z) return new Vector2(p.x / span, p.z / span);
            return new Vector2(p.x / span, p.y / span);
        }

        /// <summary>Tube along a planar spine with per-ring radii, capped tip.</summary>
        private static Mesh CreateTube(Vector3[] spine, float[] radii, int radialSegments)
        {
            if (spine == null || radii == null || spine.Length < 2 || radii.Length < spine.Length || radialSegments < 1) return null;
            var verts = new List<Vector3>();
            var normals = new List<Vector3>();
            var uvs = new List<Vector2>();
            var indices = new List<int>();
            int rings = spine.Length;
            for (int i = 0; i < rings; i++)
            {
                Vector3 tangent;
                if (i == 0) tangent = (spine[1] - spine[0]).normalized;
                else if (i == rings - 1) tangent = (spine[i] - spine[i - 1]).normalized;
                else tangent = (spine[i + 1] - spine[i - 1]).normalized;
                var inPlane = new Vector3(-tangent.y, tangent.x, 0f);
                if (inPlane.sqrMagnitude < 0.001f) inPlane = Vector3.right;
                inPlane.Normalize();
                var binormal = new Vector3(0f, 0f, 1f);
                for (int j = 0; j <= radialSegments; j++)
                {
                    float a = (j / (float)radialSegments) * Mathf.PI * 2f;
                    Vector3 dir = inPlane * Mathf.Cos(a) + binormal * Mathf.Sin(a);
                    verts.Add(spine[i] + dir * radii[i]);
                    normals.Add(dir);
                    uvs.Add(new Vector2(j / (float)radialSegments, i / (float)(rings - 1)));
                }
            }
            int ringSize = radialSegments + 1;
            for (int i = 0; i < rings - 1; i++)
            {
                for (int j = 0; j < radialSegments; j++)
                {
                    int a0 = i * ringSize + j, a1 = a0 + 1, b0 = a0 + ringSize, b1 = b0 + 1;
                    indices.Add(a0); indices.Add(a1); indices.Add(b0);
                    indices.Add(a1); indices.Add(b1); indices.Add(b0);
                }
            }
            var mesh = new Mesh { name = "Tube" };
            mesh.SetVertices(verts);
            mesh.SetNormals(normals);
            mesh.SetUVs(0, uvs);
            mesh.SetIndices(indices, MeshTopology.Triangles, 0);
            mesh.RecalculateBounds();
            return mesh;
        }

        // ------------------------------------------------------------------
        // Materials (all cloned from catalog surfaces so the sign shades
        // with the same URP Lit family as the world map props)
        // ------------------------------------------------------------------

        private sealed class SignMaterials
        {
            private readonly Oc2AssetCatalog _catalog;
            private readonly Texture2D _woodTex;
            private readonly List<Material> _planks = new List<Material>();

            public Material Post { get; }
            public Material Plaque { get; }
            public Material Brass { get; }
            public Material LetterFace { get; }
            public Material LetterBack { get; }
            public Material LetterDigit { get; }
            public Material Chili { get; }
            public Material Leaf { get; }
            public Material Fish { get; }
            public Material Splash { get; }
            public Material Dark { get; }

            public SignMaterials(Oc2AssetCatalog catalog, Texture2D woodTex)
            {
                _catalog = catalog;
                _woodTex = woodTex;

                Post = Wood("SignPostWood", new Color(0.52f, 0.38f, 0.26f), 0f, 0f);
                Plaque = Wood("SignPlaqueWood", new Color(0.40f, 0.28f, 0.19f), 0.31f, 0.47f);
                Brass = Plain("SignBrass");
                if (Brass != null)
                {
                    Brass.SetColor("_BaseColor", new Color(0.85f, 0.62f, 0.25f));
                    if (Brass.HasProperty("_Metallic")) Brass.SetFloat("_Metallic", 0.85f);
                    if (Brass.HasProperty("_Smoothness")) Brass.SetFloat("_Smoothness", 0.45f);
                }

                LetterFace = Plain("SignLetterCream");
                if (LetterFace != null) LetterFace.SetColor("_BaseColor", new Color(1.0f, 0.96f, 0.87f));
                LetterBack = Plain("SignLetterOutline");
                if (LetterBack != null) LetterBack.SetColor("_BaseColor", new Color(0.48f, 0.10f, 0.07f));
                LetterDigit = Plain("SignLetterGold");
                if (LetterDigit != null) LetterDigit.SetColor("_BaseColor", new Color(1.0f, 0.68f, 0.13f));

                Chili = Plain("SignChili");
                if (Chili != null)
                {
                    Chili.SetColor("_BaseColor", new Color(0.80f, 0.12f, 0.09f));
                    if (Chili.HasProperty("_Smoothness")) Chili.SetFloat("_Smoothness", 0.55f);
                }
                Leaf = Plain("SignLeaf");
                if (Leaf != null) Leaf.SetColor("_BaseColor", new Color(0.25f, 0.55f, 0.22f));
                Fish = Plain("SignFish");
                if (Fish != null)
                {
                    Fish.SetColor("_BaseColor", new Color(0.62f, 0.38f, 0.80f));
                    if (Fish.HasProperty("_Smoothness")) Fish.SetFloat("_Smoothness", 0.5f);
                }
                Splash = Plain("SignSplash");
                if (Splash != null)
                {
                    Splash.SetColor("_BaseColor", new Color(0.45f, 0.76f, 0.96f));
                    if (Splash.HasProperty("_Smoothness")) Splash.SetFloat("_Smoothness", 0.6f);
                }
                Dark = Plain("SignDark");
                if (Dark != null) Dark.SetColor("_BaseColor", new Color(0.05f, 0.04f, 0.04f));
            }

            public Material Plank(int index)
            {
                if (index >= 0 && index < _planks.Count) return _planks[index];
                // Slight per-plank tint + grain offset so the five boards do
                // not read as one repeated slab.
                float warm = 0.94f + 0.045f * ((index * 37 % 5) - 2);
                var tint = new Color(warm, warm * (0.97f + 0.01f * (index % 3)), warm * 0.94f);
                var mat = Wood($"SignPlankWood_{index}", tint, (index * 0.37f) % 1f, (index * 0.29f) % 1f);
                _planks.Add(mat);
                return mat;
            }

            public Material Plain(string name)
            {
                Material mat = null;
                if (_catalog != null && _catalog.crispPlateMat != null)
                {
                    mat = new Material(_catalog.crispPlateMat) { name = name };
                }
                else
                {
                    var shader = Shader.Find("Universal Render Pipeline/Lit");
                    if (shader != null) mat = new Material(shader) { name = name };
                }
                if (mat != null && mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 0.38f);
                return mat;
            }

            private Material Wood(string name, Color tint, float offsetX, float offsetY)
            {
                var mat = Plain(name);
                if (mat == null) return null;
                if (_woodTex != null)
                {
                    mat.SetTexture("_BaseMap", _woodTex);
                    mat.SetTextureScale("_BaseMap", Vector2.one);
                    mat.SetTextureOffset("_BaseMap", new Vector2(offsetX, offsetY));
                }
                mat.SetColor("_BaseColor", tint);
                if (mat.HasProperty("_Smoothness")) mat.SetFloat("_Smoothness", 0.5f);
                return mat;
            }
        }
    }
}
