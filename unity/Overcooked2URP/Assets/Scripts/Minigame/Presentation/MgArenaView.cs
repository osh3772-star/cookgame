using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Builds the arena from the game's pure layout and keeps dynamic objects
    /// in sync with frames. Props come from Resources/MinigameArt (MgArt); each
    /// piece keeps its procedural-primitive fallback so a missing asset never
    /// breaks a match. Art never touches rules or netcode: everything here is
    /// driven by MgFrame data, identically on host and guest.
    /// </summary>
    public sealed class MgArenaView
    {
        private readonly MgGame _game;
        private readonly MinigameFamily _family;
        private readonly Transform _root;
        private readonly Dictionary<int, GameObject> _entities = new Dictionary<int, GameObject>();
        private readonly Dictionary<int, GameObject> _shadows = new Dictionary<int, GameObject>();
        private readonly HashSet<int> _seen = new HashSet<int>();
        private readonly List<int> _stale = new List<int>();

        // Family dressing updated per frame.
        private readonly List<Transform> _clouds = new List<Transform>();
        private GameObject _landingMarker;
        private readonly Transform[] _knives = new Transform[2];
        private readonly Transform[] _ingredients = new Transform[2];
        private readonly int[] _ingredientKeys = { -1, -1 };
        private readonly List<GameObject>[] _lineMarks = { new List<GameObject>(), new List<GameObject>() };
        private GameObject _cauldronSmoke;
        private Transform _castleTable;
        private Vector3 _castleTableScale = Vector3.one;

        public Color Background { get; private set; } = new Color(0.55f, 0.7f, 0.85f);

        public MgArenaView(MgGame game, Transform root)
        {
            _game = game;
            _family = game.Family;
            _root = root;
        }

        private GameObject Art(string name, Vector3 pos, float scale = 1f, float yaw = 0f, Color? slot = null, Color? tint = null, float glow = 0f)
            => MgArt.Spawn(name, _root, pos, scale, yaw, slot, tint, glow);

        private static float Jitter(int i, float min, float max) => min + (MgRandom.Hash("mg-dress-" + i) % 1000) / 1000f * (max - min);

        // ------------------------------------------------------------------
        // Static arena
        // ------------------------------------------------------------------

        public void Build(string stageId)
        {
            var L = _game.Layout;
            switch (_family)
            {
                case MinigameFamily.CastleShove:
                {
                    Background = Oc2Palette.Hex("#2B3245");
                    Floor(Oc2Palette.Hex("#3A4258"), 40f, -3.2f);
                    var table = Art("MgCastleTable", Vector3.zero);
                    if (table != null)
                    {
                        _castleTable = table.transform;
                        _castleTableScale = Vector3.one * (L.radius / CastleShoveGame.TableRadius);
                    }
                    else
                    {
                        _castleTable = MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.15f, 0f), new Vector3(L.radius * 2f, 0.15f, L.radius * 2f), Oc2Palette.Hex("#F3E2B8"), 0.75f, 0f, 0f, "ButterTable").transform;
                        _castleTableScale = _castleTable.localScale;
                        MgVisuals.Prim(PrimitiveType.Cylinder, _castleTable, new Vector3(0f, -1.3f, 0f), new Vector3(1.03f, 0.8f, 1.03f), Oc2Palette.Hex("#8A5A36"), 0.3f);
                    }
                    if (Art("MgCastlePedestal", Vector3.zero) == null)
                        MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -1.9f, 0f), new Vector3(1.2f, 1.5f, 1.2f), Oc2Palette.Hex("#6B4428"), 0.3f);
                    for (int i = 0; i < 8; i++)
                    {
                        float a = i * Mathf.PI / 4f;
                        Vector3 p = new Vector3(Mathf.Cos(a), 0f, Mathf.Sin(a)) * (L.radius + 2.6f);
                        if (Art("MgTorch", p + new Vector3(0f, -3.2f, 0f), 1.8f, i * 45f) != null) continue;
                        MgVisuals.Prim(PrimitiveType.Cylinder, _root, p + new Vector3(0f, -1.2f, 0f), new Vector3(0.25f, 1.6f, 0.25f), Oc2Palette.Hex("#D9C7A0"), 0.3f);
                        MgVisuals.Prim(PrimitiveType.Sphere, _root, p + new Vector3(0f, 0.55f, 0f), Vector3.one * 0.22f, Oc2Palette.Hex("#FFB347"), 0.3f, 0f, 2.5f);
                    }
                    MgVisuals.Prop("PennantTower", _root, new Vector3(-10.5f, -3.2f, 7.5f), 1.7f, 25f);
                    MgVisuals.Prop("PennantTower", _root, new Vector3(10.5f, -3.2f, 7.5f), 1.7f, -25f);
                    break;
                }

                case MinigameFamily.SushiMemory:
                    Background = Oc2Palette.Hex("#F2E6D0");
                    Floor(Oc2Palette.Hex("#E8DCC8"), 40f, 0f);
                    for (int i = 0; i < 64; i++)
                    {
                        Vector2 p = SushiMemoryGame.BeltPoint(i / 64f);
                        Vector2 t = SushiMemoryGame.BeltPoint((i + 1) / 64f) - p;
                        var seg = Art("MgBeltSegment", new Vector3(p.x, 0f, p.y));
                        if (seg == null)
                            seg = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(p.x, 0.25f, p.y), new Vector3(0.95f, 0.5f, 0.55f), Oc2Palette.Hex("#3A3A40"), 0.6f, 0.4f);
                        seg.transform.rotation = Quaternion.LookRotation(new Vector3(t.x, 0f, t.y)) * Quaternion.Euler(0f, 90f, 0f);
                    }
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, 0.02f, 0f), new Vector3(SushiMemoryGame.BeltA * 1.55f, 0.02f, SushiMemoryGame.BeltB * 1.5f), Oc2Palette.Hex("#D9B48A"), 0.3f);
                    for (int d = 0; d < SushiMemoryGame.Dishes; d++)   // a tasting row of the five dishes in the middle
                        Art($"MgSushi{d}", new Vector3(-1.6f + d * 0.8f, 0.04f, 0.2f), 1.6f, 180f);
                    break;

                case MinigameFamily.SkyDive:
                    Background = Oc2Palette.Hex("#8EC8F0");
                    for (int i = 0; i < 14; i++)
                    {
                        var c = Art("MgCloud", Vector3.zero, Jitter(i, 0.7f, 1.35f), Jitter(i + 40, -15f, 15f));
                        if (c == null)
                            c = MgVisuals.Prim(PrimitiveType.Sphere, _root, Vector3.zero, new Vector3(Random.Range(1.5f, 3.2f), Random.Range(0.7f, 1.2f), 1f), new Color(1f, 1f, 1f, 0.85f), 0.1f, 0f, 0.2f, "Cloud");
                        c.transform.position = new Vector3(Jitter(i + 7, -9f, 9f), Jitter(i + 13, -2f, 12f), Jitter(i + 21, 2f, 6f));
                        _clouds.Add(c.transform);
                    }
                    for (int side = -1; side <= 1; side += 2)
                        MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(side * (SkyDiveGame.HalfWidth + 0.15f), SkyDiveGame.WorldLift, 0.6f), new Vector3(0.12f, SkyDiveGame.HalfHeight * 2.6f, 0.12f), new Color(1f, 1f, 1f, 0.35f));
                    break;

                case MinigameFamily.RaftKeepAway:
                    Background = Oc2Palette.Hex("#1F4E5F");
                    Floor(Oc2Palette.Hex("#3E6B3A"), 40f, -0.05f);
                    MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.02f, 0f), new Vector3(L.radius * 2f, 0.03f, L.radius * 2f), new Color(0.24f, 0.56f, 0.77f, 0.92f), 0.92f, 0f, 0.05f, "Pond");
                    int rockIdx = 0;
                    foreach (var o in L.obstacles)
                    {
                        if (Art("MgPondRock", new Vector3(o.center.x, -0.05f, o.center.y), o.radius / 0.7f, rockIdx++ * 77f) == null)
                            MgVisuals.Prim(PrimitiveType.Sphere, _root, new Vector3(o.center.x, 0.15f, o.center.y), new Vector3(o.radius * 2f, o.height, o.radius * 2f), Oc2Palette.Hex("#7C7F86"), 0.2f);
                    }
                    for (int i = 0; i < 10; i++)
                    {
                        float a = i * Mathf.PI * 0.2f;
                        Vector3 p = new Vector3(Mathf.Cos(a) * (L.radius + 0.6f), 0f, Mathf.Sin(a) * (L.radius + 0.6f));
                        if (Art("MgReeds", p, Jitter(i, 0.9f, 1.3f), i * 61f) == null)
                            MgVisuals.Prim(PrimitiveType.Cylinder, _root, p + Vector3.up * 0.15f, new Vector3(0.8f, 0.3f, 0.8f), Oc2Palette.Hex("#5E8F45"), 0.2f);
                    }
                    for (int i = 0; i < 8; i++)
                    {
                        float a = (i + 0.5f) * Mathf.PI * 0.25f;
                        float r = L.radius * Jitter(i + 3, 0.72f, 0.9f);
                        Art("MgLilyPad", new Vector3(Mathf.Cos(a) * r, 0.0f, Mathf.Sin(a) * r), Jitter(i + 9, 0.7f, 1.1f), i * 97f);
                    }
                    break;

                case MinigameFamily.MineCartRace:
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
                    break;

                case MinigameFamily.RuneFloor:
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
                    break;
                }

                case MinigameFamily.MeteorCatch:
                    Background = Oc2Palette.Hex("#1B2233");
                    Floor(Oc2Palette.Hex("#141A26"), 40f, -0.05f);
                    MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.06f, 0f), new Vector3(L.halfSize.x * 2f, 0.1f, L.halfSize.y * 2f), Oc2Palette.Hex("#C9D1DC"), 0.6f, 0.2f);
                    for (int i = -5; i <= 5; i++)
                    {
                        MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(i, 0.0f, 0f), new Vector3(0.02f, 0.01f, L.halfSize.y * 2f), Oc2Palette.Hex("#8DA0B8"));
                        MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.0f, i), new Vector3(L.halfSize.x * 2f, 0.01f, 0.02f), Oc2Palette.Hex("#8DA0B8"));
                    }
                    for (int k = 0; k < 6; k++)   // spent meteors around the deck
                    {
                        float a = (k + 0.3f) * Mathf.PI / 3f;
                        Art(k % 3 == 0 ? "MgMeteorGold" : "MgMeteor", new Vector3(Mathf.Cos(a) * (L.halfSize.x + 1.6f), 0.15f, Mathf.Sin(a) * (L.halfSize.y + 1.6f)), Jitter(k, 1.2f, 2.2f), k * 53f);
                    }
                    break;

                case MinigameFamily.MarketCrane:
                    Background = Oc2Palette.Hex("#9FC3D9");
                    Floor(Oc2Palette.Hex("#C8B89A"), 40f, 0f);
                    for (int sx = -1; sx <= 1; sx += 2)
                    {
                        MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(sx * (MarketCraneGame.HalfX + 0.3f), 3.9f, 0f), new Vector3(0.25f, 0.25f, MarketCraneGame.HalfZ * 2f + 0.8f), Oc2Palette.Hex("#E8A93A"), 0.4f, 0.4f);
                        for (int sz = -1; sz <= 1; sz += 2)
                            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(sx * (MarketCraneGame.HalfX + 0.3f), 1.95f, sz * (MarketCraneGame.HalfZ + 0.3f)), new Vector3(0.25f, 3.9f, 0.25f), Oc2Palette.Hex("#E8A93A"), 0.4f, 0.4f);
                    }
                    for (int s = 0; s < 2; s++)
                    {
                        Vector2 bp = MarketCraneGame.Bins[s];
                        if (Art("MgBasket", new Vector3(bp.x, 0f, bp.y), MarketCraneGame.BinRadius * 0.93f, 0f, MgVisuals.SlotColors[s]) == null)
                            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(bp.x, 0.35f, bp.y), new Vector3(MarketCraneGame.BinRadius * 2f, 0.35f, MarketCraneGame.BinRadius * 2f), MgVisuals.SlotColors[s], 0.3f, 0f, 0.2f, $"Bin_P{s + 1}");
                    }
                    MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.01f, 0f), new Vector3(7.4f, 0.02f, 7.4f), Oc2Palette.Hex("#B5A487"), 0.2f);
                    for (int k = 0; k < 4; k++)   // stacked stock behind the floor
                        Art(k % 2 == 0 ? "MgProduceCrate" : "MgCrateHeavy", new Vector3(-3f + k * 2f, 0.3f, MarketCraneGame.HalfZ + 1.4f), 1.1f, k * 23f);
                    break;

                case MinigameFamily.ChopTiming:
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
                    break;

                case MinigameFamily.BeachVolley:
                    Background = Oc2Palette.Hex("#4FA8D8");
                    Floor(Oc2Palette.Hex("#E8D19A"), 40f, 0f);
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
                    MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.3f, 16f), new Vector3(80f, 0.2f, 20f), Oc2Palette.Hex("#2F86C2"), 0.9f, 0f, 0.1f, "Sea");
                    Art("MgPalmTree", new Vector3(-7.6f, 0f, -2.6f), 1.0f, 20f);
                    Art("MgPalmTree", new Vector3(7.8f, 0f, -2.2f), 0.9f, 160f);
                    Art("MgPalmTree", new Vector3(-9.2f, 0f, 3.2f), 1.15f, 250f);
                    Art("MgPalmTree", new Vector3(9.4f, 0f, 3.6f), 1.05f, 300f);
                    _landingMarker = MgVisuals.Prim(PrimitiveType.Cylinder, _root, Vector3.zero, new Vector3(0.6f, 0.01f, 0.6f), new Color(1f, 1f, 1f, 0.6f), 0.2f, 0f, 0.4f, "Landing");
                    break;

                default: // Snowball
                    Background = Oc2Palette.Hex("#A9C4DD");
                    Floor(Oc2Palette.Hex("#DCE6F0"), 40f, -0.02f);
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
                    break;
            }
            // Gentle stage variation inside a family: a deterministic hue nudge per stage.
            float nudge = (MgRandom.Hash(stageId) % 100) / 100f * 0.08f - 0.04f;
            Color.RGBToHSV(Background, out float h, out float sat, out float v);
            Background = Color.HSVToRGB(Mathf.Repeat(h + nudge, 1f), sat, v);
        }

        private void Floor(Color c, float size, float y)
        {
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, y - 0.06f, 0f), new Vector3(size, 0.1f, size), c, 0.2f, 0f, 0f, "Ground");
        }

        private void Line(Vector3 pos, Vector3 scale) => MgVisuals.Prim(PrimitiveType.Cube, _root, pos, scale, Color.white, 0.3f, 0f, 0.3f, "CourtLine");

        // ------------------------------------------------------------------
        // Dynamic sync
        // ------------------------------------------------------------------

        public void Sync(MgFrame f, float renderTick, float dt)
        {
            _seen.Clear();
            for (int i = 0; i < f.entityCount; i++)
            {
                var e = f.entities[i];
                int key = e.id | (e.kind << 8);
                _seen.Add(key);
                if (!_entities.TryGetValue(key, out var go) || go == null)
                {
                    go = CreateEntity(e);
                    _entities[key] = go;
                }
                UpdateEntity(go, e, f, key, dt);
            }
            _stale.Clear();
            foreach (var kv in _entities) if (!_seen.Contains(kv.Key)) _stale.Add(kv.Key);
            foreach (int k in _stale)
            {
                if (_entities[k] != null) Object.Destroy(_entities[k]);
                _entities.Remove(k);
                if (_shadows.TryGetValue(k, out var sh)) { if (sh != null) Object.Destroy(sh); _shadows.Remove(k); }
            }
            UpdateDressing(f, renderTick, dt);
        }

        private static GameObject Child(string name, Transform parent, Vector3 pos, float scale = 1f, float yaw = 0f, Color? tint = null, float glow = 0f)
            => MgArt.Spawn(name, parent, pos, scale, yaw, null, tint, glow);

        private GameObject CreateEntity(MgEntityView e)
        {
            var go = new GameObject($"Ent_{e.id}_{e.kind}");
            go.transform.SetParent(_root, false);
            var t = go.transform;
            var anim = go.AddComponent<MgAnimState>();
            switch (_family)
            {
                case MinigameFamily.Snowball:
                    if (Child("MgSnowball", t, Vector3.zero, 0.2f + e.aux * 0.1f) == null)
                        MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * (0.2f + e.aux * 0.1f), new Color(0.97f, 0.99f, 1f), 0.15f);
                    break;
                case MinigameFamily.SushiMemory:
                {
                    var plate = Child("MgSushiPlate", t, Vector3.zero);
                    if (plate != null)
                    {
                        var lid = plate.transform.Find("Lid");
                        if (lid != null)
                        {
                            lid.name = "Lid";
                            var ls = lid.gameObject.AddComponent<MgAnimState>();
                            ls.basePos = lid.localPosition;
                            ls.baseRot = lid.localRotation;
                        }
                    }
                    else
                    {
                        MgVisuals.Prim(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(0.75f, 0.03f, 0.75f), Color.white, 0.7f).name = "Plate";
                        MgVisuals.Prim(PrimitiveType.Sphere, t, new Vector3(0f, 0.05f, 0f), new Vector3(0.72f, 0.55f, 0.72f), Oc2Palette.Hex("#C9CED6"), 0.9f, 0.9f).name = "Lid";
                    }
                    var glowRing = MgVisuals.Prim(PrimitiveType.Cylinder, t, new Vector3(0f, -0.01f, 0f), new Vector3(0.95f, 0.005f, 0.95f), MgVisuals.Gold, 0.4f, 0f, 1.4f, "MatchGlow");
                    glowRing.SetActive(false);
                    break;
                }
                case MinigameFamily.SkyDive:
                    if (e.kind == SkyDiveGame.KindBird)
                    {
                        if (Child("MgSeagull", t, Vector3.zero) == null)
                        {
                            MgVisuals.Prim(PrimitiveType.Capsule, t, Vector3.zero, new Vector3(0.35f, 0.3f, 0.35f), Oc2Palette.Hex("#3A3F4A"), 0.3f).transform.localRotation = Quaternion.Euler(0f, 0f, 90f);
                            MgVisuals.Prim(PrimitiveType.Cube, t, new Vector3(0f, 0.12f, 0f), new Vector3(0.9f, 0.04f, 0.25f), Oc2Palette.Hex("#525866")).name = "Wings";
                        }
                    }
                    else if (e.kind == SkyDiveGame.KindGolden)
                    {
                        if (Child("MgGoldenStar", t, Vector3.zero, 1.1f) == null)
                            MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.6f, MgVisuals.Gold, 0.5f, 0f, 1.4f);
                    }
                    else if (Child($"MgSkyToken{e.aux % 6}", t, Vector3.zero, 1.05f, e.id * 37f) == null)
                        MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.48f, TokenColor(e.aux), 0.5f, 0f, 0.3f);
                    break;
                case MinigameFamily.RaftKeepAway:
                    if (Child("MgGoldenFish", t, Vector3.zero) == null)
                    {
                        MgVisuals.Prim(PrimitiveType.Capsule, t, Vector3.zero, new Vector3(0.28f, 0.42f, 0.28f), MgVisuals.Gold, 0.8f, 0.6f, 1.2f).transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                        MgVisuals.Prim(PrimitiveType.Cube, t, new Vector3(0f, 0f, -0.45f), new Vector3(0.05f, 0.3f, 0.2f), MgVisuals.Gold, 0.8f, 0.6f, 1.2f).name = "Tail";
                    }
                    MgVisuals.Prim(PrimitiveType.Cylinder, t, new Vector3(0f, -0.3f, 0f), new Vector3(0.9f, 0.004f, 0.9f), new Color(1f, 0.86f, 0.3f, 0.45f), 0.2f, 0f, 1.2f, "FishGlow");
                    break;
                case MinigameFamily.MineCartRace:
                    if (Child("MgGem", t, Vector3.zero, 1.1f, e.id * 29f) == null)
                        MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, Vector3.one * 0.32f, Oc2Palette.Hex("#56E0F2"), 0.9f, 0.2f, 1.6f).transform.localRotation = Quaternion.Euler(45f, 0f, 45f);
                    break;
                case MinigameFamily.RuneFloor:
                {
                    Color c = RuneFloorGame.ColourValues[e.aux % RuneFloorGame.Colours];
                    if (Child("MgRuneTile", t, Vector3.zero, 1f, 0f, c, 1.4f) == null)
                        MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, new Vector3(RuneFloorGame.TileSize - 0.08f, 0.24f, RuneFloorGame.TileSize - 0.08f), Color.gray, 0.5f, 0f, 0.4f, "Tile");
                    break;
                }
                case MinigameFamily.MeteorCatch:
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
                    var shadow = MgVisuals.Prim(PrimitiveType.Cylinder, _root, Vector3.zero, new Vector3(0.4f, 0.005f, 0.4f),
                        e.kind == MeteorCatchGame.KindSpiked ? new Color(0.6f, 0.05f, 0.05f, 0.55f) : new Color(0.05f, 0.05f, 0.1f, 0.5f), 0.1f, 0f, 0f, "Shadow");
                    _shadows[e.id | (e.kind << 8)] = shadow;
                    break;
                }
                case MinigameFamily.MarketCrane:
                {
                    string art = e.kind == MarketCraneGame.KindGolden ? "MgCrateGold" : e.kind == MarketCraneGame.KindHeavy ? "MgCrateHeavy" : "MgProduceCrate";
                    float size = e.kind == MarketCraneGame.KindHeavy ? 0.95f : e.kind == MarketCraneGame.KindGolden ? 1f : 0.95f;
                    if (Child(art, t, Vector3.zero, size, (e.id * 47) % 4 * 90f) == null)
                    {
                        Color cc = e.kind == MarketCraneGame.KindGolden ? MgVisuals.Gold : e.kind == MarketCraneGame.KindHeavy ? Oc2Palette.Hex("#6E7681") : Oc2Palette.Hex("#B07A45");
                        float sz = e.kind == MarketCraneGame.KindHeavy ? 0.62f : 0.5f;
                        MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, Vector3.one * sz, cc, 0.3f, e.kind == MarketCraneGame.KindHeavy ? 0.6f : 0f, e.kind == MarketCraneGame.KindGolden ? 1f : 0f);
                    }
                    break;
                }
                case MinigameFamily.BeachVolley:
                    if (Child("MgVolleyball", t, Vector3.zero) == null)
                    {
                        MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.42f, Oc2Palette.Hex("#FFF4D6"), 0.5f);
                        MgVisuals.Prim(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(0.43f, 0.06f, 0.43f), Oc2Palette.Hex("#E84338"), 0.5f).name = "Band";
                    }
                    break;
                default:
                    MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.4f, Color.white);
                    break;
            }
            go.transform.position = _game.EntityToWorld(e.pos);
            anim.lastPos = go.transform.position;
            return go;
        }

        private static Color TokenColor(byte variant) => variant switch
        {
            0 => Oc2Palette.Hex("#E84338"),
            1 => Oc2Palette.Hex("#F59E0B"),
            2 => Oc2Palette.Hex("#37C864"),
            3 => Oc2Palette.Hex("#F472B6"),
            4 => Oc2Palette.Hex("#A16207"),
            _ => Oc2Palette.Hex("#8B5CF6"),
        };

        private static readonly Color[] DishColors =
        {
            Oc2Palette.Hex("#F28B5B"), Oc2Palette.Hex("#F5A3A3"), Oc2Palette.Hex("#C0392B"), Oc2Palette.Hex("#3FA34D"), Oc2Palette.Hex("#F6D04D"),
        };

        private void UpdateEntity(GameObject go, MgEntityView e, MgFrame f, int key, float dt)
        {
            var t = go.transform;
            var anim = go.GetComponent<MgAnimState>();
            Vector3 target = _game.EntityToWorld(e.pos);
            t.position = target;
            switch (_family)
            {
                case MinigameFamily.SushiMemory:
                    UpdatePlate(t, e, dt);
                    break;
                case MinigameFamily.RuneFloor:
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
                    break;
                }
                case MinigameFamily.RaftKeepAway:
                    if (e.owner >= 0) t.position += Vector3.up * 1.0f;   // held overhead
                    else t.position += Vector3.up * (0.12f + Mathf.Sin(Time.time * 3f + e.id) * 0.06f);
                    t.Rotate(0f, (e.owner >= 0 ? 40f : 120f) * dt, 0f);
                    var fishGlow = t.Find("FishGlow");
                    if (fishGlow != null) fishGlow.gameObject.SetActive(e.owner < 0);
                    break;
                case MinigameFamily.MineCartRace:
                    t.position += Vector3.up * (0.1f * Mathf.Sin(Time.time * 3f + e.id));
                    t.Rotate(0f, 70f * dt, 0f);
                    break;
                case MinigameFamily.MeteorCatch:
                    if (_shadows.TryGetValue(key, out var sh) && sh != null)
                    {
                        float k = 1f - Mathf.Clamp01(e.pos.y / MeteorCatchGame.DropHeight);
                        float r = (0.5f + k * 1.2f) * MeteorCatchGame.CatchRadius;
                        sh.transform.position = new Vector3(e.pos.x, 0.03f, e.pos.z);
                        sh.transform.localScale = new Vector3(r * 2f, 0.005f, r * 2f);
                    }
                    t.Rotate(90f * dt, 140f * dt, 0f);
                    break;
                case MinigameFamily.MarketCrane:
                    if ((e.flags & 1) != 0) t.position += new Vector3(Mathf.Sin(Time.time * 40f) * 0.03f, 0f, 0f);   // slipping
                    break;
                case MinigameFamily.BeachVolley:
                    t.Rotate(200f * dt, 90f * dt, 0f);
                    break;
                case MinigameFamily.SkyDive:
                    if (e.kind == SkyDiveGame.KindBird)
                    {
                        if (anim != null)
                        {
                            float dx = target.x - anim.lastPos.x;
                            if (Mathf.Abs(dx) > 0.0005f) anim.yaw = dx > 0f ? 90f : -90f;
                            anim.lastPos = target;
                            t.rotation = Quaternion.Euler(0f, anim.yaw, Mathf.Sin(Time.time * 9f + e.id) * 14f);
                            t.position += Vector3.up * (Mathf.Sin(Time.time * 9f + e.id) * 0.06f);
                        }
                        var wings = t.Find("Wings");
                        if (wings != null) wings.localScale = new Vector3(0.9f, 0.04f, 0.25f + Mathf.Abs(Mathf.Sin(Time.time * 12f)) * 0.2f);
                    }
                    else
                    {
                        t.Rotate(0f, (e.kind == SkyDiveGame.KindGolden ? 140f : 70f) * dt, 0f);
                        if (e.kind == SkyDiveGame.KindGolden) t.localScale = Vector3.one * (1f + Mathf.Sin(Time.time * 6f) * 0.08f);
                    }
                    break;
            }
        }

        private static void UpdatePlate(Transform t, MgEntityView e, float dt)
        {
            bool open = (e.flags & SushiMemoryGame.FlagOpen) != 0;
            bool matched = (e.flags & SushiMemoryGame.FlagMatched) != 0;
            bool known = e.aux != 0xFF;
            var plate = t.Find("MgSushiPlate");
            Transform lid = plate != null ? plate.Find("Lid") : t.Find("Lid");
            if (lid != null)
            {
                var ls = lid.GetComponent<MgAnimState>();
                if (ls != null)
                {
                    ls.t = Mathf.MoveTowards(ls.t, open ? 1f : 0f, dt * 5f);
                    float k = Mathf.SmoothStep(0f, 1f, ls.t);
                    lid.localPosition = ls.basePos + new Vector3(0f, 0.42f * k, 0.12f * k);
                    lid.localRotation = ls.baseRot * Quaternion.Euler(-38f * k, 0f, 0f);
                }
                else lid.gameObject.SetActive(!open);
            }
            var glow = t.Find("MatchGlow");
            if (glow != null) glow.gameObject.SetActive(matched);

            // Dish: spawn the matching sushi model (or the tinted fallback) once its identity is visible.
            var anim = t.GetComponent<MgAnimState>();
            int want = open && known ? e.aux % DishColors.Length : -1;
            if (anim == null || anim.key == want) return;
            anim.key = want;
            var old = t.Find("Dish");
            if (old != null) Object.Destroy(old.gameObject);
            if (want < 0) return;
            var dish = MgArt.Spawn($"MgSushi{want}", t, new Vector3(0f, 0.04f, 0f), 1.35f, 180f);
            if (dish == null)
                dish = MgVisuals.Prim(PrimitiveType.Sphere, t, new Vector3(0f, 0.1f, 0f), new Vector3(0.42f, 0.2f, 0.3f), DishColors[want], 0.4f);
            dish.name = "Dish";
        }

        private void UpdateDressing(MgFrame f, float renderTick, float dt)
        {
            switch (_family)
            {
                case MinigameFamily.CastleShove:
                    if (_castleTable != null)
                    {
                        float k = CastleShoveGame.RadiusFrom(f.header) / CastleShoveGame.TableRadius;
                        _castleTable.localScale = new Vector3(_castleTableScale.x * k, _castleTableScale.y, _castleTableScale.z * k);
                    }
                    break;
                case MinigameFamily.SkyDive:
                {
                    float scroll = MgHeader.U16(f.header, 0) / 100f;
                    for (int i = 0; i < _clouds.Count; i++)
                    {
                        var c = _clouds[i];
                        float depth = 1f / (1f + (c.position.z - 2f) * 0.35f);
                        float y = Mathf.Repeat(i * 1.7f + scroll * depth, 16f) - 3f;
                        c.position = new Vector3(c.position.x, y, c.position.z);
                    }
                    break;
                }
                case MinigameFamily.BeachVolley:
                    if (_landingMarker != null && f.entityCount > 0)
                    {
                        Vector3 ball = f.entities[0].pos;
                        Vector3 vel = BeachVolleyGame.ReadVel(f.header);
                        Vector3 at = Vector3.zero;
                        bool show = f.header[0] == BeachVolleyGame.StatePlay && BeachVolleyGame.PredictAtHeight(ball, vel, 0.11f, out at, out _);
                        _landingMarker.SetActive(show);
                        if (show) _landingMarker.transform.position = new Vector3(at.x, 0.02f, at.z);
                    }
                    break;
                case MinigameFamily.RuneFloor:
                    if (_cauldronSmoke != null)
                    {
                        bool calling = f.header[0] == RuneFloorGame.StateCall;
                        Color c = calling ? RuneFloorGame.ColourValues[f.header[1] % RuneFloorGame.Colours] : new Color(0.8f, 0.8f, 0.85f);
                        _cauldronSmoke.GetComponent<Renderer>().sharedMaterial = MgVisuals.Mat(c, 0.1f, 0f, calling ? 2f : 0.4f);
                        float pulse = 1f + Mathf.Sin(Time.time * (f.header[2] == 1 ? 14f : 5f)) * 0.12f;
                        _cauldronSmoke.transform.localScale = new Vector3(0.8f, 0.6f, 0.8f) * pulse;
                    }
                    break;
                case MinigameFamily.ChopTiming:
                    UpdateBoards(f, renderTick);
                    break;
            }
        }

        private void UpdateBoards(MgFrame f, float renderTick)
        {
            var h = f.header;
            bool active = h[0] == ChopTimingGame.StateActive;
            int lines = h[5];
            int start = MgHeader.U16(h, 2);
            float duration = Mathf.Max(1, (int)h[4]);
            float progress = active ? Mathf.Clamp01((renderTick - start) / duration) : 0f;
            bool rotten = h[11] == 1;
            int look = rotten ? 99 : h[14] % 6;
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

        public void Clear()
        {
            foreach (var go in _entities.Values) if (go != null) Object.Destroy(go);
            foreach (var go in _shadows.Values) if (go != null) Object.Destroy(go);
            _entities.Clear();
            _shadows.Clear();
        }
    }
}
