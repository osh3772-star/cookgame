using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildRaft(MgArenaLayout L)
        {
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
        }

        private static void CreateRaft(Transform t, MgEntityView e)
        {
            if (Child("MgGoldenFish", t, Vector3.zero) == null)
            {
                MgVisuals.Prim(PrimitiveType.Capsule, t, Vector3.zero, new Vector3(0.28f, 0.42f, 0.28f), MgVisuals.Gold, 0.8f, 0.6f, 1.2f).transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
                MgVisuals.Prim(PrimitiveType.Cube, t, new Vector3(0f, 0f, -0.45f), new Vector3(0.05f, 0.3f, 0.2f), MgVisuals.Gold, 0.8f, 0.6f, 1.2f).name = "Tail";
            }
            MgVisuals.Prim(PrimitiveType.Cylinder, t, new Vector3(0f, -0.3f, 0f), new Vector3(0.9f, 0.004f, 0.9f), new Color(1f, 0.86f, 0.3f, 0.45f), 0.2f, 0f, 1.2f, "FishGlow");
        }

        private static void UpdateRaft(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            if (e.owner >= 0) t.position += Vector3.up * 1.0f;   // held overhead
            else t.position += Vector3.up * (0.12f + Mathf.Sin(Time.time * 3f + e.id) * 0.06f);
            t.Rotate(0f, (e.owner >= 0 ? 40f : 120f) * dt, 0f);
            var fishGlow = t.Find("FishGlow");
            if (fishGlow != null) fishGlow.gameObject.SetActive(e.owner < 0);
        }
    }
}
