using System;

namespace Overcooked
{
    /// <summary>Enables online gameplay for a menu session or an explicit development launch.</summary>
    public static class Oc2OnlineFeature
    {
        private static bool? _enabled;

        internal static bool MenuSessionActive { private get; set; }
        public static bool Enabled => MenuSessionActive || LaunchEnabled;

        internal static bool LaunchEnabled
        {
            get
            {
                if (_enabled.HasValue) return _enabled.Value;
                bool on = false;
                try
                {
                    string env = Environment.GetEnvironmentVariable("OC2_ONLINE");
                    if (env == "1" || string.Equals(env, "true", StringComparison.OrdinalIgnoreCase))
                    {
                        on = true;
                    }
                    else
                    {
                        foreach (string arg in Environment.GetCommandLineArgs())
                        {
                            if (string.Equals(arg, "-oc2online", StringComparison.OrdinalIgnoreCase))
                            {
                                on = true;
                                break;
                            }
                        }
                    }
                }
                catch
                {
                    on = false;
                }
                _enabled = on;
                return on;
            }
        }
    }
}
