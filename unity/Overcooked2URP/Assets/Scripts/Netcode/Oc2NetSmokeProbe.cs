#if UNITY_EDITOR || DEVELOPMENT_BUILD
using Unity.Netcode;
using UnityEngine;

namespace Overcooked
{
    [RequireComponent(typeof(NetworkObject))]
    public sealed class Oc2NetSmokeProbe : NetworkBehaviour
    {
        public static Oc2NetSmokeProbe Instance { get; private set; }

        public readonly NetworkVariable<int> Value = new NetworkVariable<int>();

        public override void OnNetworkSpawn()
        {
            Instance = this;
        }

        public override void OnNetworkDespawn()
        {
            if (Instance == this)
                Instance = null;
        }
    }
}
#endif
