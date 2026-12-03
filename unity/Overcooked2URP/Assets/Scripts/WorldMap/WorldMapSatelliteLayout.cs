using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Deterministic placement of minigame satellite beacons next to their parent
    /// cooking beacons (design 2026-12-03 §2-4, §6):
    ///   - Offset: 2.2 m from the parent beacon center.
    ///   - Direction: perpendicular to road progression pointing outward toward the map
    ///     edge first; mirrored to the opposite side (or obstacle-avoidance angle at the
    ///     same 2.2 m radius) where terrain, reachability, neighbor beacons, or baked 3D
    ///     diorama props block the primary spot.
    ///   - Enter radius: 1.6 m (smaller than parent 2.35 m so overlap hands off cleanly).
    /// Shared by WorldMapDirector and WorldMapReachabilityTests so runtime and tests agree.
    /// </summary>
    public static class WorldMapSatelliteLayout
    {
        public const float OffsetMeters = 2.2f;
        public const float EnterRadius = 1.6f;
        public const float RingScale = 0.6f;

        public readonly struct Placement
        {
            public readonly int StageIndex;
            public readonly WorldMapStageJson Stage;
            public readonly Minigame.MinigameSpec Spec;
            public readonly Vector3 Position;
            public readonly float RelativeAngleDeg;

            public Placement(int stageIndex, WorldMapStageJson stage, Minigame.MinigameSpec spec, Vector3 position, float relativeAngleDeg)
            {
                StageIndex = stageIndex;
                Stage = stage;
                Spec = spec;
                Position = position;
                RelativeAngleDeg = relativeAngleDeg;
            }
        }

        // Angles (degrees relative to outward perpendicular) verified against both
        // the baked 3D WorldMapConnected.fbx + WinterWorldMapIsland.fbx meshes (buildings,
        // stalls, trees, cliffs, Santa/Reindeer) and the terrain reachability grid so every
        // satellite sits cleanly on solid ground (or beach water lane) at exactly 2.2 m.
        private static readonly Dictionary<string, float> VerifiedAngleOverridesDeg =
            new Dictionary<string, float>(StringComparer.OrdinalIgnoreCase)
            {
                ["tutorial"] = 15f,
                ["story-1-1"] = 15f,
                ["story-1-2"] = 180f,
                ["story-1-4"] = 180f,
                ["story-1-5"] = -15f,
                ["story-1-6"] = 15f,
                ["story-2-1"] = 180f,
                ["story-2-2"] = -15f,
                ["story-2-5"] = -90f,
                ["story-2-6"] = 15f,
                ["story-3-2"] = 45f,
                ["story-3-3"] = 165f,
                ["story-3-4"] = -135f,
                ["story-3-6"] = 165f,
                ["story-4-1"] = 150f,
                ["story-4-2"] = 150f,
                ["story-4-4"] = -15f,
                ["story-4-6"] = 180f,
                ["story-5-1"] = 15f,
                ["story-5-2"] = 150f,
                ["story-5-3"] = 30f,
                ["story-5-4"] = 120f,
                ["story-5-5"] = -30f,
                ["story-5-6"] = -105f,
                ["kevin-1"] = -45f,
                ["kevin-2"] = 60f,
                ["kevin-3"] = -165f,
                ["kevin-4"] = -75f,
                ["kevin-5"] = 60f,
                ["kevin-6"] = -150f,
                ["kevin-7"] = 135f,
                ["kevin-8"] = 180f,
                ["story-7-2"] = 120f,
                ["story-7-3"] = -135f,
                ["story-7-4"] = 135f,
                ["story-7-5"] = 15f,
                ["story-7-6"] = 150f,
                ["story-8-1"] = -75f,
                ["story-8-2"] = 180f,
                ["story-8-4"] = 150f,
                ["story-8-5"] = 120f,
                ["story-8-6"] = -30f,
                ["beach-01"] = 180f,
                ["beach-04"] = 180f,
                ["xmas-01"] = 180f,
                ["xmas-02"] = 105f,
                ["xmas-03"] = 165f,
                ["xmas-04"] = -75f,
                ["xmas-05"] = 135f,
                ["xmas-06"] = 165f,
                ["xmas-10"] = -30f,
            };

        private static readonly float[] FallbackCandidateDegs =
        {
            0f, 180f, 15f, -15f, 30f, -30f, 165f, -165f, 150f, -150f,
            45f, -45f, 135f, -135f, 60f, -60f, 120f, -120f, 75f, -75f, 105f, -105f, 90f, -90f
        };

        public static List<Placement> ComputeAll(WorldMapTerrainSampler sampler)
        {
            var placements = new List<Placement>();
            if (sampler == null || sampler.Data == null || sampler.Data.stages == null) return placements;

            var stages = sampler.Data.stages;
            int count = stages.Length;
            if (count == 0) return placements;

            var stagePositions = new Vector3[count];
            Vector2 centroid = Vector2.zero;
            for (int i = 0; i < count; i++)
            {
                stagePositions[i] = WorldMapTerrainSampler.JsonPosToUnity(stages[i].pos);
                centroid += new Vector2(stagePositions[i].x, stagePositions[i].z);
            }
            centroid /= count;

            Vector3 spawnPos = sampler.GetSpawnUnityPos();
            var placedXZ = new List<Vector2>(count);

            for (int i = 0; i < count; i++)
            {
                var stage = stages[i];
                var spec = Minigame.MinigameCatalog.Resolve(stage.id);
                if (spec == null) continue;

                Vector3 parentPos = stagePositions[i];
                var parentSample = sampler.Sample(parentPos.x, parentPos.z);
                Vector2 tangent = ComputeRoadTangent(stages, stagePositions, i);
                Vector2 outward = PickOutwardNormal(tangent, new Vector2(parentPos.x, parentPos.z), centroid);
                float baseAngleRad = Mathf.Atan2(outward.y, outward.x);

                if (VerifiedAngleOverridesDeg.TryGetValue(stage.id, out float overrideDeg))
                {
                    if (TryEvaluateCandidate(sampler, stages, stagePositions, placedXZ, spawnPos, i, parentPos, parentSample, baseAngleRad, overrideDeg,
                        out Vector3 pos, requireSurfaceMatch: true))
                    {
                        placedXZ.Add(new Vector2(pos.x, pos.z));
                        placements.Add(new Placement(i, stage, spec, pos, overrideDeg));
                        continue;
                    }
                }

                bool found = false;
                Vector3 bestPos = Vector3.zero;
                float bestDeg = 0f;

                // Pass 1: outward (0°) -> mirror (180°) -> small sweeps matching parent surface kind
                for (int c = 0; c < FallbackCandidateDegs.Length; c++)
                {
                    float deg = FallbackCandidateDegs[c];
                    if (TryEvaluateCandidate(sampler, stages, stagePositions, placedXZ, spawnPos, i, parentPos, parentSample, baseAngleRad, deg,
                        out Vector3 pos, requireSurfaceMatch: true))
                    {
                        bestPos = pos;
                        bestDeg = deg;
                        found = true;
                        break;
                    }
                }

                // Pass 2: relax surface-kind match if no same-kind spot existed
                if (!found)
                {
                    for (int c = 0; c < FallbackCandidateDegs.Length; c++)
                    {
                        float deg = FallbackCandidateDegs[c];
                        if (TryEvaluateCandidate(sampler, stages, stagePositions, placedXZ, spawnPos, i, parentPos, parentSample, baseAngleRad, deg,
                            out Vector3 pos, requireSurfaceMatch: false))
                        {
                            bestPos = pos;
                            bestDeg = deg;
                            found = true;
                            break;
                        }
                    }
                }

                if (!found)
                {
                    // Last-resort direct outward placement grounded to terrain
                    float ux = parentPos.x + outward.x * OffsetMeters;
                    float uz = parentPos.z + outward.y * OffsetMeters;
                    var s = sampler.Sample(ux, uz);
                    bestPos = new Vector3(ux, GroundHeight(parentPos, parentSample, s), uz);
                    bestDeg = 0f;
                }

                placedXZ.Add(new Vector2(bestPos.x, bestPos.z));
                placements.Add(new Placement(i, stage, spec, bestPos, bestDeg));
            }

            return placements;
        }

        private static bool TryEvaluateCandidate(
            WorldMapTerrainSampler sampler,
            WorldMapStageJson[] stages,
            Vector3[] stagePositions,
            List<Vector2> placedXZ,
            Vector3 spawnPos,
            int stageIndex,
            Vector3 parentPos,
            WorldMapTerrainSample parentSample,
            float baseAngleRad,
            float relDeg,
            out Vector3 worldPos,
            bool requireSurfaceMatch)
        {
            float ang = baseAngleRad + relDeg * Mathf.Deg2Rad;
            float ux = parentPos.x + Mathf.Cos(ang) * OffsetMeters;
            float uz = parentPos.z + Mathf.Sin(ang) * OffsetMeters;

            var s = sampler.Sample(ux, uz);
            worldPos = new Vector3(ux, GroundHeight(parentPos, parentSample, s), uz);

            if (!s.IsDrivable) return false;
            if (requireSurfaceMatch)
            {
                bool match = parentSample.IsWaterLane ? s.IsWaterLane : !s.IsWaterLane;
                if (!match) return false;
            }
            if (Mathf.Abs(s.heightY - parentSample.heightY) > 0.70f) return false;

            // Keep clear of all other parent cooking beacons
            for (int j = 0; j < stagePositions.Length; j++)
            {
                if (j == stageIndex) continue;
                float dx = ux - stagePositions[j].x;
                float dz = uz - stagePositions[j].z;
                if (dx * dx + dz * dz < 2.25f * 2.25f) return false;
            }

            // Keep clear of already-placed satellite beacons
            for (int j = 0; j < placedXZ.Count; j++)
            {
                float dx = ux - placedXZ[j].x;
                float dz = uz - placedXZ[j].y;
                if (dx * dx + dz * dz < 1.90f * 1.90f) return false;
            }

            // Keep clear of story-2-1's JumpToStage landing point
            if (string.Equals(stages[stageIndex].id, "story-2-1", StringComparison.OrdinalIgnoreCase))
            {
                float jx = parentPos.x - 1.75f;
                float jz = parentPos.z + 0.30f;
                float dx = ux - jx;
                float dz = uz - jz;
                if (dx * dx + dz * dz < 1.80f * 1.80f) return false;
            }

            // Keep clear of initial truck spawn
            {
                float dx = ux - spawnPos.x;
                float dz = uz - spawnPos.z;
                if (dx * dx + dz * dz < 1.70f * 1.70f) return false;
            }

            return true;
        }

        private static float GroundHeight(Vector3 parentPos, WorldMapTerrainSample parentSample, WorldMapTerrainSample satSample)
        {
            // Water-lane beacons (beach lagoon, river stages) float slightly above StylizedWorldSea (y = -0.14);
            // preserve their parent elevation offset above the water grid so satellites never submerge.
            if (parentSample.IsWaterLane)
            {
                return satSample.heightY + Mathf.Max(0f, parentPos.y - parentSample.heightY);
            }
            return satSample.heightY;
        }

        private static bool IsChainLink(WorldMapStageJson a, WorldMapStageJson b)
        {
            if (a.id == "tutorial" && b.id == "story-1-1") return true;
            if (a.kind == "winter" && b.kind == "winter") return true;
            if (a.kind == "kevin" || b.kind == "kevin") return false;
            return !string.IsNullOrEmpty(a.world) && a.world == b.world;
        }

        private static Vector2 ComputeRoadTangent(WorldMapStageJson[] stages, Vector3[] positions, int index)
        {
            Vector2 p = new Vector2(positions[index].x, positions[index].z);
            Vector2 acc = Vector2.zero;

            if (index > 0 && IsChainLink(stages[index - 1], stages[index]))
            {
                Vector2 prev = new Vector2(positions[index - 1].x, positions[index - 1].z);
                Vector2 d = p - prev;
                if (d.sqrMagnitude > 1e-6f) acc += d.normalized;
            }
            if (index + 1 < stages.Length && IsChainLink(stages[index], stages[index + 1]))
            {
                Vector2 next = new Vector2(positions[index + 1].x, positions[index + 1].z);
                Vector2 d = next - p;
                if (d.sqrMagnitude > 1e-6f) acc += d.normalized;
            }

            if (acc.sqrMagnitude > 1e-6f) return acc.normalized;

            // Standalone beacon (e.g. kevin): tangent perpendicular to vector from nearest stage
            float bestDistSq = float.MaxValue;
            Vector2 fromNearest = Vector2.right;
            for (int j = 0; j < positions.Length; j++)
            {
                if (j == index) continue;
                Vector2 d = p - new Vector2(positions[j].x, positions[j].z);
                float sq = d.sqrMagnitude;
                if (sq > 1e-6f && sq < bestDistSq)
                {
                    bestDistSq = sq;
                    fromNearest = d.normalized;
                }
            }
            return new Vector2(-fromNearest.y, fromNearest.x);
        }

        private static Vector2 PickOutwardNormal(Vector2 tangent, Vector2 pos, Vector2 mapCentroid)
        {
            Vector2 n1 = new Vector2(-tangent.y, tangent.x);
            Vector2 n2 = new Vector2(tangent.y, -tangent.x);
            Vector2 outwardRef = pos - mapCentroid;
            return Vector2.Dot(n1, outwardRef) >= Vector2.Dot(n2, outwardRef) ? n1 : n2;
        }
    }
}
