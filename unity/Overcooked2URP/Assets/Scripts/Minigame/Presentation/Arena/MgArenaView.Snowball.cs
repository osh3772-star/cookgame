using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        /// <summary>Visual diameter of a thrown snowball of the given size (1..3).</summary>
        public static float SnowballDiameter(int size) => SnowballGame.BallRadius(size) * 2f;

        private void BuildSnowball(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#A9C4DD");
            Floor(Oc2Palette.Hex("#DCE6F0"), 40f, -0.02f);
            // Blue band under the rim so the arena edge reads against the snowfield.
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.016f, 0f), new Vector3(L.radius * 2f + 0.45f, 0.02f, L.radius * 2f + 0.45f), Oc2Palette.Hex("#7FA7D6"), 0.2f, 0f, 0f, "ArenaEdge");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.01f, 0f), new Vector3(L.radius * 2f, 0.02f, L.radius * 2f), Oc2Palette.Hex("#F6F9FC"), 0.15f);
            foreach (var o in L.obstacles)
            {
                bool alongX = o.halfSize.x >= o.halfSize.y;
                float len = (alongX ? o.halfSize.x : o.halfSize.y) * 2f, depth = (alongX ? o.halfSize.y : o.halfSize.x) * 2f;
                var fort = Art("MgSnowFort", new Vector3(o.center.x, 0f, o.center.y), 1f, alongX ? 0f : 90f);
                if (fort != null)
                {
                    fort.transform.localScale = new Vector3(len / 2.2f, o.height / 0.98f, depth / 0.72f);
                    continue;
                }
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(o.center.x, o.height * 0.5f, o.center.y), new Vector3(o.halfSize.x * 2f, o.height, o.halfSize.y * 2f), Oc2Palette.Hex("#EEF4FA"), 0.2f, 0f, 0f, "SnowBunker");
            }
            for (int i = 0; i < 14; i++)
            {
                float a = i * Mathf.PI * 2f / 14f;
                Vector3 p = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * (L.radius + 1.6f);
                if (Art("MgPineTree", p, Jitter(i, 0.85f, 1.3f), i * 53f) != null) continue;
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, p + Vector3.up * 0.4f, new Vector3(0.25f, 0.4f, 0.25f), Oc2Palette.Hex("#6B4A30"));
                MgVisuals.Prim(PrimitiveType.Capsule, _root, p + Vector3.up * 1.4f, new Vector3(1.1f, 1.0f, 1.1f), Oc2Palette.Hex("#3F7A55"), 0.2f);
            }
            foreach (float deg in new[] { 63f, 117f })
            {
                float a = deg * Mathf.Deg2Rad;
                Art("MgSnowman", new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * (L.radius + 0.7f), 1.1f, 180f + (deg - 90f) * 0.6f);
            }
            BuildSnowballVillage();
        }

        // ------------------------------------------------------------------
        // Winter village clearing (static set dressing, presentation only)
        // ------------------------------------------------------------------

        /// <summary>
        /// Dresses the snowfield around the ring as a village clearing: a log
        /// cabin, campfire and frozen pond on the west, a market stall, cocoa
        /// counter and lantern bench on the east, low lanterns, a snowball pile
        /// and iced puddles in the near corners. Fixed positions (same on host
        /// and guest), all outside r = 9.5 and in the gaps of the pine ring; on
        /// the camera (-z) side only props under 0.6 m. Warm light pools set
        /// against the cool snow. 41 props, 8 point lights, 1 spark emitter.
        /// </summary>
        private void BuildSnowballVillage()
        {
            // West: the cabin and its campfire in the far corner, the pond below them.
            SnowballCabin(new Vector3(-12.4f, 0f, 6.7f), -35f);
            SnowballCampfire(new Vector3(-10.9f, 0f, 4.5f));
            Prop("ParcelSled", new Vector3(-14.2f, 0f, 4.4f), 0.85f, 15f);
            Art("MgPineTree", new Vector3(-15.3f, 0f, 5.6f), 1.15f, 40f);
            Material ice = SnowballPond(new Vector3(-11.9f, 0f, -0.3f), 1.85f, 2.25f);
            SnowballRock(new Vector3(-13.95f, 0f, 1.5f), 0.75f, 30f, true);
            SnowballRock(new Vector3(-12.9f, 0f, -2.8f), 0.6f, 70f, true);
            SnowballLanternBench(new Vector3(-10.6f, 0f, -2.85f), new Vector3(-11.9f, 0f, -0.3f));
            SnowballSnowman(new Vector3(-10.35f, 0f, 2.1f), 0.8f, 1);

            // East: market stall and pennant tower far side, cocoa counter and bench facing the ring.
            SnowballMarketStall(new Vector3(12.5f, 0f, 6.3f), 1.1f);
            Prop("PennantTower", new Vector3(13.8f, 0f, 4.1f), 1.05f, -20f);
            SnowballCocoaCounter(new Vector3(11.9f, 0f, 2.3f));
            SnowballLanternBench(new Vector3(11.4f, 0f, -1.1f), Vector3.zero);
            SnowballSnowman(new Vector3(12.7f, 0f, 0.6f), 1f, 2);
            SnowballSnowman(new Vector3(10.3f, 0f, -2.7f), 0.6f, 3);
            Prop("ParcelSled", new Vector3(12.3f, 0f, -3.2f), 0.8f, 200f);

            // Near corners (camera side): everything here stays under 0.6 m.
            SnowballRock(new Vector3(-10.5f, 0f, -5.2f), 0.42f, 40f, false);
            SnowballLantern(new Vector3(-9.5f, 0f, -6.5f), 30f);
            SnowballPile(new Vector3(-8.35f, 0f, -7.95f), 0.32f);
            SnowballPuddle(new Vector3(-10f, 0f, -8.3f), 0.55f, 0.38f, ice);
            SnowballRock(new Vector3(10.7f, 0f, -5.7f), 0.45f, -30f, false);
            SnowballLantern(new Vector3(9.3f, 0f, -7.3f), -20f);
            SnowballPuddle(new Vector3(10.4f, 0f, -8.1f), 0.6f, 0.4f, ice);
        }

        private static float SnowballFacing(Vector3 from, Vector3 to) => Mathf.Atan2(to.x - from.x, to.z - from.z) * Mathf.Rad2Deg;

        /// <summary>Log cabin from primitives: plank walls, snowy pitched roof, chimney, door and lit windows (front faces local -z).</summary>
        private void SnowballCabin(Vector3 pos, float yaw)
        {
            var cabin = new GameObject("SnowCabin").transform;
            cabin.SetParent(_root, false);
            cabin.localPosition = pos;
            cabin.localRotation = Quaternion.Euler(0f, yaw, 0f);
            var walls = MgVisuals.Prim(PrimitiveType.Cube, cabin, new Vector3(0f, 0.77f, 0f), new Vector3(2.6f, 1.6f, 2f), Oc2Palette.Hex("#8A5A3A"), 0.2f, 0f, 0f, "CabinWalls");
            MgEnvironment.Surface(walls, MgGround.Planks, "#5A3822", "#9A6A44", new Vector2(1f, 1.6f), 0.2f);
            // Gable fill: a cube turned 45 degrees about x; its lower half hides inside the walls.
            var gable = MgVisuals.Prim(PrimitiveType.Cube, cabin, new Vector3(0f, 1.57f, 0f), new Vector3(2.5f, 1.36f, 1.36f), Oc2Palette.Hex("#7A4C2E"), 0.2f, 0f, 0f, "CabinGable");
            gable.transform.localRotation = Quaternion.Euler(45f, 0f, 0f);
            for (int s = -1; s <= 1; s += 2)
            {
                var roof = MgVisuals.Prim(PrimitiveType.Cube, cabin, new Vector3(0f, 2.02f, 0.654f * s), new Vector3(3f, 0.22f, 1.75f), Oc2Palette.Hex("#F3F7FC"), 0.3f, 0f, 0f, "CabinRoof");
                roof.transform.localRotation = Quaternion.Euler(40f * s, 0f, 0f);
            }
            MgVisuals.Prim(PrimitiveType.Cube, cabin, new Vector3(0.8f, 2.4f, 0.5f), new Vector3(0.38f, 1.1f, 0.38f), Oc2Palette.Hex("#8A8D96"), 0.15f, 0f, 0f, "CabinChimney");
            MgVisuals.Prim(PrimitiveType.Cube, cabin, new Vector3(0f, 0.52f, -1.02f), new Vector3(0.6f, 1.08f, 0.06f), Oc2Palette.Hex("#4A2E1C"), 0.25f, 0f, 0f, "CabinDoor");
            for (int s = -1; s <= 1; s += 2)
                MgVisuals.Prim(PrimitiveType.Cube, cabin, new Vector3(0.8f * s, 1f, -1.02f), new Vector3(0.46f, 0.4f, 0.05f), Oc2Palette.Hex("#FFD27A"), 0.5f, 0f, 1.6f, "CabinWindow");
            Glow(cabin.TransformPoint(new Vector3(0f, 1.1f, -1.9f)), Oc2Palette.Hex("#FFC27A"), 3.8f, 1.8f, 0.12f);
        }

        /// <summary>Stone fire ring with crossed logs, a glowing flame, a flickering light and rising sparks.</summary>
        private void SnowballCampfire(Vector3 pos)
        {
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, pos + new Vector3(0f, 0.04f, 0f), new Vector3(1.05f, 0.07f, 1.05f), Oc2Palette.Hex("#6F7682"), 0.15f, 0f, 0f, "FireRing");
            for (int k = 0; k < 2; k++)
            {
                var log = MgVisuals.Prim(PrimitiveType.Cylinder, _root, pos + new Vector3(0f, 0.17f, 0f), new Vector3(0.13f, 0.36f, 0.13f), Oc2Palette.Hex("#6B4426"), 0.2f, 0f, 0f, "FireLog");
                log.transform.localRotation = Quaternion.Euler(0f, k == 0 ? 35f : -35f, 90f);
            }
            MgVisuals.Prim(PrimitiveType.Capsule, _root, pos + new Vector3(0f, 0.36f, 0f), new Vector3(0.3f, 0.24f, 0.3f), Oc2Palette.Hex("#FFA23C"), 0.1f, 0f, 2.2f, "FireFlame");
            Glow(pos + new Vector3(0f, 0.8f, 0f), Oc2Palette.Hex("#FF9A48"), 5f, 3f, 0.3f);
            SnowballSparks(pos + new Vector3(0f, 0.55f, 0f));
        }

        /// <summary>Small looping column of additive sparks (world space, no shadows).</summary>
        private void SnowballSparks(Vector3 at)
        {
            var go = new GameObject("FireSparks");
            go.transform.SetParent(_root, false);
            go.transform.position = at;
            var ps = go.AddComponent<ParticleSystem>();
            ps.Stop(true, ParticleSystemStopBehavior.StopEmittingAndClear);
            var main = ps.main;
            main.playOnAwake = false;
            main.loop = true;
            main.prewarm = true;
            main.duration = 2f;
            main.startLifetime = new ParticleSystem.MinMaxCurve(0.9f, 1.5f);
            main.startSpeed = 0f;
            main.startSize = new ParticleSystem.MinMaxCurve(0.04f, 0.09f);
            main.startColor = new ParticleSystem.MinMaxGradient(new Color(1f, 0.55f, 0.2f, 1f), new Color(1f, 0.85f, 0.4f, 1f));
            main.simulationSpace = ParticleSystemSimulationSpace.World;
            main.maxParticles = 24;
            var em = ps.emission;
            em.rateOverTime = 9f;
            var shape = ps.shape;
            shape.enabled = true;
            shape.shapeType = ParticleSystemShapeType.Sphere;
            shape.radius = 0.14f;
            var vel = ps.velocityOverLifetime;
            vel.enabled = true;
            vel.space = ParticleSystemSimulationSpace.World;
            vel.x = new ParticleSystem.MinMaxCurve(-0.12f, 0.12f);
            vel.y = new ParticleSystem.MinMaxCurve(0.7f, 1.4f);
            vel.z = new ParticleSystem.MinMaxCurve(-0.12f, 0.12f);
            var noise = ps.noise;
            noise.enabled = true;
            noise.strength = 0.45f;
            noise.frequency = 0.8f;
            noise.scrollSpeed = 0.4f;
            noise.quality = ParticleSystemNoiseQuality.Medium;
            var size = ps.sizeOverLifetime;
            size.enabled = true;
            size.size = new ParticleSystem.MinMaxCurve(1f, AnimationCurve.Linear(0f, 1f, 1f, 0.3f));
            var fade = new Gradient();
            fade.SetKeys(new[] { new GradientColorKey(Color.white, 0f), new GradientColorKey(Color.white, 1f) },
                new[] { new GradientAlphaKey(0f, 0f), new GradientAlphaKey(1f, 0.15f), new GradientAlphaKey(1f, 0.6f), new GradientAlphaKey(0f, 1f) });
            var col = ps.colorOverLifetime;
            col.enabled = true;
            col.color = fade;
            var r = go.GetComponent<ParticleSystemRenderer>();
            r.sharedMaterial = MgFx.SoftMatPublic(true);
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            r.receiveShadows = false;
            ps.Play();
        }

        /// <summary>Frozen pond: a snow bank ring with glossy, very slowly drifting ice and two skate marks. Returns the ice material for puddles.</summary>
        private Material SnowballPond(Vector3 c, float rx, float rz)
        {
            var bank = MgVisuals.Prim(PrimitiveType.Cylinder, _root, c + new Vector3(0f, 0.01f, 0f), new Vector3(rx * 2f, 0.05f, rz * 2f), Oc2Palette.Hex("#EAF1F8"), 0.3f, 0f, 0f, "PondBank");
            MgEnvironment.Surface(bank, MgGround.Snow, "#B2C5DB", "#F4F8FC", new Vector2(1.2f, 1.5f), 0.35f);
            var ice = MgVisuals.Prim(PrimitiveType.Cylinder, _root, c + new Vector3(0f, 0.05f, 0f), new Vector3(rx * 2f - 0.6f, 0.02f, rz * 2f - 0.6f), Oc2Palette.Hex("#A8D0EA"), 0.85f, 0f, 0f, "FrozenPond");
            MgEnvironment.Water(ice, "#6A9FCB", "#DCF0FA", new Vector2(1.3f, 1.6f), new Vector2(0.004f, 0.0025f));
            for (int k = 0; k < 2; k++)
            {
                var mark = MgVisuals.Prim(PrimitiveType.Cube, _root, c + new Vector3(k == 0 ? -0.3f : 0.25f, 0.072f, k == 0 ? -0.45f : 0.5f),
                    new Vector3(0.05f, 0.004f, k == 0 ? 1.4f : 1.1f), Oc2Palette.Hex("#F2F8FF"), 0.6f, 0f, 0f, "SkateMark");
                mark.transform.localRotation = Quaternion.Euler(0f, k == 0 ? 25f : -40f, 0f);
            }
            return ice.GetComponent<Renderer>().sharedMaterial;
        }

        private void SnowballPuddle(Vector3 c, float rx, float rz, Material ice)
        {
            var puddle = MgVisuals.Prim(PrimitiveType.Cylinder, _root, c + new Vector3(0f, -0.01f, 0f), new Vector3(rx * 2f, 0.012f, rz * 2f), Oc2Palette.Hex("#A8D0EA"), 0.85f, 0f, 0f, "IcePuddle");
            if (ice != null) puddle.GetComponent<Renderer>().sharedMaterial = ice;
        }

        /// <summary>TidalOutcrop rock, optionally with a snow cap on its top boulder (offset measured from the mesh).</summary>
        private void SnowballRock(Vector3 pos, float scale, float yaw, bool cap)
        {
            if (Prop("TidalOutcrop", pos, scale, yaw) == null)
            {
                MgVisuals.Prim(PrimitiveType.Sphere, _root, pos + Vector3.up * (0.15f * scale), new Vector3(1.5f, 0.8f, 1f) * scale, Oc2Palette.Hex("#8C96A3"), 0.2f, 0f, 0f, "SnowRock");
                return;
            }
            if (!cap) return;
            var rot = Quaternion.Euler(0f, yaw, 0f);
            var snow = MgVisuals.Prim(PrimitiveType.Sphere, _root, pos + rot * new Vector3(-0.2f, 0.9f, -0.1f) * scale, new Vector3(0.75f, 0.26f, 0.55f) * scale, Oc2Palette.Hex("#F4F8FC"), 0.35f, 0f, 0f, "RockSnowCap");
            snow.transform.localRotation = rot;
        }

        /// <summary>Bench with a hanging lantern, facing a point; a warm light at the lantern (FBX +x post, mirrored to -x on import).</summary>
        private void SnowballLanternBench(Vector3 pos, Vector3 faceTo)
        {
            float yaw = SnowballFacing(pos, faceTo);
            if (Prop("AlpineLanternBench", pos, 1f, yaw) == null) return;
            Glow(pos + Quaternion.Euler(0f, yaw, 0f) * new Vector3(-0.63f, 1.3f, -0.08f), Oc2Palette.Hex("#FFC77E"), 4.2f, 2.3f, 0.18f);
        }

        /// <summary>Low ground lantern (0.58 m) with a small warm pool.</summary>
        private void SnowballLantern(Vector3 pos, float yaw)
        {
            const float S = 0.8f;
            if (Prop("ArcadeLantern", pos, S, yaw) == null) return;
            Glow(pos + Quaternion.Euler(0f, yaw, 0f) * new Vector3(0f, 0.45f, 0.2f) * S, Oc2Palette.Hex("#FFC070"), 3.5f, 2f, 0.2f);
        }

        /// <summary>Kitchen counter turned cocoa stand: a copper pot on top and a warm light in front.</summary>
        private void SnowballCocoaCounter(Vector3 pos)
        {
            const float S = 1.15f;
            float yaw = SnowballFacing(pos, Vector3.zero);
            if (Prop("ChaletBench", pos, S, yaw) == null) return;
            Prop("CopperStockpot", pos + Vector3.up * (0.742f * S), 1.25f, yaw + 20f);
            Glow(pos + Quaternion.Euler(0f, yaw, 0f) * new Vector3(0f, 1.3f, 0.7f), Oc2Palette.Hex("#FFB664"), 4f, 2.2f, 0.15f);
        }

        /// <summary>Food hut as a market stall facing the ring; it is a pier hut whose posts reach 0.8 m below the pivot.</summary>
        private void SnowballMarketStall(Vector3 pos, float scale)
        {
            float yaw = SnowballFacing(pos, new Vector3(3f, 0f, 0f));
            if (Prop("BoardwalkBakery", pos + Vector3.up * (0.8f * scale), scale, yaw) == null) return;
            Glow(pos + Quaternion.Euler(0f, yaw, 0f) * new Vector3(0f, 1.6f, 1.3f), Oc2Palette.Hex("#FFB45A"), 4.5f, 2.4f, 0.1f);
        }

        /// <summary>Snowman looking at the ring, with a small deterministic turn.</summary>
        private void SnowballSnowman(Vector3 pos, float scale, int i)
            => Art("MgSnowman", pos, scale, SnowballFacing(pos, Vector3.zero) + Jitter(900 + i, -18f, 18f));

        /// <summary>Pyramid of four snowballs (three touching on the ground, one on top).</summary>
        private void SnowballPile(Vector3 c, float d)
        {
            float r = d * 0.5f;
            for (int k = 0; k < 4; k++)
            {
                float a = (k * 120f + 15f) * Mathf.Deg2Rad;
                Vector3 p = k < 3 ? c + new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * (d * 0.577f) + Vector3.up * r
                                  : c + Vector3.up * (r + d * 0.8165f);
                if (Art("MgSnowball", p, d, k * 70f) == null)
                    MgVisuals.Prim(PrimitiveType.Sphere, _root, p, Vector3.one * d, new Color(0.97f, 0.99f, 1f), 0.15f, 0f, 0f, "SnowballPile");
            }
        }

        private static void CreateSnowball(Transform t, MgEntityView e)
        {
            float d = SnowballDiameter(e.aux);
            var ball = Child("MgSnowball", t, Vector3.zero, d);
            if (ball == null) ball = MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * d, new Color(0.97f, 0.99f, 1f), 0.15f);
            ball.name = "Ball";
            t.GetComponent<MgAnimState>().trail = MgFx.Trail(t, new Color(0.85f, 0.93f, 1f), d * 0.85f, 0.16f);
        }

        private static void UpdateSnowball(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            // A ball that won a clash against a smaller one shrinks in flight.
            if (anim == null || anim.key == e.aux) return;
            anim.key = e.aux;
            var ball = t.Find("Ball");
            if (ball != null) ball.localScale = Vector3.one * SnowballDiameter(e.aux);
        }
    }
}
