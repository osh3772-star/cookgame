using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    // Original room shells. Playable obstacles are defined by the course or the rig.
    internal static class KevinKitchenEnvironment
    {
        private static Material _surface;
        private static readonly int BaseColor = Shader.PropertyToID("_BaseColor");

        internal static void Build(Transform root, KitchenCourseSpec course, Light keyLight, Light fillLight)
        {
            if (course == null) return;
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex("#A7B9D1");
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#9D96A7");
            RenderSettings.ambientGroundColor = Oc2Palette.Hex("#665362");
            RenderSettings.fog = false;
            if (keyLight != null)
            {
                keyLight.color = Oc2Palette.Hex("#FFF0D8");
                keyLight.intensity = 2.05f;
                keyLight.transform.rotation = Quaternion.Euler(52f, -29f, 0f);
            }
            if (fillLight != null)
            {
                fillLight.color = Oc2Palette.Hex("#C5E6FF");
                fillLight.intensity = 0.65f;
            }

            switch (course.courseId)
            {
                case "kevin-1": Atrium(root, course); break;
                case "kevin-2": Plaza(root, course); break;
                case "kevin-5": Avenue(root, course); break;
                case "kevin-6": Labyrinth(root, course); break;
                case "kevin-7": Exchange(root, course); break;
            }
        }

        private static void Atrium(Transform room, KitchenCourseSpec course)
        {
            Shell(room, course, "#274550", "#3F7377", "#203F4D", "#D8A863", floorKey: "octagon");
            for (int side = -1; side <= 1; side += 2)
            {
                Panel(room, "Oak kitchen", side * course.halfX * 0.5f, 0, course.halfX - 0.4f,
                    course.halfZ * 2 - 0.52f, "#C2996D", texKey: "oak");
                for (int i = 0; i < 9; i++)
                {
                    float x = side * (0.38f + i * (course.halfX - 0.75f) / 8f);
                    Panel(room, "Oak joint", x, 0, 0.026f, course.halfZ * 2 - 0.57f, "#896B57", 0.008f);
                }
                for (int i = 0; i < 4; i++)
                {
                    float x = side * (0.95f + i * (course.halfX - 1.4f) / 3f);
                    Window(room, x, course.halfZ + 0.17f, "#7BBEC3", "#E0B272");
                }
            }
            Block(room, "Pass base", new Vector3(0f, 0.24f, 0f), new Vector3(0.52f, 0.48f, course.halfZ * 2f), "#195059");
            Panel(room, "Pass aisle marker", -0.62f, 0, 0.048f, course.halfZ * 2 - 0.4f, "#F3D887", 0.012f);
            Panel(room, "Pass aisle marker", 0.62f, 0, 0.048f, course.halfZ * 2 - 0.4f, "#F3D887", 0.012f);
        }

        private static void Plaza(Transform room, KitchenCourseSpec course)
        {
            Shell(room, course, "#375363", "#778A89", "#344B58", "#E6C383", outdoor: true, floorKey: "cobble");
            for (int i = -4; i <= 4; i++)
                Panel(room, "Paving bed joint", 0, i * 1.18f, course.halfX * 2 - 0.35f, 0.045f, "#536E77");
            foreach (var station in course.stations)
            {
                var p = station.position;
                string color = p.z > 0f ? (p.x < 0 ? "#327F81" : "#A1645A") : (p.x < 0 ? "#346284" : "#91804D");
                Panel(room, "Island plinth", p.x, p.z, 1.18f, 1.18f, color, 0.014f);
            }
            for (int side = -1; side <= 1; side += 2)
            {
                for (int i = 0; i < 3; i++)
                {
                    float z = (i - 1) * 3.2f;
                    Block(room, "Market planter", new Vector3(side * (course.halfX + 0.56f), 0.22f, z),
                        new Vector3(0.74f, 0.44f, 1.55f), "#596D66");
                    for (int j = -1; j <= 1; j++)
                        Shape(room, "Market bush", PrimitiveType.Sphere, new Vector3(side * (course.halfX + 0.56f), 0.55f, z + j * 0.48f),
                            new Vector3(0.62f, 0.58f, 0.70f), j == 0 ? "#448678" : "#76A57A");
                }
            }
        }

        private static void Avenue(Transform room, KitchenCourseSpec course)
        {
            Shell(room, course, "#2E384B", "#BC9371", "#4F4B6B", "#E8C087", outdoor: true, floorKey: "slate");
            float roadHalf = KevinKitchenRig.RoadHalfWidth;
            float crossZ = KevinKitchenRig.CrosswalkZ;
            float crossHalf = KevinKitchenRig.CrosswalkHalfDepth;
            Panel(room, "Service lane", 0, 0, 2 * roadHalf, course.halfZ * 2 + 2f, "#32394B", texKey: "slate");
            for (int side = -1; side <= 1; side += 2)
            {
                float middle = (course.halfX + roadHalf) * 0.5f * side;
                Panel(room, "Kitchen stone block", middle, 0, course.halfX - roadHalf, course.halfZ * 2, side < 0 ? "#C69166" : "#6E9FA0", 0.002f, "slate");
                for (int i = -3; i <= 3; i++)
                {
                    float z = i * 1.46f;
                    Panel(room, "Kitchen grout", middle, z, course.halfX - roadHalf - 0.15f, 0.045f, "#435568", 0.011f);
                }
                Curb(room, side, -course.halfZ, crossZ - crossHalf);
                Curb(room, side, crossZ + crossHalf, course.halfZ);
                for (int i = 0; i < 3; i++)
                    Window(room, middle + (i - 1) * 1.18f, course.halfZ + 0.16f, side < 0 ? "#ECBE90" : "#B8E1D7", "#6B5C76");
            }
            Panel(room, "Crossing surround", 0, crossZ, roadHalf * 2, crossHalf * 2, "#A16F52", 0.012f);
            for (int i = -3; i <= 3; i++)
                Panel(room, "Pedestrian stripe", i * (roadHalf * 2f / 7.5f), crossZ,
                    0.24f, crossHalf * 1.84f, "#FFF0BB", 0.02f);
            for (int i = -3; i <= 3; i++)
            {
                float z = i * 1.62f + 0.45f;
                if (Mathf.Abs(z - crossZ) > crossHalf + 0.55f && Mathf.Abs(z) < course.halfZ + 0.55f)
                    Panel(room, "Lane marking", 0f, z, 0.085f, 0.70f, "#E2AB6F", 0.019f);
            }
        }

        private static void Curb(Transform room, int side, float from, float to)
        {
            float x = side * KevinKitchenRig.RoadHalfWidth;
            Block(room, "Road rail", new Vector3(x, 0.28f, (from + to) * 0.5f), new Vector3(0.13f, 0.20f, to - from), "#E8C087");
            for (float z = from + 0.18f; z < to - 0.05f; z += 0.88f)
                Block(room, "Bollard", new Vector3(x, 0.18f, z), new Vector3(0.16f, 0.36f, 0.16f), "#34465C");
        }

        private static void Labyrinth(Transform room, KitchenCourseSpec course)
        {
            Shell(room, course, "#263B48", "#517F73", "#244954", "#C59B6B", floorKey: "octagon");
            for (int row = -5; row <= 5; row++)
            {
                for (int col = -6; col <= 6; col++)
                {
                    float x = col * 0.89f;
                    float z = row * 0.89f;
                    if (Mathf.Abs(x) + 0.43f > course.halfX || Mathf.Abs(z) + 0.43f > course.halfZ) continue;
                    Panel(room, "Jade mosaic", x, z, 0.867f, 0.867f, (row + col) % 2 == 0 ? "#6E9988" : "#609084", texKey: "octagon");
                }
            }
            foreach (var station in course.stations)
            {
                if (station.kind != StationKind.Counter) continue;
                Panel(room, "Maze cabinet threshold", station.position.x, station.position.z, 1.14f, 1.14f, "#BC9369", 0.011f);
            }
            if (course.floorBelts != null)
            {
                foreach (var belt in course.floorBelts)
                {
                    float w = belt.halfSize.x * 2f;
                    float d = belt.halfSize.y * 2f;
                    Panel(room, "Floor conveyor", belt.center.x, belt.center.z, w, d, "#2E3B40", 0.016f);
                    bool alongX = Mathf.Abs(belt.velocity.x) > Mathf.Abs(belt.velocity.y);
                    float length = alongX ? w : d;
                    int stripes = Mathf.Max(2, Mathf.FloorToInt(length / 0.55f));
                    for (int i = 0; i < stripes; i++)
                    {
                        float t = (i / (float)(stripes - 1) - 0.5f) * (length - 0.3f);
                        if (alongX)
                            Panel(room, "Belt tread", belt.center.x + t, belt.center.z, 0.09f, d - 0.12f, "#4A5A5E", 0.02f);
                        else
                            Panel(room, "Belt tread", belt.center.x, belt.center.z + t, w - 0.12f, 0.09f, "#4A5A5E", 0.02f);
                    }
                }
            }
            for (int i = -4; i <= 4; i++)
                Window(room, i * 1.28f, course.halfZ + 0.17f, "#87C4A8", "#B08966");
        }

        private static void Exchange(Transform room, KitchenCourseSpec course)
        {
            Shell(room, course, "#363C5C", "#807278", "#455A73", "#EDC38A", floorKey: "slate");
            float depth = course.halfZ;
            Panel(room, "Steaming room tile", 0, depth * 0.5f, course.halfX * 2f, depth, "#6B9A9B", texKey: "slate");
            Panel(room, "Mixing room tile", 0, -depth * 0.5f, course.halfX * 2f, depth, "#C09583", texKey: "slate");
            for (float x = -course.halfX + 0.65f; x < course.halfX - 0.5f; x += 1.25f)
            {
                Panel(room, "Tile seams", x, 0, 0.028f, depth * 2f, "#5C666F", 0.01f);
                Window(room, x, depth + 0.17f, "#ACD8CF", "#C4A16B");
            }

            var window = System.Array.Find(course.stations, station => station.stationId == "pass_window");
            if (window == null) return;
            float center = window.position.x;
            const float clearHalf = 0.66f;
            ExchangeWall(room, -course.halfX, center - clearHalf);
            ExchangeWall(room, center + clearHalf, course.halfX);
            for (int side = -1; side <= 1; side += 2)
            {
                float x = center + side * (clearHalf + 0.055f);
                Block(room, "Pass jamb", new Vector3(x, 0.88f, 0), new Vector3(0.11f, 1.68f, 0.34f), "#E6AF6A");
                Panel(room, "Pass approach", center, side * 0.87f, 1.18f, 0.22f, "#F1D49C", 0.021f);
            }
            Block(room, "Pass header", new Vector3(center, 1.64f, 0), new Vector3(1.54f, 0.18f, 0.38f), "#E6AF6A");
        }

        private static void ExchangeWall(Transform room, float left, float right)
        {
            float x = (left + right) * 0.5f;
            float w = right - left;
            Block(room, "Pass partition", new Vector3(x, 0.49f, 0), new Vector3(w, 0.98f, 0.38f), "#3F5E71");
            Block(room, "Pass coping", new Vector3(x, 0.99f, 0), new Vector3(w, 0.12f, 0.47f), "#D5AD80");
        }

        private static void Shell(Transform room, KitchenCourseSpec course, string apron, string floor,
            string wall, string trim, bool outdoor = false, string floorKey = null)
        {
            float w = course.halfX * 2f;
            float d = course.halfZ * 2f;
            Block(room, "Foundation", new Vector3(0, -0.43f, 0), new Vector3(w + 5f, 0.54f, d + 4f), apron);
            Block(room, "Room floor", new Vector3(0, -0.08f, 0), new Vector3(w, 0.16f, d), floor, floorKey);
            float northHeight = outdoor ? 0.48f : 1.34f;
            Block(room, "North wall", new Vector3(0, northHeight * 0.5f, course.halfZ + 0.28f),
                new Vector3(w + 0.66f, northHeight, 0.38f), wall, outdoor ? null : "plaster", true);
            Block(room, "Roof line", new Vector3(0, northHeight, course.halfZ + 0.28f),
                new Vector3(w + 0.75f, 0.13f, 0.46f), trim);
            for (int side = -1; side <= 1; side += 2)
            {
                Block(room, "Side sill", new Vector3(side * (course.halfX + 0.13f), 0.08f, 0),
                    new Vector3(0.22f, 0.35f, d + 0.55f), wall);
                Panel(room, "Side inlay", side * (course.halfX - 0.06f), 0, 0.075f, d - 0.12f, trim, 0.028f);
            }
            var lantern = StageWorkshop.Load("ArcadeLantern");
            var shutter = StageWorkshop.Load("ShutterBay");
            for (int side = -1; side <= 1; side += 2)
            {
                var anchor = new Vector3(side * (course.halfX - 0.84f), northHeight * 0.65f, course.halfZ + 0.02f);
                StageWorkshop.Spawn(lantern, room, anchor, Vector3.one);
                if (!outdoor)
                    StageWorkshop.Spawn(shutter, room, anchor + new Vector3(-side * 1.25f, -0.47f, -0.10f),
                        Vector3.one * 0.90f);
            }
            Block(room, "Front apron", new Vector3(0, -0.17f, -course.halfZ - 0.18f),
                new Vector3(w + 0.65f, 0.24f, 0.48f), trim);
        }

        private static void Window(Transform room, float x, float z, string pane, string frame)
        {
            Block(room, "Window frame", new Vector3(x, 0.98f, z), new Vector3(0.96f, 0.91f, 0.13f), frame);
            Block(room, "Window glass", new Vector3(x, 0.99f, z - 0.077f), new Vector3(0.79f, 0.72f, 0.04f), pane);
            Block(room, "Window mullion", new Vector3(x, 0.99f, z - 0.105f), new Vector3(0.044f, 0.74f, 0.045f), frame);
        }

        private static void Panel(Transform parent, string name, float x, float z, float width, float depth,
            string color, float top = 0.005f, string texKey = null)
            => Block(parent, name, new Vector3(x, top - 0.014f, z), new Vector3(width, 0.028f, depth), color, texKey);

        private static void Block(Transform parent, string name, Vector3 position, Vector3 scale, string color,
            string texKey = null, bool vertical = false)
            => Shape(parent, name, PrimitiveType.Cube, position, scale, color, texKey, vertical);

        private static void Shape(Transform parent, string name, PrimitiveType type, Vector3 position, Vector3 scale, string color,
            string texKey = null, bool vertical = false)
        {
            var shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            Object.DestroyImmediate(shape.GetComponent<Collider>());
            shape.transform.SetParent(parent, false);
            shape.transform.localPosition = position;
            shape.transform.localScale = scale;
            var renderer = shape.GetComponent<Renderer>();
            // B6-1: large flat surfaces take a shared textured material via
            // Oc2SurfaceMats (tint-divided so the caller's hex stays the
            // average color); everything else keeps the flat path below.
            if (texKey != null && type == PrimitiveType.Cube &&
                Oc2SurfaceMats.TryApplyKey(renderer, texKey, scale, Oc2Palette.Hex(color), vertical))
                return;
            if (_surface == null)
            {
                _surface = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = "Kevin room surface" };
                _surface.SetFloat("_Smoothness", 0.18f);
            }
            renderer.sharedMaterial = _surface;
            var tint = new MaterialPropertyBlock();
            tint.SetColor(BaseColor, Oc2Palette.Hex(color));
            renderer.SetPropertyBlock(tint);
        }
    }
}