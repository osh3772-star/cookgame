using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildMine(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#2A2019");
            Floor(Oc2Palette.Hex("#5A4636"), 60f, 0f);
            for (int lane = 0; lane < 2; lane++)
                for (int k = 0; k < 160; k++)
                {
                    float s = k / 160f * MineCartRaceGame.LapLen;
                    Vector2 p = MineCartRaceGame.TrackPoint(s, MineCartRaceGame.LaneLateral(lane), out float yaw);
                    var tie = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(p.x, 0.04f, p.y), new Vector3(0.85f, 0.06f, 0.16f), Oc2Palette.Hex("#6E4B2E"), 0.2f);
                    tie.transform.rotation = Quaternion.Euler(0f, yaw + 90f, 0f) * Quaternion.Euler(0f, 90f, 0f);
                    for (int r = -1; r <= 1; r += 2)
                    {
                        Vector2 rp = MineCartRaceGame.TrackPoint(s, MineCartRaceGame.LaneLateral(lane) + r * 0.3f, out _);
                        var rail = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(rp.x, 0.1f, rp.y), new Vector3(0.07f, 0.07f, 0.45f), Oc2Palette.Hex("#9AA0A8"), 0.6f, 0.8f);
                        rail.transform.rotation = Quaternion.Euler(0f, yaw, 0f);
                    }
                }
            for (int k = 0; k < 12; k++)
            {
                float s = k / 12f * MineCartRaceGame.LapLen;
                Vector2 p = MineCartRaceGame.TrackPoint(s, 1.9f, out float yaw);
                if (Art("MgMineLantern", new Vector3(p.x, 0f, p.y), 1.1f, yaw + 90f) != null) continue;
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(p.x, 0.9f, p.y), new Vector3(0.12f, 0.9f, 0.12f), Oc2Palette.Hex("#4A3526"), 0.2f);
                MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(p.x, 1.9f, p.y), Vector3.one * 0.25f, Oc2Palette.Hex("#FFC24D"), 0.3f, 0f, 2.2f);
            }
            for (int k = 0; k < 6; k++)
            {
                float s = (k + 0.5f) / 6f * MineCartRaceGame.LapLen;
                Vector2 p = MineCartRaceGame.TrackPoint(s, 0f, out float yaw);
                Art("MgMineArch", new Vector3(p.x, 0f, p.y), 1f, yaw);
            }
            for (int k = 0; k < 10; k++)   // gem veins in the infield
            {
                float a = k * Mathf.PI * 0.2f;
                Art("MgGem", new Vector3(Mathf.Cos(a) * Jitter(k, 3f, 9f), 0.15f, Mathf.Sin(a) * Jitter(k + 5, 1f, 2.6f)), Jitter(k + 2, 0.8f, 1.6f), k * 41f);
            }
            Vector2 start = MineCartRaceGame.TrackPoint(0f, 0f, out _);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(start.x, 0.08f, start.y), new Vector3(0.12f, 0.1f, 2.6f), Color.white, 0.3f, 0f, 0.6f, "StartLine");
            BuildMineSet();
        }

        // ------------------------------------------------------------------
        // Mine set dressing: a fixed layout (identical on host and guest).
        // The camera sits on -z looking +z and down, so the cave wall, tunnels
        // and tall clusters stand on the far side (z > 8) and past the curves
        // (|x| > 17); the camera-side band (z < -6.5) gets nothing over 0.6 m and
        // the infield island stays under ~0.8 m so it never hides a cart.
        // Budget: 40 models, 8 point lights (6 lantern + 2 crystal).
        // ------------------------------------------------------------------

        private void BuildMineSet()
        {
            MineLanternLights();
            MineCaveWall();
            MineTunnel(-4.7f, -1.9f, 0f, false);
            MineTunnel(7.9f, 5.1f, 180f, true);
            MineCamp();
            MineCrystalGrotto();
            MineWorks();
            MineSideRocks();
            MineNearBand();
            MineIsland();
        }

        /// <summary>Flickering warm pool under every other track lantern (6 lights).</summary>
        private void MineLanternLights()
        {
            Color warm = Oc2Palette.Hex("#FFB45E");
            for (int k = 1; k < 12; k += 2)
            {
                float s = k / 12f * MineCartRaceGame.LapLen;
                Vector2 p = MineCartRaceGame.TrackPoint(s, 1.9f, out float yaw);
                // The lantern hangs off the post's arm (local -x, ~0.44 m) at about 1.7 m.
                Vector3 head = new Vector3(p.x, 0f, p.y) + Quaternion.Euler(0f, yaw + 90f, 0f) * new Vector3(-0.44f, 1.6f, 0f);
                Glow(head, warm, 5.5f, 2.6f, 0.22f);
            }
        }

        /// <summary>Back cave wall: textured rock masses with boulders in front, framing the top of the screen.</summary>
        private void MineCaveWall()
        {
            const string Dark = "#2B231D", Light = "#5A4A3C";
            MineMass(new Vector3(-16.5f, 0f, 17.8f), new Vector3(22f, 7.5f, 7.5f), Dark, Light, new Vector2(9f, 2.5f));
            MineMass(new Vector3(3.5f, 0f, 18.4f), new Vector3(20f, 6.5f, 7.5f), Dark, Light, new Vector2(8f, 2.5f));
            MineMass(new Vector3(20.5f, 0f, 17.6f), new Vector3(20f, 7.5f, 7.5f), Dark, Light, new Vector2(8f, 2.5f));
            MineRock("QuarryEscarpment", -4.7f, 15.4f, 3.2f, 185f);    // over the left tunnel
            MineRock("TidalOutcrop", 7.9f, 15.4f, 3.2f, 170f);         // over the right tunnel
            MineRock("TidalOutcrop", -9.6f, 14.6f, 2.6f, 30f);
            MineRock("QuarryEscarpment", 1.6f, 15.0f, 2.9f, 160f);
            MineRock("QuarryEscarpment", 12.4f, 14.4f, 2.7f, 210f);
            MineRock("TidalOutcrop", -15.4f, 15.2f, 3.2f, 100f);
            MineRock("QuarryEscarpment", 17.8f, 15.0f, 3.2f, 200f);
            MineRock("QuarryEscarpment", -22.0f, 13.8f, 3.4f, 250f);
            MineRock("TidalOutcrop", 23.4f, 13.0f, 3.2f, 290f);
        }

        /// <summary>
        /// A tunnel portal in the far wall: dark mouth, timber arch, a short
        /// dead-end spur with a buffer stop (well clear of the race oval) and a lantern.
        /// </summary>
        private void MineTunnel(float x, float lanternX, float lanternYaw, bool oreTub)
        {
            const float Z0 = 8.6f, Z1 = 13.3f;
            MgVisuals.Prim(PrimitiveType.Quad, _root, new Vector3(x, 1.37f, 13.35f), new Vector3(3.8f, 2.75f, 1f), Oc2Palette.Hex("#0B0806"), 0f, 0f, 0f, "MineTunnelMouth");
            Art("MgMineArch", new Vector3(x, 0f, 13.0f), 1.15f, 0f);
            Color rail = Oc2Palette.Hex("#9AA0A8"), tie = Oc2Palette.Hex("#6E4B2E");
            for (int r = -1; r <= 1; r += 2)
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(x + r * 0.3f, 0.1f, (Z0 + Z1) * 0.5f), new Vector3(0.07f, 0.07f, Z1 - Z0), rail, 0.6f, 0.8f);
            for (int i = 0; i < 6; i++)
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(x, 0.04f, Z0 + 0.3f + i * 0.8f), new Vector3(0.85f, 0.06f, 0.16f), tie, 0.2f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(x, 0.25f, Z0 - 0.15f), new Vector3(1.1f, 0.5f, 0.3f), Oc2Palette.Hex("#A13A2A"), 0.3f, 0f, 0f, "MineBufferStop");
            Art("MgMineLantern", new Vector3(lanternX, 0f, 12.4f), 1f, lanternYaw);
            if (!oreTub) return;
            // An ore tub rolled out of the tunnel, heaped with gems.
            if (Prop("RivetedGondola", new Vector3(x, 0.13f, 10.4f), 1.05f, 0f) == null) return;
            Art("MgGem", new Vector3(x - 0.15f, 1.1f, 10.3f), 1.3f, 20f);
            Art("MgGem", new Vector3(x + 0.2f, 1.05f, 10.55f), 1f, 140f);
        }

        /// <summary>Miners' lunch spot between the tunnels: lantern bench and a stockpot on embers.</summary>
        private void MineCamp()
        {
            Prop("AlpineLanternBench", new Vector3(0.4f, 0f, 11.4f), 1f, 180f);
            MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(2.3f, 0.02f, 10.2f), new Vector3(0.75f, 0.1f, 0.75f), Oc2Palette.Hex("#FF7A2E"), 0.3f, 0f, 2.2f, "MineEmbers");
            Prop("CopperStockpot", new Vector3(2.3f, 0.06f, 10.2f), 1.5f, 200f);
        }

        /// <summary>Far-left crystal grotto with a cool cyan light pool.</summary>
        private void MineCrystalGrotto()
        {
            Prop("AmethystReef", new Vector3(-18.4f, 0f, 10.6f), 2f, 30f);
            Prop("AmethystReef", new Vector3(-15.6f, 0f, 9.0f), 1.4f, 140f);
            Prop("ProspectorsQuartz", new Vector3(-21.0f, 0f, 8.6f), 1.7f, 150f);
            MineShard(new Vector3(-16.8f, 0f, 12.0f), 1.9f, 0.42f, 20f, 10f);
            MineShard(new Vector3(-19.8f, 0f, 12.5f), 1.4f, 0.36f, 65f, -14f);
            MineShard(new Vector3(-14.3f, 0f, 10.4f), 0.95f, 0.3f, 40f, 18f);
            Art("MgGem", new Vector3(-17.0f, 0.15f, 7.9f), 1.6f, 70f);
            Art("MgGem", new Vector3(-19.8f, 0.15f, 7.3f), 1.3f, 200f);
            Glow(new Vector3(-17.6f, 1.8f, 10.4f), Oc2Palette.Hex("#5CE1FF"), 7.5f, 3f, 0.06f);
        }

        /// <summary>Far-right mine works: cable windlass, parcel sled and a gem-studded ore heap.</summary>
        private void MineWorks()
        {
            Prop("CableWindlass", new Vector3(17.2f, 0f, 9.8f), 1.7f, 200f);
            Prop("ParcelSled", new Vector3(13.8f, 0f, 10.6f), 1.3f, 165f);
            MineMass(new Vector3(20.0f, 0f, 8.4f), new Vector3(2.6f, 1f, 2f), "#2E2620", "#5C4E42", new Vector2(3f, 1f));
            Art("MgGem", new Vector3(19.6f, 0.4f, 8.2f), 1.6f, 15f);
            Art("MgGem", new Vector3(20.6f, 0.3f, 8.8f), 1.3f, 100f);
            Art("MgGem", new Vector3(20.3f, 0.32f, 7.7f), 1.1f, 230f);
        }

        /// <summary>Boulders just past the curves so the left and right screen edges show cave, not bare dirt.</summary>
        private void MineSideRocks()
        {
            MineRock("TidalOutcrop", -20.4f, -4.0f, 2.6f, 75f);
            MineRock("QuarryEscarpment", -20.0f, 3.6f, 2.4f, 300f);
            Prop("AmethystReef", new Vector3(-19.0f, 0f, 0.8f), 1.1f, 220f);
            MineRock("QuarryEscarpment", 20.6f, -2.6f, 2.6f, 120f);
            MineRock("TidalOutcrop", 20.8f, 5.0f, 2.3f, 15f);
        }

        /// <summary>Camera-side ground detail, all under 0.6 m: puddles, rubble, an ore spill and a dropped pickaxe.</summary>
        private void MineNearBand()
        {
            var puddle = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(-7.6f, 0.006f, -8.7f), new Vector3(2.6f, 0.004f, 1.4f), Oc2Palette.Hex("#2A2420"), 0.9f, 0f, 0f, "MinePuddle");
            MgEnvironment.Water(puddle, "#46392E", "#8C7A66", new Vector2(1.5f, 1f), new Vector2(0.004f, 0.002f));
            puddle = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(5.2f, 0.006f, -8.6f), new Vector3(2f, 0.004f, 1.2f), Oc2Palette.Hex("#2A2420"), 0.9f, 0f, 0f, "MinePuddle");
            MgEnvironment.Water(puddle, "#46392E", "#8C7A66", new Vector2(1.2f, 1f), new Vector2(-0.003f, 0.002f));
            MineRock("TidalOutcrop", -14.4f, -7.8f, 0.45f, 30f);
            MineRock("QuarryEscarpment", 13.8f, -8.2f, 0.42f, 200f);
            MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(10.6f, 0f, -8.6f), new Vector3(1.5f, 0.4f, 1.1f), Oc2Palette.Hex("#3A302A"), 0.15f, 0f, 0f, "MineOreSpill");
            Art("MgGem", new Vector3(10.8f, 0.12f, -8.5f), 1.1f, 60f);
            var rot = Quaternion.Euler(0f, 30f, 0f);
            var handle = new Vector3(1.2f, 0.035f, -8.7f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, handle, new Vector3(0.07f, 0.06f, 1f), Oc2Palette.Hex("#7A5534"), 0.25f, 0f, 0f, "MinePickHandle").transform.localRotation = rot;
            MgVisuals.Prim(PrimitiveType.Cube, _root, handle + rot * new Vector3(0f, 0.01f, 0.48f), new Vector3(0.75f, 0.07f, 0.09f), Oc2Palette.Hex("#8E949C"), 0.55f, 0.7f, 0f, "MinePickHead").transform.localRotation = rot;
        }

        /// <summary>
        /// Low rock island in the infield (tops ~0.2 m) around the existing gem
        /// veins: a glowing pool with crystal shards and a cyan light at its heart.
        /// </summary>
        private void MineIsland()
        {
            const string Dark = "#3E3832", Light = "#7D7062";
            MineMass(new Vector3(-5.4f, 0f, 0.15f), new Vector3(9f, 0.34f, 5f), Dark, Light, new Vector2(6f, 1.5f));
            MineMass(new Vector3(0.6f, 0f, -0.05f), new Vector3(9.6f, 0.42f, 5.4f), Dark, Light, new Vector2(6f, 1.5f));
            MineMass(new Vector3(6.5f, 0f, 0.2f), new Vector3(8.4f, 0.34f, 4.8f), Dark, Light, new Vector2(6f, 1.5f));
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0.5f, 0.2f, 0f), new Vector3(2.9f, 0.03f, 2.4f), Oc2Palette.Hex("#3A332D"), 0.2f, 0f, 0f, "MinePoolRim");
            var pool = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0.5f, 0.232f, 0f), new Vector3(2.4f, 0.004f, 1.95f), Oc2Palette.Hex("#1F6F84"), 0.9f, 0f, 0f, "MinePool");
            MgEnvironment.Water(pool, "#0B3B4E", "#46D8EA", new Vector2(2f, 2f), new Vector2(0.01f, 0.006f));
            MineShard(new Vector3(2.15f, 0.15f, 0.55f), 0.7f, 0.2f, 30f, 14f);
            MineShard(new Vector3(-1.1f, 0.15f, -0.65f), 0.55f, 0.18f, 75f, -16f);
            MineShard(new Vector3(0.9f, 0.15f, 1.35f), 0.45f, 0.16f, 10f, 20f);
            Prop("AmethystReef", new Vector3(-8.6f, 0.05f, 0.2f), 0.62f, 200f);
            Prop("ProspectorsQuartz", new Vector3(8.7f, 0.05f, -0.3f), 0.55f, 160f);
            MineRock("TidalOutcrop", -2.9f, -2.0f, 0.38f, 40f);
            MineRock("QuarryEscarpment", 3.5f, 1.9f, 0.36f, 120f);
            Glow(new Vector3(0.5f, 1.4f, 0f), Oc2Palette.Hex("#66E6FF"), 6f, 2.4f, 0f);
        }

        /// <summary>StageCraft boulder (metre-scale, base at y = 0), or a rough rock blob if the library is missing.</summary>
        private void MineRock(string name, float x, float z, float scale, float yaw)
        {
            if (Prop(name, new Vector3(x, 0f, z), scale, yaw) != null) return;
            MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, 0f, z), new Vector3(1.6f, 1.6f, 1.3f) * scale, Oc2Palette.Hex("#4A3E34"), 0.15f, 0f, 0f, "MineRock");
        }

        /// <summary>Half-buried ellipsoid with the procedural rock texture (cave wall, island, ore heap).</summary>
        private void MineMass(Vector3 pos, Vector3 scale, string dark, string light, Vector2 repeats)
        {
            var go = MgVisuals.Prim(PrimitiveType.Sphere, _root, pos, scale, Oc2Palette.Hex(dark), 0.15f, 0f, 0f, "MineRockMass");
            MgEnvironment.Surface(go, MgGround.Rock, dark, light, repeats, 0.15f);
        }

        /// <summary>Emissive cyan crystal prism (blooms), slightly sunk into the ground and leaning.</summary>
        private void MineShard(Vector3 basePos, float height, float width, float yaw, float tilt)
        {
            var go = MgVisuals.Prim(PrimitiveType.Cube, _root, basePos + new Vector3(0f, height * 0.42f, 0f), new Vector3(width, height, width),
                Oc2Palette.Hex("#5FE3F5"), 0.85f, 0f, 1.5f, "MineCrystal");
            go.transform.localRotation = Quaternion.Euler(tilt, yaw + 45f, 0f);
        }

        private static void CreateMine(Transform t, MgEntityView e)
        {
            if (Child("MgGem", t, Vector3.zero, 1.1f, e.id * 29f) == null)
                MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, Vector3.one * 0.32f, Oc2Palette.Hex("#56E0F2"), 0.9f, 0.2f, 1.6f).transform.localRotation = Quaternion.Euler(45f, 0f, 45f);
        }

        private static void UpdateMine(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            t.position += Vector3.up * (0.1f * Mathf.Sin(Time.time * 3f + e.id));
            t.Rotate(0f, 70f * dt, 0f);
        }
    }
}
