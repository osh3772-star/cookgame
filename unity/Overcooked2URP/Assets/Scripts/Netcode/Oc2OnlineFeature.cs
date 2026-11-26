using System;

namespace Overcooked
{
    /// <summary>
    /// Online multiplayer (Netcode for GameObjects + UGS Relay/Lobby) feature
    /// gate. Default OFF: the game behaves exactly like the local build unless
    /// the process is launched with the -oc2online command-line flag or the
    /// OC2_ONLINE=1 environment variable (smoke / PoC builds only). Nothing in
    /// the local play path reads this flag, so with it off the netcode
    /// scaffolding is completely inert.
    /// </summary>
    public static class Oc2OnlineFeature
    {
        private static bool? _enabled;

        public static bool Enabled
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
