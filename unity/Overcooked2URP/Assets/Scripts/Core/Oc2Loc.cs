using System;
using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>UI language. Stored in the save payload as an int.</summary>
    public enum Oc2Language
    {
        Korean = 0,
        Japanese = 1,
    }

    /// <summary>
    /// Korean-keyed localization. Display strings are authored in Korean and
    /// passed through T(); when the session language is Japanese, T returns
    /// the Japanese translation from the generated table
    /// (Resources/Loc/strings-ja.json, generated from strings-jp.csv by
    /// tools/localization/gen_strings_ja.py). Anything missing from the
    /// table falls back to the Korean original, so a lookup can never
    /// produce blank or broken text.
    ///
    /// Interpolated messages use the format overload: the Korean format
    /// string (holes already converted to positional {i[,align][:format]})
    /// is the key, and the translated format goes through string.Format
    /// with the same arguments, so one lookup localizes the whole message.
    /// </summary>
    public static class Oc2Loc
    {
        [Serializable]
        private sealed class TableEntry
        {
            public string k;
            public string v;
        }

        [Serializable]
        private sealed class TableData
        {
            public List<TableEntry> entries = new List<TableEntry>();
        }

        private static Dictionary<string, string> _ja;
        private static bool _loadAttempted;

        /// <summary>
        /// Bumped on every language change. Static label tables that are
        /// built once (roster names, ingredient labels, phase/wave names)
        /// cache their translated view against this version and rebuild
        /// when it moves, so a language switch never leaves stale text.
        /// </summary>
        public static int Version { get; private set; }

        public static Oc2Language Current => Oc2GameSession.Language;
        public static bool IsJapanese => Current == Oc2Language.Japanese;

        internal static void NotifyLanguageChanged()
        {
            Version++;
        }

        public static string T(string ko)
        {
            if (ko == null) return null;
            if (!IsJapanese) return ko;
            EnsureLoaded();
            return _ja != null && _ja.TryGetValue(ko, out var ja) ? ja : ko;
        }

        public static string T(string koFormat, params object[] args)
        {
            if (koFormat == null) return null;
            if (args == null || args.Length == 0) return T(koFormat);
            string format = T(koFormat);
            try
            {
                return string.Format(format, args);
            }
            catch (FormatException)
            {
                // A malformed translation must never break the HUD: fall
                // back to formatting the Korean original.
                try { return string.Format(koFormat, args); }
                catch (FormatException) { return format; }
            }
        }

        /// <summary>Number of entries in the Japanese table (0 until loaded).</summary>
        public static int EntryCount
        {
            get { EnsureLoaded(); return _ja != null ? _ja.Count : 0; }
        }

        public static bool TryGetJapanese(string koKey, out string ja)
        {
            EnsureLoaded();
            ja = null;
            return _ja != null && _ja.TryGetValue(koKey, out ja);
        }

        public static IEnumerable<string> AllKeys
        {
            get { EnsureLoaded(); return _ja != null ? _ja.Keys : (IEnumerable<string>)Array.Empty<string>(); }
        }

        private static void EnsureLoaded()
        {
            if (_loadAttempted) return;
            _loadAttempted = true;
            var asset = Resources.Load<TextAsset>("Loc/strings-ja");
            if (asset == null)
            {
                _ja = new Dictionary<string, string>();
                return;
            }
            LoadFromJson(asset.text);
        }

        internal static void LoadFromJson(string json)
        {
            var table = new Dictionary<string, string>();
            try
            {
                var data = JsonUtility.FromJson<TableData>(json);
                if (data != null && data.entries != null)
                {
                    foreach (var e in data.entries)
                    {
                        if (e != null && e.k != null) table[e.k] = e.v;
                    }
                }
            }
            catch
            {
                // A corrupt table degrades to "all Korean", never to a crash.
            }
            _ja = table;
            _loadAttempted = true;
        }
    }
}
