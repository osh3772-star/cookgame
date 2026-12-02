using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private void BuildMine(MgArenaLayout L)
        {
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
        }

        private static void CreateMine(Transform t, MgEntityView e)
        {
            if (Child("MgGem", t, Vector3.zero, 1.1f, e.id * 29f) == null)
                MgVisuals.Prim(PrimitiveType.Cube, t, Vector3.zero, Vector3.one * 0.32f, Oc2Palette.Hex("#56E0F2"), 0.9f, 0.2f, 1.6f).transform.localRotation = Quaternion.Euler(45f, 0f, 45f);
        }

        private static void UpdateMine(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            t.position += Vector3.up * (0.1f * Mathf.Sin(Time.time * 3f + e.id));
            t.Rotate(0f, 70f * dt, 0f);
        }
    }
}
