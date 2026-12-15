using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Controls;

namespace Overcooked
{
    public enum JoyConSourceMode
    {
        /// <summary>One Joy-Con held sideways (position-based layout).</summary>
        Single = 0,
        /// <summary>L + R combined into one virtual pad (Switch layout).</summary>
        Pair = 1
    }

    /// <summary>
    /// One logical Joy-Con input source: either a single Joy-Con held
    /// sideways or an L+R pair combined into one virtual pad. Exposes
    /// the same snapshot semantics as Oc2PadInput's gamepad path -
    /// <see cref="ReadState"/> returns held state from the latest
    /// snapshot plus this frame's accumulated pressed edges - so
    /// Oc2PadInput can merge sources into ChefPadState uniformly.
    /// </summary>
    public sealed class JoyConSource
    {
        internal JoyConPadSource.Tracker LeftTracker;
        internal JoyConPadSource.Tracker RightTracker;

        public JoyConSourceMode Mode { get; internal set; }

        /// <summary>Set once Oc2PadInput has claimed this source for a
        /// player slot. Assigned sources are never re-grouped (design
        /// doc section 3-3).</summary>
        public bool Assigned { get; internal set; }

        internal JoyConButtons PrevButtons;
        internal readonly JoyConCarouselTracker Carousel = new JoyConCarouselTracker();
        internal ChefPadState LastSnap;
        internal ChefPadState Edges;
        internal int EdgeFrame = -1;
        internal bool HasSnapshot;

        public bool IsConnected
        {
            get
            {
                return (LeftTracker != null && LeftTracker.Present)
                    || (RightTracker != null && RightTracker.Present);
            }
        }

        public bool AnyInput
        {
            get { return HasSnapshot && (LastSnap.anyInput || Edges.anyInput); }
        }

        public bool JoinInput
        {
            get { return HasSnapshot && (LastSnap.joinInput || Edges.joinInput); }
        }

        /// <summary>Held state from the latest snapshot + this frame's
        /// accumulated edges (mirrors Oc2PadInput.ReadDevice).</summary>
        public ChefPadState ReadState()
        {
            var s = LastSnap;
            s.dashPressed = false;
            s.interactPressed = false;
            s.workPressed = false;
            s.swapPressed = false;
            s.pausePressed = false;
            s.confirmPressed = false;
            s.backPressed = false;
            s.carouselStep = 0;
            if (EdgeFrame == Time.frameCount)
            {
                s.dashPressed = Edges.dashPressed;
                s.interactPressed = Edges.interactPressed;
                s.workPressed = Edges.workPressed;
                s.swapPressed = Edges.swapPressed;
                s.pausePressed = Edges.pausePressed;
                s.confirmPressed = Edges.confirmPressed;
                s.backPressed = Edges.backPressed;
                s.carouselStep = Edges.carouselStep;
                s.anyInput |= Edges.anyInput;
                s.joinInput |= Edges.joinInput;
            }
            return s;
        }
    }

    /// <summary>
    /// Joy-Con Phase B device layer: polls the Input System for
    /// Joy-Con devices (diff-based, like Oc2PadInput's gamepad
    /// tracking - event subscription proved fragile there), feeds each
    /// device's raw bytes through <see cref="JoyConReportParser"/>,
    /// groups devices into sources (pair merge / demotion per design
    /// doc section 3-3), and keeps the 0x30 mode activation running.
    ///
    /// Grouping rules: a source claimed by a player slot is never
    /// re-grouped. Unclaimed singles of opposite sides merge into a
    /// pair when both are present; a pair that loses one side demotes
    /// to a sideways single. (Design asks for an on-screen banner on
    /// demotion; that UI hook is a follow-up - PadDisconnected still
    /// fires on full loss.)
    /// </summary>
    public static class JoyConPadSource
    {
        internal sealed class Tracker
        {
            public InputDevice Device;
            public JoyConSide Side;
            public bool Present = true;
            public JoyConSource Source;
            public JoyConRawState CurrentRaw;
            public bool HasRaw;

            private AxisControl _reportId, _timer, _battery;
            private AxisControl _buttonsRight, _buttonsShared, _buttonsLeft;
            private AxisControl _stickL0, _stickL1, _stickL2, _stickR0, _stickR1, _stickR2;
            private AxisControl _replyAck, _replySubcommand;
            private bool _controlsBound;
            private readonly byte[] _buf = new byte[15];

            private AxisControl Bind(string name)
            {
                try { return Device.GetChildControl<AxisControl>(name); }
                catch (Exception) { return null; }
            }

            private void BindControls()
            {
                _reportId = Bind("reportId");
                _timer = Bind("timer");
                _battery = Bind("batteryInfo");
                _buttonsRight = Bind("buttonsRight");
                _buttonsShared = Bind("buttonsShared");
                _buttonsLeft = Bind("buttonsLeft");
                _stickL0 = Bind("stickL0");
                _stickL1 = Bind("stickL1");
                _stickL2 = Bind("stickL2");
                _stickR0 = Bind("stickR0");
                _stickR1 = Bind("stickR1");
                _stickR2 = Bind("stickR2");
                _replyAck = Bind("replyAck");
                _replySubcommand = Bind("replySubcommand");
                _controlsBound = _reportId != null && _buttonsRight != null && _buttonsShared != null && _buttonsLeft != null;
            }

            // Measured (EditMode probe, 2026-11-29): an Axis control
            // over a BYTE state block returns the byte NORMALIZED to
            // 0..1 (byte / 255), not the raw 0..255 value - so scale
            // back before rounding. The normalization happens in the
            // Input System control read, not in the HID backend, so
            // this one conversion covers real hardware too.
            private static byte ReadByte(AxisControl control)
            {
                if (control == null) return 0;
                float v = control.ReadValue() * 255f;
                if (v < 0f) v = 0f;
                if (v > 255f) v = 255f;
                return (byte)(v + 0.5f);
            }

            /// <summary>Reads the device's current raw report through
            /// the byte controls and parses it. Returns false when the
            /// current report is not a button/stick report (e.g. a
            /// 0x21 subcommand reply - those are consumed here for mode
            /// activation observation).</summary>
            public bool ReadRaw(out JoyConRawState raw)
            {
                raw = new JoyConRawState();
                if (!_controlsBound) BindControls();
                if (!_controlsBound) return false;

                _buf[0] = ReadByte(_reportId);
                _buf[1] = ReadByte(_timer);
                _buf[2] = ReadByte(_battery);
                _buf[3] = ReadByte(_buttonsRight);
                _buf[4] = ReadByte(_buttonsShared);
                _buf[5] = ReadByte(_buttonsLeft);
                _buf[6] = ReadByte(_stickL0);
                _buf[7] = ReadByte(_stickL1);
                _buf[8] = ReadByte(_stickL2);
                _buf[9] = ReadByte(_stickR0);
                _buf[10] = ReadByte(_stickR1);
                _buf[11] = ReadByte(_stickR2);
                _buf[12] = 0;
                _buf[13] = ReadByte(_replyAck);
                _buf[14] = ReadByte(_replySubcommand);

                if (_buf[0] == JoyConReportParser.ReportIdSubcommandReply)
                {
                    byte ack, subcommand;
                    if (JoyConReportParser.TryParseSubcommandReply(_buf, 0, out ack, out subcommand)
                        && subcommand == JoyConOutputPacket.SubcommandSetReportMode
                        && JoyConReportParser.IsSuccessAck(ack))
                    {
                        JoyConModeActivator.ObserveStandardMode(Device);
                    }
                    return false;
                }
                return JoyConReportParser.ParseReport(_buf, 0, Side, out raw);
            }
        }

        private static readonly List<Tracker> _trackers = new List<Tracker>();
        private static readonly List<JoyConSource> _sources = new List<JoyConSource>();
        private static float _lastRegisterCheck = -10f;

        public static IReadOnlyList<JoyConSource> Sources
        {
            get { return _sources; }
        }

        public static bool HasAnyDevice
        {
            get
            {
                for (int i = 0; i < _trackers.Count; i++)
                {
                    if (_trackers[i].Present) return true;
                }
                return false;
            }
        }

        /// <summary>Per-frame entry point (called from
        /// Oc2PadInput.OnAfterInputUpdate): refresh the device set,
        /// drive mode activation, parse fresh reports, and rebuild
        /// every source's snapshot with accumulated edges.</summary>
        public static void SnapshotDevices()
        {
            if (Time.realtimeSinceStartup - _lastRegisterCheck > 1f)
            {
                _lastRegisterCheck = Time.realtimeSinceStartup;
                JoyConHIDRegistrar.RegisterLayouts();
            }

            if (PollDevices()) Regroup();

            double now = Time.realtimeSinceStartupAsDouble;
            for (int i = 0; i < _trackers.Count; i++)
            {
                var t = _trackers[i];
                if (!t.Present) continue;
                JoyConModeActivator.Maintain(t.Device, now);
                JoyConRawState raw;
                if (t.ReadRaw(out raw))
                {
                    t.CurrentRaw = raw;
                    t.HasRaw = true;
                    if (raw.ReportId == JoyConReportParser.ReportIdStandard)
                    {
                        JoyConModeActivator.ObserveStandardMode(t.Device);
                    }
                }
            }

            for (int i = 0; i < _sources.Count; i++)
            {
                ComputeSnapshot(_sources[i]);
            }
        }

        private static bool PollDevices()
        {
            bool changed = false;
            var devices = InputSystem.devices;
            for (int i = 0; i < devices.Count; i++)
            {
                var device = devices[i];
                JoyConSide side;
                if (device is JoyConLHID) side = JoyConSide.Left;
                else if (device is JoyConRHID) side = JoyConSide.Right;
                else continue;

                if (FindTracker(device) == null)
                {
                    _trackers.Add(new Tracker { Device = device, Side = side, Present = true });
                    changed = true;
                }
            }
            for (int i = _trackers.Count - 1; i >= 0; i--)
            {
                var t = _trackers[i];
                bool stillThere = false;
                for (int j = 0; j < devices.Count; j++)
                {
                    if (devices[j] == t.Device) { stillThere = true; break; }
                }
                if (!stillThere)
                {
                    t.Present = false;
                    JoyConModeActivator.Forget(t.Device);
                    _trackers.RemoveAt(i);
                    changed = true;
                }
            }
            return changed;
        }

        private static Tracker FindTracker(InputDevice device)
        {
            for (int i = 0; i < _trackers.Count; i++)
            {
                if (_trackers[i].Device == device) return _trackers[i];
            }
            return null;
        }

        private static void Regroup()
        {
            // Drop sources whose devices are all gone.
            for (int i = _sources.Count - 1; i >= 0; i--)
            {
                var s = _sources[i];
                if (!s.IsConnected)
                {
                    if (s.LeftTracker != null && s.LeftTracker.Source == s) s.LeftTracker.Source = null;
                    if (s.RightTracker != null && s.RightTracker.Source == s) s.RightTracker.Source = null;
                    // Clear the last snapshot so a slot still holding this
                    // source stops reporting its stale input after disconnect.
                    s.HasSnapshot = false;
                    s.LastSnap = default;
                    s.Edges = default;
                    s.EdgeFrame = -1;
                    _sources.RemoveAt(i);
                }
            }
            // Detach trackers that vanished from their sources.
            for (int i = 0; i < _sources.Count; i++)
            {
                var s = _sources[i];
                if (s.LeftTracker != null && !s.LeftTracker.Present) { s.LeftTracker.Source = null; s.LeftTracker = null; }
                if (s.RightTracker != null && !s.RightTracker.Present) { s.RightTracker.Source = null; s.RightTracker = null; }
            }
            // Demote pairs that lost a side (assigned sources keep
            // their object; only the mode flips, per design 3-3).
            for (int i = 0; i < _sources.Count; i++)
            {
                var s = _sources[i];
                if (s.Mode == JoyConSourceMode.Pair && (s.LeftTracker == null) != (s.RightTracker == null))
                {
                    s.Mode = JoyConSourceMode.Single;
                    s.PrevButtons = JoyConButtons.None;
                    s.Carousel.Reset();
                }
            }
            // Any tracker without a source becomes a sideways single.
            for (int i = 0; i < _trackers.Count; i++)
            {
                var t = _trackers[i];
                if (!t.Present || t.Source != null) continue;
                var s = new JoyConSource { Mode = JoyConSourceMode.Single };
                if (t.Side == JoyConSide.Left) s.LeftTracker = t;
                else s.RightTracker = t;
                t.Source = s;
                _sources.Add(s);
            }
            // Merge unassigned opposite-side singles into a pair.
            JoyConSource singleL = null, singleR = null;
            for (int i = 0; i < _sources.Count; i++)
            {
                var s = _sources[i];
                if (s.Assigned || s.Mode != JoyConSourceMode.Single) continue;
                if (s.LeftTracker != null && s.RightTracker == null && singleL == null) singleL = s;
                if (s.RightTracker != null && s.LeftTracker == null && singleR == null) singleR = s;
            }
            if (singleL != null && singleR != null)
            {
                var pair = new JoyConSource
                {
                    Mode = JoyConSourceMode.Pair,
                    LeftTracker = singleL.LeftTracker,
                    RightTracker = singleR.RightTracker
                };
                pair.LeftTracker.Source = pair;
                pair.RightTracker.Source = pair;
                _sources.Remove(singleL);
                _sources.Remove(singleR);
                _sources.Add(pair);
            }
        }

        private static void ComputeSnapshot(JoyConSource source)
        {
            bool transitioned = false;
            JoyConActionState action;
            int carouselStep = 0;
            if (source.Mode == JoyConSourceMode.Pair)
            {
                var left = source.LeftTracker != null && source.LeftTracker.HasRaw
                    ? source.LeftTracker.CurrentRaw : new JoyConRawState();
                var right = source.RightTracker != null && source.RightTracker.HasRaw
                    ? source.RightTracker.CurrentRaw : new JoyConRawState();
                var combined = JoyConPairCombiner.Combine(left, right);
                action = JoyConActionMap.MapPair(combined, source.PrevButtons);
                if (combined.IsValid)
                {
                    transitioned = combined.Buttons != source.PrevButtons;
                    source.PrevButtons = combined.Buttons;
                    carouselStep = source.Carousel.Step(action.CarouselAxis, action.CarouselLeftEdge, action.CarouselRightEdge);
                }
            }
            else
            {
                var tracker = source.LeftTracker != null ? source.LeftTracker : source.RightTracker;
                if (tracker == null || !tracker.HasRaw)
                {
                    source.HasSnapshot = false;
                    return;
                }
                var raw = tracker.CurrentRaw;
                action = JoyConActionMap.MapSideways(raw, source.PrevButtons);
                transitioned = raw.Buttons != source.PrevButtons;
                source.PrevButtons = raw.Buttons;
                carouselStep = source.Carousel.Step(action.CarouselAxis, false, false);
            }

            var snap = new ChefPadState
            {
                move = new Vector2(action.MoveX, action.MoveY),
                dashHeld = action.DashHeld,
                dashPressed = action.DashPressed,
                interactPressed = action.InteractPressed,
                workHeld = action.WorkHeld,
                workPressed = action.WorkPressed,
                swapPressed = action.SwapPressed,
                pausePressed = action.PausePressed,
                confirmPressed = action.ConfirmPressed,
                backPressed = action.BackPressed,
                boostHeld = action.BoostHeld,
                carouselStep = carouselStep,
                anyInput = action.AnyInput,
                joinInput = action.JoinInput
            };

            // Edge accumulation window: edges OR-accumulate across
            // repeated snapshots of the SAME device state (the
            // after-update hook and a direct call can both snapshot
            // one input update), but a button-state transition
            // starts a fresh set - a press must not keep firing
            // after its release has been snapshotted, and keying
            // the window to Time.frameCount alone cannot express
            // that where frames do not advance between input
            // updates (EditMode, a stalled player loop).
            if (source.EdgeFrame != Time.frameCount || transitioned)
            {
                source.EdgeFrame = Time.frameCount;
                source.Edges = default(ChefPadState);
            }
            var e = source.Edges;
            e.dashPressed |= snap.dashPressed;
            e.interactPressed |= snap.interactPressed;
            e.workPressed |= snap.workPressed;
            e.swapPressed |= snap.swapPressed;
            e.pausePressed |= snap.pausePressed;
            e.confirmPressed |= snap.confirmPressed;
            e.backPressed |= snap.backPressed;
            if (snap.carouselStep != 0) e.carouselStep = snap.carouselStep;
            e.anyInput |= snap.anyInput;
            e.joinInput |= snap.joinInput;
            source.Edges = e;

            source.LastSnap = snap;
            source.HasSnapshot = true;
        }

        public static void ResetAll()
        {
            _trackers.Clear();
            _sources.Clear();
            JoyConModeActivator.ResetAll();
        }
    }
}
