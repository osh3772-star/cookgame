using NUnit.Framework;
using Overcooked;

namespace Overcooked.Tests
{
    public sealed class Oc2RoomListTests
    {
        [Test]
        public void SanitizeRoomNameNullOrWhitespaceReturnsNull()
        {
            Assert.IsNull(Oc2NetSession.SanitizeRoomName(null));
            Assert.IsNull(Oc2NetSession.SanitizeRoomName(string.Empty));
            Assert.IsNull(Oc2NetSession.SanitizeRoomName("   "));
            Assert.IsNull(Oc2NetSession.SanitizeRoomName(" \t\n "));
        }

        [Test]
        public void SanitizeRoomNameTrimsOuterWhitespaceAndDropsControlCharacters()
        {
            Assert.AreEqual("방 이름", Oc2NetSession.SanitizeRoomName("  방 이름  "));
            Assert.AreEqual("ab", Oc2NetSession.SanitizeRoomName("a\nb"));
            Assert.AreEqual("abc", Oc2NetSession.SanitizeRoomName("a\0bc"));
        }

        [Test]
        public void SanitizeRoomNameTruncatesTo24Characters()
        {
            string longName = new string('a', 30);
            string sanitized = Oc2NetSession.SanitizeRoomName(longName);
            Assert.AreEqual(24, sanitized.Length);
            Assert.AreEqual(new string('a', 24), sanitized);
            Assert.AreEqual("  방 이름  ".Trim(), Oc2NetSession.SanitizeRoomName("  방 이름  "));
        }

        [Test]
        public void ShortHostIdReturnsQuestionMarkForMissingId()
        {
            Assert.AreEqual("?", Oc2NetSession.ShortHostId(null));
            Assert.AreEqual("?", Oc2NetSession.ShortHostId(string.Empty));
        }

        [Test]
        public void ShortHostIdReturnsFirstSixCharactersOrWholeShortId()
        {
            Assert.AreEqual("abc", Oc2NetSession.ShortHostId("abc"));
            Assert.AreEqual("abcdef", Oc2NetSession.ShortHostId("abcdef"));
            Assert.AreEqual("abcdef", Oc2NetSession.ShortHostId("abcdefgh"));
        }

        [Test]
        public void StageTitleEmptyReturnsUndecided()
        {
            Assert.AreEqual("미정", Oc2NetSession.StageTitle(null));
            Assert.AreEqual("미정", Oc2NetSession.StageTitle(string.Empty));
        }

        [Test]
        public void StageTitleKnownStageReturnsCourseTitle()
        {
            string expected = Oc2CourseData.GetCourse("story-1-1").titleKo;
            Assert.IsFalse(string.IsNullOrEmpty(expected));
            Assert.AreEqual(expected, Oc2NetSession.StageTitle("story-1-1"));
        }

        [Test]
        public void StageTitleUnknownStageReturnsUndecided()
        {
            Assert.AreEqual("미정", Oc2NetSession.StageTitle("no-such-stage"));
        }
    }
}
