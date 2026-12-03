using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private GameObject _landingMarker;

        private void BuildVolley(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#4FA8D8");
            Floor(Oc2Palette.Hex("#E8D19A"), 40f, 0f, farZ: 9f);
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
            // Beach meets the sea: wet sand band, foam line, then glossy water out to the fogged horizon.
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.055f, 8.4f), new Vector3(160f, 0.1f, 1.4f), Oc2Palette.Hex("#C9A56C"), 0.75f, 0f, 0f, "WetSand");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.04f, 9.15f), new Vector3(160f, 0.1f, 0.35f), new Color(1f, 1f, 1f, 0.85f), 0.6f, 0f, 0.15f, "Foam");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.12f, 9f + 40f), new Vector3(160f, 0.1f, 80f), Oc2Palette.Hex("#2E8CC8"), 0.92f, 0f, 0.05f, "Sea");
            MgVisuals.Prim(PrimitiveType.Cube, _root, new Vector3(0f, -0.1f, 11f), new Vector3(160f, 0.1f, 3.5f), new Color(0.35f, 0.8f, 0.85f, 0.55f), 0.9f, 0f, 0f, "Shallows");
            Art("MgPalmTree", new Vector3(-7.6f, 0f, -2.6f), 1.0f, 20f);
            Art("MgPalmTree", new Vector3(7.8f, 0f, -2.2f), 0.9f, 160f);
            Art("MgPalmTree", new Vector3(-9.2f, 0f, 3.2f), 1.15f, 250f);
            Art("MgPalmTree", new Vector3(9.4f, 0f, 3.6f), 1.05f, 300f);
            _landingMarker = MgVisuals.Prim(PrimitiveType.Cylinder, _root, Vector3.zero, new Vector3(0.6f, 0.01f, 0.6f), new Color(1f, 1f, 1f, 0.6f), 0.2f, 0f, 0.4f, "Landing");
        }

        private void DressVolley(MgFrame f, float dt)
        {
            if (_landingMarker == null || f.entityCount == 0) return;
            // The trail only draws during a rally: the hop from the landing spot to the
            // server's hands (interpolated, under 3 m) must not leave a streak.
            var be = f.entities[0];
            if (_entities.TryGetValue(be.id | (be.kind << 8), out var ballGo) && ballGo != null)
            {
                var tr = ballGo.GetComponent<MgAnimState>().trail;
                bool rally = f.header[0] == BeachVolleyGame.StatePlay;
                if (tr != null) { if (!rally) tr.Clear(); tr.emitting = rally; }
            }
            Vector3 ball = f.entities[0].pos;
            Vector3 vel = BeachVolleyGame.ReadVel(f.header);
            Vector3 at = Vector3.zero;
            bool show = f.header[0] == BeachVolleyGame.StatePlay && BeachVolleyGame.PredictAtHeight(ball, vel, 0.11f, out at, out _);
            _landingMarker.SetActive(show);
            if (show) _landingMarker.transform.position = new Vector3(at.x, 0.02f, at.z);
        }

        private static void CreateVolley(Transform t, MgEntityView e)
        {
            t.GetComponent<MgAnimState>().trail = MgFx.Trail(t, Color.white, 0.32f, 0.2f);
            if (Child("MgVolleyball", t, Vector3.zero) == null)
            {
                MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * 0.42f, Oc2Palette.Hex("#FFF4D6"), 0.5f);
                MgVisuals.Prim(PrimitiveType.Cylinder, t, Vector3.zero, new Vector3(0.43f, 0.06f, 0.43f), Oc2Palette.Hex("#E84338"), 0.5f).name = "Band";
            }
        }

        private static void UpdateVolley(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            t.Rotate(200f * dt, 90f * dt, 0f);
        }
    }
}
