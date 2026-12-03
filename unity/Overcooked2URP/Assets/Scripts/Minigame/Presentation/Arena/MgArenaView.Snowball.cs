using UnityEngine;

namespace Overcooked.Minigame
{
    public sealed partial class MgArenaView
    {
        /// <summary>Visual diameter of a thrown snowball of the given size (1..3).</summary>
        public static float SnowballDiameter(int size) => SnowballGame.BallRadius(size) * 2f;

        private void BuildSnowball(MgArenaLayout L)
        {
            Background = Oc2Palette.Hex("#A9C4DD");
            Floor(Oc2Palette.Hex("#DCE6F0"), 40f, -0.02f);
            // Blue band under the rim so the arena edge reads against the snowfield.
            MgVisuals.Prim(PrimitiveType.Cylinder, _root, new Vector3(0f, -0.016f, 0f), new Vector3(L.radius * 2f + 0.45f, 0.02f, L.radius * 2f + 0.45f), Oc2Palette.Hex("#7FA7D6"), 0.2f, 0f, 0f, "ArenaEdge");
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
        }

        private static void CreateSnowball(Transform t, MgEntityView e)
        {
            float d = SnowballDiameter(e.aux);
            var ball = Child("MgSnowball", t, Vector3.zero, d);
            if (ball == null) ball = MgVisuals.Prim(PrimitiveType.Sphere, t, Vector3.zero, Vector3.one * d, new Color(0.97f, 0.99f, 1f), 0.15f);
            ball.name = "Ball";
            t.GetComponent<MgAnimState>().trail = MgFx.Trail(t, new Color(0.85f, 0.93f, 1f), d * 0.85f, 0.16f);
        }

        private static void UpdateSnowball(Transform t, MgAnimState anim, MgEntityView e, float dt)
        {
            // A ball that won a clash against a smaller one shrinks in flight.
            if (anim == null || anim.key == e.aux) return;
            anim.key = e.aux;
            var ball = t.Find("Ball");
            if (ball != null) ball.localScale = Vector3.one * SnowballDiameter(e.aux);
        }
    }
}
