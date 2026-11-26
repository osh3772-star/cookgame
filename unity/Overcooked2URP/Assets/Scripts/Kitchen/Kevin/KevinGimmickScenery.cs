using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>Procedural stage scenery registered to the bonus kitchens' actual walk surfaces.</summary>
    internal sealed class KevinGimmickScenery
    {
        private readonly List<Material> _materials = new List<Material>();
        private readonly Shader _shader;
        private readonly KitchenCourseSpec _course;

        internal Transform Root { get; }

        internal KevinGimmickScenery(Transform root, KitchenCourseSpec course)
        {
            Root = root;
            _course = course;
            _shader = Shader.Find("Universal Render Pipeline/Lit") ?? Shader.Find("Standard");
        }

        internal Transform BuildLoft()
        {
            Material plum = Paint("#563947");
            Material roof = Paint("#986E58");
            Material cream = Paint("#F3DDB0");
            Material copper = Paint("#BE7453", 0.37f);
            Material brass = Paint("#F1AA55", 0.39f);
            Material black = Paint("#344148", 0.24f);
            Material[] teal = { Paint("#569085"), Paint("#71AAA0"), Paint("#477D79") };
            Material[] rose = { Paint("#D1A281"), Paint("#C58C72"), Paint("#DDAD86") };
            float seam = KevinKitchenRig.DeckSeam;
            float top = KevinKitchenRig.UpperDeckHeight;
            float x = _course.halfX;
            float z = _course.halfZ;
            float halfStair = KevinKitchenRig.StairHalfWidth;
            float stairX = KevinKitchenRig.StairX;

            Box(Root, "Vault foundation", new Vector3(0f, -0.51f, 0f), new Vector3(x * 2f + 0.64f, 0.4f, z * 2f + 0.61f), plum);
            Tiles(Rect.MinMaxRect(-x, -z, x, -seam), 0f, plum, rose);
            Tiles(Rect.MinMaxRect(-x, seam, x, z), top, plum, teal);
            Box(Root, "Upper deck structure", new Vector3(0f, 0.55f, (z + seam) * 0.5f),
                new Vector3(x * 2f, 1.25f, z - seam), plum);
            Box(Root, "Rear lattice wall", new Vector3(0f, top + 0.53f, z), new Vector3(x * 2f, 1.18f, 0.20f), roof);
            Box(Root, "Rear wall cap", new Vector3(0f, top + 1.14f, z), new Vector3(x * 2f + 0.16f, 0.09f, 0.24f), cream);

            for (int i = 1; i < 7; i++)
            {
                float lanternX = Mathf.Lerp(-x, x, i / 7f);
                Box(Root, "Loft wall pillar", new Vector3(lanternX, top + 0.56f, z - 0.14f),
                    new Vector3(0.15f, 1.15f, 0.18f), plum);
                Lantern(new Vector3(lanternX + 0.34f, top + 0.78f, z - 0.25f), copper, brass);
            }

            float stepRun = 2f * seam / KevinKitchenRig.StairStepCount;
            for (int i = 0; i < KevinKitchenRig.StairStepCount; i++)
            {
                float stepHeight = top * (i + 1) / KevinKitchenRig.StairStepCount;
                float stepZ = -seam + (i + 0.5f) * stepRun;
                Box(Root, "Stair rise", new Vector3(stairX, stepHeight * 0.5f - 0.028f, stepZ),
                    new Vector3(halfStair * 2f, stepHeight, stepRun), roof);
                Box(Root, "Stair tread", new Vector3(stairX, stepHeight - 0.013f, stepZ),
                    new Vector3(halfStair * 2f, 0.026f, stepRun - 0.01f), cream);
                foreach (float side in new[] { -1f, 1f })
                {
                    Box(Root, "Stair stringer segment", new Vector3(stairX + side * (halfStair + 0.045f), stepHeight + 0.06f, stepZ),
                        new Vector3(0.08f, 0.17f, stepRun), copper);
                }
            }

            float liftX = KevinKitchenRig.LiftX;
            float liftHalf = KevinKitchenRig.LiftHalfWidth;
            Transform lift = Group(Root, "Automatic pulley lift", new Vector3(liftX, 0f, 0f));
            Box(lift, "Lift carriage", new Vector3(0f, -0.10f, 0f), new Vector3(2f * liftHalf, 0.20f, 2f * seam), black);
            for (int i = 0; i < 7; i++)
            {
                Box(lift, "Lift floor slat", new Vector3((i - 3) * 0.274f, -0.024f, 0f),
                    new Vector3(0.262f, 0.048f, 2f * seam - 0.04f), copper);
            }

            foreach (float side in new[] { -1f, 1f })
            {
                float railX = side * (liftHalf - 0.03f);
                Box(lift, "Lift toe guard", new Vector3(railX, 0.073f, 0f), new Vector3(0.08f, 0.146f, 2f * seam), brass);
                Box(Root, "Lift guide", new Vector3(liftX + side * (liftHalf + 0.13f), 1.01f, 0f), new Vector3(0.16f, 2.71f, 0.18f), black);
                Cylinder(Root, "Lift guide pulley", new Vector3(liftX + side * (liftHalf + 0.13f), 2.21f, 0f),
                    new Vector3(0.31f, 0.09f, 0.31f), brass).localRotation = Quaternion.Euler(90f, 0f, 0f);
            }

            foreach (float dock in new[] { -1f, 1f })
            {
                float deckY = dock > 0f ? top : 0f;
                for (int i = 0; i < 4; i++)
                {
                    Box(Root, "Lift docking marks", new Vector3(liftX + (i - 1.5f) * 0.35f, deckY + 0.005f, dock * (seam + 0.12f)),
                        new Vector3(0.25f, 0.014f, 0.10f), brass);
                }
            }

            LoftEdges(x, seam, top, stairX, halfStair, liftX, liftHalf, plum, copper);
            return lift;
        }

        private void LoftEdges(float x, float seam, float top, float stair, float stairHalf, float lift, float liftHalf,
            Material basePaint, Material trim)
        {
            float[] starts = { -x, stair + stairHalf, lift + liftHalf };
            float[] ends = { stair - stairHalf, lift - liftHalf, x };
            for (int i = 0; i < starts.Length; i++)
            {
                float middle = (starts[i] + ends[i]) * 0.5f;
                float span = ends[i] - starts[i];
                Box(Root, "Upper balustrade", new Vector3(middle, top + 0.20f, seam + 0.032f),
                    new Vector3(span, 0.39f, 0.09f), basePaint);
                Box(Root, "Upper handrail", new Vector3(middle, top + 0.41f, seam + 0.032f),
                    new Vector3(span, 0.055f, 0.126f), trim);
                Box(Root, "Lower promenade rim", new Vector3(middle, 0.072f, -seam - 0.035f),
                    new Vector3(span, 0.145f, 0.09f), trim);
            }
        }

        internal (Transform flames, GameObject warning) BuildKiln()
        {
            Material coal = Paint("#433439");
            Material brick = Paint("#A55347");
            Material sand = Paint("#E5C598");
            Material cerulean = Paint("#498188");
            Material iron = Paint("#443938", 0.50f);
            Material copper = Paint("#B77344", 0.40f);
            Material ember = Paint("#E77939", 0.15f, 0.75f);
            Material fire = Paint("#FF943F", 0.15f, 1.18f);
            Material hot = Paint("#FFE19B", 0.15f, 1.50f);
            Material[] slabs = { Paint("#E5B99A"), Paint("#CDA38E"), Paint("#E2A68F") };
            BuildRoom(coal, brick, sand, cerulean, slabs, "Kiln courtyard");

            float width = KevinKitchenRig.HearthHalfWidth;
            float gate = KevinKitchenRig.HearthGateHalfDepth;
            float length = KevinKitchenRig.HearthHalfLength;
            foreach (float side in new[] { -1f, 1f })
            {
                Box(Root, "Firebrick hearth", new Vector3(0f, 0.26f, side * (gate + length) * 0.5f),
                    new Vector3(width * 2f, 0.52f, length - gate), brick);
                Box(Root, "Hearth iron surround", new Vector3(0f, 0.53f, side * (gate + length) * 0.5f),
                    new Vector3(width * 1.94f, 0.09f, length - gate + 0.05f), iron);
                for (int i = 0; i < 3; i++)
                {
                    float coalZ = side * Mathf.Lerp(gate + 0.2f, length - 0.24f, i / 2f);
                    Sphere(Root, "Smoldering embers", new Vector3(0f, 0.585f, coalZ), new Vector3(0.39f, 0.17f, 0.32f), ember);
                }
            }

            Box(Root, "Cooling gate drain", new Vector3(0f, 0.003f, 0f), new Vector3(width * 2f, 0.025f, gate * 2f), iron);
            for (int i = 0; i < 7; i++)
            {
                Box(Root, "Cooling gate grate", new Vector3(0f, 0.022f, (i - 3) * 0.21f), new Vector3(0.80f, 0.022f, 0.068f), copper);
            }

            var flames = Group(Root, "Flame barrier", Vector3.zero);
            for (int i = 0; i < 13; i++)
            {
                float flameZ = Mathf.Lerp(-length + 0.14f, length - 0.14f, i / 12f);
                float fireBase = Mathf.Abs(flameZ) < gate ? 0.04f : 0.58f;
                var lick = Sphere(flames, "Outer flame", new Vector3(Mathf.Sin(i * 2f) * 0.10f, fireBase + 0.31f, flameZ),
                    new Vector3(0.29f, 0.66f + Mathf.Cos(i * 1.7f) * 0.23f, 0.36f), fire);
                lick.localRotation = Quaternion.Euler(0f, 0f, 7f + Mathf.Sin(i * 1.2f) * 21f);
                Sphere(flames, "Bright core", new Vector3(0.11f, fireBase + 0.18f, flameZ),
                    new Vector3(0.20f, 0.36f, 0.26f), hot);
            }
            flames.gameObject.SetActive(false);

            var signal = Group(Root, "Gate warning lamps", Vector3.zero);
            foreach (float side in new[] { -1f, 1f })
            {
                for (int i = 0; i < 4; i++)
                    Cylinder(signal, "Amber pilot light", new Vector3(side * 0.51f, 0.021f, (i - 1.5f) * 0.41f),
                        new Vector3(0.13f, 0.024f, 0.13f), hot);
            }
            signal.gameObject.SetActive(false);
            return (flames, signal.gameObject);
        }

        internal Transform[] BuildHearthSpread(Vector3[] cells)
        {
            Material ember = Paint("#7A3B2A", 0.3f, 0.35f);
            Material fire = Paint("#FF943F", 0.15f, 1.18f);
            Material hot = Paint("#FFE19B", 0.15f, 1.50f);
            var groups = new Transform[cells.Length];
            for (int i = 0; i < cells.Length; i++)
            {
                var patch = Group(Root, "Hearth spread fire", cells[i]);
                Box(patch, "Scorched patch", new Vector3(0f, 0.012f, 0f), new Vector3(0.86f, 0.024f, 0.86f), ember);
                Sphere(patch, "Spread flame", new Vector3(0.08f, 0.30f, 0.05f), new Vector3(0.34f, 0.62f, 0.34f), fire);
                Sphere(patch, "Spread core", new Vector3(-0.07f, 0.17f, -0.06f), new Vector3(0.22f, 0.36f, 0.22f), hot);
                patch.gameObject.SetActive(false);
                groups[i] = patch;
            }
            return groups;
        }

        internal Transform[] BuildCrossingTraffic()
        {
            Material red = Paint("#B84A3C", 0.35f);
            Material blue = Paint("#3C6EB8", 0.35f);
            Material cream = Paint("#E8DCC0", 0.3f);
            Material dark = Paint("#2A2E33", 0.4f);
            Material glass = Paint("#9FD4DE", 0.5f);
            var cars = new Transform[4];
            for (int i = 0; i < cars.Length; i++)
            {
                var car = Group(Root, "Crossing car", Vector3.zero);
                Material body = i % 2 == 0 ? red : blue;
                Box(car, "Car body", new Vector3(0f, 0.34f, 0f), new Vector3(0.82f, 0.34f, 1.62f), body);
                Box(car, "Car cabin", new Vector3(0f, 0.62f, -0.08f), new Vector3(0.72f, 0.30f, 0.84f), glass);
                Box(car, "Car nose trim", new Vector3(0f, 0.30f, 0.84f), new Vector3(0.84f, 0.16f, 0.06f), cream);
                foreach (float sx in new[] { -1f, 1f })
                foreach (float sz in new[] { -1f, 1f })
                    Box(car, "Car wheel", new Vector3(sx * 0.42f, 0.16f, sz * 0.52f), new Vector3(0.10f, 0.32f, 0.32f), dark);
                cars[i] = car;
            }
            return cars;
        }

        internal void BuildWorkshop()
        {
            Material frame = Paint("#36474A");
            Material oxide = Paint("#596D6D");
            Material hardware = Paint("#C28553", 0.4f);
            Material glazing = Paint("#89BEC0", 0.46f);
            Material[] tiles = { Paint("#98A9A0"), Paint("#B1BCAC"), Paint("#9BAA99") };
            BuildRoom(frame, oxide, hardware, glazing, tiles, "Ceramic packing workshop");

            float z = _course.halfZ - 0.13f;
            foreach (float side in new[] { -1f, 1f })
            {
                Box(Root, "Loading rail base", new Vector3(side * (_course.halfX - 0.12f), 0.075f, -0.3f),
                    new Vector3(0.12f, 0.15f, _course.halfZ * 1.64f), frame);
                for (int i = 0; i < 5; i++)
                {
                    float x = side * (0.46f + i * 1.00f);
                    Box(Root, "Workshop wall ceramic tile", new Vector3(x, 0.582f, z), new Vector3(0.45f, 0.33f, 0.10f), glazing);
                    Box(Root, "Steel clamp", new Vector3(x, 0.81f, z - 0.01f), new Vector3(0.24f, 0.055f, 0.09f), hardware);
                }
            }
        }

        private void BuildRoom(Material frame, Material wall, Material trim, Material pane, Material[] tilePaint, string label)
        {
            float x = _course.halfX;
            float z = _course.halfZ;
            Box(Root, label, new Vector3(0f, -0.22f, 0f), new Vector3(x * 2f + 0.47f, 0.28f, z * 2f + 0.47f), frame);
            Tiles(Rect.MinMaxRect(-x, -z, x, z), 0f, frame, tilePaint);
            Box(Root, "Back wall", new Vector3(0f, 0.48f, z + 0.01f), new Vector3(x * 2f, 0.96f, 0.16f), wall);
            Box(Root, "Back wall header", new Vector3(0f, 0.984f, z + 0.01f), new Vector3(x * 2f + 0.20f, 0.078f, 0.21f), trim);

            foreach (float side in new[] { -1f, 1f })
            {
                Box(Root, "Outer wall toe", new Vector3(side * (x + 0.01f), 0.11f, 0f),
                    new Vector3(0.16f, 0.22f, z * 2f), wall);
                for (int i = 0; i < 3; i++)
                {
                    float postX = side * (x - i * x / 3f);
                    Box(Root, "Rear wall plinth", new Vector3(postX, 0.46f, z - 0.085f), new Vector3(0.14f, 0.93f, 0.15f), frame);
                    Lantern(new Vector3(postX - side * 0.34f, 0.68f, z - 0.20f), trim, pane);
                }
            }
        }

        private void Lantern(Vector3 p, Material frame, Material pane)
        {
            Cylinder(Root, "Lantern housing", p + Vector3.up * 0.08f, new Vector3(0.22f, 0.19f, 0.22f), frame);
            Cylinder(Root, "Lantern glass", p, new Vector3(0.18f, 0.12f, 0.18f), pane);
            Cylinder(Root, "Lantern rim", p - Vector3.up * 0.13f, new Vector3(0.20f, 0.028f, 0.20f), frame);
        }

        private void Tiles(Rect area, float floorY, Material grout, Material[] tilePaint)
        {
            Box(Root, "Floor mortar", new Vector3(area.center.x, floorY - 0.075f, area.center.y),
                new Vector3(area.width, 0.13f, area.height), grout);

            int cols = Mathf.CeilToInt(area.width / 1.06f);
            int rows = Mathf.CeilToInt(area.height / 1.04f);
            float w = area.width / cols;
            float d = area.height / rows;
            for (int row = 0; row < rows; row++)
            for (int col = 0; col < cols; col++)
            {
                var tilePaintIndex = (col + row * 2 + (col * row) % 2) % tilePaint.Length;
                Box(Root, "Ceramic floor", new Vector3(area.xMin + w * (col + 0.5f), floorY - 0.012f, area.yMin + d * (row + 0.5f)),
                    new Vector3(w - 0.025f, 0.024f, d - 0.025f), tilePaint[tilePaintIndex]);
            }
        }

        internal Material Paint(string hex, float smoothness = 0.2f, float emissive = 0f)
        {
            if (_shader == null) return null;
            Color color = Oc2Palette.Hex(hex);
            var material = new Material(_shader) { name = "Kevin stage " + hex };
            material.color = color;
            material.SetFloat("_Smoothness", smoothness);
            if (emissive > 0f)
            {
                material.SetColor("_EmissionColor", color * emissive);
                material.EnableKeyword("_EMISSION");
            }
            _materials.Add(material);
            return material;
        }

        internal Transform Group(Transform parent, string name, Vector3 position)
        {
            var t = new GameObject(name).transform;
            t.SetParent(parent, false);
            t.localPosition = position;
            return t;
        }

        internal Transform Box(Transform parent, string name, Vector3 position, Vector3 scale, Material paint) =>
            Primitive(parent, name, PrimitiveType.Cube, position, scale, paint);

        private Transform Sphere(Transform parent, string name, Vector3 position, Vector3 scale, Material paint) =>
            Primitive(parent, name, PrimitiveType.Sphere, position, scale, paint);

        private Transform Cylinder(Transform parent, string name, Vector3 position, Vector3 scale, Material paint) =>
            Primitive(parent, name, PrimitiveType.Cylinder, position, scale, paint);

        private Transform Primitive(Transform parent, string name, PrimitiveType kind, Vector3 position, Vector3 scale, Material paint)
        {
            var obj = GameObject.CreatePrimitive(kind);
            obj.name = name;
            var c = obj.GetComponent<Collider>();
            c.enabled = false;
            if (Application.isPlaying) Object.Destroy(c); else Object.DestroyImmediate(c);
            var t = obj.transform;
            t.SetParent(parent, false);
            t.localPosition = position;
            t.localScale = scale;
            if (paint != null)
            {
                var renderer = obj.GetComponent<Renderer>();
                renderer.sharedMaterial = paint;
                // B6-1: the room floor tiles and their mortar bed take the
                // shared slate texture (tint-divided to the tile paint, so
                // the alternating colors stay); all other scenery keeps the
                // flat paint. Falls back silently if unavailable.
                if (name == "Ceramic floor" || name == "Floor mortar")
                    Oc2SurfaceMats.TryApplyKey(renderer, "slate", scale, paint.color);
            }
            return t;
        }

        internal void Dispose()
        {
            foreach (Material material in _materials)
            {
                if (Application.isPlaying) Object.Destroy(material); else Object.DestroyImmediate(material);
            }
        }
    }
}
