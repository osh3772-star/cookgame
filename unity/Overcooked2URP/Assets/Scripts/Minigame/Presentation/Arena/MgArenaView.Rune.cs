using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private GameObject _cauldronSmoke;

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
        }

        private void DressRune(MgFrame f, float dt)
        {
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
