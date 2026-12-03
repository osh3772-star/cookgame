using System.Collections.Generic;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// World-map terrain reachability: every stage beacon must sit on
    /// drivable grid cells, and a drivable path must exist from the spawn
    /// point to within beacon-enter radius of every stage. Regression guard
    /// for the stage-7 verdict that all 13 beach beacons were placed on
    /// void/water cells (kind 0): unreachable by driving, and continue /
    /// JumpToStage teleports dropped the truck over open sea. The beach
    /// field is a water-lane lagoon (kind 3, pontoons deploy) connected to
    /// the east-coast shore by a water-lane entry strip.
    /// </summary>
    public sealed class WorldMapReachabilityTests
    {
        [Test]
        public void EveryStageBeaconIsReachableByTruckFromSpawn()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            Assert.That(sampler, Is.Not.Null);
            var data = sampler.Data;
            var grid = data.terrainGrid;
            Assert.That(grid, Is.Not.Null);

            var reachable = FloodFillDrivable(grid, data.spawn);
            Assert.That(reachable.Count, Is.GreaterThan(1000),
                "spawn flood fill should cover the kingdom road network");

            foreach (var stage in data.stages)
            {
                var p = WorldMapTerrainSampler.JsonPosToUnity(stage.pos);
                var at = sampler.Sample(p.x, p.z);
                Assert.That(at.kind, Is.GreaterThan(0),
                    $"{stage.id}: beacon cell itself must be drivable (kind>0), got kind {at.kind}");
                Assert.That(AnyReachableWithin(reachable, grid, p.x, p.z, 2.35f), Is.True,
                    $"{stage.id}: no reachable drivable cell within beacon enter radius");
            }
        }

        [Test]
        public void BeachBeaconsSitOnWaterLaneCells()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            Assert.That(sampler, Is.Not.Null);

            int beachCount = 0;
            foreach (var stage in sampler.Data.stages)
            {
                if (!stage.id.StartsWith("beach-", System.StringComparison.Ordinal))
                {
                    continue;
                }

                beachCount++;
                var p = WorldMapTerrainSampler.JsonPosToUnity(stage.pos);
                var at = sampler.Sample(p.x, p.z);
                Assert.That(at.kind, Is.EqualTo(3),
                    $"{stage.id}: beach beacons live on the water-lane lagoon (kind 3), got kind {at.kind}");
            }

            Assert.That(beachCount, Is.EqualTo(13), "expected the 13 beach stages");
        }

        [Test]
        public void EveryMinigameSatelliteBeaconIsReachableByTruckFromSpawn()
        {
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            Assert.That(sampler, Is.Not.Null);
            var data = sampler.Data;
            var grid = data.terrainGrid;
            Assert.That(grid, Is.Not.Null);

            var reachable = FloodFillDrivable(grid, data.spawn);
            var placements = WorldMapSatelliteLayout.ComputeAll(sampler);

            int expectedCount = 0;
            foreach (var stage in data.stages)
            {
                if (Minigame.MinigameCatalog.Resolve(stage.id) != null) expectedCount++;
            }
            Assert.That(placements.Count, Is.EqualTo(expectedCount),
                "every stage resolved by MinigameCatalog must produce one satellite beacon");

            for (int i = 0; i < placements.Count; i++)
            {
                var sat = placements[i];
                var parentPos = WorldMapTerrainSampler.JsonPosToUnity(sat.Stage.pos);
                float offsetDist = Vector2.Distance(
                    new Vector2(sat.Position.x, sat.Position.z),
                    new Vector2(parentPos.x, parentPos.z));
                Assert.That(offsetDist, Is.EqualTo(WorldMapSatelliteLayout.OffsetMeters).Within(0.05f),
                    $"{sat.Stage.id}: satellite must sit at {WorldMapSatelliteLayout.OffsetMeters:F1}m from parent");

                var at = sampler.Sample(sat.Position.x, sat.Position.z);
                Assert.That(at.kind, Is.GreaterThan(0),
                    $"{sat.Stage.id}: satellite cell itself must be drivable (kind>0), got kind {at.kind}");
                Assert.That(AnyReachableWithin(reachable, grid, sat.Position.x, sat.Position.z, WorldMapSatelliteLayout.EnterRadius), Is.True,
                    $"{sat.Stage.id}: no reachable drivable cell within satellite enter radius ({WorldMapSatelliteLayout.EnterRadius}m)");

                if (sat.Stage.id.StartsWith("beach-", System.StringComparison.Ordinal))
                {
                    Assert.That(at.kind, Is.EqualTo(3),
                        $"{sat.Stage.id}: beach satellite must sit on water-lane lagoon (kind 3), got kind {at.kind}");
                }

                for (int j = 0; j < data.stages.Length; j++)
                {
                    if (j == sat.StageIndex) continue;
                    var other = WorldMapTerrainSampler.JsonPosToUnity(data.stages[j].pos);
                    float dOther = Vector2.Distance(
                        new Vector2(sat.Position.x, sat.Position.z),
                        new Vector2(other.x, other.z));
                    Assert.That(dOther, Is.GreaterThanOrEqualTo(2.20f),
                        $"{sat.Stage.id} satellite too close to parent beacon {data.stages[j].id} ({dOther:F2}m)");
                }
            }
        }

        private static HashSet<int> FloodFillDrivable(WorldMapTerrainGridJson grid, WorldMapSpawnJson spawnJson)
        {
            int nx = grid.nx, ny = grid.ny;
            // Spawn json (x, y, z) maps to Unity (x, y, -z), like stage pos.
            int sx = Mathf.RoundToInt(spawnJson.x - grid.blMinX);
            int sy = Mathf.RoundToInt(-spawnJson.z - grid.blMinY);
            Assert.That(grid.kindCodes[sy * nx + sx], Is.GreaterThan(0), "spawn cell must be drivable");

            var seen = new HashSet<int> { sy * nx + sx };
            var queue = new Queue<int>();
            queue.Enqueue(sy * nx + sx);
            while (queue.Count > 0)
            {
                int cur = queue.Dequeue();
                int cx = cur % nx, cy = cur / nx;
                Try(cx + 1, cy);
                Try(cx - 1, cy);
                Try(cx, cy + 1);
                Try(cx, cy - 1);

                void Try(int x, int y)
                {
                    if (x < 0 || y < 0 || x >= nx || y >= ny)
                    {
                        return;
                    }

                    int idx = y * nx + x;
                    if (grid.kindCodes[idx] > 0 && seen.Add(idx))
                    {
                        queue.Enqueue(idx);
                    }
                }
            }

            return seen;
        }

        private static bool AnyReachableWithin(HashSet<int> reachable, WorldMapTerrainGridJson grid, float ux, float uz, float radius)
        {
            float r2 = radius * radius;
            foreach (int idx in reachable)
            {
                float cx = grid.blMinX + (idx % grid.nx);
                float cz = grid.blMinY + (idx / grid.nx);
                float dx = cx - ux, dz = cz - uz;
                if (dx * dx + dz * dz <= r2)
                {
                    return true;
                }
            }

            return false;
        }
    }
}
