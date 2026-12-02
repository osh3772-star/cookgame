using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        private readonly List<Transform> _clouds = new List<Transform>();

        private void BuildSky(MgArenaLayout L)
        {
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
        }

        private void DressSky(MgFrame f, float dt)
        {
            float scroll = MgHeader.U16(f.header, 0) / 100f;
            for (int i = 0; i < _clouds.Count; i++)
            {
                var c = _clouds[i];
                float depth = 1f / (1f + (c.position.z - 2f) * 0.35f);
                float y = Mathf.Repeat(i * 1.7f + scroll * depth, 16f) - 3f;
                c.position = new Vector3(c.position.x, y, c.position.z);
            }
        }

        private static void CreateSky(Transform t, MgEntityView e)
        {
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
        }

        private static void UpdateSky(Transform t, MgAnimState anim, MgEntityView e, Vector3 target, float dt)
        {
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
        }
    }
}
