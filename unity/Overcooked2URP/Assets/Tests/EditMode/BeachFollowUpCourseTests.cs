using System.Linq;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Data-level checks for the beach follow-up connections (after step 6):
    /// beach-06's raft lever, beach-10's extinguisher source for the shared
    /// floor-fire field, and beach-11's rotating-stand crate layout. The
    /// behaviours themselves are verified in BeachFollowUpPlayModeTests.
    /// Also covers the extinguisher-source audit for the two courses whose
    /// cooking stations share the burn timeline (beach-07's pans, beach-08's
    /// ovens): a station fire is only cleared by the extinguisher spray, so
    /// a fire-capable course without an extinguisher source cannot recover.
    /// </summary>
    public sealed class BeachFollowUpCourseTests
    {
        [Test]
        public void Beach06HasOneJoystickLeverInTheRaftBand()
        {
            var course = Oc2CourseData.GetCourse("beach-06");
            var levers = course.stations.Where(s => s.kind == StationKind.Joystick).ToArray();
            Assert.That(levers, Has.Length.EqualTo(1));
            Assert.That(levers[0].stationId, Is.EqualTo("beach06_lever"));
            // The lever and the stations it carries sit in the raft band
            // between the two shore strips (shore edges at |z| = 2.5).
            Assert.That(Mathf.Abs(levers[0].position.z), Is.LessThan(2.5f));
            foreach (string id in new[] { "beach06_board1", "beach06_board2", "beach06_bbq", "beach06_skewer" })
            {
                var station = course.stations.Single(s => s.stationId == id);
                Assert.That(Mathf.Abs(station.position.z), Is.LessThan(2.5f), id);
            }
        }

        [Test]
        public void Beach10CarriesBothExtinguisherAndWaterGun()
        {
            var course = Oc2CourseData.GetCourse("beach-10");
            // The floor-fire field is sprayed through the extinguisher path;
            // the water gun keeps washing dishes. Both sources must exist.
            Assert.That(course.stations.Any(s => s.startsWithExtinguisher), Is.True,
                "beach-10 needs an extinguisher source for its floor fires.");
            Assert.That(course.stations.Any(s => s.startsWithWaterGun), Is.True,
                "beach-10 keeps its water gun for dishes.");
        }

        [Test]
        public void Beach07HasExtinguisherForItsPans()
        {
            var course = Oc2CourseData.GetCourse("beach-07");
            Assert.That(course.stations.Any(s => s.kind == StationKind.StovePan), Is.True,
                "beach-07's pans are the fire-capable stations under audit.");
            Assert.That(course.stations.Any(s => s.startsWithExtinguisher), Is.True,
                "beach-07 needs an extinguisher source: a burnt patty sets the pan station on fire.");
        }

        [Test]
        public void Beach08HasExtinguisherForItsOvens()
        {
            var course = Oc2CourseData.GetCourse("beach-08");
            Assert.That(course.stations.Any(s => s.kind == StationKind.PizzaOven), Is.True,
                "beach-08's ovens are the fire-capable stations under audit.");
            Assert.That(course.stations.Any(s => s.startsWithExtinguisher), Is.True,
                "beach-08 needs an extinguisher source: a cake left in the oven sets it on fire.");
        }

        [Test]
        public void Beach11CratesSitOnTheTwoStandsAndButtonsExist()
        {
            var course = Oc2CourseData.GetCourse("beach-11");
            AssertCrateAt(course, "beach11_crate_flour", -3.72f, 0f);
            AssertCrateAt(course, "beach11_crate_egg", -2.48f, 0f);
            AssertCrateAt(course, "beach11_crate_chocolate", 2.48f, 0f);
            AssertCrateAt(course, "beach11_crate_strawberry", 3.72f, 0f);
            Assert.That(course.stations.Any(s => s.stationId == "beach11_button_n"), Is.True);
            Assert.That(course.stations.Any(s => s.stationId == "beach11_button_s"), Is.True);
        }

        private static void AssertCrateAt(KitchenCourseSpec course, string stationId, float x, float z)
        {
            var station = course.stations.Single(s => s.stationId == stationId);
            Assert.That(station.kind, Is.EqualTo(StationKind.Crate), stationId);
            Assert.That(station.position.x, Is.EqualTo(x).Within(0.001f), stationId);
            Assert.That(station.position.z, Is.EqualTo(z).Within(0.001f), stationId);
        }
    }
}
