using System;

namespace Overcooked
{
    /// <summary>
    /// Joy-Con Phase B: pair combination. On Windows the left and right
    /// Joy-Con are two separate HID devices; the pair is one logical
    /// controller whose button state is the OR of both devices (the
    /// upstream protocol documentation states the L/R button bytes merge
    /// into a complete state by OR, and Davidobot/BetterJoy - MIT - is
    /// the proven system-level implementation of the same idea; this is
    /// the in-app equivalent feeding Oc2PadInput slots). Engine-free.
    /// </summary>
    public struct JoyConCombinedState
    {
        public bool IsValid;
        public bool LeftPresent;
        public bool RightPresent;
        public JoyConButtons Buttons;
        public float LeftStickX;
        public float LeftStickY;
        public float RightStickX;
        public float RightStickY;
        /// <summary>False when a present side only delivered simple
        /// (0x3F) reports so far and its stick values are nominal.</summary>
        public bool SticksReliable;
    }

    public static class JoyConPairCombiner
    {
        /// <summary>
        /// Merges the latest parsed states of the two physical devices.
        /// A side whose state is invalid (no report yet) counts as
        /// absent; its stick reads as centered and it contributes no
        /// buttons.
        /// </summary>
        public static JoyConCombinedState Combine(JoyConRawState left, JoyConRawState right)
        {
            var c = new JoyConCombinedState();
            c.LeftPresent = left.IsValid;
            c.RightPresent = right.IsValid;
            c.IsValid = c.LeftPresent || c.RightPresent;
            c.SticksReliable = true;

            if (c.LeftPresent)
            {
                c.Buttons |= left.Buttons;
                c.LeftStickX = left.LeftStickX;
                c.LeftStickY = left.LeftStickY;
                if (!left.SticksReliable) c.SticksReliable = false;
            }
            if (c.RightPresent)
            {
                c.Buttons |= right.Buttons;
                c.RightStickX = right.RightStickX;
                c.RightStickY = right.RightStickY;
                if (!right.SticksReliable) c.SticksReliable = false;
            }
            return c;
        }

        /// <summary>Pressed-this-frame edges: in current, not in previous.</summary>
        public static JoyConButtons PressedEdges(JoyConButtons current, JoyConButtons previous)
        {
            return current & ~previous;
        }

        public static JoyConButtons ReleasedEdges(JoyConButtons current, JoyConButtons previous)
        {
            return previous & ~current;
        }

        public static bool Has(JoyConButtons set, JoyConButtons flag)
        {
            return (set & flag) == flag;
        }
    }

    /// <summary>
    /// Stick rotation for a single sideways-held Joy-Con (design doc
    /// section 3-2). Held sideways, the stick's native axes sit 90
    /// degrees off the screen axes:
    /// - Right Joy-Con is rotated clockwise: its native up points to
    ///   screen right, its native right points to screen down, so
    ///   screen = (nativeY, -nativeX).
    /// - Left Joy-Con is rotated counter-clockwise: its native up
    ///   points to screen left, its native right points to screen up,
    ///   so screen = (-nativeY, nativeX).
    /// HARDWARE-CONFIRMATION ITEM: the design doc flags this conversion
    /// table as derived from the button-layout geometry, not yet
    /// verified on a physical device (docs section 3-4 item 3). If a
    /// real device disagrees, this one function is the flip point.
    /// </summary>
    public static class JoyConStickRotation
    {
        public static void RotateSideways(float nativeX, float nativeY, JoyConSide side, out float screenX, out float screenY)
        {
            if (side == JoyConSide.Right)
            {
                screenX = nativeY;
                screenY = -nativeX;
            }
            else
            {
                screenX = -nativeY;
                screenY = nativeX;
            }
        }
    }
}
