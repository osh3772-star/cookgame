using NUnit.Framework;
using UnityEngine;
using UnityEngine.InputSystem;
using UnityEngine.InputSystem.LowLevel;

namespace Overcooked.Tests
{
    /// <summary>
    /// Gamepad Phase A (design doc 2026-11-26): Oc2PadInput.MapStandard is
    /// the single place the Switch layout is defined - east = A (interact /
    /// confirm), south = B (dash / back), west = Y (work), north = X (swap),
    /// start = + (pause). These EditMode cases pin the mapping, the stick
    /// deadzone and the magnitude clamp so a future flip is a one-line,
    /// test-visible change.
    ///
    /// Fixture discipline (Input System 1.20): Press/Set already flush one
    /// input update each, and wasPressedThisFrame only reads true during
    /// the update step that processed the press - so never call
    /// InputSystem.Update() again after a Press/Set before reading.
    /// Queuing several Press calls does not simulate simultaneity either:
    /// each queued delta event snapshots the shared button byte before the
    /// earlier events apply, so later events clobber earlier buttons. Use
    /// staged presses (assert each in its own step) or one GamepadState
    /// event for genuinely simultaneous buttons.
    /// </summary>
    public sealed class GamepadMappingTests : InputTestFixture
    {
        public override void Setup()
        {
            base.Setup();
            Oc2PadInput.ResetAll();
        }

        public override void TearDown()
        {
            Oc2PadInput.ResetAll();
            base.TearDown();
        }

        [Test]
        public void EastIsInteractAndConfirm_NeverDash()
        {
            var gp = InputSystem.AddDevice<Gamepad>();
            Press(gp.buttonEast);

            var s = Oc2PadInput.MapStandard(gp);
            Assert.That(s.interactPressed, Is.True, "A (east) must be interact.");
            Assert.That(s.confirmPressed, Is.True, "A (east) must be confirm.");
            Assert.That(s.dashPressed, Is.False, "A must never dash - the pre-Phase-A layout had A/B swapped.");
            Assert.That(s.backPressed, Is.False);
            Assert.That(s.anyInput, Is.True);
            Assert.That(s.joinInput, Is.True);
        }

        [Test]
        public void SouthIsDashAndBack_NeverInteract()
        {
            var gp = InputSystem.AddDevice<Gamepad>();
            Press(gp.buttonSouth);

            var s = Oc2PadInput.MapStandard(gp);
            Assert.That(s.dashPressed, Is.True, "B (south) must be dash.");
            Assert.That(s.dashHeld, Is.True);
            Assert.That(s.backPressed, Is.True, "B (south) must be back.");
            Assert.That(s.interactPressed, Is.False, "B must never interact - the pre-Phase-A layout had A/B swapped.");
            Assert.That(s.confirmPressed, Is.False);
        }

        [Test]
        public void WestIsWork_NorthIsSwap_StartIsPause()
        {
            // Staged presses: each Press flushes its own update step, and a
            // button's pressed-this-frame only reads true in its own step,
            // so each mapping is asserted right after its press lands.
            var gp = InputSystem.AddDevice<Gamepad>();

            Press(gp.buttonWest);
            var afterWest = Oc2PadInput.MapStandard(gp);
            Assert.That(afterWest.workHeld, Is.True, "Y (west) must be work (held).");
            Assert.That(afterWest.workPressed, Is.True, "Y (west) must be work (pressed).");

            Press(gp.buttonNorth);
            var afterNorth = Oc2PadInput.MapStandard(gp);
            Assert.That(afterNorth.swapPressed, Is.True, "X (north) must be swap.");
            Assert.That(afterNorth.workHeld, Is.True, "Y must stay held across later presses.");

            Press(gp.startButton);
            var afterStart = Oc2PadInput.MapStandard(gp);
            Assert.That(afterStart.pausePressed, Is.True, "+ (start) must be pause.");
        }

        [Test]
        public void LeftTriggerIsAuxiliaryBoost()
        {
            var gp = InputSystem.AddDevice<Gamepad>();
            Press(gp.leftTrigger);

            var s = Oc2PadInput.MapStandard(gp);
            Assert.That(s.boostHeld, Is.True, "The truck keeps LT as an auxiliary boost.");
            Assert.That(s.dashHeld, Is.False);
        }

        [Test]
        public void StickDeadzoneAndClamp()
        {
            var gp = InputSystem.AddDevice<Gamepad>();

            Set(gp.leftStick, new Vector2(0.1f, 0f));
            var idle = Oc2PadInput.MapStandard(gp);
            Assert.That(idle.move, Is.EqualTo(Vector2.zero), "Inside the 0.18 deadzone the stick must read as zero.");
            Assert.That(idle.joinInput, Is.False, "A drifting stick must not claim a player slot.");

            // The stock Gamepad layout runs the stick through a deadzone
            // processor (min 0.125, max 0.925) before ReadValue, so a raw
            // 0.5 deflection reads back rescaled: (0.5-0.125)/(0.925-0.125).
            Set(gp.leftStick, new Vector2(0.5f, 0f));
            var half = Oc2PadInput.MapStandard(gp);
            Assert.That(half.move.x, Is.EqualTo(0.46875f).Within(0.001f),
                "ReadValue is rescaled by the layout deadzone processor (0.125..0.925).");
            Assert.That(half.move.y, Is.EqualTo(0f).Within(0.001f));
            Assert.That(half.anyInput, Is.True);

            Set(gp.leftStick, new Vector2(1f, 1f));
            var diag = Oc2PadInput.MapStandard(gp);
            Assert.That(diag.move.magnitude, Is.EqualTo(1f).Within(0.001f), "Diagonals must be clamped to magnitude 1.");
        }

        [Test]
        public void SimultaneousButtonsMerge()
        {
            // One full-state event with both bits set: two queued fixture
            // delta events would snapshot the shared button byte before the
            // first one applies and clobber each other, which is a fixture
            // artifact, not simultaneous input. A single event is what a
            // real pad sends when A+B land in the same frame.
            var gp = InputSystem.AddDevice<Gamepad>();
            var state = new GamepadState()
                .WithButton(GamepadButton.East)
                .WithButton(GamepadButton.South);
            InputSystem.QueueStateEvent(gp, state);
            InputSystem.Update();

            var s = Oc2PadInput.MapStandard(gp);
            Assert.That(s.interactPressed, Is.True);
            Assert.That(s.dashPressed, Is.True, "Simultaneous A+B must report both actions.");
        }

        [Test]
        public void NullAndIdlePadReadAsNoInput()
        {
            Assert.That(Oc2PadInput.MapStandard(null).anyInput, Is.False);

            var gp = InputSystem.AddDevice<Gamepad>();
            var s = Oc2PadInput.MapStandard(gp);
            Assert.That(s.anyInput, Is.False);
            Assert.That(s.joinInput, Is.False);
            Assert.That(s.move, Is.EqualTo(Vector2.zero));
        }
    }
}
