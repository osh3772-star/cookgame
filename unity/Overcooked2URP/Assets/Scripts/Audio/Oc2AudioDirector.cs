using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Audio controller managing the 45 staged WAV assets under Resources/Audio/.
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
        private readonly Dictionary<string, List<string>> _clipFamilies = new Dictionary<string, List<string>>(StringComparer.OrdinalIgnoreCase);
        private readonly Dictionary<string, AudioSource> _loopSources = new Dictionary<string, AudioSource>(StringComparer.Ordinal);
        private readonly Dictionary<string, float> _loopVolumeScales = new Dictionary<string, float>(StringComparer.Ordinal);
        private AudioSource _bgmSource;
        private readonly List<AudioSource> _sfxPool = new List<AudioSource>();
        private int _poolCursor;
        private string _currentBgmKey;
        private bool _isDucked;
        private bool _hurryUpMode;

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
                    if (clip != null)
                    {
                        _clips[clip.name] = clip;
                        string family = FamilyKeyOf(clip.name);
                        if (!_clipFamilies.TryGetValue(family, out var members))
                        {
                            members = new List<string>();
                            _clipFamilies[family] = members;
                        }
                        if (!members.Contains(clip.name)) members.Add(clip.name);
                    }
                }
            }
        }

        private void BuildSources()
        {
            _bgmSource = gameObject.AddComponent<AudioSource>();
            _bgmSource.loop = true;
            _bgmSource.playOnAwake = false;
            _bgmSource.spatialBlend = 0f;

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
                _bgmSource.volume = EffectiveMusicLinear();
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

        public void PlayBgm(string clipKey)
        {
            if (string.Equals(_currentBgmKey, clipKey, StringComparison.OrdinalIgnoreCase) && _bgmSource.isPlaying)
                return;

            if (_clips.TryGetValue(clipKey, out var clip) && clip != null)
            {
                _currentBgmKey = clipKey;
                _bgmSource.clip = clip;
                _bgmSource.volume = EffectiveMusicLinear();
                _bgmSource.Play();
            }
        }

        public void SetKitchenHurry(bool hurry)
        {
            if (_hurryUpMode == hurry) return;
            _hurryUpMode = hurry;
            PlayBgm(hurry ? "bgm_kitchen_hurry_01" : "bgm_kitchen_base_01");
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

        public bool HasClip(string clipKey) => _clips.ContainsKey(clipKey);
        public int LoadedClipCount => _clips.Count;
        public AudioSource BgmSource => _bgmSource;
    }
}
