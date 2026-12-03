using System;
using UnityEngine;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Local device → MgInput. Polled every rendered frame so presses between
    /// sim ticks are never lost (they accumulate in the press counters), then
    /// sampled once per tick. Keyboard sets and pad slots come from the
    /// kitchen's own readers so key bindings live in exactly one place.
    /// </summary>
    public sealed class MgLocalInput
    {
        private readonly Func<ChefPadState> _read;
        private byte _a, _y, _b, _held;
        private Vector2 _move;
        public bool PressedSinceSample { get; private set; }
        public bool JoinPressed { get; private set; }

        public MgLocalInput(Func<ChefPadState> read) { _read = read; }

        /// <summary>Single player: either keyboard set + pad 0 (same rule as online play).</summary>
        public static MgLocalInput Solo() => new MgLocalInput(() => ChefController.ReadMiniInput(Oc2GameSession.PrimaryKeyboardScheme, 0, both: true));

        public static MgLocalInput ForPlayer(int player)
        {
            var scheme = player == 0 ? Oc2GameSession.PrimaryKeyboardScheme : Oc2GameSession.SecondaryKeyboardScheme;
            return new MgLocalInput(() => ChefController.ReadMiniInput(scheme, player));
        }

        public void Poll()
        {
            ChefPadState s;
            try { s = _read(); }
            catch { s = default; }
            if (s.interactPressed) { _a++; PressedSinceSample = true; }
            if (s.workPressed) { _y++; PressedSinceSample = true; }
            if (s.dashPressed) { _b++; PressedSinceSample = true; }
            JoinPressed |= s.interactPressed || s.workPressed;
            _held = (byte)((s.workHeld ? MgInput.HeldY : 0) | (s.dashHeld ? MgInput.HeldB : 0));
            _move = s.move;
        }

        public MgInput Sample(ushort viewTick)
        {
            PressedSinceSample = false;
            return MgInput.FromMove(_move, _held, _a, _y, _b, viewTick);
        }

        public void ClearJoin() => JoinPressed = false;
    }
}
