using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.EventSystems;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.UI;
using UnityEngine.SceneManagement;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Scene entry for MinigameArenaScene (design v3 §5-8). Three roles:
    ///  Local — simulates; P1 vs AI, or P1 vs local P2 who joins on the rules card.
    ///  Host  — simulates; slot 1 is the remote guest; streams frames/events.
    ///  Guest — never simulates; sends input, interpolates frames.
    /// Every role renders from MgFrame only, so all screens agree.
    /// </summary>
    public sealed class MinigameDirector : MonoBehaviour
    {
        public const string SceneName = "MinigameArenaScene";
        public static MinigameDirector Instance { get; private set; }

        /// <summary>Set by the online layer right before it loads the scene.</summary>
        public static IMinigameNetLink PendingLink { get; set; }

        private enum Role { Local, Host, Guest }

        private Role _role;
        private IMinigameNetLink _link;
        private Oc2AssetCatalog _catalog;
        private MinigameSpec _spec;
        private string _stageId;
        private MgGame _game;
        private MgMatch _match;
        private readonly MgFrameHistory _history = new MgFrameHistory(32);
        private readonly MgFrameInterpolator _interp = new MgFrameInterpolator();
        private readonly MgFrame _render = new MgFrame();
        private readonly MgFrame _decoded = new MgFrame();
        private readonly MgInput[] _inputs = new MgInput[MgRules.Slots];
        private readonly MgLocalInput[] _local = new MgLocalInput[MgRules.Slots];
        private MgLocalInput _p2Join;
        private readonly IMgAi[] _ai = new IMgAi[MgRules.Slots];
        private readonly MinigameChefAvatar[] _avatars = new MinigameChefAvatar[MgRules.Slots];
        private MgArenaView _arena;
        private MinigameHudView _hud;
        private Camera _camera;
        private GameObject _arenaRoot;
        private float _acc;
        private bool _started;
        private float _waitSince;
        private bool _paused;
        private bool _released;
        private bool _peerGone;
        private int _localSlot;
        private bool _warned10;
        private bool _winRecorded;

        // Network scratch.
        private readonly byte[] _frameBuf = new byte[MgFrameCodec.MaxBytes + 16];
        private readonly byte[] _eventBuf = new byte[MgEventCodec.MaxBytes + 8];
        private readonly byte[] _inputBuf = new byte[MgInputCodec.Bytes];
        private readonly List<MgEvent> _events = new List<MgEvent>(64);
        private MgInput _remoteInput;
        private ushort _remoteSeq;
        private bool _remoteSeen;
        private float _remoteAt;
        private ushort _sendSeq;
        private float _nextInputSend;
        private readonly float[] _sendTimes = new float[64];
        private float _rttMs = -1f;
        private ushort _lastEcho;
        private int _badFrames;
        private float _remoteRttMs;
        private MgCameraFx _camFx;

        // game-feel tiers: one call per event keeps the whole game proportional.
        private void Shake(float trauma) { if (_camFx != null && Oc2GameSession.ScreenShakeEnabled) _camFx.AddTrauma(trauma); }

        // Development-only automation (-oc2mgbot / -oc2poc-test-dir): an AI drives
        // this screen's slot through the normal input path, and a status file
        // records what this instance saw, so two built players can be checked
        // against each other without anyone at the keyboard.
        private IMgAi _bot;
        private readonly MgFrame[] _botSeen = { new MgFrame(), new MgFrame(), new MgFrame(), new MgFrame(), new MgFrame(), new MgFrame() };
        private int _botSeenHead = -1, _botSeenCount;
        private MgMinigameProbe _probe;
        private int _framesRx, _eventsRx, _inputsRx, _inputsTx, _framesTx;
        private float _resultSince = -1f;
        private float _resultShownAt = -1f;

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Register()
        {
            SceneManager.sceneLoaded -= OnSceneLoaded;
            SceneManager.sceneLoaded += OnSceneLoaded;
        }

        private static void OnSceneLoaded(Scene scene, LoadSceneMode mode)
        {
            if (scene.name != SceneName || Instance != null) return;
            new GameObject("MinigameDirector").AddComponent<MinigameDirector>();
        }

        private void Awake()
        {
            Instance = this;
            Time.timeScale = 1f;
            Application.runInBackground = true;
            Oc2GameSession.EnsureLoaded();
            _catalog = Oc2AssetCatalog.LoadDefault();
        }

        private void OnDestroy()
        {
            if (_link != null) Unhook();
            if (Instance == this) Instance = null;
            if (!_released) { MgVisuals.ReleaseCache(); MgArt.ReleaseCache(); MgGroundTex.ReleaseCache(); }
            MgEnvironment.Release();
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.StopLoop(AmbienceLoop);
        }

        private const string AmbienceLoop = "mg_ambience";

        /// <summary>Quiet theme bed under the music: torch fire, cauldron bubbling, lapping water.</summary>
        private void StartAmbience()
        {
            if (!Oc2AudioDirector.HasInstance) return;
            (string clip, float vol) bed = _spec.family switch
            {
                MinigameFamily.CastleShove => ("fire_loop_01", 0.12f),
                MinigameFamily.MeteorCatch => ("fire_loop_01", 0.08f),
                MinigameFamily.MineCartRace => ("fire_loop_01", 0.06f),
                MinigameFamily.RuneFloor => ("cook_boil_loop_01", 0.14f),
                MinigameFamily.RaftKeepAway => ("wash_water_loop_01", 0.1f),
                MinigameFamily.BeachVolley => ("wash_water_loop_01", 0.08f),
                MinigameFamily.ChopTiming => ("cook_fry_loop_01", 0.05f),
                _ => (null, 0f),
            };
            if (bed.clip != null) Oc2AudioDirector.Instance.PlayLoop(AmbienceLoop, bed.clip, bed.vol);
        }

        // ------------------------------------------------------------------
        // Setup
        // ------------------------------------------------------------------

        private void Start()
        {
            _stageId = Oc2GameSession.SelectedStageId;
            _link = PendingLink;
            PendingLink = null;
            _role = _link == null ? Role.Local : _link.IsHost ? Role.Host : Role.Guest;
            _localSlot = _role == Role.Guest ? 1 : 0;
            _spec = MinigameCatalog.Resolve(_stageId) ?? MinigameCatalog.Resolve("xmas-01");
            _catalog?.ActivateWorldShard(_stageId);

            uint seed = (uint)Environment.TickCount ^ MgRandom.Hash(_stageId);
            if (_role == Role.Guest) _game = MgGameFactory.Create(_spec.family);
            else
            {
                _match = new MgMatch(_spec, seed);
                _game = _match.Game;
            }

            SetupCamera();
            EnsureEventSystem();
            _arenaRoot = new GameObject("ArenaRoot");
            _arena = new MgArenaView(_game, _arenaRoot.transform);
            _arena.Build(_stageId);
            if (_camera != null) _camera.backgroundColor = _arena.Background;
            MgEnvironment.Apply(_spec.family, _camera, _arena.Background, _arenaRoot.transform, _game.Layout);

            int n = Oc2GameSession.ChefRosterNamesKo.Length;
            int r0, r1;
            if (_link != null) { r0 = _link.HostRoster; r1 = _link.GuestRoster; }
            else
            {
                r0 = Oc2GameSession.GetChefRosterIndex(0);
                r1 = Oc2GameSession.GetChefRosterIndex(1);
                if (r1 == r0) r1 = (r0 + 1) % n;
            }
            r0 = ((r0 % n) + n) % n;
            r1 = ((r1 % n) + n) % n;
            for (int s = 0; s < MgRules.Slots; s++)
                _avatars[s] = MinigameChefAvatar.Create(_arenaRoot.transform, s, s == 0 ? r0 : r1, _spec.family, _catalog);

            _hud = MinigameHudView.Create(_catalog, _spec, _camera);
            string n0 = Oc2GameSession.ChefRosterNamesKo[r0], n1 = Oc2GameSession.ChefRosterNamesKo[r1];
            switch (_role)
            {
                case Role.Local: _hud.SetNames($"P1 · {n0}", $"AI · {n1}"); break;
                case Role.Host: _hud.SetNames(Oc2Loc.T("나 · {0}", n0), Oc2Loc.T("친구 · {0}", n1)); break;
                default: _hud.SetNames(Oc2Loc.T("방장 · {0}", n0), Oc2Loc.T("나 · {0}", n1)); break;
            }

            if (_match != null)
            {
                _match.Roster[0] = (byte)r0;
                _match.Roster[1] = (byte)r1;
                _match.Kinds[0] = MgSlotKind.LocalHuman;
                _match.Kinds[1] = _role == Role.Host ? MgSlotKind.RemoteHuman : MgSlotKind.Ai;
                if (_match.Kinds[1] == MgSlotKind.Ai) _ai[1] = _game.CreateAi(1, _spec.difficulty, seed);
                _history.Push(_match);
            }
            _local[_localSlot] = MgLocalInput.Solo();
            if (_role == Role.Local)
            {
                _p2Join = MgLocalInput.ForPlayer(1);
                _hud.ShowJoinLine();
            }

            var course = Oc2CourseData.GetCourse(_stageId);
            if (course != null && Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlayCourseBgm(course);
            StartAmbience();   // after the BGM: PlayCourseBgm stops every loop

            if (_link != null)
            {
                Hook();
                if (_role == Role.Guest) _link.ReportReady();
            }
            _started = _role != Role.Host;
            _waitSince = Time.unscaledTime;
            SetupDevAutomation(seed);
        }

        private void SetupDevAutomation(uint seed)
        {
#if UNITY_EDITOR || DEVELOPMENT_BUILD
            string[] args = Environment.GetCommandLineArgs();
            if (Array.IndexOf(args, "-oc2mgbot") >= 0)
            {
                _bot = _game.CreateAi(_localSlot, MgDifficulty.Normal, seed ^ 0x5EEDu);
                _hud.SetJoinLine("");
                _p2Join = null;
            }
            _probe = MgMinigameProbe.TryCreate(_role == Role.Guest ? "guest" : _role == Role.Host ? "host" : "local");
#endif
        }

        private MgInput BotInput(ushort viewTick)
        {
            MgFrame latest, seen;
            if (_role == Role.Guest)
            {
                if (_botSeenCount == 0) return default;
                latest = _botSeen[_botSeenHead];
                int back = Mathf.Min(_botSeenCount - 1, MgAiProfile.For(MgDifficulty.Normal).reactionTicks / MgRules.FrameSendEveryTicks);
                seen = _botSeen[(_botSeenHead - back + _botSeen.Length) % _botSeen.Length];
            }
            else
            {
                latest = _history.Latest;
                seen = _history.Ago(MgAiProfile.For(MgDifficulty.Normal).reactionTicks);
            }
            var input = _bot.Think(new MgAiContext(latest, seen, _localSlot, _spec, _game.Layout));
            input.viewTick = viewTick;
            return input;
        }

        private void TickDevAutomation()
        {
            if (_probe == null && _bot == null) return;
            var f = _role == Role.Guest ? _render : _history.Latest;
            if (_probe != null && f != null)
                _probe.Write(_role.ToString(), _spec, f, _match, _framesRx, _framesTx, _eventsRx, _inputsRx, _inputsTx,
                    _role == Role.Guest ? _rttMs : _remoteRttMs, _badFrames, _peerGone, Mathf.RoundToInt(_interp.DelayTicks));
            // Unattended runs: the host takes everyone back to the shared map a few seconds after the result.
            if (_bot != null && _role == Role.Host && _hud.ResultVisible)
            {
                if (_resultSince < 0f) _resultSince = Time.unscaledTime;
                else if (Time.unscaledTime - _resultSince > 5f) { _resultSince = float.MaxValue; SecondaryAction(); }
            }
        }

        private void SetupCamera()
        {
            _camera = Camera.main;
            if (_camera == null)
            {
                var go = new GameObject("Main Camera") { tag = "MainCamera" };
                _camera = go.AddComponent<Camera>();
                go.AddComponent<AudioListener>();
            }
            var L = _game.Layout;
            _camera.transform.position = L.cameraPosition;
            _camera.transform.rotation = Quaternion.LookRotation(L.cameraLookAt - L.cameraPosition, Vector3.up);
            _camera.fieldOfView = L.cameraFov;
            _camera.clearFlags = CameraClearFlags.SolidColor;
            _camera.nearClipPlane = 0.1f;
            _camera.farClipPlane = 200f;
            _camFx = _camera.GetComponent<MgCameraFx>();
            if (_camFx == null) _camFx = _camera.gameObject.AddComponent<MgCameraFx>();
            _camFx.SetBase();
            if (FindFirstObjectByType<Light>() == null)
            {
                var lg = new GameObject("KeyLight");
                var l = lg.AddComponent<Light>();
                l.type = LightType.Directional;
                l.intensity = 1.2f;
                l.shadows = LightShadows.Soft;
                lg.transform.rotation = Quaternion.Euler(52f, -30f, 0f);
            }
        }

        private static void EnsureEventSystem()
        {
            if (EventSystem.current != null || FindFirstObjectByType<EventSystem>() != null) return;
            var es = new GameObject("EventSystem");
            es.AddComponent<EventSystem>();
            es.AddComponent<InputSystemUIInputModule>();
        }

        private void Hook()
        {
            _link.FrameReceived += OnFrameBytes;
            _link.EventsReceived += OnEventBytes;
            _link.InputReceived += OnInputBytes;
            _link.PeerLeft += OnPeerLeft;
        }

        private void Unhook()
        {
            _link.FrameReceived -= OnFrameBytes;
            _link.EventsReceived -= OnEventBytes;
            _link.InputReceived -= OnInputBytes;
            _link.PeerLeft -= OnPeerLeft;
        }

        // ------------------------------------------------------------------
        // Loop
        // ------------------------------------------------------------------

        private void Update()
        {
            if (_hud == null) return;
            float dt = _role == Role.Local ? Time.deltaTime : Time.unscaledDeltaTime;
            for (int s = 0; s < MgRules.Slots; s++) _local[s]?.Poll();
            _p2Join?.Poll();
            if (!KeyboardSettingsView.TakesInput) HandleMenus();

            if (_role == Role.Guest) UpdateGuest();
            else UpdateSimulation(dt);
            TickDevAutomation();
        }

        private void LateUpdate()
        {
            if (_hud == null) return;
            RecordWinIfMatchFinished();
            float dt = Time.unscaledDeltaTime;
            float renderTick;
            if (_role == Role.Guest)
            {
                if (!_interp.Sample(dt, _render)) { _hud.SetNetStatus(Oc2Loc.T("방장 화면을 받는 중…")); return; }
                renderTick = _interp.ClockTick;
            }
            else
            {
                var latest = _history.Latest;
                if (latest == null) return;
                var prev = _history.Ago(1);
                float alpha = Mathf.Clamp01(_acc / MgRules.Dt);
                MgFrameInterpolator.Lerp(prev, latest, alpha, _render);
                renderTick = prev.tick + alpha;
            }
            Present(_render, renderTick, dt);
        }

        private void UpdateSimulation(float dt)
        {
            if (!_started)
            {
                if (_link != null && _link.PeerReady) { _started = true; _acc = 0f; }
                else
                {
                    _hud.SetNetStatus(Oc2Loc.T("친구가 아레나에 들어오는 중…"));
                    if (Time.unscaledTime - _waitSince > 15f) { _started = true; _link?.RequestReturnToMap(); }
                    return;
                }
            }
            if (_role == Role.Host) UpdateHostNetStatus();

            // Local P2 joins on the rules card.
            // P2 joins only with a press made on the rules card; anything pressed earlier
            // (e.g. Enter/Space confirming a rematch) must not latch a join.
            if (_p2Join != null && _match.Phase != MgPhase.Intro) _p2Join.ClearJoin();
            if (_role == Role.Local && _match.Phase == MgPhase.Intro && _match.Kinds[1] == MgSlotKind.Ai && _p2Join != null && _p2Join.JoinPressed)
            {
                _match.Kinds[1] = MgSlotKind.LocalHuman;
                _ai[1] = null;
                _local[0] = MgLocalInput.ForPlayer(0);
                _local[1] = _p2Join;
                _p2Join = null;
                _match.ResetInput(0);
                _match.ResetInput(1);
                _hud.SetJoinLine(Oc2Loc.T("2P 참가 완료!"));
                _hud.SetNames($"P1 · {Oc2GameSession.ChefRosterNamesKo[_match.Roster[0]]}", $"P2 · {Oc2GameSession.ChefRosterNamesKo[_match.Roster[1]]}");
                Sfx("ui_confirm_01");
            }

            _acc += dt;
            int steps = 0;
            while (_acc >= MgRules.Dt && steps++ < 4)
            {
                _acc -= MgRules.Dt;
                for (int s = 0; s < MgRules.Slots; s++)
                {
                    switch (_match.Kinds[s])
                    {
                        case MgSlotKind.LocalHuman:
                            if (_bot != null && s == _localSlot) _inputs[s] = BotInput((ushort)_match.Tick);
                            else _inputs[s] = _local[s] != null ? _local[s].Sample((ushort)_match.Tick) : default;
                            break;
                        case MgSlotKind.RemoteHuman:
                            var r = _remoteInput;
                            if (Time.unscaledTime - _remoteAt > 0.5f) { r.moveX = r.moveY = 0; r.held = 0; }
                            _inputs[s] = r;
                            break;
                        default:
                            var latest = _history.Latest;
                            var seen = _history.Ago(MgAiProfile.For(_spec.difficulty).reactionTicks);
                            _inputs[s] = _ai[s] != null ? _ai[s].Think(new MgAiContext(latest, seen, s, _spec, _game.Layout)) : default;
                            break;
                    }
                }
                _match.Step(_inputs);
                var frame = _history.Push(_match);
                frame.echoSeq = _remoteSeq;
                if (_role == Role.Host && _link != null && _link.PeerPresent && _match.Tick % MgRules.FrameSendEveryTicks == 0)
                {
                    int len = MgFrameCodec.Write(frame, _frameBuf);
                    _link.SendFrame(_frameBuf, len);
                    _framesTx++;
                }
                _events.Clear();
                _match.Events.Drain(_events);
                if (_events.Count > 0)
                {
                    PlayEvents(_events);
                    if (_role == Role.Host && _link != null && _link.PeerPresent)
                        for (int start = 0; start < _events.Count;)
                        {
                            int len = MgEventCodec.Write(_events, start, _eventBuf, out int written);
                            _link.SendEvents(_eventBuf, len);
                            start += Math.Max(1, written);
                        }
                }
            }
            if (steps >= 4 && _acc > MgRules.Dt) _acc = 0f;   // hitch: drop the backlog instead of spiralling
        }

        private void UpdateGuest()
        {
            var inp = _local[_localSlot];
            float now = Time.unscaledTime;
            bool urgent = _bot == null && inp.PressedSinceSample;
            if (urgent || now >= _nextInputSend)
            {
                _nextInputSend = now + MgRules.Dt;
                var sample = _bot != null ? BotInput((ushort)_interp.ClockTick) : inp.Sample(_interp.ClockTick);
                _inputsTx++;
                _sendSeq++;
                _sendTimes[_sendSeq & 63] = now;
                MgInputCodec.Write(_sendSeq, sample, (ushort)Mathf.Clamp(_rttMs, 0f, 65000f), _inputBuf);
                _link.SendInput(_inputBuf, MgInputCodec.Bytes);
            }
            float silent = _interp.SecondsSinceFrame(now);
            if (_peerGone) _hud.SetNetStatus(Oc2Loc.T("방장과 연결이 끊겼습니다"));
            else if (_badFrames > 20) _hud.SetNetStatus(Oc2Loc.T("방장과 게임 버전이 달라 화면을 받을 수 없습니다"));
            else if (silent > 3f && _interp.Count > 0) _hud.SetNetStatus(Oc2Loc.T("연결 불안정… {0:0}초째 응답 없음", silent));
            else _hud.SetNetStatus(_rttMs >= 0f ? Oc2Loc.T("핑 {0:0}ms · 버퍼 {1:0}ms", _rttMs, _interp.DelayTicks * 33f) : "");
        }

        private void UpdateHostNetStatus()
        {
            if (_peerGone) { _hud.SetNetStatus(Oc2Loc.T("친구가 나갔습니다")); return; }
            float silent = Time.unscaledTime - _remoteAt;
            if (_remoteSeen && silent > 3f) _hud.SetNetStatus(Oc2Loc.T("친구 입력 없음 {0:0}초", silent));
            else _hud.SetNetStatus(_remoteRttMs > 0f ? Oc2Loc.T("친구 핑 {0:0}ms", _remoteRttMs) : "");
        }

        // ------------------------------------------------------------------
        // Presentation
        // ------------------------------------------------------------------

        private void Present(MgFrame f, float renderTick, float dt)
        {
            for (int s = 0; s < MgRules.Slots; s++)
            {
                var b = f.bodies[s];
                bool chopping = _spec.family == MinigameFamily.ChopTiming && b.Has(MgBodyFlags.Acting);
                if (_avatars[s] != null) _avatars[s].Apply(b, _game, dt, chopping);
            }
            _arena.Sync(f, renderTick, dt);
            if (f.phase == MgPhase.Playing && !_warned10 && f.phaseTicksLeft <= 10 * MgRules.TickRate)
            {
                _warned10 = true;
                Sfx("round_time_warning_01");
            }
            if (f.phase == MgPhase.Intro)
            {
                _warned10 = false;
                _winRecorded = false;
                // Every role (the guest never runs PrimaryAction): a rematch starts with the
                // camera back on its base pose and no trophies.
                if (_camFx != null) _camFx.ClearFocus();
                foreach (var a in _avatars) if (a != null) a.ShowTrophy(false);
            }
            if (f.phase == MgPhase.Result && !_winRecorded)
            {
                RecordWinFromResult(f.outcome, f.winner);
            }
            var role = _role == Role.Local ? MinigameHudView.ResultRole.Local
                : _role == Role.Guest ? MinigameHudView.ResultRole.Guest
                : _peerGone ? MinigameHudView.ResultRole.HostAlone : MinigameHudView.ResultRole.Host;
            _hud.Render(f, _game, _role == Role.Local && _match != null && _match.Kinds[1] == MgSlotKind.LocalHuman ? -1 : _localSlot,
                role, PrimaryAction, SecondaryAction);
        }

        private void PlayEvents(List<MgEvent> events)
        {
            foreach (var e in events)
            {
                Vector3 at = _game.ToWorld(new Vector2(e.x / 100f, e.z / 100f), 0.6f);
                Color slotColor = e.slot >= 0 && e.slot < MgRules.Slots ? MgVisuals.SlotColors[e.slot] : Color.white;
                switch (e.kind)
                {
                    case MgEventKind.Score:
                        _hud.Popup($"+{e.value}", at, slotColor);
                        _hud.PulseScore(e.slot);
                        _arena.Burst(at, slotColor, 10, 3.2f, 0.11f, 0.55f, 0.8f);
                        Shake(MgCameraFx.Small);
                        Sfx("deliver_success_01", 0.55f);
                        break;
                    case MgEventKind.Hit:
                        Sfx("ingredient_catch_01");
                        Shake(MgCameraFx.Medium);
                        if (_spec.family == MinigameFamily.Snowball) _arena.Burst(at + Vector3.up * 0.4f, new Color(0.96f, 0.98f, 1f), 12, 3.4f, 0.13f);
                        break;
                    case MgEventKind.Throw: case MgEventKind.Serve: Sfx("ingredient_throw_01"); break;
                    case MgEventKind.Fall: Sfx("trash_food_01"); Shake(MgCameraFx.Medium + 0.1f); break;
                    case MgEventKind.Pickup: Sfx("ingredient_pickup_01"); break;
                    case MgEventKind.Miss: Sfx("deliver_reject_01", 0.6f); break;
                    case MgEventKind.Steal:
                        Shake(MgCameraFx.Medium);
                        _hud.Popup(Oc2Loc.T("뺏었다!"), at, slotColor);
                        Sfx("player_dash_02");
                        break;
                    case MgEventKind.Bump: Sfx("player_dash_01", 0.7f); Shake(MgCameraFx.Small); break;
                    case MgEventKind.Dash: Sfx("player_dash_01", 0.7f); break;
                    case MgEventKind.Splash:
                        Sfx("ingredient_place_soft_01", 0.6f);
                        if (_spec.family == MinigameFamily.Snowball) _arena.Burst(at + Vector3.up * 0.3f, new Color(0.96f, 0.98f, 1f), 7, 2.4f, 0.09f, 0.45f);
                        break;
                    case MgEventKind.Clash:
                        Sfx("ingredient_place_firm_01");
                        Shake(MgCameraFx.Small);
                        if (_spec.family == MinigameFamily.Snowball)
                        {
                            // Two snowballs cancelled mid-air.
                            _arena.Burst(at + Vector3.up * 0.3f, new Color(0.96f, 0.98f, 1f), 18, 4.2f, 0.14f, 0.7f);
                            _hud.Popup(Oc2Loc.T("상쇄!"), at + Vector3.up * 0.6f, new Color(0.55f, 0.8f, 1f));
                        }
                        break;
                    case MgEventKind.Lap: _hud.Popup(Oc2Loc.T("한 바퀴!"), at, slotColor); Sfx("order_new_01"); break;
                    case MgEventKind.Perfect: if (e.value < 10) _hud.Popup(Oc2Loc.T("완벽"), at, MgVisuals.Gold); Sfx("chop_crisp_01"); break;
                    case MgEventKind.Good: _hud.Popup(Oc2Loc.T("좋아"), at, Oc2Palette.StatusEmerald); Sfx("chop_soft_01"); break;
                    case MgEventKind.Call: case MgEventKind.Reveal: Sfx("order_new_01", 0.8f); break;
                    case MgEventKind.Stun: Sfx("cook_warning_01", 0.8f); Shake(MgCameraFx.Medium); break;
                    case MgEventKind.Phase:
                        if (e.value == (int)MgPhase.SuddenDeath) { _hud.ShowBanner(Oc2Loc.T("연장전!"), Oc2Palette.StatusAmber, 1.6f); Sfx("round_time_up_01"); }
                        else if (e.value == (int)MgPhase.Result) Sfx("round_time_up_01", 0.7f);
                        break;
                    case MgEventKind.Win:
                    case MgEventKind.Forfeit:
                    {
                        Celebrate(e.slot);
                        // Local vs AI: only P1 winning is a success; local 2P always celebrates.
                        bool vsAi = _match != null && _match.Kinds[1] == MgSlotKind.Ai;
                        bool won = _role == Role.Local ? (!vsAi || e.slot == 0) : e.slot == _localSlot;
                        Sfx(won ? "result_success_01" : "result_failure_01");
                    }
                        break;
                    case MgEventKind.Draw: Sfx("result_star_01"); break;
                }
            }
        }

        private void RecordWinIfMatchFinished()
        {
            if (_winRecorded || _match == null || _match.Phase != MgPhase.Result) return;
            RecordWinFromResult(_match.Outcome, _match.Winner);
        }

        private void RecordWinFromResult(MgOutcome outcome, int winner)
        {
            if (_winRecorded) return;
            _winRecorded = true;
            bool localWon = (outcome == MgOutcome.Winner || outcome == MgOutcome.Forfeit)
                && (winner == _localSlot
                    || (_role == Role.Local && _match != null && _match.Kinds[1] == MgSlotKind.LocalHuman && winner >= 0));
            // An online development unlock room (any stage open) saves nothing.
            if (localWon && !string.IsNullOrEmpty(_stageId) && !Oc2GameSession.SkipOnlineRecords(_role != Role.Local))
                Oc2GameSession.RecordMinigameWin(_stageId);
        }

        /// <summary>Result moment: confetti and a trophy over the winner (large tier).</summary>
        private void Celebrate(int winner)
        {
            if ((uint)winner >= MgRules.Slots || _avatars[winner] == null) return;
            Vector3 head = _avatars[winner].transform.position + Vector3.up * 1.9f;
            _arena.Burst(head, MgVisuals.Gold, 16, 5.5f, 0.13f, 1.3f, 0.6f);
            _arena.Burst(head, MgVisuals.SlotColors[winner], 16, 5f, 0.12f, 1.3f, 0.4f);
            _arena.Burst(head, Color.white, 12, 4.5f, 0.1f, 1.2f);
            _arena.Confetti(head + Vector3.up * 0.6f, MgVisuals.SlotColors[winner]);
            _avatars[winner].ShowTrophy(true);
            Shake(MgCameraFx.Large);
            if (_camFx != null) _camFx.Focus(head, 0.22f);
        }

        private static void Sfx(string key, float volume = 1f)
        {
            if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.PlaySfx(key, volume);
        }

        // ------------------------------------------------------------------
        // Menus and actions
        // ------------------------------------------------------------------

        private void HandleMenus()
        {
            var kb = Keyboard.current;
            Oc2PadInput.TryReadAnyPad(out var pad);
            bool esc = (kb != null && kb.escapeKey.wasPressedThisFrame) || pad.pausePressed;
            bool confirm = (kb != null && (kb.enterKey.wasPressedThisFrame || kb.spaceKey.wasPressedThisFrame)) || pad.confirmPressed;
            bool back = (kb != null && kb.escapeKey.wasPressedThisFrame) || pad.backPressed;

            if (!_hud.ResultVisible) _resultShownAt = -1f;
            if (_hud.ResultVisible)
            {
                // Players are usually still mashing when the match ends: ignore the
                // buttons briefly so the result is seen before a rematch or exit.
                if (_resultShownAt < 0f) _resultShownAt = Time.unscaledTime;
                if (Time.unscaledTime - _resultShownAt < 1.2f) return;
                if (confirm && _role != Role.Guest && !_peerGone) PrimaryAction();
                else if (back) SecondaryAction();
                return;
            }
            if (!esc) return;
            if (_role == Role.Local)
            {
                _paused = !_paused;
                Time.timeScale = _paused ? 0f : 1f;
                if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.SetPauseDucking(_paused);
                _hud.ShowPause(_paused, () => { _paused = false; Time.timeScale = 1f; if (Oc2AudioDirector.HasInstance) Oc2AudioDirector.Instance.SetPauseDucking(false); _hud.ShowPause(false, null, null); },
                    ExitToWorldMap, Oc2Loc.T("미니게임 나가기"));
            }
            else
            {
                bool show = !_hud.PauseVisible;
                _hud.ShowPause(show, () => _hud.ShowPause(false, null, null), () => _link?.Leave(), Oc2Loc.T("방 나가기 (기권)"));
            }
        }

        private void PrimaryAction()
        {
            if (_role == Role.Guest || _match == null || _peerGone) return;
            Sfx("ui_confirm_01");
            _p2Join?.ClearJoin();
            _resultShownAt = -1f;
            foreach (var a in _avatars) if (a != null) a.ShowTrophy(false);
            if (_camFx != null) _camFx.ClearFocus();
            uint seed = (uint)Environment.TickCount ^ MgRandom.Hash(_stageId);
            _match.Reset(seed);
            _match.SkipIntro(45);
            for (int s = 0; s < MgRules.Slots; s++)
                if (_match.Kinds[s] == MgSlotKind.Ai) _ai[s] = _game.CreateAi(s, _spec.difficulty, seed + (uint)s);
            _history.Clear();
            _history.Push(_match);
            _arena.Clear();
            _acc = 0f;
            _winRecorded = false;
        }

        private void SecondaryAction()
        {
            Sfx("ui_back_01");
            switch (_role)
            {
                case Role.Local: ExitToWorldMap(); break;
                case Role.Host:
                    if (_peerGone) _link?.Leave();
                    else _link?.RequestReturnToMap();
                    break;
                default: _link?.Leave(); break;
            }
        }

        public void ExitToWorldMap()
        {
            if (_role != Role.Local) { _link?.Leave(); return; }
            Time.timeScale = 1f;
            Oc2AudioDirector.Instance.SetPauseDucking(false);
            Oc2GameSession.SkipTitleOnWorldMapLoad = true;
            Oc2AssetUnload.MarkPendingReturnToWorldMap();
            Oc2LoadingScreen.LoadScene("WorldMapScene", Oc2Loc.T("월드맵"), onBegin: () =>
            {
                Oc2AudioDirector.Instance.PlayFrontendBgm(Oc2AudioDirector.WorldMapBgmKey);
                Oc2AudioDirector.Instance.ReleaseStageBgm();
            });
        }

        /// <summary>Called by Oc2LoadingScreen right before the next scene loads.</summary>
        public void ReleaseForSceneTransition(string targetScene)
        {
            if (_released) return;
            _released = true;
            if (_link != null) { Unhook(); _link = null; }
            _arena?.Clear();
            if (_arenaRoot != null) Destroy(_arenaRoot);
            if (_hud != null) Destroy(_hud.gameObject);
            _hud = null;
            MgVisuals.ReleaseCache();
            MgArt.ReleaseCache();
            MgGroundTex.ReleaseCache();
            _catalog?.ReleaseWorldShard();
        }

        // ------------------------------------------------------------------
        // Network callbacks
        // ------------------------------------------------------------------

        private void OnFrameBytes(byte[] data, int length)
        {
            if (_role != Role.Guest) return;
            if (!MgFrameCodec.Read(data, length, _decoded)) { _badFrames++; return; }   // e.g. a different build
            _badFrames = 0;
            _framesRx++;
            float now = Time.unscaledTime;
            _interp.Push(_decoded, now);
            if (_bot != null)
            {
                _botSeenHead = (_botSeenHead + 1) % _botSeen.Length;
                _botSeen[_botSeenHead].CopyFrom(_decoded);
                _botSeenCount = Mathf.Min(_botSeenCount + 1, _botSeen.Length);
            }
            if (_decoded.echoSeq != _lastEcho && _decoded.echoSeq != 0)
            {
                _lastEcho = _decoded.echoSeq;
                float sent = _sendTimes[_lastEcho & 63];
                if (sent > 0f && now >= sent && now - sent < 5f)
                {
                    float sample = (now - sent) * 1000f;
                    _rttMs = _rttMs < 0f ? sample : Mathf.Lerp(_rttMs, sample, 0.15f);
                }
            }
        }

        private void OnEventBytes(byte[] data, int length)
        {
            if (_role != Role.Guest) return;
            _events.Clear();
            MgEventCodec.Read(data, length, _events);
            _eventsRx += _events.Count;
            PlayEvents(_events);
        }

        private void OnInputBytes(byte[] data, int length)
        {
            if (_role != Role.Host || !MgInputCodec.Read(data, length, out ushort seq, out MgInput input, out ushort rtt)) return;
            if (_remoteSeen && (short)(seq - _remoteSeq) <= 0) return;   // old / duplicate packet
            _remoteSeen = true;
            _inputsRx++;
            _remoteSeq = seq;
            _remoteInput = input;
            _remoteAt = Time.unscaledTime;
            if (rtt > 0) _remoteRttMs = rtt;
        }

        private void OnPeerLeft()
        {
            if (_peerGone) return;
            _peerGone = true;
            if (_role == Role.Host && _match != null)
            {
                _started = true;
                _match.Forfeit(1);
                if (_hud.ResultVisible) _hud.RefreshResultRole(_history.Latest, _localSlot, MinigameHudView.ResultRole.HostAlone);
            }
        }

        /// <summary>Test / probe hook: the simulated match (host and local roles; null on a guest).</summary>
        public MgMatch CurrentMatch => _match;

        /// <summary>Test / probe hook: the last frame drawn on screen (every role).</summary>
        public MgFrame LastRenderedFrame => _render;

        public bool IsGuest => _role == Role.Guest;
    }
}
