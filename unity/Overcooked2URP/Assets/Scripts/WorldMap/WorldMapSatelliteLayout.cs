using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Dedicated world-map minigame stage placement — ONE themed minigame stage per
    /// MinigameFamily (11 total), placed naturally inside its matching world-map biome
    /// and visually verified in Blender 3D against terrain, roads, props, and truck
    /// reachability:
    ///   1. CastleShove   (양파 왕국 성)  — grand wooden promenade east of Onion Castle
    ///   2. SushiMemory   (초밥 마을)     — World 1 sushi village lane
    ///   3. MarketCrane   (시장 거리)     — World 1 south market boulevard
    ///   4. SkyDive       (하늘 구름 섬)  — World 2 sky cloud bridge center
    ///   5. MineCartRace  (광산 협곡)     — World 2 minecart tunnel road
    ///   6. ChopTiming    (숲속 강변)     — World 3 forest river island clearing
    ///   7. RaftKeepAway  (늪지 강변)     — World 4 marsh river bridge bend
    ///   8. RuneFloor     (마법학교)      — World 5 arcane academy terrace
    ///   9. MeteorCatch   (우주 천문대)   — World 6 cosmos observatory road
    ///  10. BeachVolley   (비치 라군)     — Beach DLC central turquoise lagoon
    ///  11. Snowball      (윈터 광장)     — Winter Special stone-ringed frozen pond
    ///
    /// Shared by WorldMapDirector and WorldMapReachabilityTests so runtime and tests agree.
    /// </summary>
    public static class WorldMapSatelliteLayout
    {
        public const float EnterRadius = 1.85f;
        public const float RingScale = 0.78f;
        public const float MinParentBeaconSeparation = 2.50f;
        public const int ExpectedThemeCount = 11;

        public readonly struct ThemeSpot
        {
            public readonly Minigame.MinigameFamily Family;
            public readonly string StageId;
            public readonly string UnlockStageId;
            public readonly string ThemeLabelKo;
            public readonly float UnityX;
            public readonly float UnityZ;

            public ThemeSpot(
                Minigame.MinigameFamily family,
                string stageId,
                string unlockStageId,
                string themeLabelKo,
                float unityX,
                float unityZ)
            {
                Family = family;
                StageId = stageId;
                UnlockStageId = unlockStageId;
                ThemeLabelKo = themeLabelKo;
                UnityX = unityX;
                UnityZ = unityZ;
            }
        }

        public readonly struct Placement
        {
            public readonly int StageIndex;
            public readonly int UnlockStageIndex;
            public readonly WorldMapStageJson Stage;
            public readonly Minigame.MinigameSpec Spec;
            public readonly string ThemeLabelKo;
            public readonly Vector3 Position;

            public Placement(
                int stageIndex,
                int unlockStageIndex,
                WorldMapStageJson stage,
                Minigame.MinigameSpec spec,
                string themeLabelKo,
                Vector3 position)
            {
                StageIndex = stageIndex;
                UnlockStageIndex = unlockStageIndex;
                Stage = stage;
                Spec = spec;
                ThemeLabelKo = themeLabelKo;
                Position = position;
            }
        }

        /// <summary>
        /// Canonical 1:1 mapping of all 11 minigame families to their themed world-map
        /// locations (Blender 3D mesh/BVH + terrain-grid flood-fill verified).
        /// </summary>
        public static readonly ThemeSpot[] ThemeSpots =
        {
            new ThemeSpot(Minigame.MinigameFamily.CastleShove,  "tutorial",  "tutorial",  "양파 왕국 성",  -2.50f,   3.00f),
            new ThemeSpot(Minigame.MinigameFamily.SushiMemory,  "story-1-1", "story-1-1", "초밥 마을",      1.50f,  -5.50f),
            new ThemeSpot(Minigame.MinigameFamily.MarketCrane,  "story-1-3", "story-1-3", "시장 거리",     -1.20f, -13.50f),
            new ThemeSpot(Minigame.MinigameFamily.SkyDive,      "story-2-2", "story-2-2", "하늘 구름 섬", -46.50f,   3.50f),
            new ThemeSpot(Minigame.MinigameFamily.MineCartRace, "story-2-5", "story-2-4", "광산 협곡",    -52.20f, -13.90f),
            new ThemeSpot(Minigame.MinigameFamily.ChopTiming,   "kevin-3",   "story-3-1", "숲속 강변",     29.80f,  12.20f),
            new ThemeSpot(Minigame.MinigameFamily.RaftKeepAway, "story-4-4", "story-4-1", "늪지 강변",    -41.50f, -39.50f),
            new ThemeSpot(Minigame.MinigameFamily.RuneFloor,    "story-5-4", "story-5-1", "마법학교",       0.00f,  22.20f),
            new ThemeSpot(Minigame.MinigameFamily.MeteorCatch,  "story-6-3", "story-6-1", "우주 천문대",  -48.50f,  51.50f),
            new ThemeSpot(Minigame.MinigameFamily.BeachVolley,  "beach-01",  "beach-01",  "비치 라군",     24.00f, -31.50f),
            new ThemeSpot(Minigame.MinigameFamily.Snowball,     "xmas-01",   "xmas-01",   "윈터 광장",     33.50f, -11.00f),
        };

        public static List<Placement> ComputeAll(WorldMapTerrainSampler sampler)
        {
            var placements = new List<Placement>(ThemeSpots.Length);
            if (sampler == null || sampler.Data == null || sampler.Data.stages == null) return placements;

            var stages = sampler.Data.stages;
            var stageIndexById = new Dictionary<string, int>(stages.Length, StringComparer.OrdinalIgnoreCase);
            for (int i = 0; i < stages.Length; i++)
            {
                if (!string.IsNullOrEmpty(stages[i].id))
                    stageIndexById[stages[i].id] = i;
            }

            for (int i = 0; i < ThemeSpots.Length; i++)
            {
                var spot = ThemeSpots[i];
                var spec = Minigame.MinigameCatalog.Resolve(spot.StageId);
                if (spec == null) continue;

                int stageIdx = stageIndexById.TryGetValue(spot.StageId, out int si) ? si : -1;
                int unlockIdx = stageIndexById.TryGetValue(spot.UnlockStageId, out int ui) ? ui : stageIdx;
                var stageJson = stageIdx >= 0 ? stages[stageIdx] : new WorldMapStageJson
                {
                    id = spot.StageId,
                    label = spot.ThemeLabelKo,
                    world = spot.ThemeLabelKo,
                    kind = "story"
                };

                float y = GroundHeight(sampler, spot.UnityX, spot.UnityZ, stageJson);
                var pos = new Vector3(spot.UnityX, y, spot.UnityZ);
                placements.Add(new Placement(stageIdx, unlockIdx, stageJson, spec, spot.ThemeLabelKo, pos));
            }

            return placements;
        }

        private static float GroundHeight(WorldMapTerrainSampler sampler, float ux, float uz, WorldMapStageJson refStage)
        {
            var s = sampler.Sample(ux, uz);
            if (s.kind == 3)
            {
                // Beach lagoon water-lane beacons sit cleanly above StylizedWorldSea (y = -0.14)
                // using the same pontoon height offset as beach-01..13 (~0.33 m).
                float waterOffset = 0.46f;
                if (refStage != null && refStage.pos != null && refStage.pos.Length >= 3)
                {
                    var refPos = WorldMapTerrainSampler.JsonPosToUnity(refStage.pos);
                    var refSample = sampler.Sample(refPos.x, refPos.z);
                    if (refSample.kind == 3)
                    {
                        float delta = refPos.y - refSample.heightY;
                        if (delta > 0.05f && delta < 1.0f) waterOffset = delta;
                    }
                }
                return s.heightY + waterOffset;
            }
            return s.heightY;
        }
    }
}
