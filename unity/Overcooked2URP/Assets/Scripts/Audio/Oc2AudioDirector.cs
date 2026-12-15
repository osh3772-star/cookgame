using System;
using System.Collections;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Audio controller for the clips under Resources/Audio/.
    /// Provides MusicVol and SFXVol gain controls in dB plus -6 dB pause ducking.
    /// </summary>
    public sealed class Oc2AudioDirector : MonoBehaviour
    {
        private static Oc2AudioDirector _instance;
        public static Oc2AudioDirector Instance
        {
            get
            {
                if (_instance == null)
                {
                    _instance = FindAnyObjectByType<Oc2AudioDirector>();
                    if (_instance == null)
                    {
                        var go = new GameObject("Oc2AudioDirector");
                        _instance = go.AddComponent<Oc2AudioDirector>();
                    }
                }
                return _instance;
            }
        }

        private readonly Dictionary<string, AudioClip> _clips = new Dictionary<string, AudioClip>(StringComparer.OrdinalIgnoreCase);
        private readonly HashSet<string> _loadedStageKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, List<string>> _clipFamilies = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, AudioSource> _loopSources = new Dictionary<string, AudioSource>(StringComparer.Ordinal);
        private readonly Dictionary<string, float> _loopVolumeScales = new Dictionary<string, float>(StringComparer.Ordinal);
        private AudioSource _bgmSource;
        private AudioSource _bgmFadeSource;
        private Coroutine _bgmFadeRoutine;
        private bool _bgmFading;
        private bool _releaseStageBgmOnFadeEnd;
        private float _bgmFadeT;
        private float _bgmFadeDuration = BgmFadeSeconds;
        private readonly List<AudioSource> _sfxPool = new List<AudioSource>();
        private int _poolCursor;
        private string _currentBgmKey;
        private bool _isDucked;
        private bool _hurryUpMode;
        private string _courseBaseBgmKey;
        private string _courseUrgentBgmKey;

        public const string MenuBgmKey = "bgm_menu_01";
        public const string WorldMapBgmKey = "bgm_worldmap_01";
        public const string KitchenBaseBgmKey = "bgm_kitchen_base_01";
        public const string KitchenHurryBgmKey = "bgm_kitchen_hurry_01";
        private const string StageBgmPrefix = "bgm_stage_";
        private const string StageBgmResourcePrefix = "Audio/MusicThemes/Stages/";

        /// <summary>
        /// Top-level theme BGM clips under Resources/Audio/MusicThemes (excluding the
        /// Stages/ subfolder, which is loaded strictly on demand per stage).
        /// </summary>
        public static readonly string[] PreloadedMusicThemeClipNames =
        {
            "bgm_beach_01",
            "bgm_beach_urgent_01",
            "bgm_camp_01",
            "bgm_camp_urgent_01",
            "bgm_carnival_01",
            "bgm_carnival_urgent_01",
            "bgm_horde_01",
            "bgm_horde_urgent_01",
            "bgm_magic_01",
            "bgm_magic_urgent_01",
            "bgm_water_01",
            "bgm_water_urgent_01",
            "bgm_winter_01",
            "bgm_winter_urgent_01",
            "bgm_xmas_finale",
            "bgm_xmas_market",
            "bgm_xmas_wonderland"
        };

        private static readonly HashSet<string> KnownStageBgmKeys = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
        {
            "bgm_stage_tutorial",
            "bgm_stage_story-1-1", "bgm_stage_story-1-2", "bgm_stage_story-1-3", "bgm_stage_story-1-4", "bgm_stage_story-1-5", "bgm_stage_story-1-6",
            "bgm_stage_story-2-1", "bgm_stage_story-2-2", "bgm_stage_story-2-3", "bgm_stage_story-2-4", "bgm_stage_story-2-5", "bgm_stage_story-2-6",
            "bgm_stage_story-3-1", "bgm_stage_story-3-2", "bgm_stage_story-3-3", "bgm_stage_story-3-4", "bgm_stage_story-3-5", "bgm_stage_story-3-6",
            "bgm_stage_story-4-1", "bgm_stage_story-4-2", "bgm_stage_story-4-3", "bgm_stage_story-4-4", "bgm_stage_story-4-5", "bgm_stage_story-4-6",
            "bgm_stage_story-5-1", "bgm_stage_story-5-2", "bgm_stage_story-5-3", "bgm_stage_story-5-4", "bgm_stage_story-5-5", "bgm_stage_story-5-6",
            "bgm_stage_story-6-1", "bgm_stage_story-6-2", "bgm_stage_story-6-3", "bgm_stage_story-6-4", "bgm_stage_story-6-5", "bgm_stage_story-6-6",
            "bgm_stage_story-7-1", "bgm_stage_story-7-2", "bgm_stage_story-7-3", "bgm_stage_story-7-4", "bgm_stage_story-7-5", "bgm_stage_story-7-6",
            "bgm_stage_story-8-1", "bgm_stage_story-8-2", "bgm_stage_story-8-3", "bgm_stage_story-8-4", "bgm_stage_story-8-5", "bgm_stage_story-8-6",
            "bgm_stage_kevin-1", "bgm_stage_kevin-2", "bgm_stage_kevin-3", "bgm_stage_kevin-4", "bgm_stage_kevin-5", "bgm_stage_kevin-6", "bgm_stage_kevin-7", "bgm_stage_kevin-8",
            "bgm_stage_beach-01", "bgm_stage_beach-02", "bgm_stage_beach-03", "bgm_stage_beach-04", "bgm_stage_beach-05", "bgm_stage_beach-06", "bgm_stage_beach-07",
            "bgm_stage_beach-08", "bgm_stage_beach-09", "bgm_stage_beach-10", "bgm_stage_beach-11", "bgm_stage_beach-12", "bgm_stage_beach-13",
            "bgm_stage_xmas-01", "bgm_stage_xmas-02", "bgm_stage_xmas-03", "bgm_stage_xmas-04", "bgm_stage_xmas-05", "bgm_stage_xmas-06", "bgm_stage_xmas-08", "bgm_stage_xmas-10"
        };
        private const float BgmFadeSeconds = 0.75f;
        // Loop-point crossfade for the per-stage tracks (2026-11-29,
        // measured): the 32.768 s stage WAVs wrap with a sample step of
        // ~0.15, about 13x the tracks' own 95th-percentile step - an
        // audible click on all 60 non-regenerated tracks. Simulating the
        // restart-crossfade on the WAVs showed the step saturates from a
        // 0.25 s fade on (longer fades only lengthen the head+tail
        // doubling), so the loop fade uses the established 0.75 s inside
        // that saturated band.
        private const float BgmLoopFadeSeconds = 0.75f;

        public float MusicVol { get; private set; } = -4f;
        public float SfxVol { get; private set; } = -2f;

        private void Awake()
        {
            if (_instance != null && _instance != this)
            {
                Destroy(gameObject);
                return;
            }
            _instance = this;
            DontDestroyOnLoad(gameObject);

            MusicVol = Oc2GameSession.MusicDb;
            SfxVol = Oc2GameSession.SfxDb;

            PreloadAllClips();
            BuildSources();
            ApplyVolumes();
        }

        private void PreloadAllClips()
        {
            string[] folders = { "Audio/Alerts", "Audio/Music", "Audio/UI", "Audio/Kitchen", "Audio/Foley" };
            foreach (var f in folders)
            {
                foreach (var clip in Resources.LoadAll<AudioClip>(f))
                {
                    RegisterPreloadedClip(clip);
                }
            }

            // Exclude Audio/MusicThemes/Stages (~500 MB of DecompressOnLoad PCM):
            // Resources.LoadAll("Audio/MusicThemes") recurses into subfolders, so
            // load only the top-level theme tracks individually.
            foreach (var name in PreloadedMusicThemeClipNames)
            {
                RegisterPreloadedClip(Resources.Load<AudioClip>("Audio/MusicThemes/" + name));
            }
        }

        private void RegisterPreloadedClip(AudioClip clip)
        {
            if (clip == null) return;
            _clips[clip.name] = clip;
            string family = FamilyKeyOf(clip.name);
            if (!_clipFamilies.TryGetValue(family, out var members))
            {
                members = new List<string>();
                _clipFamilies[family] = members;
            }
            if (!members.Contains(clip.name)) members.Add(clip.name);
        }

        private void BuildSources()
        {
            _bgmSource = gameObject.AddComponent<AudioSource>();
            _bgmSource.loop = true;
            _bgmSource.playOnAwake = false;
            _bgmSource.spatialBlend = 0f;

            _bgmFadeSource = gameObject.AddComponent<AudioSource>();
            _bgmFadeSource.loop = true;
            _bgmFadeSource.playOnAwake = false;
            _bgmFadeSource.spatialBlend = 0f;

            for (int i = 0; i < 10; i++)
            {
                var src = gameObject.AddComponent<AudioSource>();
                src.playOnAwake = false;
                src.loop = false;
                src.spatialBlend = 0f;
                _sfxPool.Add(src);
            }
        }

        public void SetVolumesDb(float musicDb, float sfxDb)
        {
            MusicVol = Mathf.Clamp(musicDb, -80f, 0f);
            SfxVol = Mathf.Clamp(sfxDb, -80f, 0f);
            Oc2GameSession.MusicDb = MusicVol;
            Oc2GameSession.SfxDb = SfxVol;
            ApplyVolumes();
        }

        public void SetPauseDucking(bool paused)
        {
            _isDucked = paused;
            ApplyVolumes();
        }

        public float EffectiveMusicLinear()
        {
            if (MusicVol <= -79f) return 0f;
            float db = MusicVol + (_isDucked ? -6f : 0f);
            return Mathf.Pow(10f, db / 20f) * 0.42f;
        }

        public float EffectiveSfxLinear()
        {
            if (SfxVol <= -79f) return 0f;
            return Mathf.Pow(10f, SfxVol / 20f) * 0.78f;
        }

        private void ApplyVolumes()
        {
            if (_bgmSource != null)
            {
                float target = EffectiveMusicLinear();
                if (_bgmFading)
                {
                    // Mid-crossfade the pair shares the target gain: the current
                    // source fades out while the fade source fades in.
                    _bgmSource.volume = target * (1f - _bgmFadeT);
                    if (_bgmFadeSource != null) _bgmFadeSource.volume = target * _bgmFadeT;
                }
                else
                {
                    _bgmSource.volume = target;
                }
            }
            foreach (var kv in _loopSources)
            {
                if (kv.Value == null) continue;
                float scale = _loopVolumeScales.TryGetValue(kv.Key, out var s) ? s : 1f;
                kv.Value.volume = EffectiveSfxLinear() * Mathf.Clamp01(scale) * (_isDucked ? 0.5f : 1f);
            }
        }

        /// <summary>Family key of a clip name: the name with a trailing "_NN" number suffix stripped ("chop_crisp_02" -> "chop_crisp").</summary>
        public static string FamilyKeyOf(string clipName)
        {
            if (string.IsNullOrEmpty(clipName)) return clipName;
            int us = clipName.LastIndexOf('_');
            if (us > 0 && us < clipName.Length - 1)
            {
                string suffix = clipName.Substring(us + 1);
                bool allDigits = suffix.Length > 0;
                foreach (char c in suffix)
                {
                    if (!char.IsDigit(c)) { allDigits = false; break; }
                }
                if (allDigits) return clipName.Substring(0, us);
            }
            return clipName;
        }

        /// <summary>
        /// Theme -> BGM clip keys, following the audio production design doc
        /// section 11.4 (MUS04 magic/Kevin, MUS05 water, MUS06 beach, MUS07
        /// camp, MUS09 carnival). Themes without a dedicated track fall back
        /// to the MUS03 kitchen pair. The MUS08 horde and MUS10 winter tracks
        /// have no matching KitchenTheme in the game, so they stay unmapped
        /// until such a theme exists.
        /// </summary>
        public static void BgmKeysForTheme(KitchenTheme theme, out string baseKey, out string urgentKey)
        {
            switch (theme)
            {
                case KitchenTheme.Beach: // MUS06 beach
                    baseKey = "bgm_beach_01";
                    urgentKey = "bgm_beach_urgent_01";
                    break;
                case KitchenTheme.WinterMarket: // Winter Christmas Market (§2-5)
                    baseKey = "bgm_xmas_market";
                    urgentKey = "bgm_winter_urgent_01";
                    break;
                case KitchenTheme.WinterWonderland: // Winter Wonderland (§2-5)
                    baseKey = "bgm_xmas_wonderland";
                    urgentKey = "bgm_winter_urgent_01";
                    break;
                case KitchenTheme.Kevin: // MUS04 magic / Kevin line
                    baseKey = "bgm_magic_01";
                    urgentKey = "bgm_magic_urgent_01";
                    break;
                case KitchenTheme.World3Water: // MUS05 water / kitchens on water
                case KitchenTheme.WatersidePier:
                case KitchenTheme.RiverRafts:
                case KitchenTheme.SwampRiver:
                case KitchenTheme.SwampRafts:
                    baseKey = "bgm_water_01";
                    urgentKey = "bgm_water_urgent_01";
                    break;
                case KitchenTheme.SwampCamp: // MUS07 camp
                    baseKey = "bgm_camp_01";
                    urgentKey = "bgm_camp_urgent_01";
                    break;
                case KitchenTheme.CityMarket: // MUS09 carnival (market festival set)
                case KitchenTheme.NightSushiMarket:
                case KitchenTheme.CityRoadSushi:
                    baseKey = "bgm_carnival_01";
                    urgentKey = "bgm_carnival_urgent_01";
                    break;
                default: // MUS03 kitchen fallback
                    baseKey = KitchenBaseBgmKey;
                    urgentKey = KitchenHurryBgmKey;
                    break;
            }
        }

        public static void BgmKeysForCourse(KitchenCourseSpec course, out string baseKey, out string urgentKey)
        {
            if (course == null)
            {
                BgmKeysForTheme(KitchenTheme.Castle, out baseKey, out urgentKey);
                return;
            }
            if (string.Equals(Oc2CourseData.NormalizeCourseKey(course.courseId), "xmas-10", StringComparison.Ordinal))
            {
                baseKey = "bgm_xmas_finale";
                urgentKey = "bgm_winter_urgent_01";
                return;
            }
            // Both sets of World 5 kitchens share one gameplay theme even
            // though the pond and magic kitchens have different settings.
            KitchenTheme musicTheme = course.courseId switch
            {
                World5DeckCourses.PondCourseId or Reviewed.World5DeckCourses.PondCourseId => KitchenTheme.World3Water,
                World5SchoolCourses.SchoolId or World5SchoolCourses.MirrorsId or World5PhaseRig.CourseId
                    or Reviewed.World5SchoolCourses.SchoolId or Reviewed.World5SchoolCourses.MirrorsId
                    or Reviewed.World5PhaseRig.CourseId => KitchenTheme.Kevin,
                _ => course.theme
            };
            BgmKeysForTheme(musicTheme, out baseKey, out urgentKey);
        }

        /// <summary>
        /// Per-stage BGM (2026-11-28): every world-map stage has its own
        /// dedicated track, imported as "bgm_stage_<stageKey>" under
        /// Audio/MusicThemes/Stages. The stage key is the canonical
        /// Oc2CourseData key for the course, so any alias course id
        /// resolves to the same track. Returns null when the course has
        /// no resolvable key.
        /// </summary>
        public static string StageBgmKeyForCourse(KitchenCourseSpec course)
        {
            if (course == null || string.IsNullOrEmpty(course.courseId)) return null;
            string stageKey = Oc2CourseData.NormalizeCourseKey(course.courseId);
            if (string.IsNullOrEmpty(stageKey)) return null;
            return "bgm_stage_" + stageKey;
        }

        public static bool IsStageBgmKey(string clipKey)
            => !string.IsNullOrEmpty(clipKey) && clipKey.StartsWith(StageBgmPrefix, StringComparison.OrdinalIgnoreCase);

        private AudioClip TryLoadStageClip(string stageBgmKey)
        {
            if (string.IsNullOrEmpty(stageBgmKey)) return null;
            if (_clips.TryGetValue(stageBgmKey, out var existing) && existing != null)
                return existing;

            var clip = Resources.Load<AudioClip>(StageBgmResourcePrefix + stageBgmKey);
            if (clip == null) return null;

            _clips[clip.name] = clip;
            _clips[stageBgmKey] = clip;
            _loadedStageKeys.Add(clip.name);
            return clip;
        }

        public void PlayCourseBgm(KitchenCourseSpec course)
        {
            _releaseStageBgmOnFadeEnd = false;
            BgmKeysForCourse(course, out string baseKey, out string urgentKey);
            // The per-stage track wins over the theme pair when imported, loaded strictly on demand.
            // The theme pair stays as fallback (and still drives the hurry-up switch at match end).
            string stageBgmKey = StageBgmKeyForCourse(course);
            if (stageBgmKey != null && TryLoadStageClip(stageBgmKey) != null)
                baseKey = stageBgmKey;
            if (!HasClip(baseKey)) baseKey = KitchenBaseBgmKey;
            if (!HasClip(urgentKey)) urgentKey = KitchenHurryBgmKey;
            _courseBaseBgmKey = baseKey;
            _courseUrgentBgmKey = urgentKey;
            ResetKitchenHurry();
            StopAllLoops();
            PlayBgm(baseKey);
            UnloadInactiveStageClips();
        }

        public void PlayFrontendBgm(string clipKey)
        {
            _courseBaseBgmKey = null;
            _courseUrgentBgmKey = null;
            ResetKitchenHurry();
            StopAllLoops();
            SetPauseDucking(false);
            PlayBgm(clipKey);
            ReleaseStageBgm();
        }

        public void PlayBgm(string clipKey)
        {
            var requestedSource = _bgmFading ? _bgmFadeSource : _bgmSource;
            if (string.Equals(_currentBgmKey, clipKey, StringComparison.OrdinalIgnoreCase) && requestedSource.isPlaying)
                return;

            if (!_clips.TryGetValue(clipKey, out var clip) || clip == null)
            {
                if (IsStageBgmKey(clipKey))
                    clip = TryLoadStageClip(clipKey);
                if (clip == null)
                    return;
            }

            _currentBgmKey = clipKey;
            FinishBgmFade();

            if (!_bgmSource.isPlaying)
            {
                _bgmSource.clip = clip;
                _bgmSource.volume = EffectiveMusicLinear();
                _bgmSource.Play();
                UnloadInactiveStageClips();
                return;
            }

            // Crossfade into the new clip on the idle second source; the
            // coroutine swaps the pair once the fade completes.
            _bgmFadeSource.clip = clip;
            _bgmFadeSource.volume = 0f;
            _bgmFadeSource.Play();
            _bgmFading = true;
            _bgmFadeT = 0f;
            _bgmFadeDuration = BgmFadeSeconds;
            _bgmFadeRoutine = StartCoroutine(CrossfadeBgm());
        }

        /// <summary>
        /// Releases any on-demand per-stage BGM clip from _clips and native PCM memory.
        /// If a crossfade out of the stage track into a frontend/non-stage track is currently
        /// running, defers Resources.UnloadAsset until CompleteBgmFade finishes so the 0.75 s
        /// crossfade stays audible without clicks.
        /// </summary>
        public void ReleaseStageBgm()
        {
            _courseBaseBgmKey = null;
            _courseUrgentBgmKey = null;
            _hurryUpMode = false;

            bool fadingToNonStage = _bgmFading
                && _bgmFadeSource != null && _bgmFadeSource.isPlaying
                && (_bgmFadeSource.clip == null || !IsStageBgmKey(_bgmFadeSource.clip.name));

            if (fadingToNonStage && _bgmSource != null && _bgmSource.isPlaying
                && _bgmSource.clip != null && IsStageBgmKey(_bgmSource.clip.name))
            {
                _releaseStageBgmOnFadeEnd = true;
                UnloadInactiveStageClips();
                return;
            }

            _releaseStageBgmOnFadeEnd = false;
            if (_bgmFading && _bgmFadeSource != null && _bgmFadeSource.clip != null && IsStageBgmKey(_bgmFadeSource.clip.name))
            {
                FinishBgmFade();
            }
            if (_bgmSource != null && _bgmSource.clip != null && IsStageBgmKey(_bgmSource.clip.name))
            {
                _bgmSource.Stop();
                _bgmSource.clip = null;
                if (IsStageBgmKey(_currentBgmKey)) _currentBgmKey = null;
            }
            if (_bgmFadeSource != null && _bgmFadeSource.clip != null && IsStageBgmKey(_bgmFadeSource.clip.name))
            {
                _bgmFadeSource.Stop();
                _bgmFadeSource.clip = null;
            }
            UnloadInactiveStageClips();
        }

        /// <summary>
        /// Finalizes any pending post-crossfade stage BGM release (called on WorldMap scene
        /// activation after the 0.75 s loading screen fade has elapsed).
        /// </summary>
        public void FlushPendingStageBgmRelease()
        {
            if (!_releaseStageBgmOnFadeEnd && (_courseBaseBgmKey != null || _loadedStageKeys.Count == 0))
                return;
            _releaseStageBgmOnFadeEnd = false;
            if (_bgmFading) FinishBgmFade();
            if (_bgmSource != null && _bgmSource.clip != null && IsStageBgmKey(_bgmSource.clip.name))
            {
                _bgmSource.Stop();
                _bgmSource.clip = null;
                if (IsStageBgmKey(_currentBgmKey)) _currentBgmKey = null;
            }
            UnloadInactiveStageClips();
        }

        private void UnloadInactiveStageClips()
        {
            if (_loadedStageKeys.Count == 0) return;

            string activeSrcName = _bgmSource != null && _bgmSource.clip != null ? _bgmSource.clip.name : null;
            string fadeSrcName = _bgmFadeSource != null && _bgmFadeSource.clip != null ? _bgmFadeSource.clip.name : null;

            List<string> toUnload = null;
            foreach (var key in _loadedStageKeys)
            {
                if (string.Equals(key, _courseBaseBgmKey, StringComparison.OrdinalIgnoreCase)) continue;
                if (string.Equals(key, _currentBgmKey, StringComparison.OrdinalIgnoreCase)) continue;
                if (string.Equals(key, activeSrcName, StringComparison.OrdinalIgnoreCase)) continue;
                if (string.Equals(key, fadeSrcName, StringComparison.OrdinalIgnoreCase)) continue;
                toUnload ??= new List<string>(2);
                toUnload.Add(key);
            }
            if (toUnload == null) return;

            for (int i = 0; i < toUnload.Count; i++)
            {
                string key = toUnload[i];
                _loadedStageKeys.Remove(key);
                if (_clips.TryGetValue(key, out var clip))
                {
                    _clips.Remove(key);
                    if (clip != null)
                    {
                        clip.UnloadAudioData();
                        Resources.UnloadAsset(clip);
                    }
                }
            }
        }

        private IEnumerator CrossfadeBgm()
        {
            float duration = Mathf.Max(0.05f, _bgmFadeDuration);
            float elapsed = 0f;
            while (elapsed < duration)
            {
                elapsed += Time.unscaledDeltaTime;
                _bgmFadeT = Mathf.Clamp01(elapsed / duration);
                ApplyVolumes();
                yield return null;
            }
            _bgmFadeRoutine = null;
            CompleteBgmFade();
        }

        /// <summary>Snaps an in-flight crossfade to its end state.</summary>
        private void FinishBgmFade()
        {
            if (!_bgmFading) return;
            if (_bgmFadeRoutine != null)
            {
                StopCoroutine(_bgmFadeRoutine);
                _bgmFadeRoutine = null;
            }
            CompleteBgmFade();
        }

        private void CompleteBgmFade()
        {
            if (_bgmSource != null) _bgmSource.Stop();
            var old = _bgmSource;
            _bgmSource = _bgmFadeSource;
            _bgmFadeSource = old;
            if (_bgmFadeSource != null) _bgmFadeSource.clip = null;
            _bgmFading = false;
            _bgmFadeT = 0f;
            ApplyVolumes();

            if (_releaseStageBgmOnFadeEnd)
            {
                _releaseStageBgmOnFadeEnd = false;
            }
            UnloadInactiveStageClips();
        }

        private void Update()
        {
            WatchBgmLoopPoint();
        }

        /// <summary>
        /// Loop-point crossfade for per-stage BGM: when the playing stage
        /// track comes within BgmLoopFadeSeconds of its end, restart the
        /// same clip from 0 on the idle source and crossfade the pair
        /// across the wrap, so the 32.768 s hard loop no longer clicks.
        /// Reuses the clip-change fade machinery, so ApplyVolumes ducking
        /// and FinishBgmFade behave the same; a clip change requested
        /// mid-fade snaps this fade first and still wins. Only stage
        /// tracks (bgm_stage_*) are watched - menu/worldmap/theme clips
        /// keep their plain loop.
        /// </summary>
        private void WatchBgmLoopPoint()
        {
            if (_bgmFading || _bgmSource == null || !_bgmSource.isPlaying) return;
            if (_currentBgmKey == null ||
                !_currentBgmKey.StartsWith("bgm_stage_", StringComparison.OrdinalIgnoreCase)) return;
            var clip = _bgmSource.clip;
            if (clip == null || clip.length <= BgmLoopFadeSeconds * 2f) return;
            float remaining = clip.length - _bgmSource.time;
            if (remaining <= 0f || remaining > BgmLoopFadeSeconds) return;

            _bgmFadeSource.clip = clip;
            _bgmFadeSource.time = 0f;
            _bgmFadeSource.volume = 0f;
            _bgmFadeSource.Play();
            _bgmFading = true;
            _bgmFadeT = 0f;
            // Finish exactly at the wrap: the fade gets whatever is left
            // of the clip (a frame less than the full window at most).
            _bgmFadeDuration = Mathf.Max(0.25f, remaining);
            _bgmFadeRoutine = StartCoroutine(CrossfadeBgm());
        }

        public void SetKitchenHurry(bool hurry)
        {
            if (_courseBaseBgmKey == null || _hurryUpMode == hurry) return;
            _hurryUpMode = hurry;
            PlayBgm(hurry ? _courseUrgentBgmKey : _courseBaseBgmKey);
        }

        public bool IsKitchenHurry => _hurryUpMode;
        public static bool HasInstance => _instance != null;

        /// <summary>
        /// Clears the hurry flag without touching BGM playback. Must be called at match
        /// start and match end: the director survives scene loads (DontDestroyOnLoad),
        /// so a stale true flag would make SetKitchenHurry(true) early-return forever
        /// and block the 30-second hurry switch in every later match of the session.
        /// </summary>
        public void ResetKitchenHurry()
        {
            _hurryUpMode = false;
        }

        public void PlayItemPickup(KitchenItemData item)
        {
            string family = item.kind switch
            {
                HeldItemKind.Ingredient => "ingredient_pickup",
                HeldItemKind.Plate => "plate_pickup",
                _ => "container_pickup"
            };
            PlaySfxVariant(family);
        }

        public void PlayItemPlacement(KitchenItemData item, float volumeScale = 1f)
        {
            string family = item.kind switch
            {
                HeldItemKind.Ingredient when item.prepState == IngredientPrepState.Mixed ||
                    item.ingredientId is "banana" or "cheese" or "mushroom" or "honey" => "ingredient_place_soft",
                HeldItemKind.Ingredient => "ingredient_place_firm",
                HeldItemKind.Plate => "plate_place",
                _ => "container_place"
            };
            PlaySfxVariant(family, volumeScale);
        }

        public void PlayIngredientInsert(string ingredientId)
        {
            PlaySfx(ingredientId is "rice" or "flour" ? "ingredient_insert_dry_01" : "ingredient_insert_wet_01");
        }

        public bool PlaySfx(string clipKey, float volumeScale = 1f, float pitchJitter = 0.05f)
        {
            if (!_clips.TryGetValue(clipKey, out var clip) || clip == null) return false;
            var src = _sfxPool[_poolCursor % _sfxPool.Count];
            _poolCursor++;
            src.clip = clip;
            src.pitch = 1f + UnityEngine.Random.Range(-pitchJitter, pitchJitter);
            src.volume = EffectiveSfxLinear() * Mathf.Clamp01(volumeScale);
            src.Play();
            return true;
        }

        /// <summary>
        /// Plays a random member of a clip family ("chop_crisp" -> chop_crisp_01/_02/...).
        /// Families are indexed at preload from whatever files exist, so variant clips
        /// imported later are picked up automatically with no code change.
        /// Falls back to an exact clip key when the family is unknown.
        /// </summary>
        public bool PlaySfxVariant(string familyKey, float volumeScale = 1f, float pitchJitter = 0.05f)
        {
            if (string.IsNullOrEmpty(familyKey)) return false;
            if (_clipFamilies.TryGetValue(familyKey, out var members) && members.Count > 0)
            {
                string pick = members.Count == 1 ? members[0] : members[UnityEngine.Random.Range(0, members.Count)];
                return PlaySfx(pick, volumeScale, pitchJitter);
            }
            return PlaySfx(familyKey, volumeScale, pitchJitter);
        }

        /// <summary>
        /// Starts (or keeps) a looping SFX under a caller-owned loop id, e.g. one loop
        /// per cooking station or per chef. Stays playing until StopLoop/StopAllLoops.
        /// </summary>
        public bool PlayLoop(string loopId, string clipKey, float volumeScale = 1f)
        {
            if (string.IsNullOrEmpty(loopId) || string.IsNullOrEmpty(clipKey)) return false;
            if (!_clips.TryGetValue(clipKey, out var clip) || clip == null) return false;

            _loopVolumeScales[loopId] = volumeScale;
            if (_loopSources.TryGetValue(loopId, out var existing) && existing != null)
            {
                if (existing.isPlaying && existing.clip == clip) return true;
                existing.clip = clip;
                existing.volume = EffectiveSfxLinear() * Mathf.Clamp01(volumeScale) * (_isDucked ? 0.5f : 1f);
                existing.Play();
                return true;
            }

            var src = gameObject.AddComponent<AudioSource>();
            src.loop = true;
            src.playOnAwake = false;
            src.spatialBlend = 0f;
            src.clip = clip;
            src.volume = EffectiveSfxLinear() * Mathf.Clamp01(volumeScale) * (_isDucked ? 0.5f : 1f);
            src.Play();
            _loopSources[loopId] = src;
            return true;
        }

        public void StopLoop(string loopId)
        {
            if (string.IsNullOrEmpty(loopId)) return;
            _loopVolumeScales.Remove(loopId);
            if (_loopSources.TryGetValue(loopId, out var src))
            {
                _loopSources.Remove(loopId);
                if (src != null)
                {
                    src.Stop();
                    Destroy(src);
                }
            }
        }

        public void StopAllLoops()
        {
            foreach (var kv in _loopSources)
            {
                if (kv.Value != null)
                {
                    kv.Value.Stop();
                    Destroy(kv.Value);
                }
            }
            _loopSources.Clear();
            _loopVolumeScales.Clear();
        }

        public bool HasClip(string clipKey)
            => !string.IsNullOrEmpty(clipKey) && (_clips.ContainsKey(clipKey) || KnownStageBgmKeys.Contains(clipKey));
        public bool IsClipLoaded(string clipKey)
            => !string.IsNullOrEmpty(clipKey) && _clips.TryGetValue(clipKey, out var clip) && clip != null;
        public int LoadedClipCount => _clips.Count;
        public int LoadedStageClipCount => _loadedStageKeys.Count;
        public AudioSource BgmSource => _bgmSource;
    }
}
