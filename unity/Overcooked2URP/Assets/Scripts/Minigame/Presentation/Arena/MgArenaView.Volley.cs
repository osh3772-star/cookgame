using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private GameObject _landingMarker;

        // Beach ambience moved in DressVolley (presentation only, real time, never game state).
        private Transform _volleyFoam, _volleyOuterFoam, _volleyBuoy, _volleyBuoyLamp, _volleyBoat;
        private Light _volleyBuoyLight;
        private Transform[] _volleyGulls;

        private static readonly Vector3 VolleyBuoyAt = new Vector3(2.8f, -0.3f, 16.5f);
        private static readonly Vector3 VolleyBoatAt = new Vector3(7.9f, -0.06f, 16.3f);
        private const float VolleyBoatYaw = 75f;

        private void BuildVolley(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#4FA8D8");
            Floor(Oc2Palette.Hex("#E8D19A"), 40f, 0f, farZ: 9f);
            Line(new Vector3(0f, 0.01f, -L.halfSize.y), new Vector3(L.halfSize.x * 2f, 0.01f, 0.06f));
            Line(new Vector3(0f, 0.01f, L.halfSize.y), new Vector3(L.halfSize.x * 2f, 0.01f, 0.06f));
            Line(new Vector3(-L.halfSize.x, 0.01f, 0f), new Vector3(0.06f, 0.01f, L.halfSize.y * 2f));
            Line(new Vector3(L.halfSize.x, 0.01f, 0f), new Vector3(0.06f, 0.01f, L.halfSize.y * 2f));
            if (Art("MgVolleyNet", Vector3.zero) == null)
            {
                for (int sz = -1; sz <= 1; sz += 2)
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, 0.9f, sz * (L.halfSize.y + 0.3f)), new Vector3(0.1f, 0.9f, 0.1f), Oc2Palette.Hex("#F2F2F2"), 0.3f);
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, (BeachVolleyGame.NetHeight + 0.9f) * 0.5f, 0f), new Vector3(0.04f, BeachVolleyGame.NetHeight - 0.9f, L.halfSize.y * 2f + 0.6f), new Color(0.15f, 0.15f, 0.18f, 0.55f), 0.2f, 0f, 0f, "Net");
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, BeachVolleyGame.NetHeight, 0f), new Vector3(0.06f, 0.06f, L.halfSize.y * 2f + 0.6f), Color.white, 0.3f, 0f, 0f, "NetTape");
            }
            // Beach meets the sea: wet sand band, foam line, then glossy water out to the fogged horizon.
            var wetSand = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.055f, 8.4f), new Vector3(160f, 0.1f, 1.4f), Oc2Palette.Hex("#C9A56C"), 0.75f, 0f, 0f, "WetSand");
            MgEnvironment.Surface(wetSand, MgGround.Sand, "#A88A57", "#C9A872", new Vector2(29f, 0.25f), 0.55f);
            _volleyFoam = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.04f, 9.15f), new Vector3(160f, 0.1f, 0.35f), new Color(1f, 1f, 1f, 0.85f), 0.6f, 0f, 0.15f, "Foam").transform;
            // Animated water: deep blue sea (5 m ripple tiles) under a turquoise shallow band, both drifting toward the beach.
            var sea = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.12f, 9f + 40f), new Vector3(160f, 0.1f, 80f), Oc2Palette.Hex("#2E8CC8"), 0.92f, 0f, 0.05f, "Sea");
            MgEnvironment.Water(sea, "#1B66A8", "#4CB4DE", new Vector2(32f, 16f), new Vector2(0.004f, -0.009f));
            var shallows = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.1f, 11f), new Vector3(160f, 0.1f, 3.5f), new Color(0.35f, 0.8f, 0.85f, 0.55f), 0.9f, 0f, 0f, "Shallows");
            MgEnvironment.Water(shallows, "#2A9FBF", "#8EE2D8", new Vector2(40f, 0.9f), new Vector2(-0.003f, -0.014f));
            Art("MgPalmTree", new Vector3(-7.6f, 0f, -2.6f), 1.0f, 20f);
            Art("MgPalmTree", new Vector3(7.8f, 0f, -2.2f), 0.9f, 160f);
            Art("MgPalmTree", new Vector3(-9.2f, 0f, 3.2f), 1.15f, 250f);
            Art("MgPalmTree", new Vector3(9.4f, 0f, 3.6f), 1.05f, 300f);
            BuildVolleyBeach();
            _landingMarker = MgVisuals.Prim(PrimitiveType.Cylinder, _root, Vector3.zero, new Vector3(0.6f, 0.01f, 0.6f), new Color(1f, 1f, 1f, 0.6f), 0.2f, 0f, 0.4f, "Landing");
        }

        /// <summary>
        /// Beach set dressing around the court (x +-4.5, z +-2.5; chefs reach x +-5, z +-2.9 and
        /// the ball lands inside x +-4.4, z +-2.9). The camera (0, 8.8, -11.5) looks at (0, 1.1, 0.2):
        /// the ground in view runs from z = -5 (x +-6.7) to the waterline at z = 9 (x +-14), and
        /// the sea fills the top quarter of the screen. Far side: bleachers (left), a scoreboard and
        /// a lemonade stall with tiki torches (right), rocks, tide pools and a jetty at the
        /// waterline, a buoy and a sailboat at sea, gulls gliding over the surf. Sides: parasols,
        /// towels, a cooler and a lounger between the palms. Camera side: only things under 0.6 m
        /// in the corners (sandcastle, driftwood, towel, starfish, shells). Nothing stands inside
        /// |x| &lt; 6, |z| &lt; 3.5. StageCraft and MgArt props face local +z. Fixed positions
        /// only: identical on host and guest.
        /// </summary>
        private void BuildVolleyBeach()
        {
            Color white = Oc2Palette.Hex("#FFF8EC"), wood = Oc2Palette.Hex("#7A5638"), foam = new Color(1f, 1f, 1f, 0.5f);
            Color coral = Oc2Palette.Hex("#FF6B5B"), sun = Oc2Palette.Hex("#FFC23C"), sky = Oc2Palette.Hex("#3FA9F5"), pink = Oc2Palette.Hex("#F472B6");
            Color starOrange = Oc2Palette.Hex("#FF8A50"), sand = Oc2Palette.Hex("#DDBE82"), sandDark = Oc2Palette.Hex("#C4A266");

            float FaceTo(float x, float z, float tx, float tz) => Mathf.Atan2(tx - x, tz - z) * Mathf.Rad2Deg;
            GameObject P(string name, float x, float y, float z, float s, float yaw) => Prop(name, new Vector3(x, y, z), s, yaw);
            Transform Node(string name, Vector3 at, float yaw)
            {
                var t = new GameObject(name).transform;
                t.SetParent(_root, false);
                t.localPosition = at;
                t.localRotation = Quaternion.Euler(0f, yaw, 0f);
                return t;
            }
            GameObject Box(Transform parent, Vector3 at, Vector3 size, Color c, float yaw, float smooth, string name)
            {
                var g = MgVisuals.Prim(PrimitiveType.Cube, parent, at, size, c, smooth, 0f, 0f, name);
                g.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                return g;
            }
            void FoamRing(float x, float z, float sx, float sz)
                => MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.045f, z), new Vector3(sx, 0.005f, sz), foam, 0.6f, 0f, 0.1f, "FoamRing");
            void TidePool(float x, float z, float sx, float sz, float yaw)
            {
                var rim = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, 0.002f, z), new Vector3(sx + 0.35f, 0.002f, sz + 0.3f), Oc2Palette.Hex("#B8955E"), 0.5f, 0f, 0f, "TidePoolRim");
                rim.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                var pool = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, 0.007f, z), new Vector3(sx, 0.005f, sz), Oc2Palette.Hex("#3FA6C8"), 0.9f, 0f, 0f, "TidePool");
                pool.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
                MgEnvironment.Water(pool, "#1E7FA6", "#7FD8E0", new Vector2(sx * 0.6f, sz * 0.6f), new Vector2(0.006f, 0.004f));
            }
            void Parasol(Vector3 at, float s, Color slot, float yaw, float tilt)
            {
                var p = Art("MgParasolOpen", at, s, yaw, slot);
                if (p == null)
                {
                    p = Node("MgParasolOpen", at, yaw).gameObject;
                    MgVisuals.Prim(PrimitiveType.Cylinder, p.transform, new Vector3(0f, 0.56f * s, 0f), new Vector3(0.04f * s, 0.56f * s, 0.04f * s), wood, 0.3f);
                    MgVisuals.Prim(PrimitiveType.Sphere, p.transform, new Vector3(0f, 0.92f * s, 0f), new Vector3(1.56f * s, 0.28f * s, 1.56f * s), slot, 0.4f);
                }
                p.transform.localRotation = Quaternion.Euler(tilt, yaw, 0f);
            }
            void Towel(float x, float z, float yaw, Color main)
            {
                var t = Box(_root, new Vector3(x, 0.004f, z), new Vector3(0.9f, 0.02f, 1.7f), main, yaw, 0.15f, "BeachTowel").transform;
                for (int k = -1; k <= 1; k += 2)
                    MgVisuals.Prim(PrimitiveType.Cube, t, new Vector3(0f, 0.6f, k * 0.36f), new Vector3(1.002f, 0.4f, 0.07f), white, 0.15f, 0f, 0f, "TowelStripe");
            }
            void Starfish(float x, float z, float yaw, float s)
            {
                var st = Node("Starfish", new Vector3(x, 0.012f, z), yaw);
                st.localScale = Vector3.one * s;
                for (int k = 0; k < 5; k++)
                {
                    var rot = Quaternion.Euler(0f, k * 72f, 0f);
                    MgVisuals.Prim(PrimitiveType.Cube, st, rot * new Vector3(0f, 0f, 0.09f), new Vector3(0.075f, 0.025f, 0.19f), starOrange, 0.35f, 0f, 0f, "StarArm").transform.localRotation = rot;
                }
            }
            void Shell(float x, float z, float sx, float sz, Color c)
                => MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, 0.015f, z), new Vector3(sx, 0.05f, sz), c, 0.5f, 0f, 0f, "Shell");

            // --- Far left: bleachers looking at the court, a windsock, rocks and a tide pool at the waterline.
            Art("MgBleachers", new Vector3(-6.3f, 0f, 6.4f), 0.85f, FaceTo(-6.3f, 6.4f, 0f, -1f));
            P("WindsockMast", -10.1f, 0f, 6.5f, 1f, 210f);
            P("TidalOutcrop", -10.4f, -0.22f, 9.5f, 1.5f, 30f);
            P("TidalOutcrop", -8.7f, -0.08f, 8.85f, 0.75f, 140f);
            P("TidalOutcrop", -12.7f, -0.28f, 10.9f, 1.2f, 250f);
            P("LagoonShellGarden", -11.7f, 0f, 8.2f, 0.7f, 160f);
            TidePool(-8.0f, 7.85f, 1.6f, 0.9f, 15f);
            // A lone rock out at sea with surf around it.
            P("TidalOutcrop", -6.6f, -0.38f, 14.2f, 1.1f, 75f);
            FoamRing(-6.6f, 14.2f, 2.6f, 1.8f);

            // --- Far right: scoreboard turned to the camera, lemonade stall flanked by tiki torches.
            Art("MgScoreboard", new Vector3(5.4f, 0f, 7.4f), 1f, FaceTo(5.4f, 7.4f, 0f, -11.5f));
            var stall = new Vector3(9.4f, 0f, 6.6f);
            float stallYaw = FaceTo(stall.x, stall.z, 0f, -4f);
            P("CitrusPier", stall.x, 0f, stall.z, 1.1f, stallYaw);
            Vector3 front = Quaternion.Euler(0f, stallYaw, 0f) * Vector3.forward, right = Quaternion.Euler(0f, stallYaw, 0f) * Vector3.right;
            Glow(stall + front * 0.35f + Vector3.up * 1.6f, Oc2Palette.Hex("#FFC879"), 3.5f, 1.6f);
            for (int k = -1; k <= 1; k += 2)
            {
                Vector3 tp = stall + front * 1.05f + right * (1.55f * k);
                if (Art("MgTorch", tp, 0.8f, 40f * k) == null)
                {
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, tp + new Vector3(0f, 0.7f, 0f), new Vector3(0.07f, 0.7f, 0.07f), wood, 0.3f, 0f, 0f, "TikiPole");
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, tp + new Vector3(0f, 1.52f, 0f), new Vector3(0.18f, 0.3f, 0.18f), Oc2Palette.Hex("#FFB347"), 0.4f, 0f, 2f, "TikiFlame");
                }
                Glow(tp + Vector3.up * 1.55f, Oc2Palette.Hex("#FFA040"), 4.5f, 2.4f, 0.25f);
            }
            P("TidalOutcrop", 10.3f, -0.22f, 9.4f, 1.4f, 200f);
            P("TidalOutcrop", 9.0f, -0.08f, 8.8f, 0.7f, 320f);
            TidePool(7.4f, 8.05f, 1.3f, 0.75f, -20f);

            // --- Jetty into the sea on the right edge, a lantern at its end.
            const float jx = 12.5f, j0 = 8.2f, j1 = 15.2f;
            var deck = Box(_root, new Vector3(jx, 0.3f, (j0 + j1) * 0.5f), new Vector3(1.5f, 0.1f, j1 - j0), Oc2Palette.Hex("#9A7550"), 0f, 0.25f, "Jetty");
            MgEnvironment.Surface(deck, MgGround.Planks, "#6E4E32", "#A57D55", new Vector2(0.6f, 2.8f), 0.25f);
            for (int k = 0; k < 4; k++)
                for (int sd = -1; sd <= 1; sd += 2)
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(jx + sd * 0.68f, 0.05f, j0 + 0.3f + k * 2.2f), new Vector3(0.16f, 0.5f, 0.16f), Oc2Palette.Hex("#6B4C33"), 0.2f, 0f, 0f, "JettyPost");
            P("ArcadeLantern", jx + 0.42f, 0.35f, j1 - 0.4f, 1f, 200f);
            Glow(new Vector3(jx + 0.42f, 0.9f, j1 - 0.4f), Oc2Palette.Hex("#FFC46B"), 4f, 2f, 0.15f);

            // --- Out at sea: a channel buoy whose lamp blinks, and a small sailboat.
            _volleyBuoy = Node("Buoy", VolleyBuoyAt, 0f);
            if (MgVisuals.Prop("ChannelLightBuoy", _volleyBuoy, Vector3.zero, 1.2f, 30f) == null)
            {
                MgVisuals.Prim(PrimitiveType.Sphere, _volleyBuoy, new Vector3(0f, 0.3f, 0f), new Vector3(1f, 0.8f, 1f), Oc2Palette.Hex("#E84338"), 0.5f);
                MgVisuals.Prim(PrimitiveType.Cylinder, _volleyBuoy, new Vector3(0f, 1.1f, 0f), new Vector3(0.12f, 0.6f, 0.12f), Oc2Palette.Hex("#3A3F4A"), 0.4f);
            }
            _volleyBuoyLamp = MgVisuals.Prim(PrimitiveType.Sphere, _volleyBuoy, new Vector3(0f, 1.84f, 0f), Vector3.one * 0.16f, Oc2Palette.Hex("#FF5544"), 0.5f, 0f, 2.2f, "BuoyLamp").transform;
            _volleyBuoyLight = Glow(_volleyBuoy.position + Vector3.up * 1.8f, Oc2Palette.Hex("#FF5A48"), 3.5f, 2.4f);
            _volleyBuoyLight.transform.SetParent(_volleyBuoy, true);
            FoamRing(VolleyBuoyAt.x, VolleyBuoyAt.z, 1.7f, 1.7f);

            _volleyBoat = Node("SailBoat", VolleyBoatAt, VolleyBoatYaw);
            Box(_volleyBoat, new Vector3(0f, 0.1f, 0f), new Vector3(0.55f, 0.24f, 1.7f), white, 0f, 0.45f, "Hull");
            Box(_volleyBoat, new Vector3(0f, -0.02f, 0f), new Vector3(0.57f, 0.08f, 1.72f), Oc2Palette.Hex("#2563A8"), 0f, 0.45f, "HullStripe");
            MgVisuals.Prim(PrimitiveType.Cylinder, _volleyBoat, new Vector3(0f, 0.8f, 0.15f), new Vector3(0.05f, 0.6f, 0.05f), wood, 0.3f, 0f, 0f, "Mast");
            MgVisuals.Prim(PrimitiveType.Capsule, _volleyBoat, new Vector3(0f, 0.82f, -0.2f), new Vector3(0.03f, 0.5f, 0.62f), white, 0.3f, 0f, 0f, "Sail");
            MgVisuals.Prim(PrimitiveType.Capsule, _volleyBoat, new Vector3(0f, 0.66f, 0.45f), new Vector3(0.03f, 0.36f, 0.4f), coral, 0.3f, 0f, 0f, "Jib");

            // A second, softer surf line where the shallows drop off.
            _volleyOuterFoam = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.04f, 12.75f), new Vector3(160f, 0.01f, 0.22f), foam, 0.6f, 0f, 0.1f, "OuterFoam").transform;

            // Gulls gliding in circles over the surf, behind the court.
            _volleyGulls = new Transform[2];
            for (int i = 0; i < _volleyGulls.Length; i++)
            {
                var g = Art("MgSeagull", new Vector3(0f, 3f, 10f), 1.2f);
                if (g != null) _volleyGulls[i] = g.transform;
            }

            // --- Left side between the palms: coral parasol over a towel, a cooler.
            Parasol(new Vector3(-7.3f, -0.15f, 0.6f), 2.1f, coral, 25f, 7f);
            Towel(-6.9f, 1.1f, 75f, sky);
            Box(_root, new Vector3(-8.3f, 0.17f, -0.5f), new Vector3(0.6f, 0.34f, 0.38f), Oc2Palette.Hex("#2F86D6"), 20f, 0.45f, "Cooler");
            Box(_root, new Vector3(-8.3f, 0.37f, -0.5f), new Vector3(0.64f, 0.07f, 0.42f), white, 20f, 0.45f, "CoolerLid");

            // --- Right side: yellow parasol and a lounger, feet toward the court.
            Parasol(new Vector3(7.7f, -0.15f, 1.1f), 2.1f, sun, 200f, 7f);
            var lounger = Node("Lounger", new Vector3(7.4f, 0f, -0.3f), -100f);
            MgVisuals.Prim(PrimitiveType.Cube, lounger, new Vector3(0f, 0.3f, 0.25f), new Vector3(0.62f, 0.06f, 1.2f), Oc2Palette.Hex("#3FB8AF"), 0.3f, 0f, 0f, "LoungerSeat");
            MgVisuals.Prim(PrimitiveType.Cube, lounger, new Vector3(0f, 0.55f, -0.56f), new Vector3(0.62f, 0.06f, 0.65f), Oc2Palette.Hex("#3FB8AF"), 0.3f, 0f, 0f, "LoungerBack").transform.localRotation = Quaternion.Euler(50f, 0f, 0f);
            for (int k = 0; k < 4; k++)
                MgVisuals.Prim(PrimitiveType.Cube, lounger, new Vector3(k % 2 == 0 ? -0.27f : 0.27f, 0.14f, k < 2 ? -0.3f : 0.78f), new Vector3(0.05f, 0.28f, 0.05f), white, 0.4f, 0f, 0f, "LoungerLeg");

            // --- Camera side, bottom-left corner (all under 0.6 m): sandcastle, bucket and spade, a starfish, a pebble.
            var castle = Node("Sandcastle", new Vector3(-6.1f, 0f, -4.0f), 20f);
            MgVisuals.Prim(PrimitiveType.Cylinder, castle, new Vector3(0f, 0.05f, 0f), new Vector3(0.95f, 0.05f, 0.95f), sandDark, 0.1f);
            MgVisuals.Prim(PrimitiveType.Cube, castle, new Vector3(0f, 0.22f, 0f), new Vector3(0.44f, 0.26f, 0.44f), sand, 0.1f);
            for (int k = 0; k < 4; k++)
            {
                float a = (45f + 90f * k) * Mathf.Deg2Rad;
                var tp = new Vector3(Mathf.Cos(a) * 0.3f, 0.2f, Mathf.Sin(a) * 0.3f);
                MgVisuals.Prim(PrimitiveType.Cylinder, castle, tp, new Vector3(0.16f, 0.17f, 0.16f), sand, 0.1f);
                MgVisuals.Prim(PrimitiveType.Cylinder, castle, tp + new Vector3(0f, 0.18f, 0f), new Vector3(0.2f, 0.025f, 0.2f), sandDark, 0.1f);
            }
            MgVisuals.Prim(PrimitiveType.Cylinder, castle, new Vector3(0f, 0.45f, 0f), new Vector3(0.015f, 0.1f, 0.015f), wood, 0.3f);
            MgVisuals.Prim(PrimitiveType.Cube, castle, new Vector3(0.06f, 0.51f, 0f), new Vector3(0.11f, 0.07f, 0.01f), coral, 0.3f);
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-5.35f, 0.13f, -4.55f), new Vector3(0.26f, 0.13f, 0.26f), Oc2Palette.Hex("#E84338"), 0.55f, 0f, 0f, "Bucket");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-5.35f, 0.255f, -4.55f), new Vector3(0.22f, 0.006f, 0.22f), sandDark, 0.1f, 0f, 0f, "BucketSand");
            Box(_root, new Vector3(-5.15f, 0.015f, -3.95f), new Vector3(0.04f, 0.025f, 0.34f), sun, 35f, 0.5f, "SpadeHandle");
            Box(_root, new Vector3(-5.27f, 0.015f, -4.13f), new Vector3(0.15f, 0.02f, 0.17f), sun, 35f, 0.5f, "SpadeBlade");
            Starfish(-7.0f, -3.2f, 20f, 1f);
            P("TidalOutcrop", -7.5f, -0.05f, -4.6f, 0.32f, 60f);

            // --- Camera side, bottom-right corner: towel and flip-flops under the palm, driftwood, a starfish.
            Towel(6.75f, -3.15f, 80f, pink);
            Box(_root, new Vector3(5.55f, 0.012f, -3.75f), new Vector3(0.11f, 0.02f, 0.27f), sky, 10f, 0.4f, "FlipFlop");
            Box(_root, new Vector3(5.74f, 0.012f, -3.68f), new Vector3(0.11f, 0.02f, 0.27f), sky, -6f, 0.4f, "FlipFlop");
            var log = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(6.0f, 0.09f, -4.3f), new Vector3(0.19f, 0.85f, 0.19f), Oc2Palette.Hex("#B6A48A"), 0.15f, 0f, 0f, "Driftwood");
            log.transform.localRotation = Quaternion.Euler(0f, 15f, 90f);
            var branch = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(6.25f, 0.2f, -4.12f), new Vector3(0.08f, 0.28f, 0.08f), Oc2Palette.Hex("#A8967C"), 0.15f, 0f, 0f, "DriftwoodBranch");
            branch.transform.localRotation = Quaternion.Euler(0f, -30f, 60f);
            Starfish(5.3f, -4.7f, 50f, 0.85f);

            // Flat shells and a small starfish on the sand below the court (ground decals, no height).
            Starfish(-1.6f, -4.6f, 10f, 0.7f);
            Shell(2.3f, -4.2f, 0.13f, 0.1f, white);
            Shell(3.9f, -4.7f, 0.12f, 0.1f, Oc2Palette.Hex("#F7C6C0"));
            Shell(-3.2f, -3.9f, 0.12f, 0.09f, Oc2Palette.Hex("#F7C6C0"));

            VolleyAmbience(Time.time);
        }

        /// <summary>Surf lines lapping, the buoy bobbing and blinking, the sailboat rocking, gulls circling. No allocations.</summary>
        private void VolleyAmbience(float t)
        {
            if (_volleyFoam != null)
            {
                float w = Mathf.Sin(t * 0.85f);
                _volleyFoam.localPosition = new Vector3(0f, -0.04f, 9.15f - w * 0.14f);
                _volleyFoam.localScale = new Vector3(160f, 0.1f, 0.35f + (w * 0.5f + 0.5f) * 0.12f);
            }
            if (_volleyOuterFoam != null)
                _volleyOuterFoam.localPosition = new Vector3(0f, -0.04f, 12.75f - Mathf.Sin(t * 0.85f - 1.3f) * 0.18f);
            if (_volleyBuoy != null)
            {
                _volleyBuoy.localPosition = VolleyBuoyAt + new Vector3(0f, Mathf.Sin(t * 1.3f) * 0.05f, 0f);
                _volleyBuoy.localRotation = Quaternion.Euler(Mathf.Sin(t * 0.9f) * 4f, 0f, Mathf.Sin(t * 1.1f + 0.7f) * 3f);
            }
            if (_volleyBuoyLight != null)
            {
                float s = Mathf.Max(0f, Mathf.Sin(t * 1.7f));
                float blink = s * s * s * s;
                _volleyBuoyLight.intensity = 0.4f + 2.6f * blink;
                if (_volleyBuoyLamp != null) _volleyBuoyLamp.localScale = Vector3.one * (0.12f + 0.08f * blink);
            }
            if (_volleyBoat != null)
            {
                _volleyBoat.localPosition = VolleyBoatAt + new Vector3(0f, Mathf.Sin(t * 1.1f + 1f) * 0.04f, 0f);
                _volleyBoat.localRotation = Quaternion.Euler(Mathf.Sin(t * 0.8f) * 3f, VolleyBoatYaw, Mathf.Sin(t * 1.05f) * 4f);
            }
            if (_volleyGulls != null)
            {
                for (int i = 0; i < _volleyGulls.Length; i++)
                {
                    var g = _volleyGulls[i];
                    if (g == null) continue;
                    float dir = i == 0 ? 1f : -1f;
                    float ang = (i == 0 ? 0.42f : 0.55f) * t * dir + i * 2.1f;
                    float r = i == 0 ? 2.6f : 1.9f;
                    Vector3 c = i == 0 ? new Vector3(-1.6f, 2.5f, 9.4f) : new Vector3(2.4f, 2.15f, 10.4f);
                    float ca = Mathf.Cos(ang), sa = Mathf.Sin(ang);
                    g.localPosition = c + new Vector3(ca * r, Mathf.Sin(t * 1.4f + i) * 0.12f, sa * r);
                    g.localRotation = Quaternion.Euler(0f, Mathf.Atan2(-sa * dir, ca * dir) * Mathf.Rad2Deg, 18f * dir);
                }
            }
        }

        private void DressVolley(MgFrame f, float dt)
        {
            VolleyAmbience(Time.time);
            if (_landingMarker == null || f.entityCount == 0) return;
            // The trail only draws during a rally: the hop from the landing spot to the
            // server's hands (interpolated, under 3 m) must not leave a streak.
            var be = f.entities[0];
            if (_entities.TryGetValue(be.id | (be.kind << 8), out var ballGo) && ballGo != null)
            {
                var anim = ballGo.GetComponent<MgAnimState>();
                var tr = anim != null ? anim.trail : null;
                bool rally = f.header[0] == BeachVolleyGame.StatePlay;
                if (tr != null) { if (!rally) tr.Clear(); tr.emitting = rally; }
            }
            Vector3 ball = f.entities[0].pos;
            Vector3 vel = BeachVolleyGame.ReadVel(f.header);
            Vector3 at = Vector3.zero;
            bool show = f.header[0] == BeachVolleyGame.StatePlay && BeachVolleyGame.PredictAtHeight(ball, vel, 0.11f, out at, out _);
            _landingMarker.SetActive(show);
            if (show) _landingMarker.transform.position = new Vector3(at.x, 0.02f, at.z);
        }

        private static void CreateVolley(Transform t, MgEntityView e)
        {
            var anim = t.GetComponent<MgAnimState>();
            if (anim != null) anim.trail = MgFx.Trail(t, Color.white, 0.32f, 0.2f);
            if (Child("MgVolleyball", t, Vector3.zero) == null)
            {
                MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.42f, Oc2Palette.Hex("#FFF4D6"), 0.5f);
                MgVisuals.Prim(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(0.43f, 0.06f, 0.43f), Oc2Palette.Hex("#E84338"), 0.5f).name = "Band";
            }
        }

        private static void UpdateVolley(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            t.Rotate(200f * dt, 90f * dt, 0f);
        }
    }
}
