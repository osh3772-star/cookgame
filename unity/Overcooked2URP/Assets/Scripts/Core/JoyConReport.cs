using System;

namespace Overcooked
{
    /// <summary>
    /// Joy-Con Phase B (design doc 2026-11-26 section 6, research doc
    /// 2026-11-28): wire-format layer for Nintendo Joy-Con HID reports.
    /// This file is deliberately engine-free (no UnityEngine, no
    /// InputSystem) so the parsing logic can be unit-tested with synthetic
    /// reports anywhere, including outside the editor.
    ///
    /// Sources / attribution:
    /// - Report layouts (0x30 standard full report, 0x3F simple report,
    ///   0x21 subcommand reply, output report 0x01 + subcommand 0x03)
    ///   are factual protocol data documented by the community reverse
    ///   engineering project dekuNukem/Nintendo_Switch_Reverse_Engineering
    ///   (no license file upstream; facts re-implemented here, no text or
    ///   code copied). Credit per the upstream README's request.
    /// - The same offsets are independently implemented by
    ///   Looking-Glass/JoyconLib (MIT) and by Unity Input System's own
    ///   SwitchProControllerHID full-report converter, which this parser
    ///   was cross-checked against (stick unpacking, button bytes 3/4/5,
    ///   raw stick value increasing towards up/right with no inversion).
    /// - Stick normalization follows the JoyconLib (MIT) convention:
    ///   (raw - center) / range, with per-device SPI calibration as a
    ///   future refinement (see the hardware-confirmation list in
    ///   docs/조이콘PhaseB-구현-2026-11-28.md). Only the default nominal
    ///   center is used here.
    /// </summary>
    public enum JoyConSide
    {
        Left = 0,
        Right = 1
    }

    /// <summary>Physical Joy-Con buttons, unified across both sides.</summary>
    [Flags]
    public enum JoyConButtons
    {
        None = 0,
        // Right family (report byte 3)
        Y = 1 << 0,
        X = 1 << 1,
        B = 1 << 2,
        A = 1 << 3,
        // Left family (report byte 5)
        Down = 1 << 4,
        Up = 1 << 5,
        Right = 1 << 6,
        Left = 1 << 7,
        L = 1 << 8,
        R = 1 << 9,
        ZL = 1 << 10,
        ZR = 1 << 11,
        SL = 1 << 12,
        SR = 1 << 13,
        // Shared (report byte 4)
        Minus = 1 << 14,
        Plus = 1 << 15,
        LeftStickPress = 1 << 16,
        RightStickPress = 1 << 17,
        Home = 1 << 18,
        Capture = 1 << 19
    }

    /// <summary>
    /// One parsed Joy-Con input report. Stick axes are normalized to
    /// -1..1 around the nominal center, positive X = right, positive
    /// Y = up (raw values increase in those directions; cross-checked
    /// against JoyconLib and the Input System package's own converter).
    /// </summary>
    public struct JoyConRawState
    {
        public JoyConSide Side;
        public bool IsValid;
        public byte ReportId;
        public byte Timer;
        public int BatteryLevel;        // high nibble of byte 2 (0x30 only)
        public JoyConButtons Buttons;
        public float LeftStickX;        // stick field at bytes 6-8
        public float LeftStickY;
        public float RightStickX;       // stick field at bytes 9-11
        public float RightStickY;
        /// <summary>False for 0x3F simple reports: whether the simple
        /// report carries analog stick values at all is disputed between
        /// upstream documents, so the parser reports zeros and flags
        /// them unreliable instead of guessing.</summary>
        public bool SticksReliable;

        public float OwnStickX { get { return Side == JoyConSide.Left ? LeftStickX : RightStickX; } }
        public float OwnStickY { get { return Side == JoyConSide.Left ? LeftStickY : RightStickY; } }
    }

    public static class JoyConReportParser
    {
        public const int VendorId = 0x057E;         // Nintendo
        public const int ProductIdLeft = 0x2006;    // Joy-Con (L)
        public const int ProductIdRight = 0x2007;   // Joy-Con (R)

        public const byte ReportIdStandard = 0x30;  // standard full report (60 Hz push)
        public const byte ReportIdSimple = 0x3F;    // simple report (pairing default)
        public const byte ReportIdSubcommandReply = 0x21;

        public const int StandardReportLength = 49;
        public const int StickRawMax = 4095;        // 12-bit axes
        public const int DefaultStickCenter = 2048; // nominal; per-device SPI calibration is a hardware step

        /// <summary>Unpacks one 12-bit-packed stick axis pair.</summary>
        public static void UnpackStick(byte b0, byte b1, byte b2, out int horizontal, out int vertical)
        {
            horizontal = b0 | ((b1 & 0x0F) << 8);
            vertical = (b1 >> 4) | (b2 << 4);
        }

        public static float NormalizeStickAxis(int raw, int center)
        {
            float v = raw >= center
                ? (raw - center) / (float)(StickRawMax - center)
                : (raw - center) / (float)center;
            if (v > 1f) return 1f;
            if (v < -1f) return -1f;
            return v;
        }

        /// <summary>
        /// Maps the three button bytes of a standard report to the
        /// unified button set. Byte 3 = right family, byte 4 = shared,
        /// byte 5 = left family. A physical device only drives its own
        /// family byte plus the shared byte; the other family byte is
        /// filler, which is why combining two devices is a plain OR.
        /// </summary>
        public static JoyConButtons ParseButtons(byte rightFamily, byte shared, byte leftFamily)
        {
            JoyConButtons b = JoyConButtons.None;
            if ((rightFamily & 0x01) != 0) b |= JoyConButtons.Y;
            if ((rightFamily & 0x02) != 0) b |= JoyConButtons.X;
            if ((rightFamily & 0x04) != 0) b |= JoyConButtons.B;
            if ((rightFamily & 0x08) != 0) b |= JoyConButtons.A;
            if ((rightFamily & 0x10) != 0) b |= JoyConButtons.SR;
            if ((rightFamily & 0x20) != 0) b |= JoyConButtons.SL;
            if ((rightFamily & 0x40) != 0) b |= JoyConButtons.R;
            if ((rightFamily & 0x80) != 0) b |= JoyConButtons.ZR;

            if ((shared & 0x01) != 0) b |= JoyConButtons.Minus;
            if ((shared & 0x02) != 0) b |= JoyConButtons.Plus;
            if ((shared & 0x04) != 0) b |= JoyConButtons.RightStickPress;
            if ((shared & 0x08) != 0) b |= JoyConButtons.LeftStickPress;
            if ((shared & 0x10) != 0) b |= JoyConButtons.Home;
            if ((shared & 0x20) != 0) b |= JoyConButtons.Capture;

            if ((leftFamily & 0x01) != 0) b |= JoyConButtons.Down;
            if ((leftFamily & 0x02) != 0) b |= JoyConButtons.Up;
            if ((leftFamily & 0x04) != 0) b |= JoyConButtons.Right;
            if ((leftFamily & 0x08) != 0) b |= JoyConButtons.Left;
            if ((leftFamily & 0x10) != 0) b |= JoyConButtons.SR;
            if ((leftFamily & 0x20) != 0) b |= JoyConButtons.SL;
            if ((leftFamily & 0x40) != 0) b |= JoyConButtons.L;
            if ((leftFamily & 0x80) != 0) b |= JoyConButtons.ZL;
            return b;
        }

        /// <summary>
        /// Parses a standard full report (0x30). <paramref name="offset"/>
        /// points at the report ID byte; at least 12 bytes must remain.
        /// </summary>
        public static bool ParseStandardReport(byte[] report, int offset, JoyConSide side, out JoyConRawState state)
        {
            state = new JoyConRawState();
            state.Side = side;
            if (report == null || offset < 0 || report.Length - offset < 12) return false;
            if (report[offset] != ReportIdStandard) return false;

            state.ReportId = ReportIdStandard;
            state.Timer = report[offset + 1];
            state.BatteryLevel = (report[offset + 2] >> 4) & 0x0F;
            state.Buttons = ParseButtons(report[offset + 3], report[offset + 4], report[offset + 5]);

            int h, v;
            UnpackStick(report[offset + 6], report[offset + 7], report[offset + 8], out h, out v);
            state.LeftStickX = NormalizeStickAxis(h, DefaultStickCenter);
            state.LeftStickY = NormalizeStickAxis(v, DefaultStickCenter);
            UnpackStick(report[offset + 9], report[offset + 10], report[offset + 11], out h, out v);
            state.RightStickX = NormalizeStickAxis(h, DefaultStickCenter);
            state.RightStickY = NormalizeStickAxis(v, DefaultStickCenter);

            state.SticksReliable = true;
            state.IsValid = true;
            return true;
        }

        /// <summary>
        /// Parses a simple report (0x3F), the pairing-default format.
        /// ASSUMPTION (hardware-confirmation item): the two button bytes
        /// are treated as the device's own family byte + the shared byte
        /// with the same bit semantics as the standard report, which is
        /// the structure the Input System package documents for the Pro
        /// controller's simple report. Stick bytes are filler per the
        /// primary documentation and are reported as zero/unreliable.
        /// </summary>
        public static bool ParseSimpleReport(byte[] report, int offset, JoyConSide side, out JoyConRawState state)
        {
            state = new JoyConRawState();
            state.Side = side;
            if (report == null || offset < 0 || report.Length - offset < 3) return false;
            if (report[offset] != ReportIdSimple) return false;

            state.ReportId = ReportIdSimple;
            byte ownFamily = report[offset + 1];
            byte shared = report[offset + 2];
            state.Buttons = side == JoyConSide.Left
                ? ParseButtons(0, shared, ownFamily)
                : ParseButtons(ownFamily, shared, 0);
            state.SticksReliable = false;
            state.IsValid = true;
            return true;
        }

        /// <summary>Dispatches on the report ID (0x30 / 0x3F).</summary>
        public static bool ParseReport(byte[] report, int offset, JoyConSide side, out JoyConRawState state)
        {
            state = new JoyConRawState();
            state.Side = side;
            if (report == null || offset < 0 || report.Length - offset < 1) return false;
            if (report[offset] == ReportIdStandard) return ParseStandardReport(report, offset, side, out state);
            if (report[offset] == ReportIdSimple) return ParseSimpleReport(report, offset, side, out state);
            return false;
        }

        /// <summary>
        /// Parses a subcommand reply (input report 0x21): byte 13 is the
        /// ACK (high bit set = success), byte 14 echoes the subcommand ID.
        /// </summary>
        public static bool TryParseSubcommandReply(byte[] report, int offset, out byte ack, out byte subcommandId)
        {
            ack = 0;
            subcommandId = 0;
            if (report == null || offset < 0 || report.Length - offset < 15) return false;
            if (report[offset] != ReportIdSubcommandReply) return false;
            ack = report[offset + 13];
            subcommandId = report[offset + 14];
            return true;
        }

        public static bool IsSuccessAck(byte ack)
        {
            return (ack & 0x80) != 0;
        }
    }

    /// <summary>
    /// Builds output reports (host to device). An output report 0x01 is
    /// 49 bytes: report ID, a timing byte cycling 0x0-0xF, 8 neutral
    /// rumble bytes (0x00 0x01 0x40 0x40 per side, the documented
    /// no-rumble pattern also used by JoyconLib, MIT), the subcommand ID
    /// at byte 10 and its arguments from byte 11. Packet construction is
    /// pure and fully testable; whether a given transport actually
    /// delivers it is a separate, hardware-confirmed concern (see
    /// JoyConModeActivator).
    /// </summary>
    public static class JoyConOutputPacket
    {
        public const byte OutputReportId = 0x01;
        public const byte SubcommandSetReportMode = 0x03;
        public const byte ReportModeStandard = 0x30;
        public const int PacketLength = 49;

        public static byte[] BuildSubcommand(byte timing, byte subcommand, byte arg0)
        {
            var packet = new byte[PacketLength];
            packet[0] = OutputReportId;
            packet[1] = (byte)(timing & 0x0F);
            // Neutral rumble for both actuators.
            packet[2] = 0x00; packet[3] = 0x01; packet[4] = 0x40; packet[5] = 0x40;
            packet[6] = 0x00; packet[7] = 0x01; packet[8] = 0x40; packet[9] = 0x40;
            packet[10] = subcommand;
            packet[11] = arg0;
            return packet;
        }

        /// <summary>The mode-switch packet: subcommand 0x03, argument 0x30.</summary>
        public static byte[] BuildSetStandardReportMode(byte timing)
        {
            return BuildSubcommand(timing, SubcommandSetReportMode, ReportModeStandard);
        }
    }
}
