using System.Collections.Generic;
using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildMeteor(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#1B2233");
            Floor(Oc2Palette.Hex("#141A26"), 40f, -0.05f);
            var deck = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.06f, 0f), new Vector3(L.halfSize.x * 2f, 0.1f, L.halfSize.y * 2f), Oc2Palette.Hex("#C9D1DC"), 0.6f, 0.2f);
            // Steel deck plates, 2 m each (4 per texture tile), on the 1 m grid.
            MgEnvironment.Surface(deck, MgGround.Tiles, "#7D889C", "#B4BDCB", new Vector2(L.halfSize.x * 0.25f, L.halfSize.y * 0.25f), 0.55f);
            for (int i = -5; i <= 5; i++)
            {
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(i, 0.0f, 0f), new Vector3(0.02f, 0.01f, L.halfSize.y * 2f), Oc2Palette.Hex("#8DA0B8"));
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.0f, i), new Vector3(L.halfSize.x * 2f, 0.01f, 0.02f), Oc2Palette.Hex("#8DA0B8"));
            }
            BuildMeteorDeckRim(L);
            // Spent meteors around the deck, each smouldering in its own impact crater. They sit off
            // the deck (so nothing on the play area looks like a meteor to catch) and on the screen.
            Color ember = Oc2Palette.Hex("#FF7A2E"), goldEmber = Oc2Palette.Hex("#FFB23F");
            for (int k = 0; k < MeteorSpentSpots.Length; k++)
            {
                Vector2 p = MeteorSpentSpots[k];
                float s = Jitter(k, 1.2f, 2.2f);
                bool gold = k % 3 == 0;
                MeteorCrater(p, 0.95f * s, false);
                MeteorFissures(p, 0.95f * s, 8150 + k * 10, 2);
                Art(gold ? "MgMeteorGold" : "MgMeteor", new Vector3(p.x, 0.15f, p.y), s, k * 53f);
                // Ember light just above and in front of the rock (camera side), so the pool hugs the crater.
                // The far-left one (k 4) stays unlit to keep the arena at eight point lights.
                if (k != 4) Glow(new Vector3(p.x, 0.15f + 0.3f * s + 0.45f, p.y - 0.35f), gold ? goldEmber : ember, 3.4f, 2.6f, 0.18f);
            }
            BuildMeteorField();
        }

        private void CreateMeteor(Transform t, MgEntityView e)
        {
            string art = e.kind == MeteorCatchGame.KindGolden ? "MgMeteorGold" : e.kind == MeteorCatchGame.KindSpiked ? "MgMeteorSpiked" : "MgMeteor";
            if (Child(art, t, Vector3.zero, 1.05f) == null)
            {
                Color mc = e.kind == MeteorCatchGame.KindGolden ? MgVisuals.Gold : e.kind == MeteorCatchGame.KindSpiked ? Oc2Palette.Hex("#8E1E1E") : Oc2Palette.Hex("#C9773A");
                MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.62f, mc, 0.3f, 0.1f, 0.9f);
                if (e.kind == MeteorCatchGame.KindSpiked)
                    for (int i = 0; i < 6; i++)
                    {
                        var spike = MgVisuals.Prim(PrimitiveType.Cube, t, Quaternion.Euler(i * 60f, i * 37f, 0f) * new Vector3(0f, 0.36f, 0f), new Vector3(0.1f, 0.32f, 0.1f), Oc2Palette.Hex("#2A0A0A"));
                        spike.transform.localRotation = Quaternion.Euler(i * 60f, i * 37f, 0f);
                    }
            }
            Color tc = e.kind == MeteorCatchGame.KindGolden ? MgVisuals.Gold : e.kind == MeteorCatchGame.KindSpiked ? Oc2Palette.Hex("#FF4A3A") : Oc2Palette.Hex("#FF9A4A");
            t.GetComponent<MgAnimState>().trail = MgFx.Trail(t, tc, 0.5f, 0.32f, glow: true);
            var shadow = MgVisuals.Prim(PrimitiveType.Cylinder, _root, Vector3.zero, new Vector3(0.4f, 0.005f, 0.4f),
                e.kind == MeteorCatchGame.KindSpiked ? new Color(0.6f, 0.05f, 0.05f, 0.55f) : new Color(0.05f, 0.05f, 0.1f, 0.5f), 0.1f, 0f, 0f, "Shadow");
            _shadows[e.id | (e.kind << 8)] = shadow;
        }

        private void UpdateMeteor(Transform t, MgAnimState anim, MgEntityView e, int key, float dt)
        {
            if (_shadows.TryGetValue(key, out var sh) && sh != null)
            {
                float k = 1f - Mathf.Clamp01(e.pos.y / MeteorCatchGame.DropHeight);
                // Grows in as it falls and lands exactly on the catch circle the rules use.
                float r = (0.35f + k * 0.65f) * MeteorCatchGame.CatchRadius;
                sh.transform.position = new Vector3(e.pos.x, 0.03f, e.pos.z);
                sh.transform.localScale = new Vector3(r * 2f, 0.005f, r * 2f);
            }
            t.Rotate(90f * dt, 140f * dt, 0f);
        }

        // ------------------------------------------------------------------
        // Night meteor field set dressing (presentation only; fixed, deterministic layout)
        // ------------------------------------------------------------------
        // The camera at (0, 13.5, -9) looks steeply down at (0, 0, 0.6): the screen shows the ground
        // from z -5.5 (bottom edge = the deck's near edge) to z ~11.3 (top edge), |x| up to ~11 at mid
        // height. Tall pieces stand on the far side (z 6-10, lamp heads below ~2.6 m so they stay on
        // screen) and in the left/right wedges beside the deck; nothing stands on the deck, and the
        // camera side only gets flat crater decals. Ground top is y -0.06, deck top y -0.01.

        private const float MeteorGroundY = -0.06f;

        /// <summary>Spent-meteor spots (x, z) for k = 0..5; meteor k uses Jitter(k) scale and k*53 deg yaw as before.</summary>
        private static readonly Vector2[] MeteorSpentSpots =
        {
            new Vector2(7.7f, 1.4f), new Vector2(1f, 8f), new Vector2(-8.2f, 3.6f),
            new Vector2(-7.6f, -2.3f), new Vector2(-4.6f, 8.5f), new Vector2(7.9f, -3.8f),
        };

        private static Texture2D _meteorHazardTex;
        private static readonly Dictionary<int, Material> MeteorHazardMats = new Dictionary<int, Material>();

        private void BuildMeteorField()
        {
            float g = MeteorGroundY;

            // ---- Far corners: floodlight masts lighting the deck in cool white.
            MeteorFloodlight(new Vector3(-7.4f, g, 6.4f));
            MeteorFloodlight(new Vector3(7.4f, g, 6.4f));

            // ---- Far left: amethyst outcrop with a violet glow, a prospector's crystal lantern, a big ridge rock.
            Prop("AmethystReef", new Vector3(-10.2f, g, 7.9f), 1.6f, Jitter(8101, 0f, 360f));
            Prop("AmethystReef", new Vector3(-11.9f, g, 6f), 0.9f, Jitter(8102, 0f, 360f));
            Prop("ProspectorsQuartz", new Vector3(-8.6f, g, 9.4f), 1.15f, 160f);
            Prop("QuarryEscarpment", new Vector3(-13.4f, g, 9.4f), 2.2f, Jitter(8103, 0f, 360f));
            Glow(new Vector3(-10.6f, 1.4f, 7.2f), Oc2Palette.Hex("#A47BFF"), 4.5f, 2.4f);

            // ---- Far centre: a low rock ridge behind the big craters, and one fresh crater still molten.
            Prop("QuarryEscarpment", new Vector3(-1.6f, g, 9.9f), 1.7f, Jitter(8104, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(2.6f, g, 10.3f), 1.4f, Jitter(8105, 0f, 360f));
            MeteorCrater(new Vector2(4.4f, 8.9f), 0.85f, true);
            MeteorFissures(new Vector2(4.4f, 8.9f), 0.85f, 8140, 1);

            // ---- Far right: the catch crew's corner, a steel bench with a stockpot and a caught meteor,
            // a sled of parcelled meteors and a boulder in the corner.
            const float benchScale = 1.1f;
            Prop("FoundryBench", new Vector3(9.7f, g, 8f), benchScale, 160f);
            float benchTop = g + 0.741f * benchScale;
            Prop("CopperStockpot", new Vector3(9.55f, benchTop, 8.15f), 1.5f, 30f);
            Art("MgMeteor", new Vector3(10f, benchTop + 0.3f * 0.75f, 7.7f), 0.75f, 40f);
            Prop("ParcelSled", new Vector3(11.6f, g - 0.073f * 1.1f, 6.4f), 1.1f, 60f);
            Prop("TidalOutcrop", new Vector3(13.4f, g, 8.6f), 1.9f, Jitter(8106, 0f, 360f));

            // ---- Left wedge: boulder, a small crystal and a corner rock framing the screen edge.
            Prop("TidalOutcrop", new Vector3(-9.9f, g, 0.7f), 1.4f, Jitter(8107, 0f, 360f));
            Prop("AmethystReef", new Vector3(-9.3f, g, -0.9f), 0.85f, Jitter(8108, 0f, 360f));
            Prop("QuarryEscarpment", new Vector3(-8.9f, g, -4.6f), 1f, Jitter(8109, 0f, 360f));

            // ---- Right wedge: ridge rock, a crystal and a boulder.
            Prop("QuarryEscarpment", new Vector3(10.5f, g, 3.6f), 1.6f, Jitter(8110, 0f, 360f));
            Prop("AmethystReef", new Vector3(9.8f, g, -0.7f), 1f, Jitter(8111, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(9.4f, g, -2.5f), 0.8f, Jitter(8112, 0f, 360f));

            // ---- Ejecta: knee-high pebbles thrown out of the craters (all under 0.45 m).
            Prop("TidalOutcrop", new Vector3(9f, g, 0.5f), 0.32f, Jitter(8113, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(-6.6f, g, -3.6f), 0.3f, Jitter(8114, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(2.9f, g, 7.2f), 0.34f, Jitter(8115, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(-7.1f, g, 5.4f), 0.3f, Jitter(8116, 0f, 360f));
            Prop("TidalOutcrop", new Vector3(6.7f, g, -2.4f), 0.28f, Jitter(8117, 0f, 360f));
        }

        /// <summary>
        /// Raised steel kerb around the deck with a yellow/black warning band on top (outside the
        /// play area: the deck ends at halfSize, the kerb runs from there 0.56 m outward).
        /// </summary>
        private void BuildMeteorDeckRim(MgArenaLayout L)
        {
            float hx = L.halfSize.x, hz = L.halfSize.y;
            const float Kerb = 0.56f, Band = 0.4f, Inset = 0.04f, KerbTop = 0.02f;
            Color steel = Oc2Palette.Hex("#3A4252");
            float ky = (MeteorGroundY + KerbTop) * 0.5f, kh = KerbTop - MeteorGroundY;
            for (int s = -1; s <= 1; s += 2)
            {
                // Front/back run past the corners; the sides fit between them (no overlapping faces).
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, ky, s * (hz + Kerb * 0.5f)), new Vector3((hx + Kerb) * 2f, kh, Kerb), steel, 0.5f, 0.55f, 0f, "DeckKerb");
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(s * (hx + Kerb * 0.5f), ky, 0f), new Vector3(Kerb, kh, hz * 2f), steel, 0.5f, 0.55f, 0f, "DeckKerb");
            }
            float y = KerbTop + 0.002f;
            float lenX = (hx + Inset + Band) * 2f, lenZ = (hz + Inset) * 2f;
            for (int s = -1; s <= 1; s += 2)
            {
                MeteorHazardStrip(new Vector3(0f, y, s * (hz + Inset + Band * 0.5f)), lenX, Band, 0f);
                MeteorHazardStrip(new Vector3(s * (hx + Inset + Band * 0.5f), y, 0f), lenZ, Band, 90f);
            }
        }

        /// <summary>Flat quad of diagonal hazard stripes, length along its local x (yaw 90 runs it along z).</summary>
        private void MeteorHazardStrip(Vector3 centre, float length, float width, float yaw)
        {
            var go = MgVisuals.Prim(PrimitiveType.Quad, _root, centre, new Vector3(length, width, 1f), Oc2Palette.Hex("#F2C230"), 0.4f, 0f, 0f, "DeckHazard");
            go.transform.localRotation = Quaternion.Euler(90f, yaw, 0f);   // face up; u along the strip
            var r = go.GetComponent<Renderer>();
            r.shadowCastingMode = ShadowCastingMode.Off;
            var m = MeteorHazardMaterial(length / width);
            if (m != null) r.sharedMaterial = m;
        }

        /// <summary>Lit material with 45 deg yellow/black stripes, one square tile per strip width; cached per tiling.</summary>
        private static Material MeteorHazardMaterial(float repeats)
        {
            if (MgVisuals.LitShader == null) return null;
            int key = Mathf.RoundToInt(repeats * 100f);
            if (MeteorHazardMats.TryGetValue(key, out var m) && m != null) return m;
            if (_meteorHazardTex == null)
            {
                const int N = 32;
                var px = new Color32[N * N];
                Color32 paint = Oc2Palette.Hex("#F2C230"), ink = Oc2Palette.Hex("#1E2129");
                for (int y = 0; y < N; y++)
                    for (int x = 0; x < N; x++)
                        px[y * N + x] = ((x + y) / (N / 2)) % 2 == 0 ? paint : ink;   // period N on x+y: tiles seamlessly
                _meteorHazardTex = new Texture2D(N, N, TextureFormat.RGBA32, true, false)
                {
                    name = "MgMeteorHazard", wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear, anisoLevel = 4,
                };
                _meteorHazardTex.SetPixels32(px);
                _meteorHazardTex.Apply(true, true);
            }
            m = new Material(MgVisuals.LitShader) { name = "MgMeteorHazard" };
            m.SetTexture("_BaseMap", _meteorHazardTex);
            m.SetColor("_BaseColor", Color.white);
            m.SetTextureScale("_BaseMap", new Vector2(repeats, 1f));
            m.SetFloat("_Smoothness", 0.4f);
            m.SetFloat("_Metallic", 0.1f);
            // A faint self-glow keeps the yellow readable at night (black stripes stay black).
            m.EnableKeyword("_EMISSION");
            m.SetTexture("_EmissionMap", _meteorHazardTex);
            m.SetColor("_EmissionColor", new Color(0.22f, 0.22f, 0.22f));
            MeteorHazardMats[key] = m;
            return m;
        }

        /// <summary>
        /// Flat impact crater of stacked discs (all under 6 cm): dark scorch apron, raised slate lip,
        /// a glowing ember ring and a black pit of diameter d; molten adds a glowing core in the pit.
        /// </summary>
        private void MeteorCrater(Vector2 c, float d, bool molten)
        {
            float x = c.x, z = c.y;
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.056f, z), new Vector3(d * 1.6f, 0.004f, d * 1.6f), Oc2Palette.Hex("#0B0D13"), 0.1f, 0f, 0f, "CraterScorch");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.04f, z), new Vector3(d * 1.3f, 0.02f, d * 1.3f), Oc2Palette.Hex("#4A5266"), 0.2f, 0f, 0f, "CraterLip");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.025f, z), new Vector3(d + 0.18f, 0.012f, d + 0.18f), Oc2Palette.Hex("#FF6A1F"), 0.3f, 0f, 2.2f, "CraterEmber");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(x, -0.016f, z), new Vector3(d, 0.012f, d), Oc2Palette.Hex("#0A0B10"), 0.1f, 0f, 0f, "CraterPit");
            if (molten)
                MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(x, -0.02f, z), new Vector3(d * 0.45f, 0.07f, d * 0.45f), Oc2Palette.Hex("#FF8A3A"), 0.3f, 0f, 1.8f, "CraterCore");
        }

        /// <summary>Glowing fissures running out from under a crater's lip, always away from the deck.</summary>
        private void MeteorFissures(Vector2 c, float d, int seed, int count)
        {
            float away = Mathf.Atan2(c.x, c.y) * Mathf.Rad2Deg;
            Color ember = Oc2Palette.Hex("#FF6A1F");
            for (int i = 0; i < count; i++)
            {
                float yaw = away + Jitter(seed + i * 3, -65f, 65f);
                float len = Jitter(seed + i * 3 + 1, 0.55f, 1f) * Mathf.Max(1f, d * 0.55f);
                float from = d * 0.55f;   // starts under the lip
                Vector3 dir = Quaternion.Euler(0f, yaw, 0f) * Vector3.forward;
                var go = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(c.x, -0.045f, c.y) + dir * (from + len * 0.5f), new Vector3(0.05f, 0.012f, len), ember, 0.3f, 0f, 1.5f, "CraterFissure");
                go.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
            }
        }

        /// <summary>2.6 m floodlight mast whose two lamps tilt down toward the deck centre, with a cool point light.</summary>
        private void MeteorFloodlight(Vector3 foot)
        {
            float yaw = Mathf.Atan2(-foot.x, -foot.z) * Mathf.Rad2Deg;   // +z faces the deck centre
            var root = new GameObject("MeteorFloodlight").transform;
            root.SetParent(_root, false);
            root.localPosition = foot;
            root.localRotation = Quaternion.Euler(0f, yaw, 0f);
            Color steel = Oc2Palette.Hex("#56606F"), dark = Oc2Palette.Hex("#232831");
            MgVisuals.Prim(PrimitiveType.Cube, root, new Vector3(0f, 0.1f, 0f), new Vector3(0.6f, 0.2f, 0.6f), dark, 0.4f, 0.5f, 0f, "FloodBase");
            MgVisuals.Prim(PrimitiveType.Cylinder, root, new Vector3(0f, 1.35f, 0f), new Vector3(0.13f, 1.25f, 0.13f), steel, 0.5f, 0.7f, 0f, "FloodPole");
            MgVisuals.Prim(PrimitiveType.Cylinder, root, new Vector3(0f, 0.45f, 0f), new Vector3(0.16f, 0.1f, 0.16f), Oc2Palette.Hex("#F2C230"), 0.4f, 0.1f, 0.2f, "FloodBand");
            MgVisuals.Prim(PrimitiveType.Cube, root, new Vector3(0f, 2.5f, 0.06f), new Vector3(1.05f, 0.07f, 0.07f), steel, 0.5f, 0.7f, 0f, "FloodBar");
            for (int s = -1; s <= 1; s += 2)
            {
                var lamp = new GameObject("FloodLamp").transform;
                lamp.SetParent(root, false);
                lamp.localPosition = new Vector3(s * 0.34f, 2.62f, 0.14f);
                lamp.localRotation = Quaternion.Euler(32f, 0f, 0f);   // tilted down at the deck
                MgVisuals.Prim(PrimitiveType.Cube, lamp, Vector3.zero, new Vector3(0.34f, 0.26f, 0.2f), dark, 0.4f, 0.5f, 0f, "FloodHousing");
                MgVisuals.Prim(PrimitiveType.Cube, lamp, new Vector3(0f, 0f, 0.105f), new Vector3(0.28f, 0.2f, 0.02f), Oc2Palette.Hex("#E8F0FF"), 0.8f, 0f, 3f, "FloodLens");
            }
            Glow(root.TransformPoint(new Vector3(0f, 2.35f, 0.7f)), Oc2Palette.Hex("#BCD2FF"), 9f, 2.6f);
        }
    }
}
