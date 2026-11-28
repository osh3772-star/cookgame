using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Layouts;
using UnityEngine.InputSystem.LowLevel;
using UnityEngine.InputSystem.Utilities;

namespace Overcooked
{
    /// <summary>
    /// Joy-Con Phase B: Input System surface for Joy-Con HID reports.
    ///
    /// The state struct mirrors the raw HID report (format 'HID', the
    /// format the native HID backend tags its state events with), with
    /// the report ID at offset 0 - the same arrangement the Input System
    /// package itself documents for Switch full reports (see its
    /// SwitchProControllerHID converter, whose 0x30 offsets match the
    /// ones used here). Button controls sit at the exact bit offsets of
    /// report bytes 3/4/5; the 12-bit-packed sticks cannot be expressed
    /// as Input System axis controls, so their six bytes are exposed as
    /// byte controls and unpacked by <see cref="JoyConReportParser"/>
    /// in JoyConPadSource. That split is deliberate: one parser, tested
    /// with synthetic reports, owns all wire-format knowledge.
    ///
    /// HARDWARE-CONFIRMATION ITEMS (no physical Joy-Con was available;
    /// see docs/조이콘PhaseB-구현-2026-11-28.md for the full list):
    /// - whether the Windows HID backend delivers the vendor reports
    ///   (0x30, 49 bytes) into this state block untruncated;
    /// - whether the layout matcher (interface + manufacturer +
    ///   product) matches the descriptions real adapters present;
    /// - whether byte controls read back raw 0..255 values.
    /// </summary>
    [StructLayout(LayoutKind.Explicit, Size = 49)]
    public struct JoyConReportState : IInputStateTypeInfo
    {
        public static FourCC Format = new FourCC('H', 'I', 'D');
        public FourCC format { get { return Format; } }

        [InputControl(name = "reportId", layout = "Axis", format = "BYTE")]
        [FieldOffset(0)] public byte reportId;

        [InputControl(name = "timer", layout = "Axis", format = "BYTE")]
        [FieldOffset(1)] public byte timer;

        [InputControl(name = "batteryInfo", layout = "Axis", format = "BYTE")]
        [FieldOffset(2)] public byte batteryInfo;

        // Byte 3: right family - Y X B A SR SL R ZR
        [InputControl(name = "buttonsRight", layout = "Axis", format = "BYTE")]
        [InputControl(name = "buttonY", layout = "Button", bit = 0)]
        [InputControl(name = "buttonX", layout = "Button", bit = 1)]
        [InputControl(name = "buttonB", layout = "Button", bit = 2)]
        [InputControl(name = "buttonA", layout = "Button", bit = 3)]
        [InputControl(name = "srR", layout = "Button", bit = 4)]
        [InputControl(name = "slR", layout = "Button", bit = 5)]
        [InputControl(name = "buttonR", layout = "Button", bit = 6)]
        [InputControl(name = "buttonZR", layout = "Button", bit = 7)]
        [FieldOffset(3)] public byte buttonsRight;

        // Byte 4: shared - Minus Plus RStick LStick Home Capture
        [InputControl(name = "buttonsShared", layout = "Axis", format = "BYTE")]
        [InputControl(name = "minus", layout = "Button", bit = 0)]
        [InputControl(name = "plus", layout = "Button", bit = 1)]
        [InputControl(name = "rightStickPress", layout = "Button", bit = 2)]
        [InputControl(name = "leftStickPress", layout = "Button", bit = 3)]
        [InputControl(name = "home", layout = "Button", bit = 4)]
        [InputControl(name = "capture", layout = "Button", bit = 5)]
        [FieldOffset(4)] public byte buttonsShared;

        // Byte 5: left family - Down Up Right Left SR SL L ZL
        [InputControl(name = "buttonsLeft", layout = "Axis", format = "BYTE")]
        [InputControl(name = "dpadDown", layout = "Button", bit = 0)]
        [InputControl(name = "dpadUp", layout = "Button", bit = 1)]
        [InputControl(name = "dpadRight", layout = "Button", bit = 2)]
        [InputControl(name = "dpadLeft", layout = "Button", bit = 3)]
        [InputControl(name = "srL", layout = "Button", bit = 4)]
        [InputControl(name = "slL", layout = "Button", bit = 5)]
        [InputControl(name = "buttonL", layout = "Button", bit = 6)]
        [InputControl(name = "buttonZL", layout = "Button", bit = 7)]
        [FieldOffset(5)] public byte buttonsLeft;

        // Bytes 6-11: 12-bit packed sticks (see JoyConReportParser).
        [InputControl(name = "stickL0", layout = "Axis", format = "BYTE")]
        [FieldOffset(6)] public byte stickL0;
        [InputControl(name = "stickL1", layout = "Axis", format = "BYTE")]
        [FieldOffset(7)] public byte stickL1;
        [InputControl(name = "stickL2", layout = "Axis", format = "BYTE")]
        [FieldOffset(8)] public byte stickL2;
        [InputControl(name = "stickR0", layout = "Axis", format = "BYTE")]
        [FieldOffset(9)] public byte stickR0;
        [InputControl(name = "stickR1", layout = "Axis", format = "BYTE")]
        [FieldOffset(10)] public byte stickR1;
        [InputControl(name = "stickR2", layout = "Axis", format = "BYTE")]
        [FieldOffset(11)] public byte stickR2;

        [InputControl(name = "vibrationReport", layout = "Axis", format = "BYTE")]
        [FieldOffset(12)] public byte vibrationReport;

        // In a 0x21 subcommand reply, bytes 13/14 are the ACK and the
        // echoed subcommand ID. In 0x30 reports these offsets are IMU
        // data; the controls exist so JoyConPadSource can observe mode
        // switch replies without a second layout.
        [InputControl(name = "replyAck", layout = "Axis", format = "BYTE")]
        [FieldOffset(13)] public byte replyAck;
        [InputControl(name = "replySubcommand", layout = "Axis", format = "BYTE")]
        [FieldOffset(14)] public byte replySubcommand;
    }

    [InputControlLayout(stateType = typeof(JoyConReportState), displayName = "Joy-Con (L)")]
    public class JoyConLHID : InputDevice
    {
    }

    [InputControlLayout(stateType = typeof(JoyConReportState), displayName = "Joy-Con (R)")]
    public class JoyConRHID : InputDevice
    {
    }

    /// <summary>
    /// Registers the Joy-Con layouts over the generic HID fallback (the
    /// officially documented workflow for unsupported HID devices: a
    /// matching custom layout replaces the descriptor-generated one).
    /// Registration is presence-checked on every call because the test
    /// fixture swaps the Input System manager - and its layout table -
    /// between tests.
    /// </summary>
    public static class JoyConHIDRegistrar
    {
        [RuntimeInitializeOnLoadMethod(RuntimeInitializeLoadType.BeforeSceneLoad)]
        private static void Bootstrap()
        {
            RegisterLayouts();
        }

        public static void RegisterLayouts()
        {
            TryRegister<JoyConLHID>(@"Joy-Con \(L\)");
            TryRegister<JoyConRHID>(@"Joy-Con \(R\)");
        }

        private static void TryRegister<TDevice>(string productPattern) where TDevice : InputDevice
        {
            string name = typeof(TDevice).Name;
            foreach (var layoutName in InputSystem.ListLayouts())
            {
                if (layoutName == name) return;
            }
            InputSystem.RegisterLayout<TDevice>(
                matches: new InputDeviceMatcher()
                    .WithInterface("HID")
                    .WithManufacturer("Nintendo")
                    .WithProduct(productPattern));
        }
    }

    /// <summary>
    /// HID output command carrying one Joy-Con output report. The
    /// 'HIDO' command type is the Input System HID backend's generic
    /// output-report channel - the same mechanism the package's own
    /// DualShock and Switch Pro drivers use to talk to their devices
    /// over the HID interface (their command structs are the model for
    /// this layout; the payload definition here is original, built from
    /// <see cref="JoyConOutputPacket"/>).
    /// </summary>
    [StructLayout(LayoutKind.Explicit, Size = kSize)]
    public struct JoyConHIDOutputCommand : IInputDeviceCommandInfo
    {
        public static FourCC Type { get { return new FourCC('H', 'I', 'D', 'O'); } }
        public FourCC typeStatic { get { return Type; } }

        internal const int kSize = InputDeviceCommand.BaseCommandSize + JoyConOutputPayload.kSize;

        [FieldOffset(0)] public InputDeviceCommand baseCommand;
        [FieldOffset(InputDeviceCommand.BaseCommandSize)] public JoyConOutputPayload payload;

        public static JoyConHIDOutputCommand Create(byte[] report)
        {
            return new JoyConHIDOutputCommand
            {
                baseCommand = new InputDeviceCommand(Type, kSize),
                payload = JoyConOutputPayload.FromPacket(report)
            };
        }
    }

    /// <summary>The 49-byte Joy-Con output report (report 0x01).</summary>
    [StructLayout(LayoutKind.Sequential)]
    public struct JoyConOutputPayload
    {
        internal const int kSize = 49;

        public byte reportId;
        public byte timing;
        public byte rumble0, rumble1, rumble2, rumble3, rumble4, rumble5, rumble6, rumble7;
        public byte subcommand;
        public byte arg0;
        // Remaining bytes of the documented 49-byte output report.
        public byte tail0, tail1, tail2, tail3, tail4, tail5, tail6, tail7, tail8, tail9;
        public byte tail10, tail11, tail12, tail13, tail14, tail15, tail16, tail17, tail18, tail19;
        public byte tail20, tail21, tail22, tail23, tail24, tail25, tail26, tail27, tail28, tail29;
        public byte tail30, tail31, tail32, tail33, tail34, tail35, tail36;

        public static JoyConOutputPayload FromPacket(byte[] packet)
        {
            var p = new JoyConOutputPayload();
            if (packet == null) return p;
            if (packet.Length > 0) p.reportId = packet[0];
            if (packet.Length > 1) p.timing = packet[1];
            if (packet.Length > 9)
            {
                p.rumble0 = packet[2]; p.rumble1 = packet[3]; p.rumble2 = packet[4]; p.rumble3 = packet[5];
                p.rumble4 = packet[6]; p.rumble5 = packet[7]; p.rumble6 = packet[8]; p.rumble7 = packet[9];
            }
            if (packet.Length > 10) p.subcommand = packet[10];
            if (packet.Length > 11) p.arg0 = packet[11];
            return p;
        }
    }

    /// <summary>
    /// Transport seam for Joy-Con output reports. The default
    /// implementation goes through the Input System HID backend
    /// ('HIDO'). HARDWARE-CONFIRMATION ITEM: every proven public
    /// implementation (JoyconLib, BetterJoy - both MIT) talks to the
    /// device through hidapi directly, outside the Input System. If the
    /// 'HIDO' path turns out not to reach a real Joy-Con on this
    /// Windows/Unity combination, the fallback is a hidapi transport
    /// behind this same interface - HIDrogen (TheNathannator, MIT,
    /// UPM com.thenathannator.hidrogen) provides the hidapi backend
    /// for the Input System, and JoyconLib's approach is the model for
    /// a fully external transport. Swapping is one assignment to
    /// <see cref="JoyConModeActivator.Transport"/>; no other code
    /// changes. The hidapi path is intentionally not vendored here:
    /// adding a native-plugin package without hardware to validate it
    /// against would be unverifiable surface area.
    /// </summary>
    public interface IJoyConOutputTransport
    {
        /// <summary>Returns the backend result: &gt; 0 when the backend
        /// accepted the command, &lt;= 0 when it rejected it. Acceptance
        /// is not device acknowledgement - see JoyConModeActivator.</summary>
        long SendOutputReport(InputDevice device, byte[] report);
    }

    public sealed class InputSystemJoyConTransport : IJoyConOutputTransport
    {
        public long SendOutputReport(InputDevice device, byte[] report)
        {
            if (device == null || report == null) return -1;
            var command = JoyConHIDOutputCommand.Create(report);
            return device.ExecuteCommand(ref command);
        }
    }

    public enum JoyConActivationStatus
    {
        /// <summary>No output report attempted yet.</summary>
        NotAttempted = 0,
        /// <summary>Mode-switch packets were handed to the backend; no
        /// confirming input report (0x30, or a 0x21 ACK for 0x03) has
        /// been observed. This is NOT success.</summary>
        SentAwaitingReports = 1,
        /// <summary>A standard full report (0x30) or a success ACK for
        /// subcommand 0x03 was actually observed from the device.</summary>
        StandardModeObserved = 2,
        /// <summary>All attempts were rejected by the backend
        /// (ExecuteCommand &lt;= 0) or threw.</summary>
        SendFailed = 3
    }

    /// <summary>
    /// Drives the 0x30 standard-report-mode activation: a paired
    /// Joy-Con only sends simple 0x3F reports until the host sends
    /// subcommand 0x03 with argument 0x30 in an output report 0x01.
    /// Attempts repeat on an interval (mirroring the retry philosophy
    /// of the package's Switch Pro handshake) and success is only ever
    /// recorded from observed device traffic, never from a send result.
    /// </summary>
    public static class JoyConModeActivator
    {
        public const int MaxAttempts = 5;
        public const double RetryIntervalSeconds = 2.0;

        private sealed class Track
        {
            public int Attempts;
            public double LastAttemptTime;
            public long LastSendResult;
            public byte Timing;
            public JoyConActivationStatus Status;
        }

        private static readonly Dictionary<InputDevice, Track> _tracks = new Dictionary<InputDevice, Track>();

        /// <summary>Swappable for a hidapi-backed transport (see
        /// IJoyConOutputTransport). Defaults to the Input System path.</summary>
        public static IJoyConOutputTransport Transport = new InputSystemJoyConTransport();

        public static JoyConActivationStatus GetStatus(InputDevice device)
        {
            Track t;
            if (device != null && _tracks.TryGetValue(device, out t)) return t.Status;
            return JoyConActivationStatus.NotAttempted;
        }

        public static int GetAttempts(InputDevice device)
        {
            Track t;
            if (device != null && _tracks.TryGetValue(device, out t)) return t.Attempts;
            return 0;
        }

        public static long GetLastSendResult(InputDevice device)
        {
            Track t;
            if (device != null && _tracks.TryGetValue(device, out t)) return t.LastSendResult;
            return 0;
        }

        /// <summary>Called when a device is seen and on every snapshot
        /// cadence; sends the mode-switch packet when due.</summary>
        public static void Maintain(InputDevice device, double now)
        {
            if (device == null) return;
            Track t;
            if (!_tracks.TryGetValue(device, out t))
            {
                t = new Track();
                _tracks[device] = t;
            }
            if (t.Status == JoyConActivationStatus.StandardModeObserved) return;
            if (t.Attempts >= MaxAttempts)
            {
                if (t.LastSendResult <= 0) t.Status = JoyConActivationStatus.SendFailed;
                return;
            }
            if (t.Attempts > 0 && now - t.LastAttemptTime < RetryIntervalSeconds) return;

            t.Attempts++;
            t.LastAttemptTime = now;
            t.Timing++;
            long result;
            try
            {
                result = Transport.SendOutputReport(device, JoyConOutputPacket.BuildSetStandardReportMode(t.Timing));
            }
            catch (Exception)
            {
                result = -1;
            }
            t.LastSendResult = result;
            if (result > 0)
            {
                t.Status = JoyConActivationStatus.SentAwaitingReports;
            }
            else if (t.Attempts >= MaxAttempts)
            {
                t.Status = JoyConActivationStatus.SendFailed;
            }
        }

        /// <summary>Records confirmation from actual device traffic: a
        /// 0x30 report, or a success ACK echoing subcommand 0x03.</summary>
        public static void ObserveStandardMode(InputDevice device)
        {
            if (device == null) return;
            Track t;
            if (!_tracks.TryGetValue(device, out t))
            {
                t = new Track();
                _tracks[device] = t;
            }
            t.Status = JoyConActivationStatus.StandardModeObserved;
        }

        public static void Forget(InputDevice device)
        {
            if (device != null) _tracks.Remove(device);
        }

        public static void ResetAll()
        {
            _tracks.Clear();
            Transport = new InputSystemJoyConTransport();
        }
    }
}
