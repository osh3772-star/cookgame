using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private Transform _castleTable;
        private Vector3 _castleTableScale = Vector3.one;

        private void BuildCastle(MgArenaLayout L)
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
        }

        private void DressCastle(MgFrame f, float dt)
        {
            if (_castleTable == null) return;
            // The butter table melts: draw the radius the rules are using.
            float k = CastleShoveGame.RadiusFrom(f.header) / CastleShoveGame.TableRadius;
            _castleTable.localScale = new Vector3(_castleTableScale.x * k, _castleTableScale.y, _castleTableScale.z * k);
        }
    }
}
