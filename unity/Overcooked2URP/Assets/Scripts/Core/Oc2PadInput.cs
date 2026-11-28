using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Overcooked
{
    /// <summary>Which device family the on-screen control prompts describe.</summary>
    public enum PromptMode
    {
        Keyboard = 0,
        SwitchPad = 1
    }

    /// <summary>
    /// One player slot's worth of gamepad input for a single frame, already
    /// translated into game actions with the Switch letter layout
    /// (A = interact/confirm, B = dash/back, Y = work, X = swap, + = pause).
    /// Produced by <see cref="Oc2PadInput.MapStandard"/> so the mapping lives
    /// in exactly one place: if a real pad's physical letters ever disagree
    /// with the positional names (design doc section 3-4 item 1), that one
    /// function is flipped and every consumer follows.
    /// </summary>
    public struct ChefPadState
    {
        public Vector2 move;            // left stick, deadzoned + ClampMagnitude(1)
        public bool dashPressed;        // B (buttonSouth), pressed this frame
        public bool dashHeld;           // B (buttonSouth), held
        public bool interactPressed;    // A (buttonEast), pressed this frame
        public bool workHeld;           // Y (buttonWest), held
        public bool workPressed;        // Y (buttonWest), pressed this frame
        public bool swapPressed;        // X (buttonNorth), pressed this frame
        public bool pausePressed;       // + (startButton), pressed this frame
        public bool confirmPressed;     // A (buttonEast), pressed this frame
        public bool backPressed;        // B (buttonSouth), pressed this frame
        public bool boostHeld;          // left trigger held (truck auxiliary boost)
        public int carouselStep;        // -1/0/+1 menu carousel step this frame
        public bool anyInput;           // any deliberate input (wake / prompt tracking)
        public bool joinInput;          // input strong enough to claim a slot (no drift joins)

        public static ChefPadState Merge(ChefPadState a, ChefPadState b)
        {
            var r = a;
            if (r.move == Vector2.zero) r.move = b.move;
            r.dashPressed |= b.dashPressed;
            r.dashHeld |= b.dashHeld;
            r.interactPressed |= b.interactPressed;
            r.workHeld |= b.workHeld;
            r.workPressed |= b.workPressed;
            r.swapPressed |= b.swapPressed;
            r.pausePressed |= b.pausePressed;
            r.confirmPressed |= b.confirmPressed;
            r.backPressed |= b.backPressed;
            r.boostHeld |= b.boostHeld;
            if (r.carouselStep == 0) r.carouselStep = b.carouselStep;
            r.anyInput |= b.anyInput;
            r.joinInput |= b.joinInput;
            return r;
        }
    }

    /// <summary>
    /// Single owner of gamepad enumeration, per-slot assignment and reads
    /// (gamepad Phase A, design doc 2026-11-26). Every former direct
    /// <c>Gamepad.current</c> consumer (chef controller, kitchen director,
    /// world map director, truck) now reads through here.
    ///
    /// Assignment is press-to-join, mirroring the existing P2 keyboard wake:
    /// the first pad that gives input claims slot 0, the second claims
    /// slot 1 ("the pad that first moves a slot owns that slot"). There is
    /// no settings screen and no persistence; unplugging returns the slot
    /// to keyboard-only immediately. Assignments survive scene loads.
    ///
    /// Phase B (implemented): Joy-Con L/R surface as generic HID devices
    /// on Windows, never as <see cref="Gamepad"/>, so they are tracked by
    /// <see cref="JoyConPadSource"/> instead - a pair combined into one
    /// virtual pad, or a single Joy-Con held sideways. Joy-Con sources
    /// claim the same two player slots through the same press-to-join
    /// rule and merge into the same <see cref="ChefPadState"/> reads, so
    /// consumers do not change.
    /// </summary>
    public static class Oc2PadInput
    {
        public const float StickDeadzone = 0.18f;
        private const float JoinStickThreshold = 0.35f;
        private const float CarouselThreshold = 0.6f;

        private static readonly Gamepad[] _slots = new Gamepad[2];
        private static readonly JoyConSource[] _joyconSlots = new JoyConSource[2];
        private static readonly Dictionary<Gamepad, FrameCache> _frames = new Dictionary<Gamepad, FrameCache>();
        private static readonly HashSet<int> _warmedDevices = new HashSet<int>();
        private static PromptMode _promptMode = PromptMode.Keyboard;
        private static bool _deviceHooked;

        /// <summary>Raised when a slot assignment changes or the prompt mode flips.</summary>
        public static event Action AssignmentsChanged;

        /// <summary>Raised with the slot index when an assigned pad is removed.</summary>
        public static event Action<int> PadDisconnected;

        public static PromptMode CurrentPromptMode => _promptMode;
        public static bool AnyPadAssigned => _slots[0] != null || _slots[1] != null
            || _joyconSlots[0] != null || _joyconSlots[1] != null;

        private sealed class FrameCache
        {
            // Held/axis fields from the freshest input-update snapshot.
            public ChefPadState lastSnap;
            // Pressed-edge fields OR-accumulated over every input update of
            // the frame stamped in <see cref="frame"/>.
            public ChefPadState edges;
            public int frame = -1;
            public float prevStickX; // starts at 0 so a stick already held at first sight still steps the carousel once
        }

        private sealed class Driver : MonoBehaviour
        {
            private void Update() => Tick();
        }

        static Oc2PadInput()
        {
            EnsureDeviceHook();
        }

        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Bootstrap()
        {
            EnsureDeviceHook();
            if (!Application.isPlaying) return;
            if (UnityEngine.Object.FindAnyObjectByType<Driver>() != null) return;
            var go = new GameObject("Oc2PadInputDriver");
            go.AddComponent<Driver>();
            UnityEngine.Object.DontDestroyOnLoad(go);
        }

        // Cached once: a method-group conversion allocates a new delegate on
        // every += / -=, and ReassertHooks runs every frame.
        private static readonly Action<InputDevice, InputDeviceChange> s_OnDeviceChange = OnDeviceChange;
        private static readonly Action s_OnAfterInputUpdate = OnAfterInputUpdate;

        private static void EnsureDeviceHook()
        {
            if (_deviceHooked) return;
            _deviceHooked = true;
            InputSystem.onDeviceChange += s_OnDeviceChange;
            InputSystem.onAfterUpdate += s_OnAfterInputUpdate;
        }

        // The static InputSystem events forward to whichever manager
        // instance is current, and that instance can be swapped out from
        // under existing subscribers (the test fixture's SaveAndReset does
        // exactly this between tests), silently dropping the handlers.
        // Re-asserting with remove+add once per frame keeps exactly one
        // subscription on the live manager in both the player and tests.
        private static void ReassertHooks()
        {
            // Only the editor's test fixture swaps the input manager; a
            // player keeps the one subscription made by EnsureDeviceHook.
            if (!Application.isEditor) return;
            InputSystem.onDeviceChange -= s_OnDeviceChange;
            InputSystem.onDeviceChange += s_OnDeviceChange;
            InputSystem.onAfterUpdate -= s_OnAfterInputUpdate;
            InputSystem.onAfterUpdate += s_OnAfterInputUpdate;
        }

        private static void OnDeviceChange(InputDevice device, InputDeviceChange change)
        {
            if (change != InputDeviceChange.Removed) return;
            _warmedDevices.Remove(device.deviceId);
            if (device is Gamepad gp) UnassignDevice(gp, notify: true);
        }

        // Runs right after every input update. Two jobs:
        //
        // 1. Warm-up: a pad that has not been through an input update yet
        //    has no previous-frame state buffer, and reading
        //    wasPressedThisFrame on it throws ArgumentNullException
        //    (observed with a pad added right before a scene's first
        //    FixedUpdate, and possible when hot-plugging mid-round). Such
        //    a pad cannot have produced intentional input yet - its first
        //    event is processed by the very update that warms it - so
        //    ReadDevice treats unwarmed pads as idle.
        //
        // 2. Snapshots: wasPressedThisFrame is only true during the update
        //    step that processed the press, and consumers read from both
        //    Update and FixedUpdate at unpredictable points relative to a
        //    frame's input updates. Snapshotting the mapped state here -
        //    the one moment the pressed edges are exact - and accumulating
        //    the edges per frame means no press is lost to read ordering
        //    and none leaks into the next frame.
        private static void OnAfterInputUpdate()
        {
            int frame = Time.frameCount;
            var all = Gamepad.all;
            for (int i = 0; i < all.Count; i++)
            {
                var gp = all[i];
                if (gp == null) continue;
                _warmedDevices.Add(gp.deviceId);

                var snap = MapStandard(gp);
                if (!_frames.TryGetValue(gp, out var cache))
                {
                    cache = new FrameCache();
                    _frames[gp] = cache;
                }

                float x = gp.leftStick.ReadValue().x;
                int step = 0;
                if (gp.dpad.left.wasPressedThisFrame) step = -1;
                else if (gp.dpad.right.wasPressedThisFrame) step = 1;
                else if (cache.prevStickX <= CarouselThreshold && x > CarouselThreshold) step = 1;
                else if (cache.prevStickX >= -CarouselThreshold && x < -CarouselThreshold) step = -1;
                cache.prevStickX = x;

                if (cache.frame != frame)
                {
                    cache.frame = frame;
                    cache.edges = default;
                }
                cache.edges.dashPressed |= snap.dashPressed;
                cache.edges.interactPressed |= snap.interactPressed;
                cache.edges.workPressed |= snap.workPressed;
                cache.edges.swapPressed |= snap.swapPressed;
                cache.edges.pausePressed |= snap.pausePressed;
                cache.edges.confirmPressed |= snap.confirmPressed;
                cache.edges.backPressed |= snap.backPressed;
                cache.edges.anyInput |= snap.anyInput;
                cache.edges.joinInput |= snap.joinInput;
                if (step != 0) cache.edges.carouselStep = step;

                cache.lastSnap = snap;
            }

            // Joy-Con Phase B: HID devices never appear in Gamepad.all,
            // so their snapshots are produced by the same after-update
            // hook through the Joy-Con source layer.
            JoyConPadSource.SnapshotDevices();
        }

        // ------------------------------------------------------------------
        // Mapping (the one place the Switch layout is defined)
        // ------------------------------------------------------------------

        /// <summary>
        /// Pure positional mapping from a standard gamepad to game actions.
        /// Switch layout: east = A (interact/confirm), south = B (dash/back),
        /// west = Y (work), north = X (swap), start = + (pause).
        /// </summary>
        public static ChefPadState MapStandard(Gamepad gp)
        {
            var s = new ChefPadState();
            if (gp == null) return s;

            Vector2 stick = gp.leftStick.ReadValue();
            float stickMag = stick.magnitude;
            s.move = stickMag > StickDeadzone ? Vector2.ClampMagnitude(stick, 1f) : Vector2.zero;
            s.dashPressed = gp.buttonSouth.wasPressedThisFrame;
            s.dashHeld = gp.buttonSouth.isPressed;
            s.interactPressed = gp.buttonEast.wasPressedThisFrame;
            s.workHeld = gp.buttonWest.isPressed;
            s.workPressed = gp.buttonWest.wasPressedThisFrame;
            s.swapPressed = gp.buttonNorth.wasPressedThisFrame;
            s.pausePressed = gp.startButton.wasPressedThisFrame;
            s.confirmPressed = gp.buttonEast.wasPressedThisFrame;
            s.backPressed = gp.buttonSouth.wasPressedThisFrame;
            s.boostHeld = gp.leftTrigger.isPressed;

            bool anyButton =
                gp.buttonEast.isPressed || gp.buttonSouth.isPressed ||
                gp.buttonWest.isPressed || gp.buttonNorth.isPressed ||
                gp.startButton.isPressed || gp.selectButton.isPressed ||
                gp.dpad.left.isPressed || gp.dpad.right.isPressed ||
                gp.dpad.up.isPressed || gp.dpad.down.isPressed ||
                gp.leftTrigger.isPressed || gp.rightTrigger.isPressed ||
                gp.leftShoulder.isPressed || gp.rightShoulder.isPressed;
            s.anyInput = anyButton || s.move != Vector2.zero;
            s.joinInput = anyButton || stickMag > JoinStickThreshold;
            return s;
        }

        // ------------------------------------------------------------------
        // Device reads (served from the onAfterUpdate snapshots)
        // ------------------------------------------------------------------

        private static ChefPadState ReadDevice(Gamepad gp)
        {
            if (gp == null || !_warmedDevices.Contains(gp.deviceId)) return default;
            if (!_frames.TryGetValue(gp, out var cache)) return default;

            // Held/axis fields always come from the freshest snapshot; the
            // pressed edges only count while the frame they were captured
            // in is still the current one.
            var s = cache.lastSnap;
            s.dashPressed = false;
            s.interactPressed = false;
            s.workPressed = false;
            s.swapPressed = false;
            s.pausePressed = false;
            s.confirmPressed = false;
            s.backPressed = false;
            s.carouselStep = 0;
            if (cache.frame == Time.frameCount)
            {
                s.dashPressed = cache.edges.dashPressed;
                s.interactPressed = cache.edges.interactPressed;
                s.workPressed = cache.edges.workPressed;
                s.swapPressed = cache.edges.swapPressed;
                s.pausePressed = cache.edges.pausePressed;
                s.confirmPressed = cache.edges.confirmPressed;
                s.backPressed = cache.edges.backPressed;
                s.carouselStep = cache.edges.carouselStep;
                s.anyInput |= cache.edges.anyInput;
                s.joinInput |= cache.edges.joinInput;
            }
            return s;
        }

        // ------------------------------------------------------------------
        // Assignment
        // ------------------------------------------------------------------

        public static Gamepad PadForPlayer(int playerIndex)
        {
            if (playerIndex < 0 || playerIndex > 1) return null;
            ScanAssignments();
            return _slots[playerIndex];
        }

        public static void Assign(Gamepad pad, int playerIndex)
        {
            if (pad == null || playerIndex < 0 || playerIndex > 1) return;
            int existing = SlotOf(pad);
            if (existing == playerIndex) return;
            if (existing >= 0) _slots[existing] = null;
            var displaced = _slots[playerIndex];
            if (displaced != null && displaced != pad) _frames.Remove(displaced);
            _slots[playerIndex] = pad;
            AssignmentsChanged?.Invoke();
        }

        public static bool HasUnassignedPadInput(out Gamepad pad)
        {
            ScanAssignments();
            var all = Gamepad.all;
            for (int i = 0; i < all.Count; i++)
            {
                var gp = all[i];
                if (gp == null || SlotOf(gp) >= 0) continue;
                if (ReadDevice(gp).joinInput)
                {
                    pad = gp;
                    return true;
                }
            }
            pad = null;
            return false;
        }

        /// <summary>Clears every assignment and resets the prompt mode (test support / full reset).</summary>
        public static void ResetAll()
        {
            _slots[0] = null;
            _slots[1] = null;
            for (int i = 0; i < 2; i++)
            {
                if (_joyconSlots[i] != null) _joyconSlots[i].Assigned = false;
                _joyconSlots[i] = null;
            }
            JoyConPadSource.ResetAll();
            _frames.Clear();
            _warmedDevices.Clear();
            if (_promptMode != PromptMode.Keyboard)
            {
                _promptMode = PromptMode.Keyboard;
            }
            AssignmentsChanged?.Invoke();
        }

        private static int SlotOf(Gamepad pad)
        {
            if (pad == null) return -1;
            if (_slots[0] == pad) return 0;
            if (_slots[1] == pad) return 1;
            return -1;
        }

        private static void UnassignDevice(Gamepad gp, bool notify)
        {
            int slot = SlotOf(gp);
            _frames.Remove(gp);
            if (slot < 0) return;
            _slots[slot] = null;
            AssignmentsChanged?.Invoke();
            if (notify) PadDisconnected?.Invoke(slot);
        }

        private static int JoyconSlotOf(JoyConSource src)
        {
            if (src == null) return -1;
            if (_joyconSlots[0] == src) return 0;
            if (_joyconSlots[1] == src) return 1;
            return -1;
        }

        private static void AssignJoycon(JoyConSource src, int playerIndex)
        {
            if (src == null || playerIndex < 0 || playerIndex > 1) return;
            if (JoyconSlotOf(src) == playerIndex) return;
            int existing = JoyconSlotOf(src);
            if (existing >= 0) _joyconSlots[existing] = null;
            _joyconSlots[playerIndex] = src;
            src.Assigned = true;
            AssignmentsChanged?.Invoke();
        }

        private static void PruneJoyconSlots()
        {
            for (int slot = 0; slot < 2; slot++)
            {
                var src = _joyconSlots[slot];
                if (src != null && !src.IsConnected)
                {
                    _joyconSlots[slot] = null;
                    src.Assigned = false;
                    AssignmentsChanged?.Invoke();
                    PadDisconnected?.Invoke(slot);
                }
            }
        }

        private static int FirstFreeSlot()
        {
            for (int slot = 0; slot < 2; slot++)
            {
                if (_slots[slot] == null && _joyconSlots[slot] == null) return slot;
            }
            return -1;
        }

        private static void PruneDisconnected()
        {
            var all = Gamepad.all;
            for (int slot = 0; slot < 2; slot++)
            {
                var gp = _slots[slot];
                if (gp != null && !Contains(all, gp)) UnassignDevice(gp, notify: true);
            }
            if (_frames.Count > 0)
            {
                List<Gamepad> stale = null;
                foreach (var key in _frames.Keys)
                {
                    if (!Contains(all, key)) (stale ??= new List<Gamepad>()).Add(key);
                }
                if (stale != null)
                {
                    for (int i = 0; i < stale.Count; i++) _frames.Remove(stale[i]);
                }
            }
        }

        private static bool Contains(IReadOnlyList<Gamepad> list, Gamepad gp)
        {
            for (int i = 0; i < list.Count; i++)
            {
                if (list[i] == gp) return true;
            }
            return false;
        }

        /// <summary>
        /// Claims free slots for pads that are giving join-level input.
        /// Idempotent and cheap; run by the driver every frame and lazily by
        /// every read so a join registers in the same frame it happens.
        /// </summary>
        private static void ScanAssignments()
        {
            PruneDisconnected();
            PruneJoyconSlots();
            var all = Gamepad.all;
            for (int i = 0; i < all.Count; i++)
            {
                var gp = all[i];
                if (gp == null || SlotOf(gp) >= 0) continue;
                if (!ReadDevice(gp).joinInput) continue;
                int free = FirstFreeSlot();
                if (free < 0) return;
                Assign(gp, free);
            }
            var sources = JoyConPadSource.Sources;
            for (int i = 0; i < sources.Count; i++)
            {
                var src = sources[i];
                if (src == null || JoyconSlotOf(src) >= 0) continue;
                if (!src.JoinInput) continue;
                int free = FirstFreeSlot();
                if (free < 0) return;
                AssignJoycon(src, free);
            }
        }

        // ------------------------------------------------------------------
        // Reads
        // ------------------------------------------------------------------

        public static bool TryReadChef(int playerIndex, out ChefPadState state)
        {
            state = default;
            if (playerIndex < 0 || playerIndex > 1) return false;
            ScanAssignments();
            bool any = false;
            var gp = _slots[playerIndex];
            if (gp != null)
            {
                state = ReadDevice(gp);
                any = true;
            }
            var src = _joyconSlots[playerIndex];
            if (src != null && src.IsConnected)
            {
                var joyconState = src.ReadState();
                state = any ? ChefPadState.Merge(state, joyconState) : joyconState;
                any = true;
            }
            return any;
        }

        /// <summary>Merged read across both assigned pads (menus, pause, the single-driver truck).</summary>
        public static bool TryReadAnyPad(out ChefPadState state)
        {
            state = default;
            bool any = false;
            for (int slot = 0; slot < 2; slot++)
            {
                if (TryReadChef(slot, out var s))
                {
                    state = any ? ChefPadState.Merge(state, s) : s;
                    any = true;
                }
            }
            return any;
        }

        // ------------------------------------------------------------------
        // Per-frame tick: assignment scan + prompt mode tracking
        // ------------------------------------------------------------------

        private static void Tick()
        {
            ReassertHooks();
            ScanAssignments();
            TrackPromptMode();
        }

        private static void TrackPromptMode()
        {
            var all = Gamepad.all;
            PromptMode next = _promptMode;
            if (all.Count == 0 && !JoyConPadSource.HasAnyDevice)
            {
                next = PromptMode.Keyboard;
            }
            else
            {
                bool padInput = false;
                for (int i = 0; i < all.Count; i++)
                {
                    if (all[i] != null && ReadDevice(all[i]).anyInput)
                    {
                        padInput = true;
                        break;
                    }
                }
                if (!padInput)
                {
                    var sources = JoyConPadSource.Sources;
                    for (int i = 0; i < sources.Count; i++)
                    {
                        if (sources[i] != null && sources[i].AnyInput)
                        {
                            padInput = true;
                            break;
                        }
                    }
                }
                var kb = Keyboard.current;
                bool kbInput = kb != null && kb.anyKey.isPressed;
                if (padInput) next = PromptMode.SwitchPad;
                else if (kbInput) next = PromptMode.Keyboard;
            }
            if (next != _promptMode)
            {
                _promptMode = next;
                AssignmentsChanged?.Invoke();
            }
        }
    }
}
