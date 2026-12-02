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
