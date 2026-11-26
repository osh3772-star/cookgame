using System.Linq;
using NUnit.Framework;
using Overcooked;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Final QA step 2 follow-up: story 1-3's east sushi belt. Capture
    /// review (layout start / mid / late of one reference run) shows the
    /// black structure east of the right counter column is the
    /// restaurant's kaiten-sushi belt in front of the diners: its surface
    /// stays empty all round and the level has no conveyor hazard, so it
    /// is furniture - the rig dresses the strip and keeps chefs west of
    /// it, and the course must NOT gain a carrying floor belt.
    /// </summary>
    public sealed class Story13BeltTests
    {
        [Test]
        public void Story13CourseHasNoFloorBelt()
        {
            var spec = Oc2CourseData.GetCourse("story-1-3");
            Assert.IsTrue(spec.floorBelts == null || spec.floorBelts.Length == 0,
                "The 1-3 sushi belt is furniture: it must not carry chefs or items like the 1-4 floor belts.");
        }

        [Test]
        public void BeltStripClearsEveryStationAndSpawn()
        {
            var spec = Oc2CourseData.GetCourse("story-1-3");
            float halfCell = spec.gridStep * 0.5f;
            foreach (var station in spec.stations)
            {
                Assert.LessOrEqual(station.position.x + halfCell, Story13BeltGeometry.BeltWestEdgeX + 0.001f,
                    $"Station {station.stationId} reaches into the belt strip.");
            }
            Assert.Less(spec.chef1Spawn.x, Story13BeltGeometry.BeltWestEdgeX);
            Assert.Less(spec.chef2Spawn.x, Story13BeltGeometry.BeltWestEdgeX);
            if (spec.planterPositions != null)
            {
                foreach (var planter in spec.planterPositions)
                    Assert.Less(planter.x, Story13BeltGeometry.BeltWestEdgeX,
                        "A planter sits inside the belt strip.");
            }
        }

        [Test]
        public void BeltStripMatchesTheReferenceLayout()
        {
            var spec = Oc2CourseData.GetCourse("story-1-3");
            // The belt fills the strip between the right counter column
            // (x = 3.15) and the east wall (inner face ~ halfX + 0.04).
            Assert.Greater(Story13BeltGeometry.BeltWestEdgeX, 3.15f,
                "The belt must start east of the right counter column.");
            Assert.LessOrEqual(Story13BeltGeometry.BeltCenterX + 0.41f, spec.halfX + 0.05f,
                "The belt must end at the east wall.");
            // It runs the full height of the working room, past both ends
            // of the counter column (z 1.89 .. -1.26) and the sink bank.
            Assert.GreaterOrEqual(Story13BeltGeometry.BeltNorthZ, 2.52f);
            Assert.LessOrEqual(Story13BeltGeometry.BeltSouthZ, -1.89f);
            // The cucumber crate the captures show on the right column is
            // part of the course, west of the belt.
            var cucumber = spec.stations.FirstOrDefault(s => s.crateIngredient == "cucumber");
            Assert.IsNotNull(cucumber, "1-3 needs its cucumber crate on the right column.");
            Assert.AreEqual(3.15f, cucumber.position.x, 0.001f);
        }
    }
}
