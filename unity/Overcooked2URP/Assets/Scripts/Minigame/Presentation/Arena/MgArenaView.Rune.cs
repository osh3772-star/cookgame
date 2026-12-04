using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private GameObject _cauldronSmoke;

        // Rune hall dressing animated in DressRune (presentation only, fixed-size, no per-frame allocation).
        private const int RuneMaxFlames = 2;
        private readonly Transform[] _runeFlames = new Transform[RuneMaxFlames];
        private readonly Vector3[] _runeFlameScale = new Vector3[RuneMaxFlames];
        private int _runeFlameCount;
        private MgFlicker _runeCauldronFlicker;
        private const float RuneCauldronIdle = 2f, RuneCauldronCalling = 2.8f;

        private void BuildRune(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#1A1530");
            Floor(Oc2Palette.Hex("#2E2440"), 40f, -2.8f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.4f, 0f), new Vector3(L.halfSize.x * 2f + 0.4f, 0.5f, L.halfSize.y * 2f + 0.4f), Oc2Palette.Hex("#3B3152"), 0.3f);
            Vector3 potAt = new Vector3(0f, 0f, L.halfSize.y + 1.6f);
            var pot = Art("MgCauldron", potAt + Vector3.up * -0.15f, 1f, 180f);
            if (pot != null)
            {
                MgVisuals.Prim(PrimitiveType.Cube, _root, potAt + new Vector3(0f, -0.4f, 0f), new Vector3(2.4f, 0.5f, 2.4f), Oc2Palette.Hex("#3B3152"), 0.3f, 0f, 0f, "CauldronPlinth");
                _cauldronSmoke = MgVisuals.Prim(PrimitiveType.Sphere, _root, potAt + new Vector3(0f, 1.55f, 0f), new Vector3(0.8f, 0.6f, 0.8f), Color.white, 0.1f, 0f, 1.5f, "Smoke");
            }
            else
            {
                var sphere = MgVisuals.Prim(PrimitiveType.Sphere, _root, potAt + Vector3.up * 0.8f, new Vector3(1.6f, 1.3f, 1.6f), Oc2Palette.Hex("#26262B"), 0.5f, 0.5f, 0f, "Cauldron");
                _cauldronSmoke = MgVisuals.Prim(PrimitiveType.Sphere, sphere.transform, new Vector3(0f, 0.85f, 0f), new Vector3(0.8f, 0.6f, 0.8f), Color.white, 0.1f, 0f, 1.5f, "Smoke");
            }
            for (int sx = -1; sx <= 1; sx += 2)
                Art("MgCandles", new Vector3(sx * (L.halfSize.x + 0.55f), -0.15f, L.halfSize.y + 0.55f), 1.3f, sx * 30f);

            // Purple brew light over the cauldron (flares while a colour is called, see DressRune) and
            // two small warm candle lights, nudged outward so the corner tiles keep their true colour.
            var brew = Glow(potAt + new Vector3(0f, 1.5f, 0.2f), Oc2Palette.Hex("#B36BFF"), 4f, RuneCauldronIdle, 0.25f);
            _runeCauldronFlicker = brew != null ? brew.GetComponent<MgFlicker>() : null;
            for (int sx = -1; sx <= 1; sx += 2)
                Glow(new Vector3(sx * (L.halfSize.x + 0.8f), 0.6f, L.halfSize.y + 0.8f), Oc2Palette.Hex("#FFB35C"), 2.4f, 1.1f, 0.2f);
            BuildRuneHall(L);
        }

        // ------------------------------------------------------------------
        // Wizard's rune hall set dressing (presentation only; fixed, deterministic layout)
        // ------------------------------------------------------------------
        // The camera sits at (0, 11.5, -7.5) looking toward +z and down; the 4x4 grid spans |x|,|z| <= 3.6
        // on a plinth (top -0.15) and the hall floor is at -2.8. The plinth now stands on a two-tier stone
        // dais that stays below the plinth top, so it never covers a tile, a sinking tile or a chef. Tall
        // pieces stand on the far side (back wall z 9.6 with bookshelves, a glowing portal and braziers)
        // and at |x| >= 6.2 (crystal and mushroom clusters); in front of the grid (z < -3.8) there are only the
        // dais steps, which stay below the plinth top.

        private const float RuneHallFloorY = -2.8f;

        private void BuildRuneHall(MgArenaLayout L)
        {
            const float F = RuneHallFloorY;
            float hx = L.halfSize.x, hz = L.halfSize.y;
            _runeFlameCount = 0;
            Color stone = Oc2Palette.Hex("#4A3D66");

            // --- Two-tier dais under the plinth, with a glowing rune seam at the plinth's foot.
            float upperTop = -0.65f, lowerTop = -1.25f;
            float uBack = hz + 3.3f, uFront = -(hz + 0.8f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, (upperTop + lowerTop) * 0.5f, (uBack + uFront) * 0.5f),
                new Vector3((hx + 1.1f) * 2f, upperTop - lowerTop, uBack - uFront), Oc2Palette.Hex("#463A63"), 0.45f, 0f, 0f, "DaisUpper");
            float lBack = hz + 4.2f, lFront = -(hz + 1.7f), lBottom = F - 0.06f;
            var lower = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, (lowerTop + lBottom) * 0.5f, (lBack + lFront) * 0.5f),
                new Vector3((hx + 2f) * 2f, lowerTop - lBottom, lBack - lFront), Oc2Palette.Hex("#2E2445"), 0.25f, 0f, 0f, "DaisLower");
            MgEnvironment.Surface(lower, MgGround.Cobble, "#1E1730", "#3E3159", new Vector2(4f, 4.5f), 0.2f);
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, upperTop - 0.01f, 0f), new Vector3((hx + 0.5f) * 2f, 0.05f, (hz + 0.5f) * 2f),
                Oc2Palette.Hex("#5EF2E0"), 0.5f, 0f, 0.9f, "RuneSeam");
            // Stone stands under the corner candles, which sit at plinth height.
            for (int sx = -1; sx <= 1; sx += 2)
                MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(sx * (hx + 0.55f), (upperTop - 0.15f) * 0.5f, hz + 0.55f),
                    new Vector3(0.7f, (-0.15f - upperTop) * 0.5f, 0.7f), stone, 0.3f, 0f, 0f, "CandleStand");

            // --- Far side: stone back wall, glowing portal behind the cauldron, bookshelves, braziers.
            const float wallZ = 9.6f;
            var wall = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, F + 3.95f, wallZ + 0.3f), new Vector3(36f, 8f, 0.6f),
                Oc2Palette.Hex("#2A2140"), 0.2f, 0f, 0f, "HallWall");
            MgEnvironment.Surface(wall, MgGround.Cobble, "#1E1730", "#3E3159", new Vector2(11f, 2.5f), 0.15f);   // same texture as the dais
            for (int sx = -1; sx <= 1; sx += 2)
                MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(sx * 2.3f, F + 3.95f, wallZ - 0.25f), new Vector3(0.8f, 8f, 0.8f),
                    Oc2Palette.Hex("#56487C"), 0.3f, 0f, 0f, "PortalPillar");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, F + 3.95f, wallZ - 0.05f), new Vector3(3.9f, 8f, 0.06f),
                Oc2Palette.Hex("#8E5BFF"), 0.6f, 0f, 1.3f, "Portal");
            for (int sx = -1; sx <= 1; sx += 2) RuneBookshelf(sx * 6.5f, wallZ, sx);
            for (int sx = -1; sx <= 1; sx += 2) RuneBrazier(new Vector3(sx * 6.7f, F, 7f));

            // --- Left: amethyst outcrop on a pool of violet light.
            Color violet = Oc2Palette.Hex("#9C5CFF");
            MgFx.GlowDecal(_root, new Vector3(-8.7f, F, 2.8f), Oc2Palette.Hex("#8A55FF"), 5.2f, 0.55f);   // crystal light pool
            Prop("AmethystReef", new Vector3(-8.2f, F, 3.2f), 2f, 30f + Jitter(6101, -12f, 12f));
            Prop("AmethystReef", new Vector3(-9.9f, F, 4.8f), 1.3f, 150f + Jitter(6102, -12f, 12f));
            Prop("ProspectorsQuartz", new Vector3(-7.5f, F, 0.9f), 1.3f, 200f);
            Prop("QuarryEscarpment", new Vector3(-10.6f, F, 1.6f), 1.2f, 60f + Jitter(6103, -15f, 15f));
            Glow(new Vector3(-8.3f, F + 1.5f, 2.9f), violet, 6.5f, 3.2f, 0.06f);

            // --- Left front: glowing mushroom patch with a cyan spore pool.
            MgFx.GlowDecal(_root, new Vector3(-7.4f, F, -1.6f), Oc2Palette.Hex("#3FE0D0"), 3f, 0.5f);   // spore glow
            Prop("LagoonFungi", new Vector3(-7.4f, F, -1.8f), 1.5f, 160f);
            Prop("LagoonFungi", new Vector3(-8.9f, F, -3f), 0.9f, 20f + Jitter(6104, -20f, 20f));
            Glow(new Vector3(-7.7f, F + 1f, -2.1f), Oc2Palette.Hex("#4FF0E6"), 5f, 2.8f, 0.08f);

            // --- Right: second amethyst outcrop against a boulder.
            Prop("AmethystReef", new Vector3(8.4f, F, 3.6f), 1.8f, 210f + Jitter(6105, -12f, 12f));
            Prop("AmethystReef", new Vector3(7.3f, F, 1.4f), 1.2f, 80f);
            Prop("TidalOutcrop", new Vector3(10.1f, F, 2f), 1.4f, 300f + Jitter(6106, -15f, 15f));
            Glow(new Vector3(8.3f, F + 1.5f, 3f), violet, 6.5f, 3.2f, 0.06f);

            // --- Right front: a small summoning ring (glowing rim, dark centre) by a lone mushroom.
            MgFx.GlowDecal(_root, new Vector3(7.6f, F, -1.9f), Oc2Palette.Hex("#E070FF"), 3.2f, 0.35f, ring: true);   // summoning circle
            Prop("LagoonFungi", new Vector3(8.8f, F, -0.8f), 0.85f, 250f);

            // --- Back corners: a tall crystal spire (left) and a stone urn on a pedestal (right).
            Prop("AmethystReef", new Vector3(-11.4f, F, 6.8f), 2.8f, 80f);
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(10.6f, F + 0.57f, 6.8f), new Vector3(1.1f, 0.63f, 1.1f), stone, 0.3f, 0f, 0f, "UrnPedestal");
            Prop("StoneKitchenUrn", new Vector3(10.6f, F + 1.2f, 6.8f), 1.1f, Jitter(6107, 0f, 360f));
        }

        /// <summary>Wooden bookcase against the back wall: plank body and three rows of book spines.</summary>
        private void RuneBookshelf(float x, float wallZ, int side)
        {
            const float F = RuneHallFloorY, W = 6.6f, H = 4.6f, D = 0.6f;
            var body = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(x, F + H * 0.5f - 0.03f, wallZ - D * 0.5f), new Vector3(W, H, D),
                Oc2Palette.Hex("#3A2630"), 0.25f, 0f, 0f, "Bookcase");
            MgEnvironment.Surface(body, MgGround.Planks, "#24161C", "#5A3A36", new Vector2(1.5f, 2f), 0.2f);
            // Tiles stretched to one tile per row height read as book spines (about 12 cm each).
            string[] dark = side < 0 ? new[] { "#5A1F33", "#1F4A4E", "#3A2466" } : new[] { "#3A2466", "#5A1F33", "#1F4A4E" };
            string[] light = side < 0 ? new[] { "#D8B070", "#E6D6A8", "#E0A050" } : new[] { "#E0A050", "#D8B070", "#E6D6A8" };
            for (int row = 0; row < 3; row++)
            {
                float y0 = F + 0.35f + row * 0.9f;
                var books = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(x, y0 + 0.325f, wallZ - D + 0.2f), new Vector3(W - 0.4f, 0.65f, 0.5f),
                    Oc2Palette.Hex(dark[row]), 0.3f, 0f, 0f, "Books");
                MgEnvironment.Surface(books, MgGround.Tiles, dark[row], light[row], new Vector2((W - 0.4f) * 2f, 0.25f), 0.3f);
            }
        }

        /// <summary>Stone column with an iron bowl and a flickering flame (light + animated flame in DressRune).</summary>
        private void RuneBrazier(Vector3 floor)
        {
            const float ColumnH = 2.5f;
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, floor + new Vector3(0f, ColumnH * 0.5f - 0.03f, 0f), new Vector3(0.64f, ColumnH * 0.5f, 0.64f),
                Oc2Palette.Hex("#4A3D66"), 0.3f, 0f, 0f, "BrazierColumn");
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, floor + new Vector3(0f, ColumnH + 0.05f, 0f), new Vector3(1f, 0.1f, 1f),
                Oc2Palette.Hex("#2B2238"), 0.5f, 0.6f, 0f, "BrazierBowl");
            var flame = MgVisuals.Prim(PrimitiveType.Sphere, _root, floor + new Vector3(0f, ColumnH + 0.45f, 0f), new Vector3(0.55f, 0.75f, 0.55f),
                Oc2Palette.Hex("#FFB347"), 0.3f, 0f, 2.4f, "BrazierFlame");
            if (_runeFlameCount < RuneMaxFlames)
            {
                _runeFlames[_runeFlameCount] = flame.transform;
                _runeFlameScale[_runeFlameCount] = flame.transform.localScale;
                _runeFlameCount++;
            }
            Glow(floor + new Vector3(0f, ColumnH + 0.8f, 0f), Oc2Palette.Hex("#FF9A48"), 6f, 2.8f, 0.28f);
        }

        private void AnimateRuneHall(MgFrame f, float dt)
        {
            float t = Time.time;
            for (int i = 0; i < _runeFlameCount; i++)
            {
                var fl = _runeFlames[i];
                if (fl == null) continue;
                float k = 1f + Mathf.Sin(t * 9f + i * 2.1f) * 0.06f + Mathf.Sin(t * 23f + i) * 0.04f;
                var s = _runeFlameScale[i];
                fl.localScale = new Vector3(s.x * (2f - k), s.y * k, s.z * (2f - k));
            }
            if (_runeCauldronFlicker != null)
            {
                float target = f.header[0] == RuneFloorGame.StateCall ? RuneCauldronCalling : RuneCauldronIdle;
                _runeCauldronFlicker.baseIntensity = Mathf.Lerp(_runeCauldronFlicker.baseIntensity, target, 1f - Mathf.Exp(-4f * dt));
            }
        }

        private void DressRune(MgFrame f, float dt)
        {
            AnimateRuneHall(f, dt);
            if (_cauldronSmoke == null) return;
            bool calling = f.header[0] == RuneFloorGame.StateCall;
            Color c = calling ? RuneFloorGame.ColourValues[f.header[1] % RuneFloorGame.Colours] : new Color(0.8f, 0.8f, 0.85f);
            _cauldronSmoke.GetComponent<Renderer>().sharedMaterial = MgVisuals.Mat(c, 0.1f, 0f, calling ? 2f : 0.4f);
            float pulse = 1f + Mathf.Sin(Time.time * (f.header[2] == 1 ? 14f : 5f)) * 0.12f;
            _cauldronSmoke.transform.localScale = new Vector3(0.8f, 0.6f, 0.8f) * pulse;
        }

        private static void CreateRune(Transform t, MgEntityView e)
        {
            Color c = RuneFloorGame.ColourValues[e.aux % RuneFloorGame.Colours];
            if (Child("MgRuneTile", t, Vector3.zero, 1f, 0f, c, 1.4f) == null)
                MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, new Vector3(RuneFloorGame.TileSize - 0.08f, 0.24f, RuneFloorGame.TileSize - 0.08f), Color.gray, 0.5f, 0f, 0.4f, "Tile");
        }

        private static void UpdateRune(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            bool sunk = (e.flags & 1) != 0;
            Color c = RuneFloorGame.ColourValues[e.aux % RuneFloorGame.Colours];
            int look = e.aux * 2 + (sunk ? 1 : 0);
            if (anim != null && anim.key != look)
            {
                anim.key = look;
                var art = t.childCount > 0 ? t.GetChild(0).gameObject : null;
                if (art != null && art.GetComponent<MgArtInstance>() != null) MgArt.Retint(art, c, sunk ? 0.1f : 1.4f);
                else if (art != null) art.GetComponent<Renderer>().sharedMaterial = MgVisuals.Mat(c, 0.5f, 0f, sunk ? 0f : 0.35f);
            }
            float y = sunk ? -1.5f : 0f;
            float cur = anim != null && anim.hasLast ? anim.t : 0f;
            cur = Mathf.Lerp(cur, y, 1f - Mathf.Exp(-8f * dt));
            if (anim != null) { anim.t = cur; anim.hasLast = true; }
            t.position = new Vector3(e.pos.x, cur, e.pos.z);
        }
    }
}
