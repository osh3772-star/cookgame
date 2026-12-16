using System;
using System.Reflection;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Online development unlock room (2026-12-16): a host with every stage
    /// unlocked marks the room, the flag travels to the guest inside the
    /// host's roster signals, and rounds in that room save nothing.
    /// The online room class is internal to Overcooked.Netcode, so it is
    /// reached by reflection.
    /// </summary>
    public sealed class Oc2DevUnlockRoomTests
    {
        private const BindingFlags Instance = BindingFlags.Instance | BindingFlags.NonPublic;
        private const int DevRoomBit = 1 << 16;

        private bool _unlockAll;
        private bool _devRoom;
        private GameObject _host;

        [SetUp]
        public void SetUp()
        {
            _unlockAll = Oc2GameSession.PlaytestUnlockAllStages;
            _devRoom = Oc2GameSession.OnlineDevUnlockRoom;
            _host = new GameObject("Dev unlock room test");
            _host.SetActive(false);
        }

        [TearDown]
        public void TearDown()
        {
            Oc2GameSession.PlaytestUnlockAllStages = _unlockAll;
            Oc2GameSession.OnlineDevUnlockRoom = _devRoom;
            UnityEngine.Object.DestroyImmediate(_host);
        }

        private static Type KitchenType => Type.GetType("Overcooked.Oc2OnlineKitchen, Overcooked.Netcode", true);

        private Component NewRoom(bool hostRole)
        {
            var room = _host.AddComponent(KitchenType);
            KitchenType.GetField("_hostRole", Instance).SetValue(room, hostRole);
            return room;
        }

        private static object Call(Component room, string method, params object[] args) =>
            KitchenType.GetMethod(method, Instance).Invoke(room, args);

        [Test]
        public void RecordsAreSkippedOnlyOnlineInADevRoom()
        {
            Oc2GameSession.OnlineDevUnlockRoom = false;
            Assert.That(Oc2GameSession.SkipOnlineRecords(true), Is.False, "normal online room saves");
            Oc2GameSession.OnlineDevUnlockRoom = true;
            Assert.That(Oc2GameSession.SkipOnlineRecords(true), Is.True, "dev room saves nothing");
            Assert.That(Oc2GameSession.SkipOnlineRecords(false), Is.False, "offline play is never affected");
        }

        [Test]
        public void HostWithEveryStageOpenMarksTheRoomForGood()
        {
            Oc2GameSession.OnlineDevUnlockRoom = false;
            Oc2GameSession.PlaytestUnlockAllStages = false;
            var room = NewRoom(hostRole: true);
            Call(room, "UpdateHostDevUnlockRoom");
            Assert.That(Oc2GameSession.OnlineDevUnlockRoom, Is.False);
            Assert.That((int)Call(room, "PackRoster") & DevRoomBit, Is.Zero, "a normal room sends what older builds expect");

            Oc2GameSession.PlaytestUnlockAllStages = true;
            Call(room, "UpdateHostDevUnlockRoom");
            Assert.That(Oc2GameSession.OnlineDevUnlockRoom, Is.True);
            Assert.That((int)Call(room, "PackRoster") & DevRoomBit, Is.EqualTo(DevRoomBit));

            Oc2GameSession.PlaytestUnlockAllStages = false;
            Call(room, "UpdateHostDevUnlockRoom");
            Assert.That(Oc2GameSession.OnlineDevUnlockRoom, Is.True, "turning the flag off again does not clear the room");
        }

        [Test]
        public void GuestReadsTheFlagFromTheHostSignal()
        {
            Oc2GameSession.OnlineDevUnlockRoom = false;
            var room = NewRoom(hostRole: false);
            KitchenType.GetField("_localReady", Instance).SetValue(room, true);
            KitchenType.GetField("_localRoster", Instance).SetValue(room, 1);
            var signalType = Type.GetType("Overcooked.Oc2RoomSignal, Overcooked.Netcode", true);
            // A signal with no guest case in the Menu phase: only the roster
            // check and the flag read run.
            object signal = Enum.Parse(signalType, "KitchenReady");
            int rosters = 0 | (1 << 8);

            Call(room, "OnHostSignal", signal, rosters | DevRoomBit, null);
            Assert.That(Oc2GameSession.OnlineDevUnlockRoom, Is.True, "dev bit marks the guest's room");

            Call(room, "OnHostSignal", signal, rosters, null);
            Assert.That(Oc2GameSession.OnlineDevUnlockRoom, Is.False, "a normal signal clears it");

            Call(room, "OnHostSignal", signal, 0 | (0 << 8) | DevRoomBit, null);
            Assert.That(Oc2GameSession.OnlineDevUnlockRoom, Is.False, "a signal for another roster is ignored");
        }
    }
}
