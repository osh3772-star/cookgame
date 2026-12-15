using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.InputSystem;

namespace Overcooked
{
    public enum KeyLayout { KitchenLeft, KitchenRight, KitchenShared, MiniLeft, MiniRight, Map }
    public enum GameAction { Up, Left, Down, Right, Interact, Work, Dash, Swap, PartnerAI, Ride, Camera, Start, Shortcut1, Shortcut2, Shortcut3, Shortcut4 }

    public sealed class GameKeyBinding
    {
        public KeyLayout Layout { get; }
        public GameAction Action { get; }
        public string Label { get; }
        internal Key[] Defaults { get; }
        internal Key Custom;
        internal string Pref { get; }
        public Key Primary => Custom == Key.None ? Defaults[0] : Custom;

        internal GameKeyBinding(KeyLayout layout, GameAction action, string label, Key[] defaults)
        {
            Layout = layout;
            Action = action;
            Label = label;
            Defaults = defaults;
            Pref = $"oc2.keys.v1.{layout}.{action}";
        }

        internal bool Contains(Key key) => Custom != Key.None ? Custom == key : Array.IndexOf(Defaults, key) >= 0;

        internal bool Read(Keyboard keyboard, bool edge)
        {
            if (keyboard == null) return false;
            if (Custom != Key.None) return edge ? keyboard[Custom].wasPressedThisFrame : keyboard[Custom].isPressed;
            foreach (var key in Defaults)
                if (edge ? keyboard[key].wasPressedThisFrame : keyboard[key].isPressed) return true;
            return false;
        }

        public string Display(bool aliases = false) => aliases && Custom == Key.None
            ? string.Join(" / ", Array.ConvertAll(Defaults, GameKeys.Name)) : GameKeys.Name(Primary);
    }

    public static class GameKeys
    {
        private static readonly Dictionary<(KeyLayout, GameAction), GameKeyBinding> Lookup = new();
        private static readonly List<GameKeyBinding> Bindings = new();
        public static IReadOnlyList<GameKeyBinding> All => Bindings;
        public static int Version { get; private set; }

        static GameKeys()
        {
            AddPlayer(KeyLayout.KitchenLeft, false, false);
            AddPlayer(KeyLayout.KitchenRight, true, false);
            Add(KeyLayout.KitchenShared, GameAction.Swap, "셰프 교체", Key.Tab, Key.Q);
            Add(KeyLayout.KitchenShared, GameAction.PartnerAI, "파트너 AI", Key.H);
            AddPlayer(KeyLayout.MiniLeft, false, true);
            AddPlayer(KeyLayout.MiniRight, true, true);
            Add(KeyLayout.Map, GameAction.Up, "위로 이동", Key.W, Key.UpArrow);
            Add(KeyLayout.Map, GameAction.Left, "왼쪽으로 이동", Key.A, Key.LeftArrow);
            Add(KeyLayout.Map, GameAction.Down, "아래로 이동", Key.S, Key.DownArrow);
            Add(KeyLayout.Map, GameAction.Right, "오른쪽으로 이동", Key.D, Key.RightArrow);
            Add(KeyLayout.Map, GameAction.Dash, "트럭 부스트", Key.LeftShift, Key.RightShift);
            Add(KeyLayout.Map, GameAction.Ride, "온라인 트럭 타기 / 내리기", Key.E);
            Add(KeyLayout.Map, GameAction.Start, "스테이지 입장", Key.Enter, Key.Space);
            Add(KeyLayout.Map, GameAction.Camera, "시점 전환", Key.C);
            Add(KeyLayout.Map, GameAction.Shortcut1, "바로가기 · 튜토리얼", Key.Digit1);
            Add(KeyLayout.Map, GameAction.Shortcut2, "바로가기 · 해변 1", Key.Digit2);
            Add(KeyLayout.Map, GameAction.Shortcut3, "바로가기 · 겨울 1", Key.Digit3);
            Add(KeyLayout.Map, GameAction.Shortcut4, "바로가기 · 겨울 6", Key.Digit4);
            Reload();
        }

        private static void AddPlayer(KeyLayout layout, bool right, bool mini)
        {
            Add(layout, GameAction.Up, "위로 이동", right ? Key.UpArrow : Key.W);
            Add(layout, GameAction.Left, "왼쪽으로 이동", right ? Key.LeftArrow : Key.A);
            Add(layout, GameAction.Down, "아래로 이동", right ? Key.DownArrow : Key.S);
            Add(layout, GameAction.Right, "오른쪽으로 이동", right ? Key.RightArrow : Key.D);
            Add(layout, GameAction.Interact, mini ? "동작 A · 집기 / 던지기" : "집기 / 놓기", right ? new[] { Key.Enter } : new[] { Key.Space, Key.E });
            Add(layout, GameAction.Work, mini ? "동작 Y · 썰기 / 홀드" : "썰기 / 설거지 / 작업", right ? new[] { Key.RightCtrl, Key.Slash } : new[] { Key.F, Key.LeftCtrl, Key.C });
            Add(layout, GameAction.Dash, mini ? "동작 B · 대시 / 브레이크" : "대시", right ? Key.RightShift : Key.LeftShift);
        }

        private static void Add(KeyLayout layout, GameAction action, string label, params Key[] defaults)
        {
            var binding = new GameKeyBinding(layout, action, label, defaults);
            Bindings.Add(binding);
            Lookup.Add((layout, action), binding);
        }

        public static KeyLayout PlayerLayout(Oc2KeyboardScheme scheme, bool mini = false) =>
            scheme == Oc2KeyboardScheme.Wasd ? (mini ? KeyLayout.MiniLeft : KeyLayout.KitchenLeft)
                : (mini ? KeyLayout.MiniRight : KeyLayout.KitchenRight);

        public static GameKeyBinding Get(KeyLayout layout, GameAction action) => Lookup.TryGetValue((layout, action), out var binding) ? binding : null;
        public static string Label(KeyLayout layout, GameAction action) => Get(layout, action)?.Display() ?? action.ToString();
        public static bool Pressed(KeyLayout layout, GameAction action) => !KeyboardSettingsView.TakesInput && (Get(layout, action)?.Read(Keyboard.current, true) ?? false);
        public static bool Held(KeyLayout layout, GameAction action) => !KeyboardSettingsView.TakesInput && (Get(layout, action)?.Read(Keyboard.current, false) ?? false);
        public static Vector2 Move(KeyLayout layout, KeyLayout? alternate = null)
        {
            bool Down(GameAction action) => Held(layout, action) || (alternate.HasValue && Held(alternate.Value, action));
            return new Vector2((Down(GameAction.Right) ? 1 : 0) - (Down(GameAction.Left) ? 1 : 0),
                (Down(GameAction.Up) ? 1 : 0) - (Down(GameAction.Down) ? 1 : 0));
        }

        public static string MovementLabel(KeyLayout layout)
        {
            var up = Get(layout, GameAction.Up);
            var left = Get(layout, GameAction.Left);
            var down = Get(layout, GameAction.Down);
            var right = Get(layout, GameAction.Right);
            if (up.Primary == Key.W && left.Primary == Key.A && down.Primary == Key.S && right.Primary == Key.D) return "WASD";
            if (up.Primary == Key.UpArrow && left.Primary == Key.LeftArrow && down.Primary == Key.DownArrow && right.Primary == Key.RightArrow) return Oc2Loc.T("방향키");
            return string.Join("·", up.Display(), left.Display(), down.Display(), right.Display());
        }

        private static int Context(KeyLayout layout) => layout == KeyLayout.Map ? 2 :
            layout == KeyLayout.MiniLeft || layout == KeyLayout.MiniRight ? 1 : 0;

        private static bool Allowed(Key key) => key > Key.None && key <= Key.F24 && (key <= Key.OEM5 || key >= Key.F13) && key != Key.Escape;

        public static bool TryBind(GameKeyBinding binding, Key key, out GameKeyBinding conflict)
        {
            conflict = null;
            if (!Allowed(key)) return false;
            foreach (var other in Bindings)
                if (other != binding && Context(other.Layout) == Context(binding.Layout) && other.Contains(key))
                {
                    conflict = other;
                    return false;
                }

            binding.Custom = key;
            PlayerPrefs.SetInt(binding.Pref, (int)key);
            PlayerPrefs.Save();
            Version++;
            return true;
        }

        public static void Reload()
        {
            foreach (var binding in Bindings)
            {
                var key = (Key)PlayerPrefs.GetInt(binding.Pref, 0);
                binding.Custom = Allowed(key) ? key : Key.None;
            }
            Version++;
        }

        public static void ResetAll()
        {
            foreach (var binding in Bindings) PlayerPrefs.DeleteKey(binding.Pref);
            PlayerPrefs.Save();
            Reload();
        }

        public static string Name(Key key) => key switch
        {
            Key.Digit1 => "1", Key.Digit2 => "2", Key.Digit3 => "3", Key.Digit4 => "4", Key.Digit5 => "5",
            Key.Digit6 => "6", Key.Digit7 => "7", Key.Digit8 => "8", Key.Digit9 => "9", Key.Digit0 => "0",
            Key.Enter => "Enter", Key.Space => "Space", Key.Tab => "Tab",
            Key.UpArrow => "↑", Key.LeftArrow => "←", Key.DownArrow => "↓", Key.RightArrow => "→",
            Key.LeftCtrl => "L Ctrl", Key.RightCtrl => "R Ctrl", Key.LeftShift => "L Shift", Key.RightShift => "R Shift",
            Key.LeftAlt => "L Alt", Key.RightAlt => "R Alt", Key.Slash => "/",
            _ => Keyboard.current?[key]?.displayName is string s && !string.IsNullOrWhiteSpace(s)
                ? (s.Length == 1 ? s.ToUpperInvariant() : s) : key.ToString()
        };
    }
}
