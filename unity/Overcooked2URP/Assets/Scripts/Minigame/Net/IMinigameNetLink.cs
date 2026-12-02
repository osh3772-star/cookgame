using System;

namespace Overcooked.Minigame
{
    /// <summary>
    /// Transport the online layer plugs into the minigame (design v3 §6-6).
    /// The runtime assembly only sees bytes; Overcooked.Netcode implements it
    /// over NGO named messages (Oc2OnlineMinigame), and tests implement it as
    /// an in-process loopback. Slot 0 is always the host, slot 1 the guest.
    /// </summary>
    public interface IMinigameNetLink
    {
        bool IsHost { get; }
        int LocalSlot { get; }
        int HostRoster { get; }
        int GuestRoster { get; }

        /// <summary>Host: the guest finished building the arena.</summary>
        bool PeerReady { get; }

        /// <summary>False once the other side left or dropped.</summary>
        bool PeerPresent { get; }

        void SendFrame(byte[] data, int length);
        void SendEvents(byte[] data, int length);
        void SendInput(byte[] data, int length);

        /// <summary>Guest: arena built, ready for frames.</summary>
        void ReportReady();

        /// <summary>Host: take both players back to the shared world map.</summary>
        void RequestReturnToMap();

        /// <summary>Leave the online session (either side).</summary>
        void Leave();

        event Action<byte[], int> FrameReceived;
        event Action<byte[], int> EventsReceived;
        event Action<byte[], int> InputReceived;
        event Action PeerLeft;
    }
}
