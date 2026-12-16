using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using UnityEngine;

namespace Overcooked
{
    [Serializable]
    public sealed class Oc2SavePayload
    {
        public string lastStageId = "tutorial";
        public float musicDb = -4f;
        public float sfxDb = -2f;
        public bool partnerAiEnabled = true;
        public int language = 0; // Oc2Language; 0 = Korean (default), 1 = Japanese. Missing in old saves -> Korean.
        public bool lowSpecMode = false; // Low-spec graphics toggle. Missing in old saves -> false (full quality).
        public bool screenShake = true; // Kitchen screen shake + pad rumble. Missing in old saves -> true (on).
        public int primaryKeyboardScheme = 0; // Oc2KeyboardScheme; 0 = Wasd (default), 1 = Arrows
        public int chef1RosterIndex = 0; // FK 01 안경 셰프
        public int chef2RosterIndex = 1; // FK 02 다람쥐 셰프
        public List<StageRecord> records = new List<StageRecord>();
        public List<string> minigameWins = new List<string>();
        // Save format version (Oc2GameSession.CurrentSaveVersion). Missing in
        // old saves -> 0, which runs the star migration once on load.
        public int saveVersion = 0;
        // Stages that stay open whatever the unlock rules say: every stage the
        // player already had a record on when the star migration ran
        // (records made while everything was unlocked keep their stages open).
        public List<string> legacyOpenStages = new List<string>();
    }

    [Serializable]
    public sealed class StageRecord
    {
        public string stageId;
        public int bestStars;
        public int bestScore;
    }

    /// <summary>
    /// The two local keyboard sets. Exactly one is the primary player's
    /// (see Oc2GameSession.PrimaryKeyboardScheme); the other belongs to a
    /// second local player on the partner chef.
    /// </summary>
    public enum Oc2KeyboardScheme
    {
        Wasd = 0,
        Arrows = 1,
    }

    /// <summary>
    /// Cross-scene game session holding selected stage, canonical 10 FK chef roster picks,
    /// audio volumes, Partner AI toggle, PlayerPrefs persistence, and optional UGS Cloud Save + Remote Config liveops sync.
    /// </summary>
    public static class Oc2GameSession
    {
        private const string LocalSaveKey = "oc2_urp_save_v1";

        private static readonly string[] ChefRosterNamesKoSource =
        {
            "안경 셰프",
            "다람쥐 셰프",
            "초록 셰프",
            "외계인 셰프",
            "판다 셰프",
            "고양이 셰프",
            "할머니 셰프",
            "원숭이 셰프",
            "바다코끼리 셰프",
            "유니콘 셰프",
            "클래식 셰프",
            "트리포 셰프"
        };

        private static string[] _chefRosterNamesCache;
        private static int _chefRosterNamesVersion = -1;

        /// <summary>
        /// Roster display names in the current language. The Korean source
        /// list above stays canonical; this view is rebuilt through Oc2Loc
        /// whenever the language version moves, so a language switch is
        /// never frozen into the first-access language.
        /// </summary>
        public static string[] ChefRosterNamesKo
        {
            get
            {
                if (_chefRosterNamesCache == null || _chefRosterNamesVersion != Oc2Loc.Version)
                {
                    var names = new string[ChefRosterNamesKoSource.Length];
                    for (int i = 0; i < names.Length; i++) names[i] = Oc2Loc.T(ChefRosterNamesKoSource[i]);
                    _chefRosterNamesCache = names;
                    _chefRosterNamesVersion = Oc2Loc.Version;
                }
                return _chefRosterNamesCache;
            }
        }

        /// <summary>
        /// Every roster entry is backed by a dedicated model: indices 0..10 by
        /// a dedicated FK FBX in fkChefRosterFbxs (index 10 "클래식 셰프"
        /// carries the FK rig transplanted onto ChefClassic.fbx, bone names
        /// identical to the other roster chefs, so it is driven by the same
        /// procedural motion path), and index 11 ("트리포 셰프") by the rigged
        /// Tripo prefab with its own animator controller (catalog tripoChefFbx
        /// / tripoChefAnimatorController), wired explicitly in
        /// ChefController.RebuildChefVisual. The generic chefAnimatedFbx
        /// fallback now only covers out-of-roster indices.
        /// </summary>
        public const int DedicatedChefModelCount = 12;

        /// <summary>Roster index of the classic chef (FK roster slot 10).</summary>
        public const int ClassicChefRosterIndex = 10;

        /// <summary>Roster index of the rigged Tripo chef (dedicated slot 11).</summary>
        public const int TripoChefRosterIndex = 11;

        public static bool IsFallbackChefIndex(int rosterIndex)
        {
            return rosterIndex < 0 || rosterIndex >= DedicatedChefModelCount;
        }

        public static string SelectedStageId { get; set; } = "tutorial";
        public static string SelectedStageTitleOverride { get; set; } = null;
        public static bool SkipTitleOnWorldMapLoad { get; set; } = false;

        /// <summary>
        /// ==================== [PLAYTEST 전용] 검증 빌드 전 스테이지 해금 플래그 ====================
        /// true이면 월드맵의 순차 해금을 건너뛰고, 월드맵에 표시되는 전 스테이지
        /// (본편 45개 + Kevin 등 접근 가능한 전부)가 처음부터 열린 상태가 된다.
        /// 출시 빌드에서는 반드시 false로 되돌릴 것 — false면 원래 잠금 동작
        /// (이전 스테이지 클리어 시 다음 스테이지 해제)으로 그대로 복귀한다.
        /// 잠금 판정은 GetStageLock()/IsStageLockedByProgression() 에만 있으니 이 플래그를
        /// 끄는 것만으로 충분하고, 잠금 로직 자체를 삭제하지 말 것.
        /// 2026-12-16: 출시 기본값 false (누적 별 해금, Oc2Progression). 개발 중에 전부 열려면
        /// 에디터 메뉴 Overcooked > 개발 > 전 스테이지 열기, 빌드는 실행 인수 -unlockAllStages.
        /// =======================================================================================
        /// </summary>
        public static bool PlaytestUnlockAllStages = false;

        /// <summary>
        /// Same-PC player count for the next kitchen round (2026-12-16): false
        /// = 1 player, true = 2 players. Chosen explicitly (pause menu, or the
        /// second player's interact key / A button, which asks to join) and
        /// read once when a round loads, so the star thresholds never change
        /// mid-round and one stray key press no longer switches a solo round
        /// to the 2P set. Session only: every launch starts at 1 player.
        /// Online rounds are always 2 players and ignore this.
        /// </summary>
        public static bool LocalTwoPlayer { get; set; }

        /// <summary>
        /// True while this player is in an online development unlock room
        /// (2026-12-16): the host had every stage unlocked
        /// (PlaytestUnlockAllStages), so any stage can be picked online.
        /// Rounds played there save no stars, scores or minigame wins, on
        /// the host or the guest, so normal progression stays intact. Set by
        /// the online room (Netcode assembly), cleared when the room is left.
        /// </summary>
        public static bool OnlineDevUnlockRoom { get; set; }

        /// <summary>True when an online round's result must not be saved (development unlock room).</summary>
        public static bool SkipOnlineRecords(bool online) => online && OnlineDevUnlockRoom;

        /// <summary>Command-line switch that opens every stage in a player build (dev/QA only).</summary>
        public const string UnlockAllStagesArg = "-unlockAllStages";

        [UnityEngine.RuntimeInitializeOnLoadMethod(UnityEngine.RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void ApplyUnlockAllStagesArg()
        {
            try
            {
                foreach (string arg in Environment.GetCommandLineArgs())
                {
                    if (string.Equals(arg, UnlockAllStagesArg, StringComparison.OrdinalIgnoreCase))
                    {
                        PlaytestUnlockAllStages = true;
                        return;
                    }
                }
            }
            catch (Exception)
            {
                // Some platforms do not expose command-line args; keep the default.
            }
        }

        /// <summary>
        /// World-map lock for a stage (Oc2Progression rules: in-world order,
        /// cumulative star gates for World 2..6, Kevin/beach/winter rules).
        /// <paramref name="previousInMapOrder"/> is only used for stage ids the
        /// rules do not know. The playtest flag opens everything.
        /// </summary>
        public static Oc2Progression.StageLock GetStageLock(string stageId, string previousInMapOrder)
        {
            if (PlaytestUnlockAllStages || IsLegacyOpenStage(stageId)) return Oc2Progression.StageLock.Open;
            return Oc2Progression.Evaluate(stageId, previousInMapOrder, HasClearedStage, TotalStars());
        }

        /// <summary>
        /// Legacy sequential rule (kept for callers that only know map order):
        /// stage index 0 is always open; any later stage opens once the previous
        /// stage in map order has been cleared (1+ stars). The world map now uses
        /// GetStageLock. The playtest flag above bypasses both.
        /// </summary>
        public static bool IsStageLockedByProgression(int stageIndex, string previousStageId)
        {
            if (PlaytestUnlockAllStages) return false;
            if (stageIndex <= 0) return false;
            return !HasClearedStage(previousStageId);
        }
        public static bool IsLiveOpsEnabled { get; private set; } = true;
        public static bool IsLoaded { get; private set; } = false;

        private static Oc2SavePayload _data = new Oc2SavePayload();

        public static float MusicDb
        {
            get { EnsureLoaded(); return _data.musicDb; }
            set { EnsureLoaded(); float v = Mathf.Clamp(value, -80f, 0f); if (v == _data.musicDb) return; _data.musicDb = v; SaveLocal(); }
        }

        public static float SfxDb
        {
            get { EnsureLoaded(); return _data.sfxDb; }
            set { EnsureLoaded(); float v = Mathf.Clamp(value, -80f, 0f); if (v == _data.sfxDb) return; _data.sfxDb = v; SaveLocal(); }
        }

        public static bool PartnerAiEnabled
        {
            get { EnsureLoaded(); return _data.partnerAiEnabled; }
            set { EnsureLoaded(); _data.partnerAiEnabled = value; SaveLocal(); }
        }

        /// <summary>UI language (한국어/日本語). Defaults to Korean; old saves without the field load as Korean.</summary>
        public static Oc2Language Language
        {
            get { EnsureLoaded(); return _data.language == (int)Oc2Language.Japanese ? Oc2Language.Japanese : Oc2Language.Korean; }
            set
            {
                EnsureLoaded();
                int v = (int)value;
                if (v == _data.language) return;
                _data.language = v;
                SaveLocal();
                Oc2Loc.NotifyLanguageChanged();
            }
        }

        /// <summary>
        /// Low-spec graphics mode (render scale 0.7, shadows/post off, lower
        /// texture + particle budgets — see Oc2QualityMode). Defaults to off;
        /// old saves without the field load as off. Setting it applies the
        /// quality change immediately; the saved value is re-applied at game
        /// start by Oc2QualityMode's bootstrap.
        /// </summary>
        public static bool LowSpecMode
        {
            get { EnsureLoaded(); return _data.lowSpecMode; }
            set
            {
                EnsureLoaded();
                if (value != _data.lowSpecMode)
                {
                    _data.lowSpecMode = value;
                    SaveLocal();
                }
                Oc2QualityMode.Apply(value);
            }
        }

        /// <summary>
        /// Screen shake and gamepad rumble on kitchen moments (a fire starts,
        /// a dish is served, a wrong dish, an order runs out). Defaults to on;
        /// old saves without the field load as on. Turning it off also stops
        /// any rumble that is running.
        /// </summary>
        public static bool ScreenShakeEnabled
        {
            get { EnsureLoaded(); return _data.screenShake; }
            set
            {
                EnsureLoaded();
                if (value != _data.screenShake)
                {
                    _data.screenShake = value;
                    SaveLocal();
                }
                if (!value) Oc2Haptics.StopAll();
            }
        }

        /// <summary>
        /// The keyboard set the PRIMARY (focused) player drives the active
        /// chef with. The scheme follows the player, not the chef: swapping
        /// focus with Tab/Q never changes which keys the player is using,
        /// and the partner chef can only be woken by the OTHER set (or pad
        /// slot 1), so the primary player's keys never hijack the partner
        /// out of the AI branch (2026-12-01 auto-chop re-diagnosis).
        /// </summary>
        public static Oc2KeyboardScheme PrimaryKeyboardScheme
        {
            get { EnsureLoaded(); return _data.primaryKeyboardScheme == (int)Oc2KeyboardScheme.Arrows ? Oc2KeyboardScheme.Arrows : Oc2KeyboardScheme.Wasd; }
            set { EnsureLoaded(); _data.primaryKeyboardScheme = (int)value; SaveLocal(); }
        }

        public static Oc2KeyboardScheme SecondaryKeyboardScheme =>
            PrimaryKeyboardScheme == Oc2KeyboardScheme.Wasd ? Oc2KeyboardScheme.Arrows : Oc2KeyboardScheme.Wasd;

        public static string KeyboardSchemeGuide(Oc2KeyboardScheme scheme)
        {
            var layout = GameKeys.PlayerLayout(scheme);
            return Oc2Loc.T("{0} 이동 · {1} 집기 · {2} 썰기 · {3} 대시", GameKeys.MovementLabel(layout),
                GameKeys.Label(layout, GameAction.Interact), GameKeys.Label(layout, GameAction.Work), GameKeys.Label(layout, GameAction.Dash));
        }

        public static string LastWorldMapStageId
        {
            get { EnsureLoaded(); return string.IsNullOrEmpty(_data.lastStageId) ? "tutorial" : _data.lastStageId; }
            set { EnsureLoaded(); _data.lastStageId = string.IsNullOrEmpty(value) ? "tutorial" : value; SaveLocal(); }
        }

        public static int GetChefRosterIndex(int playerSlot)
        {
            EnsureLoaded();
            int raw = playerSlot == 0 ? _data.chef1RosterIndex : _data.chef2RosterIndex;
            int n = ChefRosterNamesKo.Length;
            return ((raw % n) + n) % n;
        }

        public static void SetChefRosterIndex(int playerSlot, int index)
        {
            EnsureLoaded();
            int n = ChefRosterNamesKo.Length;
            int norm = ((index % n) + n) % n;
            if (playerSlot == 0) _data.chef1RosterIndex = norm;
            else _data.chef2RosterIndex = norm;
            SaveLocal();
        }

        public static int CycleChefRoster(int playerSlot, int delta = 1)
        {
            int next = GetChefRosterIndex(playerSlot) + delta;
            SetChefRosterIndex(playerSlot, next);
            return GetChefRosterIndex(playerSlot);
        }

        public static string GetChefRosterLabel(int playerSlot)
        {
            return ChefRosterNamesKo[GetChefRosterIndex(playerSlot)];
        }

        public static void EnsureLoaded()
        {
            if (IsLoaded) return;
            IsLoaded = true;
            string json = PlayerPrefs.GetString(LocalSaveKey, string.Empty);
            if (!string.IsNullOrEmpty(json))
            {
                try
                {
                    var parsed = JsonUtility.FromJson<Oc2SavePayload>(json);
                    if (parsed != null) _data = parsed;
                }
                catch
                {
                    _data = new Oc2SavePayload();
                }
            }
            if (_data.records == null) _data.records = new List<StageRecord>();
            if (_data.minigameWins == null) _data.minigameWins = new List<string>();
            if (_data.chef1RosterIndex < 0 || _data.chef1RosterIndex >= ChefRosterNamesKo.Length) _data.chef1RosterIndex = 0;
            if (_data.chef2RosterIndex < 0 || _data.chef2RosterIndex >= ChefRosterNamesKo.Length) _data.chef2RosterIndex = 1;
            if (MigrateSave(_data)) SaveLocal();
        }

        /// <summary>
        /// 1: records judged by the first derived star sets (20f0fb6).
        /// 2: star sets re-derived against the order queue (2026-12-16 second pass).
        /// </summary>
        public const int CurrentSaveVersion = 2;

        /// <summary>
        /// One-time upgrade of an older save (2026-12-16 second pass). The star
        /// sets changed, so each record with a score is judged again by the
        /// current 1-player set and keeps the LOWER of the old and new star
        /// count (a 2P record therefore never gains stars). A stage that was
        /// cleared stays cleared (at least 1 star), so no progress is lost.
        /// Every stage that already had a record goes into legacyOpenStages
        /// and stays open even if the unlock rules would now lock it - saves
        /// made while every stage was unlocked keep their stages.
        /// Records without a score (bestScore 0) are left as they are.
        /// Returns true when the payload changed.
        /// </summary>
        public static bool MigrateSave(Oc2SavePayload data)
        {
            if (data == null || data.saveVersion >= CurrentSaveVersion) return false;
            if (data.records == null) data.records = new List<StageRecord>();
            if (data.legacyOpenStages == null) data.legacyOpenStages = new List<string>();
            foreach (var rec in data.records)
            {
                if (rec == null || string.IsNullOrWhiteSpace(rec.stageId)) continue;
                string key = rec.stageId.Trim().ToLowerInvariant();
                if (!data.legacyOpenStages.Contains(key)) data.legacyOpenStages.Add(key);
                if (rec.bestScore <= 0 || rec.bestStars <= 0) continue;
                try
                {
                    var course = Oc2CourseData.GetCourse(rec.stageId);
                    // Unknown ids fall back to the tutorial kitchen: leave those alone.
                    bool fellBack = course != null && key != "tutorial"
                        && course.courseId == Oc2CourseData.GetReferenceCourse("tutorial").courseId;
                    if (course == null || fellBack) continue;
                    int recomputed = StarsForScore(course, 1, rec.bestScore);
                    rec.bestStars = Mathf.Max(1, Mathf.Min(rec.bestStars, recomputed));
                }
                catch (Exception e)
                {
                    // Keep the old record rather than lose the save.
                    Debug.LogWarning($"[Oc2GameSession] Star migration skipped {rec.stageId}: {e.Message}");
                }
            }
            data.saveVersion = CurrentSaveVersion;
            return true;
        }

        /// <summary>Stars a score earns on a course for a player count (same rule as Oc2RecipeEngine.ComputeStars).</summary>
        public static int StarsForScore(KitchenCourseSpec course, int playerCount, int score)
        {
            var t = course.GetStarThresholds(playerCount);
            if (t.star4 > 0 && score >= t.star4) return 4;
            if (score >= t.star3) return 3;
            if (score >= t.star2) return 2;
            return score >= t.star1 ? 1 : 0;
        }

        /// <summary>True for a stage kept open by the save migration (see MigrateSave).</summary>
        public static bool IsLegacyOpenStage(string stageId)
        {
            EnsureLoaded();
            if (string.IsNullOrWhiteSpace(stageId) || _data.legacyOpenStages == null) return false;
            return _data.legacyOpenStages.Contains(stageId.Trim().ToLowerInvariant());
        }

        public static (int bestStars, int bestScore) GetStageRecord(string stageId)
        {
            EnsureLoaded();
            for (int i = 0; i < _data.records.Count; i++)
            {
                if (string.Equals(_data.records[i].stageId, stageId, StringComparison.OrdinalIgnoreCase))
                {
                    return (_data.records[i].bestStars, _data.records[i].bestScore);
                }
            }
            return (0, 0);
        }

        /// <summary>Cleared = a recorded finish with at least 1 star (same rule as the match "won" flag and the beacon gem).</summary>
        public static bool HasClearedStage(string stageId)
        {
            return GetStageRecord(stageId).bestStars > 0;
        }

        /// <summary>True once any match result has been recorded — the signal for showing "계속하기" on the title screen.</summary>
        public static bool HasAnyStageRecord()
        {
            EnsureLoaded();
            return _data.records != null && _data.records.Count > 0;
        }

        public static void RecordStageResult(string stageId, int stars, int score)
        {
            EnsureLoaded();
            if (string.IsNullOrEmpty(stageId)) stageId = "tutorial";
            _data.lastStageId = stageId;

            StageRecord rec = null;
            for (int i = 0; i < _data.records.Count; i++)
            {
                if (string.Equals(_data.records[i].stageId, stageId, StringComparison.OrdinalIgnoreCase))
                {
                    rec = _data.records[i];
                    break;
                }
            }
            if (rec == null)
            {
                rec = new StageRecord { stageId = stageId };
                _data.records.Add(rec);
            }
            if (stars > rec.bestStars) rec.bestStars = stars;
            if (score > rec.bestScore) rec.bestScore = score;

            SaveLocal();
            _ = SyncCloudSaveAsync();
        }

        public static int TotalStars()
        {
            EnsureLoaded();
            int sum = 0;
            for (int i = 0; i < _data.records.Count; i++) sum += _data.records[i].bestStars;
            return sum;
        }

        /// <summary>True if the player has won this stage's minigame at least once (trophy mark only, never affects stars/progression).</summary>
        public static bool HasWonMinigame(string stageId)
        {
            EnsureLoaded();
            if (string.IsNullOrWhiteSpace(stageId) || _data.minigameWins == null) return false;
            string key = stageId.Trim();
            for (int i = 0; i < _data.minigameWins.Count; i++)
            {
                if (string.Equals(_data.minigameWins[i], key, StringComparison.OrdinalIgnoreCase))
                    return true;
            }
            return false;
        }

        /// <summary>Records a single win mark for a stage's minigame without affecting cooking records, stars, or progression.</summary>
        public static void RecordMinigameWin(string stageId)
        {
            EnsureLoaded();
            if (string.IsNullOrWhiteSpace(stageId)) return;
            if (_data.minigameWins == null) _data.minigameWins = new List<string>();
            string key = stageId.Trim().ToLowerInvariant();
            for (int i = 0; i < _data.minigameWins.Count; i++)
            {
                if (string.Equals(_data.minigameWins[i], key, StringComparison.OrdinalIgnoreCase))
                    return;
            }
            _data.minigameWins.Add(key);
            SaveLocal();
            _ = SyncCloudSaveAsync();
        }

        public static async Task RefreshLiveServicesAsync()
        {
            EnsureLoaded();
            try
            {
                IsLiveOpsEnabled = await LiveOps.IsEnabledAsync();
                if (!IsLiveOpsEnabled) return;

                var cloud = await PlayerSave.LoadAsync<Oc2SavePayload>(null);
                if (cloud != null)
                {
                    // An older cloud copy is judged by the current star sets
                    // first, so the merge below cannot bring old stars back.
                    MigrateSave(cloud);
                    if (cloud.legacyOpenStages != null)
                    {
                        bool added = false;
                        foreach (var id in cloud.legacyOpenStages)
                        {
                            if (string.IsNullOrWhiteSpace(id) || _data.legacyOpenStages.Contains(id)) continue;
                            _data.legacyOpenStages.Add(id);
                            added = true;
                        }
                        if (added) SaveLocal();
                    }
                    if (cloud.records != null)
                    {
                        foreach (var cr in cloud.records)
                        {
                            var local = GetStageRecord(cr.stageId);
                            if (cr.bestStars > local.bestStars || cr.bestScore > local.bestScore)
                            {
                                RecordStageResult(cr.stageId, cr.bestStars, cr.bestScore);
                            }
                        }
                    }
                    if (cloud.minigameWins != null)
                    {
                        foreach (var winStageId in cloud.minigameWins)
                        {
                            if (!string.IsNullOrWhiteSpace(winStageId) && !HasWonMinigame(winStageId))
                                RecordMinigameWin(winStageId);
                        }
                    }
                }
            }
            catch
            {
                // Graceful offline fallback per live-floor standard
            }
        }

        private static async Task SyncCloudSaveAsync()
        {
            try
            {
                IsLiveOpsEnabled = await LiveOps.IsEnabledAsync();
                if (!IsLiveOpsEnabled) return;
                await PlayerSave.SaveAsync(_data);
            }
            catch
            {
                // Offline-safe: local cache already saved
            }
        }

        private static void SaveLocal()
        {
            PlayerPrefs.SetString(LocalSaveKey, JsonUtility.ToJson(_data));
            PlayerPrefs.Save();
        }
    }
}
