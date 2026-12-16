using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Final QA step 4: shared environment floor-fire field (design: "통로 바닥
    /// 화재를 환경 화재 공통 설계로"). Fixed floor zones ignite on a schedule —
    /// two at a time, with a banner warning ahead of each ignition — and keep
    /// burning until a chef sprays them - with the fire extinguisher at
    /// close range, or with the water gun inside its spray cone where a
    /// course offers one (beach-10). A burning
    /// zone blocks its tile: the owning rig consults IsBlocked for walkability
    /// and hands the field a relocation callback so a chef caught on a tile
    /// when it ignites is pushed to the nearest safe floor instead of being
    /// left standing in the fire. This replaces the per-course approximation
    /// of igniting a stove burner on a timer (5-2's alternating burners).
    /// </summary>
    public sealed class EnvironmentFireField
    {
        private sealed class Zone
        {
            public Vector3 Center;
            public bool Burning;
            public float SprayProgress;
            public float FoamCooldown;
            public GameObject Root;
            public GameObject FireVisual;
        }

        private readonly List<Zone> _zones = new List<Zone>();
        private readonly float _radius;
        private readonly float _firstIgnition;
        private readonly float _interval;
        private readonly string _fireLoopId;
        private readonly Func<Vector3, Vector3> _relocateChef;
        private readonly Action<string> _announce;
        private float _elapsed;
        private int _ignitionIndex;
        private bool _warned;

        public EnvironmentFireField(Transform parent, Vector3[] centers, float radius,
            float firstIgnition, float interval, Func<Vector3, Vector3> relocateChef, Action<string> announce)
        {
            _radius = radius;
            _firstIgnition = firstIgnition;
            _interval = interval;
            _fireLoopId = parent == null ? "environment-fire:orphan" : $"environment-fire:{parent.GetInstanceID()}";
            _relocateChef = relocateChef;
            _announce = announce;
            var shader = Shader.Find("Universal Render Pipeline/Lit");
            foreach (var center in centers)
            {
                var zone = new Zone { Center = center };
                var root = new GameObject("EnvironmentFireZone");
                root.transform.SetParent(parent, false);
                root.transform.position = new Vector3(center.x, 0.02f, center.z);
                var scorch = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
                scorch.name = "ScorchMark";
                UnityEngine.Object.DestroyImmediate(scorch.GetComponent<Collider>());
                scorch.transform.SetParent(root.transform, false);
                scorch.transform.localPosition = Vector3.zero;
                scorch.transform.localScale = new Vector3(radius * 2f, 0.02f, radius * 2f);
                if (shader != null)
                {
                    var material = new Material(shader) { name = "Environment fire scorch" };
                    material.SetColor("_BaseColor", Oc2Palette.Hex("#2B2320"));
                    material.SetFloat("_Smoothness", 0.15f);
                    scorch.GetComponent<Renderer>().sharedMaterial = material;
                }
                root.SetActive(false);
                zone.Root = root;
                _zones.Add(zone);
            }
        }

        public bool AnyBurning => _zones.Exists(zone => zone.Burning);
        public int BurningZoneCount => _zones.FindAll(zone => zone.Burning).Count;

        public Vector3 FirstBurningZoneCenter
        {
            get
            {
                foreach (var zone in _zones)
                    if (zone.Burning) return zone.Center;
                return Vector3.zero;
            }
        }

        private float NextIgnitionTime => _firstIgnition + _ignitionIndex * _interval;

        public void Step(float dt, IList<ChefController> chefs)
        {
            _elapsed += dt;
            if (!_warned && _elapsed >= NextIgnitionTime - 4f)
            {
                _warned = true;
                _announce?.Invoke(Oc2Loc.T("바닥 화재 주의!"));
                Oc2AudioDirector.Instance.PlaySfx("cook_warning_01");
            }
            if (_elapsed >= NextIgnitionTime)
            {
                IgnitePair();
                _ignitionIndex++;
                _warned = false;
            }

            foreach (var zone in _zones)
            {
                if (!zone.Burning) continue;
                foreach (var chef in chefs)
                {
                    if (chef == null) continue;
                    Vector3 position = chef.transform.position;
                    if (!Contains(zone, position)) continue;
                    // Push the chef radially out of the burning tile, then let
                    // the owning rig snap the landing point onto a real surface.
                    Vector3 away = position - zone.Center;
                    away.y = 0f;
                    if (away.sqrMagnitude < 0.0001f) away = Vector3.right;
                    away.Normalize();
                    Vector3 target = zone.Center + away * (_radius + 0.35f);
                    chef.transform.position = _relocateChef != null ? _relocateChef(target) : target;
                }
            }
        }

        private void IgnitePair()
        {
            if (_zones.Count == 0) return;
            int first = _ignitionIndex % _zones.Count;
            int second = (_ignitionIndex + 1) % _zones.Count;
            bool ignited = Ignite(_zones[first]);
            if (second != first) ignited |= Ignite(_zones[second]);
            if (!ignited) return;

            var audio = Oc2AudioDirector.Instance;
            audio.PlaySfx("fire_ignite_01");
            var match = KitchenMatchDirector.Instance;
            if (match != null) match.PlayFireFeel();
            audio.PlayLoop(_fireLoopId, "fire_loop_01", 0.6f);
        }

        private bool Ignite(Zone zone)
        {
            if (zone.Burning) return false;
            zone.Burning = true;
            zone.SprayProgress = 0f;
            zone.Root.SetActive(true);
            zone.FireVisual = Oc2VfxDirector.Instance != null
                ? Oc2VfxDirector.Instance.AttachFireEffect(zone.Root.transform, new Vector3(0f, 0.05f, 0f), _radius)
                : null;
            return true;
        }

        public bool IsBlocked(Vector3 position)
        {
            foreach (var zone in _zones)
                if (zone.Burning && Contains(zone, position)) return true;
            return false;
        }

        private bool Contains(Zone zone, Vector3 position)
        {
            float dx = position.x - zone.Center.x;
            float dz = position.z - zone.Center.z;
            return dx * dx + dz * dz <= _radius * _radius;
        }

        /// <summary>Spray the nearest burning zone to the point; true while any spray lands.</summary>
        public bool TryExtinguishNear(Vector3 point, float dt)
        {
            Zone best = null;
            float bestDistance = 1.05f;
            foreach (var zone in _zones)
            {
                if (!zone.Burning) continue;
                float distance = Vector2.Distance(
                    new Vector2(zone.Center.x, zone.Center.z), new Vector2(point.x, point.z));
                if (distance <= bestDistance)
                {
                    bestDistance = distance;
                    best = zone;
                }
            }
            if (best == null) return false;

            SprayZone(best, dt);
            return true;
        }

        /// <summary>
        /// Spray the nearest burning zone inside a facing cone (the water
        /// gun's reach on beach-10: same range and cone test as its dish
        /// search, so a spray that would wash a plate also douses a fire
        /// it covers); true while any spray lands.
        /// </summary>
        public bool TryExtinguishInCone(Vector3 origin, Vector3 facing, float range, float minDot, float dt)
        {
            Zone best = null;
            float bestDistance = range;
            foreach (var zone in _zones)
            {
                if (!zone.Burning) continue;
                Vector3 to = zone.Center - origin;
                to.y = 0f;
                float distance = to.magnitude;
                if (distance > range || distance < 0.01f) continue;
                if (Vector3.Dot(facing, to / distance) < minDot) continue;
                if (distance < bestDistance)
                {
                    bestDistance = distance;
                    best = zone;
                }
            }
            if (best == null) return false;

            SprayZone(best, dt);
            return true;
        }

        private void SprayZone(Zone zone, float dt)
        {
            zone.FoamCooldown -= dt;
            if (zone.FoamCooldown <= 0f)
            {
                zone.FoamCooldown = 1f / 60f;
                if (Oc2VfxDirector.Instance != null)
                    Oc2VfxDirector.Instance.SpawnBurst(Oc2VfxKind.ExtinguishFoam,
                        new Vector3(zone.Center.x, 0.35f, zone.Center.z));
            }
            zone.SprayProgress += dt / 1.0f;
            if (zone.SprayProgress >= 1f)
            {
                zone.Burning = false;
                zone.SprayProgress = 0f;
                if (zone.FireVisual != null)
                {
                    UnityEngine.Object.Destroy(zone.FireVisual);
                    zone.FireVisual = null;
                }
                zone.Root.SetActive(false);
                var audio = Oc2AudioDirector.Instance;
                audio.PlaySfx("fire_extinguished_01");
                if (!AnyBurning) audio.StopLoop(_fireLoopId);
            }
        }
    }
}
