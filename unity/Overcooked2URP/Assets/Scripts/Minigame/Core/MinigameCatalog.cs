using System;

namespace Overcooked.Minigame
{
    public sealed class MinigameSpec
    {
        public string stageId;
        public MinigameFamily family;
        public int targetScore;
        public MgDifficulty difficulty;
        public MgVariant variant;

        public string TitleKo => MinigameCatalog.TitleKo(family);
    }

    /// <summary>
    /// stageId → minigame (design v3 §3). Pure lookup: it never builds the
    /// kitchen course. Worlds 7/8 inherit 5/6; their entry stays refused by
    /// the world map's under-development gate, exactly like cooking.
    /// </summary>
    public static class MinigameCatalog
    {
        public static MinigameFamily FamilyFor(string stageId)
        {
            if (string.IsNullOrWhiteSpace(stageId)) return MinigameFamily.None;
            string key = Inherit(stageId.Trim().ToLowerInvariant());
            key = Inherit(Oc2CourseData.NormalizeCourseKey(key));

            if (key == "tutorial") return MinigameFamily.CastleShove;
            // The city-market variants have no world-map beacon, so the two
            // market-named beacons also run the crane (user decision 2026-12-02).
            if (key == "kevin-2" || key == "story-1-3") return MinigameFamily.MarketCrane;
            if (key.StartsWith("kevin-", StringComparison.Ordinal)) return MinigameFamily.ChopTiming;
            if (key.StartsWith("beach-", StringComparison.Ordinal)) return MinigameFamily.BeachVolley;
            if (key.StartsWith("xmas-", StringComparison.Ordinal)) return MinigameFamily.Snowball;
            if (key.StartsWith("city-market-", StringComparison.Ordinal)) return MinigameFamily.MarketCrane;

            switch (key)
            {
                case "story-1-1": case "story-1-2": case "story-1-4":
                case "story-4-1": case "story-4-5":
                    return MinigameFamily.SushiMemory;
                case "story-1-5": case "story-1-6": case "story-2-2": case "story-2-3":
                case "story-5-2": case "story-6-1": case "story-6-4":
                    return MinigameFamily.SkyDive;
                case "story-2-1": case "story-3-5": case "story-3-6":
                case "story-4-2": case "story-4-3": case "story-4-4": case "story-5-1":
                    return MinigameFamily.RaftKeepAway;
                case "story-2-4": case "story-2-5": case "story-2-6": case "story-4-6": case "story-5-3":
                    return MinigameFamily.MineCartRace;
                case "story-5-4": case "story-5-5":
                    return MinigameFamily.RuneFloor;
                case "story-5-6": case "story-6-2": case "story-6-3": case "story-6-5":
                    return MinigameFamily.MeteorCatch;
                case "story-3-1": case "story-3-2": case "story-3-3": case "story-3-4": case "story-6-6":
                    return MinigameFamily.CastleShove;
            }
            return MinigameFamily.None;
        }

        private static string Inherit(string key)
        {
            if (key.StartsWith("story-7-", StringComparison.Ordinal)) return "story-5-" + key.Substring(8);
            if (key.StartsWith("story-8-", StringComparison.Ordinal)) return "story-6-" + key.Substring(8);
            return key;
        }

        public static MinigameSpec Resolve(string stageId)
        {
            var family = FamilyFor(stageId);
            if (family == MinigameFamily.None) return null;
            string key = Inherit(Oc2CourseData.NormalizeCourseKey(Inherit((stageId ?? "").Trim().ToLowerInvariant())));
            return new MinigameSpec
            {
                stageId = stageId,
                family = family,
                targetScore = TargetScore(family),
                difficulty = DifficultyFor(stageId),
                variant = key == "story-5-5" ? MgVariant.MirrorInput : MgVariant.None,
            };
        }

        /// <summary>Starting targets (1v1). Tune with the balance runner.</summary>
        public static int TargetScore(MinigameFamily f) => f switch
        {
            MinigameFamily.CastleShove => 50,
            MinigameFamily.SushiMemory => 40,
            MinigameFamily.SkyDive => 150,
            MinigameFamily.RaftKeepAway => 100,
            MinigameFamily.MineCartRace => 140,
            MinigameFamily.RuneFloor => 180,
            MinigameFamily.MeteorCatch => 100,
            MinigameFamily.MarketCrane => 180,
            MinigameFamily.ChopTiming => 120,
            MinigameFamily.BeachVolley => 70,
            MinigameFamily.Snowball => 100,
            _ => 100,
        };

        public static MgDifficulty DifficultyFor(string stageId)
        {
            string key = Oc2CourseData.NormalizeCourseKey(Inherit((stageId ?? "").Trim().ToLowerInvariant()));
            key = Inherit(key);
            if (key == "tutorial" || key.StartsWith("story-1-") || key.StartsWith("story-2-")) return MgDifficulty.Easy;
            if (key.StartsWith("story-3-") || key.StartsWith("story-4-") || key.StartsWith("city-market-")) return MgDifficulty.Normal;
            if (key.StartsWith("beach-")) return BeachIndex(key) <= 4 ? MgDifficulty.Easy : BeachIndex(key) <= 9 ? MgDifficulty.Normal : MgDifficulty.Hard;
            if (key.StartsWith("xmas-"))
            {
                int n = BeachIndex(key);
                return n >= 1 && n <= 5 ? MgDifficulty.Normal : MgDifficulty.Hard;
            }
            return MgDifficulty.Hard;   // story-5/6, kevin
        }

        private static int BeachIndex(string key)
        {
            int dash = key.LastIndexOf('-');
            return dash >= 0 && int.TryParse(key.Substring(dash + 1), out int n) ? n : 0;
        }

        public static string TitleKo(MinigameFamily f) => f switch
        {
            MinigameFamily.CastleShove => Oc2Loc.T("버터 연회장 밀치기"),
            MinigameFamily.SushiMemory => Oc2Loc.T("회전초밥 덮개 기억전"),
            MinigameFamily.SkyDive => Oc2Loc.T("구름 급강하"),
            MinigameFamily.RaftKeepAway => Oc2Loc.T("황금 생선 뺏기"),
            MinigameFamily.MineCartRace => Oc2Loc.T("광차 펌핑 레이스"),
            MinigameFamily.RuneFloor => Oc2Loc.T("룬 바닥 반응전"),
            MinigameFamily.MeteorCatch => Oc2Loc.T("운석 재료 받기"),
            MinigameFamily.MarketCrane => Oc2Loc.T("시장 크레인 집기"),
            MinigameFamily.ChopTiming => Oc2Loc.T("도마 타이밍 썰기"),
            MinigameFamily.BeachVolley => Oc2Loc.T("비치발리 1대1"),
            MinigameFamily.Snowball => Oc2Loc.T("눈덩이 스코어전"),
            _ => Oc2Loc.T("미니게임"),
        };

        public static string RuleLineKo(MinigameFamily f) => f switch
        {
            MinigameFamily.CastleShove => Oc2Loc.T("미끄러운 테이블에서 상대를 밀어 떨어뜨리면 10점 — 테이블은 점점 녹아 좁아집니다"),
            MinigameFamily.SushiMemory => Oc2Loc.T("덮개 속 접시를 기억했다가 주문과 같은 접시를 먼저 열면 10점"),
            MinigameFamily.SkyDive => Oc2Loc.T("떨어지며 재료를 먹으면 5점, 황금 재료 15점 — 새는 피하세요"),
            MinigameFamily.RaftKeepAway => Oc2Loc.T("황금 생선을 들고 버티면 2초마다 5점 — 들이받아 뺏으세요"),
            MinigameFamily.MineCartRace => Oc2Loc.T("A·Y를 번갈아 눌러 펌핑! 한 바퀴 10점, 보석 5점"),
            MinigameFamily.RuneFloor => Oc2Loc.T("솥이 부른 색 타일 위에 서 있으면 5점, 먼저 도착하면 +5"),
            MinigameFamily.MeteorCatch => Oc2Loc.T("그림자 아래에서 운석 재료를 받으면 5점 — 가시 운석은 피하세요"),
            MinigameFamily.MarketCrane => Oc2Loc.T("집게로 상자를 집어 내 바구니에 넣으면 10~30점"),
            MinigameFamily.ChopTiming => Oc2Loc.T("칼선이 지나갈 때 썰기! 전부 완벽이면 10점"),
            MinigameFamily.BeachVolley => Oc2Loc.T("상대 코트에 공을 떨어뜨리면 10점 — 아웃은 상대 점수"),
            MinigameFamily.Snowball => Oc2Loc.T("눈덩이를 맞히면 10점 — 굴릴수록 커집니다"),
            _ => "",
        };

        /// <summary>Action labels for the rules card (A, Y, B).</summary>
        public static (string a, string y, string b) ControlsKo(MinigameFamily f) => f switch
        {
            MinigameFamily.CastleShove => (null, Oc2Loc.T("버티기(홀드)"), Oc2Loc.T("팬 돌진")),
            MinigameFamily.SushiMemory => (Oc2Loc.T("덮개 열기"), null, Oc2Loc.T("대시")),
            MinigameFamily.SkyDive => (null, Oc2Loc.T("파라솔(홀드)"), Oc2Loc.T("옆 대시")),
            MinigameFamily.RaftKeepAway => (Oc2Loc.T("꼬리치기"), null, Oc2Loc.T("노 대시")),
            MinigameFamily.MineCartRace => (Oc2Loc.T("펌핑(Y와 번갈아)"), Oc2Loc.T("펌핑(A와 번갈아)"), Oc2Loc.T("브레이크")),
            MinigameFamily.RuneFloor => (null, null, Oc2Loc.T("밀치기")),
            MinigameFamily.MeteorCatch => (null, null, Oc2Loc.T("몸통 대시")),
            MinigameFamily.MarketCrane => (null, Oc2Loc.T("집게 내리기(홀드)"), Oc2Loc.T("트롤리 돌진")),
            MinigameFamily.ChopTiming => (null, Oc2Loc.T("썰기"), null),
            MinigameFamily.BeachVolley => (Oc2Loc.T("치기(스틱으로 조준)"), null, Oc2Loc.T("점프")),
            MinigameFamily.Snowball => (Oc2Loc.T("던지기"), Oc2Loc.T("눈 굴리기(홀드)"), Oc2Loc.T("대시")),
            _ => (null, null, null),
        };
    }
}
