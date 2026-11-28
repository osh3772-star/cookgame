using NUnit.Framework;

namespace Overcooked.Tests
{
    /// <summary>
    /// Joy-Con Phase B, pure wire-format layer: synthetic 0x30 reports
    /// fed to JoyConReportParser / JoyConPairCombiner / JoyConActionMap.
    /// These pin the byte offsets, button bits, 12-bit stick unpacking
    /// and normalization, the pair OR-merge, the sideways rotation and
    /// the position-based sideways mapping, and the output-packet /
    /// subcommand-reply shapes. No device and no Input System state is
    /// involved. The same cases were executed ahead of the Unity run
    /// through a standalone mono harness (75 assertions).
    ///
    /// Sources: report layout cross-checked against JoyconLib and
    /// BetterJoy (both MIT) and the Input System package's own Switch
    /// Pro 0x30 converter; see JoyConReport.cs for the full note.
    /// </summary>
    public sealed class JoyConReportTests
    {
        private static byte[] Report(byte id)
        {
            var r = new byte[49];
            r[0] = id;
            return r;
        }

        private static void PackStick(byte[] r, int at, int h, int v)
        {
            r[at] = (byte)(h & 0xFF);
            r[at + 1] = (byte)(((h >> 8) & 0x0F) | ((v & 0x0F) << 4));
            r[at + 2] = (byte)((v >> 4) & 0xFF);
        }

        private static JoyConRawState ParseRight(byte[] report)
        {
            JoyConRawState st;
            Assert.That(JoyConReportParser.ParseStandardReport(report, 0, JoyConSide.Right, out st), Is.True);
            return st;
        }

        private static JoyConRawState ParseLeft(byte[] report)
        {
            JoyConRawState st;
            Assert.That(JoyConReportParser.ParseStandardReport(report, 0, JoyConSide.Left, out st), Is.True);
            return st;
        }

        [Test]
        public void RightFamilyByteBits()
        {
            var rep = Report(0x30);
            rep[3] = 0x08;
            Assert.That(ParseRight(rep).Buttons, Is.EqualTo(JoyConButtons.A));
            rep[3] = 0x01;
            Assert.That(ParseRight(rep).Buttons, Is.EqualTo(JoyConButtons.Y));
            rep[3] = 0x02;
            Assert.That(ParseRight(rep).Buttons, Is.EqualTo(JoyConButtons.X));
            rep[3] = 0x04;
            Assert.That(ParseRight(rep).Buttons, Is.EqualTo(JoyConButtons.B));
            rep[3] = 0xC0;
            Assert.That(ParseRight(rep).Buttons, Is.EqualTo(JoyConButtons.R | JoyConButtons.ZR));
            rep[3] = 0x30;
            Assert.That(ParseRight(rep).Buttons, Is.EqualTo(JoyConButtons.SR | JoyConButtons.SL));
        }

        [Test]
        public void SharedByteBits()
        {
            var rep = Report(0x30);
            rep[4] = 0x02;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Plus));
            rep[4] = 0x01;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Minus));
            rep[4] = 0x30;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Home | JoyConButtons.Capture));
            rep[4] = 0x0C;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.RightStickPress | JoyConButtons.LeftStickPress));
        }

        [Test]
        public void LeftFamilyByteBits()
        {
            var rep = Report(0x30);
            rep[5] = 0x01;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Down));
            rep[5] = 0x02;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Up));
            rep[5] = 0x04;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Right));
            rep[5] = 0x08;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.Left));
            rep[5] = 0xC0;
            Assert.That(ParseLeft(rep).Buttons, Is.EqualTo(JoyConButtons.L | JoyConButtons.ZL));
        }

        [Test]
        public void StickUnpackAndNormalize()
        {
            var rep = Report(0x30);
            PackStick(rep, 6, 2748, 291); // h = 0xABC, v = 0x123
            var st = ParseLeft(rep);
            Assert.That(st.LeftStickX, Is.EqualTo((2748 - 2048) / 2047f).Within(0.001f));
            Assert.That(st.LeftStickY, Is.EqualTo((291 - 2048) / 2048f).Within(0.001f));

            PackStick(rep, 6, 2048, 2048);
            st = ParseLeft(rep);
            Assert.That(st.LeftStickX, Is.EqualTo(0f).Within(0.0001f));
            Assert.That(st.LeftStickY, Is.EqualTo(0f).Within(0.0001f));

            PackStick(rep, 6, 4095, 0);
            st = ParseLeft(rep);
            Assert.That(st.LeftStickX, Is.EqualTo(1f).Within(0.0001f));
            Assert.That(st.LeftStickY, Is.EqualTo(-1f).Within(0.0001f));
        }

        [Test]
        public void RightStickComesFromBytes9To11()
        {
            var rep = Report(0x30);
            PackStick(rep, 6, 2048, 2048);
            PackStick(rep, 9, 4095, 2048);
            var st = ParseRight(rep);
            Assert.That(st.OwnStickX, Is.EqualTo(1f).Within(0.0001f));
            Assert.That(st.LeftStickX, Is.EqualTo(0f).Within(0.0001f));
        }

        [Test]
        public void ParserRejectsWrongIdShortAndNull()
        {
            JoyConRawState st;
            Assert.That(JoyConReportParser.ParseStandardReport(Report(0x31), 0, JoyConSide.Left, out st), Is.False);
            Assert.That(JoyConReportParser.ParseStandardReport(new byte[8], 0, JoyConSide.Left, out st), Is.False);
            Assert.That(JoyConReportParser.ParseStandardReport(null, 0, JoyConSide.Left, out st), Is.False);
        }

        [Test]
        public void PairCombinerOrsButtonsAndRoutesSticks()
        {
            var left = new JoyConRawState { Side = JoyConSide.Left, IsValid = true, Buttons = JoyConButtons.Left | JoyConButtons.L, LeftStickX = 0.5f, LeftStickY = -0.25f, SticksReliable = true };
            var right = new JoyConRawState { Side = JoyConSide.Right, IsValid = true, Buttons = JoyConButtons.A | JoyConButtons.Plus, RightStickX = -0.75f, RightStickY = 0.1f, SticksReliable = true };
            var comb = JoyConPairCombiner.Combine(left, right);
            Assert.That(comb.IsValid, Is.True);
            Assert.That(comb.Buttons, Is.EqualTo(JoyConButtons.Left | JoyConButtons.L | JoyConButtons.A | JoyConButtons.Plus));
            Assert.That(comb.LeftStickX, Is.EqualTo(0.5f).Within(0.0001f));
            Assert.That(comb.RightStickX, Is.EqualTo(-0.75f).Within(0.0001f));

            var half = JoyConPairCombiner.Combine(new JoyConRawState(), right);
            Assert.That(half.IsValid, Is.True);
            Assert.That(half.LeftPresent, Is.False);
            Assert.That(half.Buttons, Is.EqualTo(right.Buttons));

            Assert.That(JoyConPairCombiner.PressedEdges(JoyConButtons.A | JoyConButtons.B, JoyConButtons.A),
                Is.EqualTo(JoyConButtons.B));
        }

        [Test]
        public void SidewaysRotationQuarterTurns()
        {
            float sx, sy;
            JoyConStickRotation.RotateSideways(0f, 1f, JoyConSide.Right, out sx, out sy);
            Assert.That(sx, Is.EqualTo(1f), "R sideways: native up -> screen right.");
            Assert.That(sy, Is.EqualTo(0f));
            JoyConStickRotation.RotateSideways(1f, 0f, JoyConSide.Right, out sx, out sy);
            Assert.That(sx, Is.EqualTo(0f));
            Assert.That(sy, Is.EqualTo(-1f), "R sideways: native right -> screen down.");
            JoyConStickRotation.RotateSideways(0f, 1f, JoyConSide.Left, out sx, out sy);
            Assert.That(sx, Is.EqualTo(-1f), "L sideways: native up -> screen left.");
            Assert.That(sy, Is.EqualTo(0f));
            JoyConStickRotation.RotateSideways(1f, 0f, JoyConSide.Left, out sx, out sy);
            Assert.That(sx, Is.EqualTo(0f));
            Assert.That(sy, Is.EqualTo(1f), "L sideways: native right -> screen up.");
        }

        [Test]
        public void PairMappingFollowsSwitchLayout()
        {
            var state = new JoyConCombinedState { IsValid = true, LeftPresent = true, RightPresent = true, Buttons = JoyConButtons.A, SticksReliable = true };
            var act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.InteractPressed, Is.True);
            Assert.That(act.ConfirmPressed, Is.True);
            Assert.That(act.DashPressed, Is.False);

            act = JoyConActionMap.MapPair(state, JoyConButtons.A);
            Assert.That(act.InteractPressed, Is.False, "A held must not re-fire the edge.");

            state.Buttons = JoyConButtons.B;
            act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.DashPressed, Is.True);
            Assert.That(act.BackPressed, Is.True);

            state.Buttons = JoyConButtons.Plus;
            act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.PausePressed, Is.True);

            state.Buttons = JoyConButtons.Y | JoyConButtons.X;
            act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.WorkHeld, Is.True);
            Assert.That(act.SwapPressed, Is.True);

            state.Buttons = JoyConButtons.ZL;
            act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.BoostHeld, Is.True, "ZL is the pair's boost.");
        }

        [Test]
        public void PairStickDeadzoneAndJoin()
        {
            var state = new JoyConCombinedState { IsValid = true, LeftPresent = true, RightPresent = true, SticksReliable = true, LeftStickX = 0.9f };
            var act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.MoveX, Is.EqualTo(0.9f).Within(0.001f));
            Assert.That(act.JoinInput, Is.True);

            state.LeftStickX = 0.1f;
            act = JoyConActionMap.MapPair(state, JoyConButtons.None);
            Assert.That(act.MoveX, Is.EqualTo(0f));
            Assert.That(act.JoinInput, Is.False, "Inside the deadzone must not join.");
            Assert.That(act.AnyInput, Is.False);
        }

        [Test]
        public void SidewaysRightMappingIsPositionBased()
        {
            var raw = new JoyConRawState { Side = JoyConSide.Right, IsValid = true, Buttons = JoyConButtons.X, SticksReliable = true };
            var act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.InteractPressed, Is.True, "X sits at screen right = interact.");

            raw.Buttons = JoyConButtons.A;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.DashPressed, Is.True, "A sits at screen down = dash.");
            Assert.That(act.BoostHeld, Is.True);

            raw.Buttons = JoyConButtons.B;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.WorkPressed, Is.True, "B sits at screen left = work.");

            raw.Buttons = JoyConButtons.Y;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.SwapPressed, Is.True, "Y sits at screen up = swap.");

            raw.Buttons = JoyConButtons.SR;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.DashPressed, Is.True, "SR duplicates dash.");

            raw.Buttons = JoyConButtons.None;
            raw.RightStickY = 1f; // native up
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.MoveX, Is.EqualTo(1f).Within(0.001f), "Native up rotates to screen right.");
        }

        [Test]
        public void SidewaysLeftMappingIsPositionBased()
        {
            var raw = new JoyConRawState { Side = JoyConSide.Left, IsValid = true, Buttons = JoyConButtons.Up, SticksReliable = true };
            var act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.InteractPressed, Is.True, "Up sits at screen right = interact.");

            raw.Buttons = JoyConButtons.Left;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.DashPressed, Is.True, "Left sits at screen down = dash.");

            raw.Buttons = JoyConButtons.Down;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.WorkPressed, Is.True, "Down sits at screen left = work.");

            raw.Buttons = JoyConButtons.Right;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.SwapPressed, Is.True, "Right sits at screen up = swap.");

            raw.Buttons = JoyConButtons.Minus;
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.PausePressed, Is.True);

            raw.Buttons = JoyConButtons.None;
            raw.LeftStickY = 1f; // native up
            act = JoyConActionMap.MapSideways(raw, JoyConButtons.None);
            Assert.That(act.MoveX, Is.EqualTo(-1f).Within(0.001f), "Native up rotates to screen left.");
        }

        [Test]
        public void CarouselTrackerStepsOncePerCrossing()
        {
            var track = new JoyConCarouselTracker();
            Assert.That(track.Step(0f, false, false), Is.EqualTo(0));
            Assert.That(track.Step(0.7f, false, false), Is.EqualTo(1));
            Assert.That(track.Step(0.8f, false, false), Is.EqualTo(0), "Held past the threshold must not repeat.");
            Assert.That(track.Step(0f, false, false), Is.EqualTo(0));
            Assert.That(track.Step(0f, true, false), Is.EqualTo(-1), "Dpad edge wins over the stick.");
        }

        [Test]
        public void OutputPacketShape()
        {
            var pkt = JoyConOutputPacket.BuildSetStandardReportMode(0x05);
            Assert.That(pkt.Length, Is.EqualTo(49));
            Assert.That(pkt[0], Is.EqualTo(0x01), "Output report ID.");
            Assert.That(pkt[1], Is.EqualTo(0x05), "Timing counter passes through.");
            Assert.That(pkt[3], Is.EqualTo(0x01));
            Assert.That(pkt[4], Is.EqualTo(0x40));
            Assert.That(pkt[10], Is.EqualTo(0x03), "Subcommand: set input report mode.");
            Assert.That(pkt[11], Is.EqualTo(0x30), "Argument: standard full report mode.");
            for (int i = 12; i < pkt.Length; i++)
            {
                Assert.That(pkt[i], Is.EqualTo(0), "Tail must be zero at " + i);
            }
        }

        [Test]
        public void SubcommandReplyAckParsing()
        {
            var ack = Report(0x21);
            ack[13] = 0x83;
            ack[14] = 0x03;
            byte ackByte, subcommand;
            Assert.That(JoyConReportParser.TryParseSubcommandReply(ack, 0, out ackByte, out subcommand), Is.True);
            Assert.That(subcommand, Is.EqualTo(0x03));
            Assert.That(JoyConReportParser.IsSuccessAck(ackByte), Is.True);

            ack[13] = 0x03;
            JoyConReportParser.TryParseSubcommandReply(ack, 0, out ackByte, out subcommand);
            Assert.That(JoyConReportParser.IsSuccessAck(ackByte), Is.False, "No high bit = not a success ACK.");
        }

        [Test]
        public void SimpleReportParsingIsDocumentedAssumption()
        {
            // ASSUMPTION (hardware-confirmation item): the 0x3F layout -
            // family bytes at offsets 1/3, shared byte at offset 2 - is
            // the least-corroborated part of the public documentation.
            // Only the shared byte is asserted; the family bytes follow
            // the same order as 0x30.
            var simple = new byte[12];
            simple[0] = 0x3F;
            simple[2] = 0x02; // shared byte: Plus
            JoyConRawState st;
            Assert.That(JoyConReportParser.ParseSimpleReport(simple, 0, JoyConSide.Right, out st), Is.True);
            Assert.That(st.Buttons, Is.EqualTo(JoyConButtons.Plus));
            Assert.That(st.SticksReliable, Is.False, "0x3F sticks stay untrusted until hardware confirms them.");
        }
    }
}
