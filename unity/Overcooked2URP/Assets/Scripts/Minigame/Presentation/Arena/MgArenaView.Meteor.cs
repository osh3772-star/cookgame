using UnityEngine;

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
            for (int k = 0; k < 6; k++)   // spent meteors around the deck
            {
                float a = (k + 0.3f) * Mathf.PI / 3f;
                Art(k % 3 == 0 ? "MgMeteorGold" : "MgMeteor", new Vector3(Mathf.Cos(a) * (L.halfSize.x + 1.6f), 0.15f, Mathf.Sin(a) * (L.halfSize.y + 1.6f)), Jitter(k, 1.2f, 2.2f), k * 53f);
            }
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
    }
}
