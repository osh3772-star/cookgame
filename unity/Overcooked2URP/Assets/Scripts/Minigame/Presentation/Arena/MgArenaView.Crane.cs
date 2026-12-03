using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildCrane(MgArenaLayout L)
        {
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
            var stage = MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, 0.01f, 0f), new Vector3(7.4f, 0.02f, 7.4f), Oc2Palette.Hex("#B5A487"), 0.2f);
            MgEnvironment.Surface(stage, MgGround.Planks, "#9A7A52", "#C9A878", new Vector2(1.5f, 1.5f), 0.3f);
            for (int k = 0; k < 4; k++)   // stacked stock behind the floor
                Art(k % 2 == 0 ? "MgProduceCrate" : "MgCrateHeavy", new Vector3(-3f + k * 2f, 0.3f, MarketCraneGame.HalfZ + 1.4f), 1.1f, k * 23f);
        }

        private static void CreateCrane(Transform t, MgEntityView e)
        {
            string art = e.kind == MarketCraneGame.KindGolden ? "MgCrateGold" : e.kind == MarketCraneGame.KindHeavy ? "MgCrateHeavy" : "MgProduceCrate";
            float size = e.kind == MarketCraneGame.KindGolden ? 1f : 0.95f;
            if (Child(art, t, Vector3.zero, size, (e.id * 47) % 4 * 90f) == null)
            {
                Color cc = e.kind == MarketCraneGame.KindGolden ? MgVisuals.Gold : e.kind == MarketCraneGame.KindHeavy ? Oc2Palette.Hex("#6E7681") : Oc2Palette.Hex("#B07A45");
                float sz = e.kind == MarketCraneGame.KindHeavy ? 0.62f : 0.5f;
                MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, Vector3.one * sz, cc, 0.3f, e.kind == MarketCraneGame.KindHeavy ? 0.6f : 0f, e.kind == MarketCraneGame.KindGolden ? 1f : 0f);
            }
        }

        private static void UpdateCrane(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            if ((e.flags & 1) != 0) t.position += new Vector3(Mathf.Sin(Time.time * 40f) * 0.03f, 0f, 0f);   // slipping
        }
    }
}
