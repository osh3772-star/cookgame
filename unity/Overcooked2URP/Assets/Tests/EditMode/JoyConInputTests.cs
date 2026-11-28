using NUnit.Framework;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.Controls;

namespace Overcooked.Tests
{
    /// <summary>
    /// Joy-Con Phase B, Input System integration: synthetic HID state
    /// events are queued into devices created from the custom Joy-Con
    /// layouts, then the production snapshot entry point
    /// (JoyConPadSource.SnapshotDevices - the same call
    /// Oc2PadInput.OnAfterInputUpdate makes) is driven directly, and the
    /// result is read back through Oc2PadInput.TryReadChef. Calling the
    /// snapshot directly keeps these cases independent of the
    /// onAfterUpdate event subscription, whose manager lifetime the
    /// fixture swaps between tests (the same fragility Phase A
    /// documents for its own hooks).
    ///
    /// What this cannot prove (hardware-confirmation items, listed in
    /// docs/조이콘PhaseB-구현-2026-11-28.md): that a real Joy-Con's
    /// reports arrive through the Windows HID backend in this shape,
    /// and that the 'HIDO' output path switches a real device into
    /// 0x30 mode. The activation test therefore asserts the honest
    /// contract: attempts happen, and success is only recorded once a
    /// 0x30 report is actually observed.
    /// </summary>
    public sealed class JoyConInputTests : InputTestFixture
    {
        public override void Setup()
        {
            base.Setup();
            Oc2PadInput.ResetAll();
            JoyConHIDRegistrar.RegisterLayouts();
        }

        public override void TearDown()
        {
            Oc2PadInput.ResetAll();
            base.TearDown();
        }

        private static JoyConReportState StateFromBytes(byte[] r)
        {
            return new JoyConReportState
            {
                reportId = r[0],
                timer = r[1],
                batteryInfo = r[2],
                buttonsRight = r[3],
                buttonsShared = r[4],
                buttonsLeft = r[5],
                stickL0 = r[6],
                stickL1 = r[7],
                stickL2 = r[8],
                stickR0 = r[9],
                stickR1 = r[10],
                stickR2 = r[11],
                vibrationReport = r[12],
                replyAck = r[13],
                replySubcommand = r[14]
            };
        }

        private static byte[] CenteredReport()
        {
            var r = new byte[49];
            r[0] = 0x30;
            // Both sticks packed at center (2048, 2048).
            r[6] = 0x00; r[7] = 0x08; r[8] = 0x80;
            r[9] = 0x00; r[10] = 0x08; r[11] = 0x80;
            return r;
        }

        private static void Feed(InputDevice device, byte[] report)
        {
            InputSystem.QueueStateEvent(device, StateFromBytes(report));
            InputSystem.Update();
            JoyConPadSource.SnapshotDevices();
        }

        [Test]
        public void LayoutRegistersAndExposesControls()
        {
            var left = InputSystem.AddDevice<JoyConLHID>();
            Assert.That(left, Is.Not.Null);
            Assert.That(left.GetChildControl<AxisControl>("buttonsRight"), Is.Not.Null);
            Assert.That(left.GetChildControl<AxisControl>("buttonsShared"), Is.Not.Null);
            Assert.That(left.GetChildControl<AxisControl>("buttonsLeft"), Is.Not.Null);
            Assert.That(left.GetChildControl<ButtonControl>("buttonA"), Is.Not.Null);
            Assert.That(left.GetChildControl<ButtonControl>("dpadLeft"), Is.Not.Null);
            Assert.That(left.GetChildControl<AxisControl>("stickR2"), Is.Not.Null);
        }

        [Test]
        public void PairFormsAndClaimsSlot0WithInteract()
        {
            var left = InputSystem.AddDevice<JoyConLHID>();
            var right = InputSystem.AddDevice<JoyConRHID>();
            Feed(left, CenteredReport());
            Feed(right, CenteredReport());

            Assert.That(JoyConPadSource.Sources.Count, Is.EqualTo(1), "L+R must merge into one pair source.");
            Assert.That(JoyConPadSource.Sources[0].Mode, Is.EqualTo(JoyConSourceMode.Pair));

            var press = CenteredReport();
            press[3] = 0x08; // A on the right Joy-Con
            Feed(right, press);

            ChefPadState s;
            Assert.That(Oc2PadInput.TryReadChef(0, out s), Is.True, "The pair must claim slot 0 on join input.");
            Assert.That(s.interactPressed, Is.True, "Pair A = interact.");
            Assert.That(Oc2PadInput.AnyPadAssigned, Is.True);

            Feed(right, CenteredReport());
            Assert.That(Oc2PadInput.TryReadChef(0, out s), Is.True);
            Assert.That(s.interactPressed, Is.False, "Released A must not keep firing.");
        }

        [Test]
        public void PairStickDrivesMove()
        {
            var left = InputSystem.AddDevice<JoyConLHID>();
            var right = InputSystem.AddDevice<JoyConRHID>();
            Feed(left, CenteredReport());
            Feed(right, CenteredReport());

            var push = CenteredReport();
            push[6] = 0xFF; push[7] = 0x0F; push[8] = 0x80; // left stick h = 4095, v = 2048
            Feed(left, push);

            ChefPadState s;
            Assert.That(Oc2PadInput.TryReadChef(0, out s), Is.True);
            Assert.That(s.move.x, Is.EqualTo(1f).Within(0.001f));
            Assert.That(s.move.y, Is.EqualTo(0f).Within(0.001f));
        }

        [Test]
        public void SingleRightSidewaysUsesPositionLayout()
        {
            var right = InputSystem.AddDevice<JoyConRHID>();
            Feed(right, CenteredReport());
            Assert.That(JoyConPadSource.Sources.Count, Is.EqualTo(1));
            Assert.That(JoyConPadSource.Sources[0].Mode, Is.EqualTo(JoyConSourceMode.Single));

            var press = CenteredReport();
            press[3] = 0x02; // X - sits at screen right when held sideways
            Feed(right, press);

            ChefPadState s;
            Assert.That(Oc2PadInput.TryReadChef(0, out s), Is.True);
            Assert.That(s.interactPressed, Is.True, "Sideways X (screen right) = interact.");
            Assert.That(s.dashPressed, Is.False);
        }

        [Test]
        public void SecondSourceClaimsSlot1()
        {
            var pad = InputSystem.AddDevice<Gamepad>();
            var right = InputSystem.AddDevice<JoyConRHID>();
            Feed(right, CenteredReport());

            // Slot 0 is taken by a standard pad (assigned directly:
            // the gamepad snapshot pipeline is Phase A's own fixture
            // concern - what matters here is cross-family slot
            // accounting, i.e. FirstFreeSlot must see the gamepad).
            Oc2PadInput.Assign(pad, 0);
            Assert.That(Oc2PadInput.PadForPlayer(0), Is.SameAs(pad));

            var press = CenteredReport();
            press[3] = 0x02; // sideways X = interact = join input
            Feed(right, press);

            ChefPadState s;
            Assert.That(Oc2PadInput.TryReadChef(1, out s), Is.True, "The Joy-Con must claim the free slot 1.");
            Assert.That(s.interactPressed, Is.True);
        }

        [Test]
        public void ModeActivationAttemptsButOnlyObservingConfirms()
        {
            var left = InputSystem.AddDevice<JoyConLHID>();
            JoyConPadSource.SnapshotDevices();

            Assert.That(JoyConModeActivator.GetAttempts(left), Is.GreaterThanOrEqualTo(1),
                "Seeing a Joy-Con must start the 0x30 mode activation.");
            Assert.That(JoyConModeActivator.GetStatus(left), Is.Not.EqualTo(JoyConActivationStatus.StandardModeObserved),
                "A send result alone must never count as mode confirmation.");

            Feed(left, CenteredReport()); // a real 0x30 report arrives
            Assert.That(JoyConModeActivator.GetStatus(left), Is.EqualTo(JoyConActivationStatus.StandardModeObserved),
                "Observing a 0x30 report is the only success signal.");
        }
    }
}
