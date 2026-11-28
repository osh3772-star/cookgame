using System;

namespace Overcooked
{
    /// <summary>
    /// Joy-Con Phase B: translation from Joy-Con button/stick state to
    /// game actions, engine-free so it is unit-testable with synthetic
    /// states. This is the Joy-Con counterpart of
    /// <see cref="Oc2PadInput.MapStandard"/>: the Switch layout lives
    /// here for Joy-Con sources (pair: A = interact, B = dash, Y = work,
    /// X = swap, + = pause; single sideways: position-based per design
    /// doc section 3-2 plan 1 - screen right = interact, screen down =
    /// dash, screen left = work, screen up = swap).
    /// JoyConPadSource converts the result into ChefPadState.
    /// </summary>
    public struct JoyConActionState
    {
        public float MoveX;             // deadzoned, magnitude-clamped
        public float MoveY;
        public bool DashPressed;
        public bool DashHeld;
        public bool InteractPressed;
        public bool WorkHeld;
        public bool WorkPressed;
        public bool SwapPressed;
        public bool PausePressed;
        public bool ConfirmPressed;
        public bool BackPressed;
        public bool BoostHeld;
        public float CarouselAxis;      // stick X before deadzone, for menu stepping
        public bool CarouselLeftEdge;
        public bool CarouselRightEdge;
        public bool AnyInput;
        public bool JoinInput;

        public float MoveMagnitude
        {
            get
            {
                float m = (float)Math.Sqrt(MoveX * MoveX + MoveY * MoveY);
                return m;
            }
        }
    }

    /// <summary>
    /// Menu carousel stepping with the same rule Phase A uses for
    /// gamepads (design: dpad edge wins, otherwise a stick-X threshold
    /// crossing at 0.6 steps once).
    /// </summary>
    public sealed class JoyConCarouselTracker
    {
        public const float Threshold = 0.6f;
        private float _prevX;

        public int Step(float axis, bool leftEdge, bool rightEdge)
        {
            int step = 0;
            if (leftEdge) step = -1;
            else if (rightEdge) step = 1;
            else if (_prevX <= Threshold && axis > Threshold) step = 1;
            else if (_prevX >= -Threshold && axis < -Threshold) step = -1;
            _prevX = axis;
            return step;
        }

        public void Reset()
        {
            _prevX = 0f;
        }
    }

    public static class JoyConActionMap
    {
        // Parity with Oc2PadInput (Phase A): pair mode uses the standard
        // 0.18 deadzone and the 0.35 join threshold; sideways mode uses
        // the design doc's provisional 0.22 deadzone (section 3-2,
        // flagged there as a starting value to tune on hardware).
        public const float PairStickDeadzone = 0.18f;
        public const float SidewaysStickDeadzone = 0.22f;
        public const float JoinStickThreshold = 0.35f;

        private static void ApplyDeadzone(float x, float y, float deadzone, out float mx, out float my)
        {
            float mag = (float)Math.Sqrt(x * x + y * y);
            if (mag <= deadzone)
            {
                mx = 0f;
                my = 0f;
                return;
            }
            if (mag > 1f)
            {
                x /= mag;
                y /= mag;
            }
            mx = x;
            my = y;
        }

        /// <summary>Pair mode: two Joy-Con as one Switch-layout pad.</summary>
        public static JoyConActionState MapPair(JoyConCombinedState c, JoyConButtons previous)
        {
            var s = new JoyConActionState();
            if (!c.IsValid) return s;

            JoyConButtons held = c.Buttons;
            JoyConButtons edges = JoyConPairCombiner.PressedEdges(held, previous);

            float mx, my;
            ApplyDeadzone(c.LeftStickX, c.LeftStickY, PairStickDeadzone, out mx, out my);
            s.MoveX = mx;
            s.MoveY = my;
            s.CarouselAxis = c.LeftStickX;
            s.CarouselLeftEdge = JoyConPairCombiner.Has(edges, JoyConButtons.Left);
            s.CarouselRightEdge = JoyConPairCombiner.Has(edges, JoyConButtons.Right);

            s.InteractPressed = JoyConPairCombiner.Has(edges, JoyConButtons.A);
            s.ConfirmPressed = s.InteractPressed;
            s.DashPressed = JoyConPairCombiner.Has(edges, JoyConButtons.B);
            s.DashHeld = JoyConPairCombiner.Has(held, JoyConButtons.B);
            s.BackPressed = s.DashPressed;
            s.WorkHeld = JoyConPairCombiner.Has(held, JoyConButtons.Y);
            s.WorkPressed = JoyConPairCombiner.Has(edges, JoyConButtons.Y);
            s.SwapPressed = JoyConPairCombiner.Has(edges, JoyConButtons.X);
            s.PausePressed = JoyConPairCombiner.Has(edges, JoyConButtons.Plus);
            // ZL is the pair's analog-trigger equivalent (truck boost).
            s.BoostHeld = JoyConPairCombiner.Has(held, JoyConButtons.ZL);

            float leftMag = (float)Math.Sqrt(c.LeftStickX * c.LeftStickX + c.LeftStickY * c.LeftStickY);
            float rightMag = (float)Math.Sqrt(c.RightStickX * c.RightStickX + c.RightStickY * c.RightStickY);
            s.AnyInput = held != JoyConButtons.None || s.MoveX != 0f || s.MoveY != 0f || rightMag > PairStickDeadzone;
            s.JoinInput = held != JoyConButtons.None || leftMag > JoinStickThreshold || rightMag > JoinStickThreshold;
            return s;
        }

        /// <summary>
        /// Single Joy-Con held sideways, position-based layout (design
        /// doc section 3-2 plan 1): screen right = interact, screen
        /// down = dash, screen left = work, screen up = swap.
        /// Right Joy-Con face buttons rotate clockwise (right = X,
        /// down = A, left = B, up = Y); the left Joy-Con's direction
        /// buttons take the same screen positions (right = Up,
        /// down = Left, left = Down, up = Right). The rail buttons are
        /// duplicated onto dash/work (R: SR = dash, SL = work;
        /// L: SL = dash, SR = work).
        /// HARDWARE-CONFIRMATION ITEM: the position table is derived
        /// from the button-layout geometry (design doc section 3-4
        /// item 3) and has not been pressed on a physical device yet.
        /// </summary>
        public static JoyConActionState MapSideways(JoyConRawState raw, JoyConButtons previous)
        {
            var s = new JoyConActionState();
            if (!raw.IsValid) return s;

            JoyConButtons held = raw.Buttons;
            JoyConButtons edges = JoyConPairCombiner.PressedEdges(held, previous);

            float rx, ry;
            JoyConStickRotation.RotateSideways(raw.OwnStickX, raw.OwnStickY, raw.Side, out rx, out ry);
            float mx, my;
            ApplyDeadzone(rx, ry, SidewaysStickDeadzone, out mx, out my);
            s.MoveX = mx;
            s.MoveY = my;
            s.CarouselAxis = rx;

            JoyConButtons interact, dash, work, swap, pause, dashDup, workDup;
            if (raw.Side == JoyConSide.Right)
            {
                interact = JoyConButtons.X;
                dash = JoyConButtons.A;
                work = JoyConButtons.B;
                swap = JoyConButtons.Y;
                pause = JoyConButtons.Plus;
                dashDup = JoyConButtons.SR;
                workDup = JoyConButtons.SL;
            }
            else
            {
                interact = JoyConButtons.Up;
                dash = JoyConButtons.Left;
                work = JoyConButtons.Down;
                swap = JoyConButtons.Right;
                pause = JoyConButtons.Minus;
                dashDup = JoyConButtons.SL;
                workDup = JoyConButtons.SR;
            }

            s.InteractPressed = JoyConPairCombiner.Has(edges, interact);
            s.ConfirmPressed = s.InteractPressed;
            s.DashPressed = JoyConPairCombiner.Has(edges, dash) || JoyConPairCombiner.Has(edges, dashDup);
            s.DashHeld = JoyConPairCombiner.Has(held, dash) || JoyConPairCombiner.Has(held, dashDup);
            s.BackPressed = JoyConPairCombiner.Has(edges, dash);
            s.WorkHeld = JoyConPairCombiner.Has(held, work) || JoyConPairCombiner.Has(held, workDup);
            s.WorkPressed = JoyConPairCombiner.Has(edges, work) || JoyConPairCombiner.Has(edges, workDup);
            s.SwapPressed = JoyConPairCombiner.Has(edges, swap);
            s.PausePressed = JoyConPairCombiner.Has(edges, pause);
            // Sideways has no trigger; the dash position doubles as the
            // truck boost, matching Phase A's B = boost unification.
            s.BoostHeld = s.DashHeld;

            float mag = (float)Math.Sqrt(rx * rx + ry * ry);
            s.AnyInput = held != JoyConButtons.None || s.MoveX != 0f || s.MoveY != 0f;
            s.JoinInput = held != JoyConButtons.None || mag > JoinStickThreshold;
            return s;
        }
    }
}
