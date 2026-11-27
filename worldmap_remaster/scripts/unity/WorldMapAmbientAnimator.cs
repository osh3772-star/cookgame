using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Lightweight zero-GC ambient animator for World Map Remaster hero landmarks and living props
    /// (Section 14): spinning windmill sails, river waterwheel, lighthouse beacon, arcane crystal
    /// ring, cosmic observatory orrery, gently bobbing moored boats, buoys, and hot-air balloons.
    /// </summary>
    public sealed class WorldMapAmbientAnimator : MonoBehaviour
    {
        private readonly List<Transform> _windmillBlades = new List<Transform>();
        private readonly List<Transform> _waterwheels = new List<Transform>();
        private readonly List<Transform> _lighthouseBeacons = new List<Transform>();
        private readonly List<Transform> _arcaneRings = new List<Transform>();
        private readonly List<Transform> _orreries = new List<Transform>();
        private readonly List<(Transform t, Vector3 basePos, Quaternion baseRot, float phase)> _bobbers =
            new List<(Transform, Vector3, Quaternion, float)>();
        private readonly List<(Transform t, Vector3 basePos, float phase)> _balloons =
            new List<(Transform, Vector3, float)>();

        public void BindWorldMap(GameObject mapRoot)
        {
            _windmillBlades.Clear();
            _waterwheels.Clear();
            _lighthouseBeacons.Clear();
            _arcaneRings.Clear();
            _orreries.Clear();
            _bobbers.Clear();
            _balloons.Clear();

            if (mapRoot == null) return;

            int idx = 0;
            foreach (var t in mapRoot.GetComponentsInChildren<Transform>(true))
            {
                string n = t.name;
                if (!n.StartsWith("WM_Anim_", System.StringComparison.Ordinal)) continue;
                float phase = idx++ * 1.37f;

                if (n.StartsWith("WM_Anim_WindmillBlades_", System.StringComparison.Ordinal))
                    _windmillBlades.Add(t);
                else if (n.StartsWith("WM_Anim_Waterwheel_", System.StringComparison.Ordinal))
                    _waterwheels.Add(t);
                else if (n.StartsWith("WM_Anim_LighthouseBeacon_", System.StringComparison.Ordinal))
                    _lighthouseBeacons.Add(t);
                else if (n.StartsWith("WM_Anim_ArcaneRing_", System.StringComparison.Ordinal))
                    _arcaneRings.Add(t);
                else if (n.StartsWith("WM_Anim_Orrery_", System.StringComparison.Ordinal))
                    _orreries.Add(t);
                else if (n.StartsWith("WM_Anim_Boat_", System.StringComparison.Ordinal) ||
                         n.StartsWith("WM_Anim_Buoy_", System.StringComparison.Ordinal))
                    _bobbers.Add((t, t.localPosition, t.localRotation, phase));
                else if (n.StartsWith("WM_Anim_Balloon_", System.StringComparison.Ordinal))
                    _balloons.Add((t, t.localPosition, phase));
            }
        }

        private void Update()
        {
            float dt = Time.deltaTime;
            float time = Time.time;

            // Blender local Y (sail hub axis) maps to Unity local Z (or Y depending on bake);
            // rotating around local Y/Z matched to hub orientation:
            for (int i = 0; i < _windmillBlades.Count; i++)
                if (_windmillBlades[i] != null)
                    _windmillBlades[i].Rotate(0f, 0f, 34f * dt, Space.Self);

            for (int i = 0; i < _waterwheels.Count; i++)
                if (_waterwheels[i] != null)
                    _waterwheels[i].Rotate(46f * dt, 0f, 0f, Space.Self);

            for (int i = 0; i < _lighthouseBeacons.Count; i++)
                if (_lighthouseBeacons[i] != null)
                    _lighthouseBeacons[i].Rotate(0f, 52f * dt, 0f, Space.World);

            for (int i = 0; i < _arcaneRings.Count; i++)
                if (_arcaneRings[i] != null)
                    _arcaneRings[i].Rotate(0f, 28f * dt, 0f, Space.World);

            for (int i = 0; i < _orreries.Count; i++)
                if (_orreries[i] != null)
                    _orreries[i].Rotate(0f, -24f * dt, 0f, Space.World);

            for (int i = 0; i < _bobbers.Count; i++)
            {
                var b = _bobbers[i];
                if (b.t == null) continue;
                float s = Mathf.Sin(time * 2.1f + b.phase);
                float c = Mathf.Cos(time * 1.5f + b.phase);
                b.t.localPosition = b.basePos + new Vector3(0f, s * 0.055f, 0f);
                b.t.localRotation = b.baseRot * Quaternion.Euler(c * 3.8f, 0f, s * 4.5f);
            }

            for (int i = 0; i < _balloons.Count; i++)
            {
                var b = _balloons[i];
                if (b.t == null) continue;
                float s = Mathf.Sin(time * 1.25f + b.phase);
                b.t.localPosition = b.basePos + new Vector3(0f, s * 0.22f, 0f);
            }
        }
    }
}
