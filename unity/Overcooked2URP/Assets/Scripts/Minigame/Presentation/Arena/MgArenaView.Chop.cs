using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private readonly Transform[] _knives = new Transform[2];
        private readonly Transform[] _ingredients = new Transform[2];
        private readonly int[] _ingredientKeys = { -1, -1 };
        private readonly List<GameObject>[] _lineMarks = { new List<GameObject>(), new List<GameObject>() };
        private readonly Transform[] _chopLamps = new Transform[2];

        private void BuildChop(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#3B2A22");
            Floor(Oc2Palette.Hex("#6B5242"), 30f, 0f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.45f, 0.1f), new Vector3(8.5f, 0.9f, 1.4f), Oc2Palette.Hex("#A77B55"), 0.3f, 0f, 0f, "Counter");
            for (int s = 0; s < 2; s++)
            {
                Vector2 bp = ChopTimingGame.Boards[s];
                if (Art("MgCuttingBoard", new Vector3(bp.x, 0.9f, 0.1f)) == null)
                    MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(bp.x, 0.93f, 0.1f), new Vector3(2.6f, 0.06f, 0.9f), Oc2Palette.Hex("#E9D2A8"), 0.3f, 0f, 0f, $"Board_P{s + 1}");
                var knife = Art("MgKnife", new Vector3(bp.x, 0.99f, 0.1f), 0.85f, 180f);
                _knives[s] = knife != null ? knife.transform
                    : MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(bp.x, 1.25f, 0.1f), new Vector3(0.05f, 0.5f, 1.0f), Oc2Palette.Hex("#D8DEE6"), 0.8f, 0.9f, 0.2f, "Knife").transform;
            }
            BuildChopKitchen();
        }

        /// <summary>
        /// Kitchen set around the chopping island. The camera (0, 7.2, -6.2) looks down
        /// at the island: on the floor its view runs from z = -2.9 (x +-5.6) to the back
        /// wall at z = 4.3 (x +-7.7), and the chefs stand fixed at (+-2.3, -1.1).
        /// Far wall: sage subway tiles, a glowing pass window behind a ServiceHatch, a
        /// bench run with a stove and copper hood (left) and a fridge (right), a jar shelf
        /// and a utensil rail. Sides (|x| &gt; 5.2): bench runs with pots, herbs and pans
        /// under wall lanterns. Camera side: only flat or low things - a tatami rug under
        /// the chefs, cabinet doors on the island's front face, and crates, a flour sack
        /// and a pedal bin at |x| &gt; 4.5. Two pendant lamps hang over the boards; on
        /// screen they sit above the boards, their shadows fall behind the island, and
        /// they sway slightly in DressChop. StageCraft props face local +z. Fixed
        /// positions and Jitter only: identical on host and guest. 34 props, 6 lights.
        /// </summary>
        private void BuildChopKitchen()
        {
            const float WallZ = 4.3f, BS = 1.15f;
            const float BZ = WallZ - 0.504f * BS;   // bench centre, back flush with the wall
            const float BH = 0.742f * BS;           // bench worktop height
            GameObject P(string name, float x, float y, float z, float s, float yaw) => Prop(name, new Vector3(x, y, z), s, yaw);
            GameObject Box(Vector3 pos, Vector3 size, string hex, float smooth = 0.35f, float metal = 0f, float emission = 0f)
                => MgVisuals.Prim(PrimitiveType.Cube, _root, pos, size, Oc2Palette.Hex(hex), smooth, metal, emission, "ChopDecor");
            // MgArt crates are centred on their pivot; baseY is where the crate stands.
            void Crate(bool heavy, float x, float baseY, float z, float s, float yaw)
                => Art(heavy ? "MgCrateHeavy" : "MgProduceCrate", new Vector3(x, baseY + (heavy ? 0.65f : 0.42f) * s * 0.5f, z), s, yaw);
            Color copper = Oc2Palette.Hex("#B87333"), steel = Oc2Palette.Hex("#9AA0A8"), brass = Oc2Palette.Hex("#C9A050");

            // Island front (chef side, flush on the counter face): kick plate, six teal cabinet doors with brass knobs.
            Box(new Vector3(0f, 0.06f, -0.612f), new Vector3(8.5f, 0.12f, 0.03f), "#3A2A20", 0.3f);
            for (int i = 0; i < 6; i++)
            {
                float x = -3.5f + i * 1.4f;
                Box(new Vector3(x, 0.5f, -0.615f), new Vector3(1.24f, 0.62f, 0.035f), "#3F7468", 0.45f);
                MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x + (i % 2 == 0 ? 0.47f : -0.47f), 0.66f, -0.64f), new Vector3(0.07f, 0.07f, 0.05f), Oc2Palette.Hex("#E2B04A"), 0.7f, 0.8f, 0f, "ChopKnob");
            }

            // Tatami rug under the chefs: a red-brown rim and two mats (one per chef), below the slot rings (0.025 m).
            Box(new Vector3(0f, -0.004f, -1.42f), new Vector3(8.6f, 0.012f, 1.7f), "#8A3B2C", 0.2f);
            var rug = MgVisuals.Prim(PrimitiveType.Quad, _root, new Vector3(0f, 0.004f, -1.42f), new Vector3(8.3f, 1.45f, 1f), Oc2Palette.Hex("#D2C18C"), 0.2f, 0f, 0f, "ChopRug");
            rug.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);   // face up; u runs along x, so the mat borders split the two chefs
            MgEnvironment.Surface(rug, MgGround.Tatami, "#B8A26A", "#E0CE96", new Vector2(2f, 1f), 0.2f);

            // Back wall with a baseboard; 0.3 x 0.15 m subway tiles.
            var wall = Box(new Vector3(0f, 1.7f, WallZ + 0.15f), new Vector3(19f, 3.4f, 0.3f), "#A3C4AC", 0.3f);
            MgEnvironment.Surface(wall, MgGround.Tiles, "#7FA78E", "#AACBB4", new Vector2(19f / 1.2f, 3.4f / 0.6f), 0.35f);
            Box(new Vector3(0f, 0.075f, WallZ - 0.02f), new Vector3(19f, 0.15f, 0.04f), "#4A3324", 0.3f);

            // Landmark: the pass. A warm-lit window with order tickets behind the service hatch.
            Box(new Vector3(0f, 1.45f, WallZ - 0.01f), new Vector3(1.9f, 1f, 0.04f), "#5A3A26", 0.3f);
            Box(new Vector3(0f, 1.45f, WallZ - 0.03f), new Vector3(1.62f, 0.78f, 0.02f), "#F2B36B", 0.3f, 0f, 0.6f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 1.78f, WallZ - 0.05f), new Vector3(1.6f, 0.03f, 0.03f), brass, 0.6f, 0.7f, 0f, "TicketRail");
            for (int k = 0; k < 4; k++)
            {
                float tx = k < 2 ? -0.62f + k * 0.28f : 0.36f + (k - 2) * 0.28f;
                var ticket = Box(new Vector3(tx, 1.66f, WallZ - 0.065f), new Vector3(0.17f, 0.22f, 0.01f), "#FFF8EA", 0.2f);
                ticket.transform.localRotation = Quaternion.Euler(0f, 0f, Jitter(7300 + k, -7f, 7f));
            }
            P("ServiceHatch", 0f, 0f, WallZ - 0.489f * 1.3f, 1.3f, 180f);
            Glow(new Vector3(0f, 1.5f, WallZ - 0.6f), Oc2Palette.Hex("#FFD39A"), 4.5f, 1.8f);

            // Far bench run either side of the hatch (worktop 0.85 m, a little under the island's 0.9 m).
            string[] benches = { "BistroBench", "GalleyBench", "FoundryBench" };
            for (int k = 0; k < 3; k++)
            {
                float x = 1.24f + k * 1.14f;
                P(benches[k], -x, 0f, BZ, BS, 180f);
                P(benches[(k + 1) % 3], x, 0f, BZ, BS, 180f);
            }

            // Far left: stove with a glowing oven window, a stockpot steaming into a copper hood.
            const float SX = -4.68f;
            Box(new Vector3(SX, 0.42f, BZ), new Vector3(1.12f, 0.84f, 1.12f), "#34353C", 0.4f, 0.3f);
            Box(new Vector3(SX, 0.86f, BZ), new Vector3(1.18f, 0.05f, 1.18f), "#23242A", 0.5f, 0.5f);
            Box(new Vector3(SX, 0.42f, BZ - 0.565f), new Vector3(0.86f, 0.46f, 0.03f), "#44464F", 0.5f, 0.4f);
            Box(new Vector3(SX, 0.46f, BZ - 0.585f), new Vector3(0.5f, 0.18f, 0.02f), "#FF8A3A", 0.4f, 0f, 2f);
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(SX - 0.25f, 0.89f, BZ), new Vector3(0.4f, 0.01f, 0.4f), Oc2Palette.Hex("#FF6A2A"), 0.4f, 0f, 2f, "ChopBurner");
            P("CopperStockpot", SX - 0.25f, 0.885f, BZ, 1.35f, 200f);
            P("IronSkillet", SX + 0.3f, 0.885f, BZ - 0.15f, 1.1f, 150f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(SX, 1.95f, WallZ - 0.36f), new Vector3(1.25f, 0.22f, 0.7f), copper, 0.6f, 0.6f, 0f, "ChopHood");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(SX, 2.65f, WallZ - 0.2f), new Vector3(0.42f, 1.2f, 0.36f), Oc2Palette.Hex("#A8662C"), 0.6f, 0.6f, 0f, "ChopFlue");
            Glow(new Vector3(SX, 1.05f, BZ - 0.6f), Oc2Palette.Hex("#FF9A4A"), 3.5f, 2f, 0.2f);
            ChopSteam(new Vector3(SX - 0.25f, 1.2f, BZ));

            // Far right: a tall cream fridge with a note.
            const float FX = 4.68f;
            Box(new Vector3(FX, 1f, BZ + 0.1f), new Vector3(1.1f, 2f, 0.9f), "#E6DCC6", 0.7f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(FX, 1.32f, BZ - 0.36f), new Vector3(0.02f, 1.3f, 0.02f), steel, 0.6f, 0.8f, 0f, "FridgeSeam");
            for (int s = -1; s <= 1; s += 2)
                Box(new Vector3(FX + s * 0.12f, 1.2f, BZ - 0.37f), new Vector3(0.04f, 0.5f, 0.04f), "#C9CDD3", 0.7f, 0.8f);
            var note = Box(new Vector3(FX + 0.3f, 1.55f, BZ - 0.355f), new Vector3(0.16f, 0.2f, 0.01f), "#FFE89A", 0.2f);
            note.transform.localRotation = Quaternion.Euler(0f, 0f, 5f);

            // Corner benches and side runs facing the island.
            for (int s = -1; s <= 1; s += 2)
            {
                P("GalleyBench", s * 5.82f, 0f, BZ, BS, 180f);
                P(benches[s < 0 ? 0 : 1], s * 5.82f, 0f, 2.56f, BS, -s * 90f);
                P(benches[s < 0 ? 1 : 2], s * 5.82f, 0f, 1.42f, BS, -s * 90f);
            }

            // Wall shelf with spice jars (left of the pass) and a utensil rail with ladles and pans (right).
            Box(new Vector3(-2.5f, 1.45f, WallZ - 0.16f), new Vector3(2.7f, 0.05f, 0.32f), "#6A4A30", 0.3f);
            for (int s = -1; s <= 1; s += 2)
                Box(new Vector3(-2.5f + s * 1.1f, 1.33f, WallZ - 0.06f), new Vector3(0.05f, 0.2f, 0.12f), "#4A3324", 0.3f);
            string[] jar = { "#E0B04A", "#C8553D", "#7FAF5A", "#E8E0D0", "#D98A3A", "#8C6BB1" };
            for (int k = 0; k < 6; k++)
            {
                float h = 0.22f + (k % 3) * 0.05f;
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-3.65f + k * 0.47f, 1.475f + h * 0.5f, WallZ - 0.16f), new Vector3(0.17f, h * 0.5f, 0.17f), Oc2Palette.Hex(jar[k]), 0.7f, 0f, 0f, "ChopJar");
            }
            var rail = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(2.5f, 1.62f, WallZ - 0.08f), new Vector3(0.03f, 1.3f, 0.03f), brass, 0.6f, 0.8f, 0f, "UtensilRail");
            rail.transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
            for (int k = 0; k < 4; k++)
            {
                float x = 1.55f + k * 0.62f;
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, 1.44f, WallZ - 0.09f), new Vector3(0.03f, 0.18f, 0.03f), steel, 0.6f, 0.8f, 0f, "UtensilHandle");
                if (k % 2 == 0)
                {
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, 1.24f, WallZ - 0.1f), new Vector3(0.15f, 0.1f, 0.15f), Oc2Palette.Hex("#B9BEC6"), 0.7f, 0.8f, 0f, "Ladle");
                }
                else
                {
                    var pan = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, 1.14f, WallZ - 0.1f), new Vector3(0.34f, 0.012f, 0.34f), Oc2Palette.Hex("#C77A3E"), 0.6f, 0.7f, 0f, "HangingPan");
                    pan.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                }
            }

            // On the benches: pots, herbs and pans on the sides; herbs, a cake, produce, plates and a spare board at the back.
            P("CopperStockpot", -5.82f, BH, 1.42f, 1.3f, 30f);
            P("HerbWindowBox", -5.82f, BH, 2.56f, 0.6f, 90f);
            Crate(false, -5.82f, BH, BZ, 1f, 10f);
            P("WireFryBasket", 5.82f, BH, 1.42f, 1.3f, -60f);
            P("IronSkillet", 5.82f, BH, 2.56f, 1.2f, -120f);
            Crate(false, 5.82f, BH, BZ, 1f, -15f);
            P("HerbWindowBox", -3.52f, BH, BZ - 0.05f, 0.62f, 180f);
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-2.38f, BH + 0.08f, BZ - 0.05f), new Vector3(0.5f, 0.08f, 0.5f), Oc2Palette.Hex("#F1E6D2"), 0.3f, 0f, 0f, "ChopCake");
            MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(-2.38f, BH + 0.19f, BZ - 0.05f), Vector3.one * 0.1f, Oc2Palette.Hex("#D8432F"), 0.6f, 0f, 0f, "ChopCakeBerry");
            Crate(false, -1.24f, BH, BZ, 1f, 10f);
            for (int k = 0; k < 3; k++) P("SculleryPlate", 1.24f, BH + 0.035f * k, BZ - 0.1f, 1f, k * 20f);
            Art("MgCuttingBoard", new Vector3(2.38f, BH, BZ - 0.05f), 0.38f, 0f);
            Crate(false, 3.52f, BH, BZ, 1f, -20f);

            // Wall lanterns over the corner benches.
            for (int s = -1; s <= 1; s += 2)
            {
                P("ArcadeLantern", s * 6.25f, 1.05f, WallZ - 0.09f, 1.15f, 180f);
                Glow(new Vector3(s * 6.25f, 1.45f, WallZ - 0.45f), Oc2Palette.Hex("#FFB86A"), 4f, 2f, 0.15f);
            }

            // Pendant lamps over the boards: cord from above the frame, copper shade, glowing bulb, a soft warm light.
            for (int s = 0; s < 2; s++)
            {
                var pivot = new GameObject("ChopPendant").transform;
                pivot.SetParent(_root, false);
                pivot.localPosition = new Vector3(ChopTimingGame.Boards[s].x, 6.3f, 0.45f);
                _chopLamps[s] = pivot;
                MgVisuals.Prim(PrimitiveType.Cylinder, pivot, new Vector3(0f, -1.85f, 0f), new Vector3(0.02f, 1.85f, 0.02f), Oc2Palette.Hex("#2A2018"), 0.3f, 0f, 0f, "PendantCord");
                MgVisuals.Prim(PrimitiveType.Cylinder, pivot, new Vector3(0f, -3.68f, 0f), new Vector3(0.12f, 0.05f, 0.12f), copper, 0.6f, 0.6f, 0f, "PendantCap");
                MgVisuals.Prim(PrimitiveType.Sphere, pivot, new Vector3(0f, -3.8f, 0f), new Vector3(0.46f, 0.2f, 0.46f), Oc2Palette.Hex("#C9873A"), 0.6f, 0.6f, 0f, "PendantShade");
                MgVisuals.Prim(PrimitiveType.Sphere, pivot, new Vector3(0f, -3.9f, 0f), new Vector3(0.2f, 0.2f, 0.2f), Oc2Palette.Hex("#FFE6B0"), 0.4f, 0f, 3f, "PendantBulb");
                MgEnvironment.Glow(pivot, pivot.TransformPoint(new Vector3(0f, -4.05f, 0f)), Oc2Palette.Hex("#FFC98A"), 4f, 1.1f);
            }

            // Left corner (beside the rug, |x| > 4.5): stacked produce crates, a flour sack with a spill, dropped vegetables.
            Crate(false, -5.05f, 0f, -1f, 1f, 20f);
            Crate(false, -5f, 0.42f, -1.05f, 1f, 5f);
            var sack = MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(-4.95f, 0.2f, -2f), new Vector3(0.55f, 0.42f, 0.45f), Oc2Palette.Hex("#E8DCC0"), 0.15f, 0f, 0f, "FlourSack");
            sack.transform.localRotation = Quaternion.Euler(0f, 25f, 0f);
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-4.95f, 0.003f, -2f), new Vector3(1.2f, 0.002f, 0.8f), Oc2Palette.Hex("#F2EBDD"), 0.1f, 0f, 0f, "FlourSpill");
            string[] veg = { "#D8432F", "#F39A2B", "#8CC63F" };
            for (int i = 0; i < 3; i++)
            {
                float r = Jitter(7420 + i, 0.13f, 0.17f);
                MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(-4.66f - i * 0.19f, r * 0.45f, -1.5f + Jitter(7410 + i, -0.12f, 0.12f)), Vector3.one * r, Oc2Palette.Hex(veg[i]), 0.55f, 0f, 0f, "DroppedVeg");
            }

            // Right corner: pedal bin and a low heavy crate.
            P("PedalBin", 5.05f, 0f, -1.3f, 1f, -150f);
            Crate(true, 5f, 0f, -2.25f, 0.9f, 30f);
        }

        /// <summary>Soft steam rising from the stockpot on the stove (alpha-blended puffs, world space, no shadows).</summary>
        private void ChopSteam(Vector3 at)
        {
            var go = new GameObject("ChopSteam");
            go.transform.SetParent(_root, false);
            go.transform.position = at;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = true;
            main.prewarm = true;
            main.duration = 3f;
            main.startLifetime = new ParticleSystem.MinMaxCurve(1.3f, 1.9f);
            main.startSpeed = 0f;
            main.startSize = new ParticleSystem.MinMaxCurve(0.16f, 0.28f);
            main.startColor = new ParticleSystem.MinMaxGradient(new Color(1f, 1f, 1f, 0.45f), new Color(1f, 0.96f, 0.9f, 0.3f));
            main.startRotation = new ParticleSystem.MinMaxCurve(0f, Mathf.PI * 2f);
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 20;
            var em = ps.emission;
            em.rateOverTime = Oc2QualityMode.IsLowSpec ? 3f : 7f;
            var shape = ps.shape;
            shape.enabled = true;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.12f;
            var vel = ps.velocityOverLifetime;
            vel.enabled = true;
            vel.space = ParticleSystemSimulationSpace.World;
            vel.x = new ParticleSystem.MinMaxCurve(-0.06f, 0.06f);
            vel.y = new ParticleSystem.MinMaxCurve(0.3f, 0.5f);
            vel.z = new ParticleSystem.MinMaxCurve(-0.06f, 0.06f);
            var noise = ps.noise;
            noise.enabled = true;
            noise.strength = 0.2f;
            noise.frequency = 0.6f;
            noise.scrollSpeed = 0.3f;
            noise.quality = ParticleSystemNoiseQuality.Medium;
            var size = ps.sizeOverLifetime;
            size.enabled = true;
            size.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 0.7f, 1f, 1.8f));
            var fade = new Gradient();
            fade.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(1f, 0.2f), new GradientAlphaKey(0.6f, 0.6f), new GradientAlphaKey(0f, 1f) });
            var col = ps.colorOverLifetime;
            col.enabled = true;
            col.color = fade;
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = MgFx.SoftMatPublic(false);
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            r.receiveShadows = false;
            ps.Play();
        }

        private void DressChop(MgFrame f, float renderTick)
        {
            var h = f.header;
            bool active = h[0] == ChopTimingGame.StateActive;
            int lines = h[5];
            int start = MgHeader.U16(h, 2);
            float duration = Mathf.Max(1, (int)h[4]);
            float progress = active ? Mathf.Clamp01((renderTick - start) / duration) : 0f;
            bool rotten = h[11] == 1;
            int look = rotten ? 99 : h[14] % 6;
            // Pendant lamps sway a few centimetres (driven by renderTick, so host and guest match; no allocation).
            float sway = renderTick * (Mathf.PI * 2f / (MgRules.TickRate * 3.4f));
            for (int s = 0; s < 2; s++)
                if (_chopLamps[s] != null)
                    _chopLamps[s].localRotation = Quaternion.Euler(Mathf.Sin(sway * 0.83f + s * 2.1f) * 0.6f, 0f, Mathf.Sin(sway + s * 1.3f) * 0.9f);
            for (int s = 0; s < 2; s++)
            {
                Vector2 bp = ChopTimingGame.Boards[s];
                float x0 = bp.x - 1.2f, x1 = bp.x + 1.2f;
                if (_knives[s] != null)
                {
                    _knives[s].gameObject.SetActive(active);
                    bool art = _knives[s].GetComponent<MgArtInstance>() != null;
                    _knives[s].position = new Vector3(Mathf.Lerp(x0, x1, progress), art ? 0.99f : 1.25f, 0.1f);
                }
                if (_ingredientKeys[s] != look || _ingredients[s] == null)
                {
                    if (_ingredients[s] != null) Object.Destroy(_ingredients[s].gameObject);
                    _ingredientKeys[s] = look;
                    var food = MgArt.Spawn(rotten ? "MgChopRotten" : $"MgChopFood{look}", _root, new Vector3(bp.x, 1.08f, 0.1f), new Vector3(2.3f, 1.3f, 1.3f), 0f);
                    if (food == null)
                    {
                        food = MgVisuals.Prim(PrimitiveType.Capsule, _root, new Vector3(bp.x, 1.1f, 0.1f), new Vector3(0.3f, 0.9f, 0.3f),
                            rotten ? Oc2Palette.Hex("#6B7A3A") : TokenColor((byte)look), 0.4f);
                        food.transform.rotation = Quaternion.Euler(0f, 0f, 90f);
                    }
                    _ingredients[s] = food.transform;
                }
                _ingredients[s].gameObject.SetActive(active);
                var marks = _lineMarks[s];
                while (marks.Count < 5)
                    marks.Add(MgVisuals.Prim(PrimitiveType.Cube, _root, Vector3.zero, new Vector3(0.05f, 0.04f, 0.95f), Color.white, 0.3f, 0f, 1f, "CutLine"));
                var body = f.bodies[s];
                for (int i = 0; i < 5; i++)
                {
                    bool on = active && i < lines;
                    marks[i].SetActive(on);
                    if (!on) continue;
                    float lineT = h[6 + i] / 255f;
                    marks[i].transform.position = new Vector3(Mathf.Lerp(x0, x1, lineT), 0.98f, 0.1f);
                    bool perfect = (body.aux0 & (1 << i)) != 0, good = (body.aux1 & (1 << i)) != 0;
                    bool passed = progress > lineT + 0.12f;
                    Color c = perfect ? MgVisuals.Gold : good ? Oc2Palette.StatusEmerald : passed ? Oc2Palette.StatusDanger : Color.white;
                    marks[i].GetComponent<Renderer>().sharedMaterial = MgVisuals.Mat(c, 0.3f, 0f, 1f);
                }
            }
        }
    }
}
