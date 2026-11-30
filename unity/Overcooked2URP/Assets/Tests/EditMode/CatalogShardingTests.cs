using System.IO;
using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Unit 3 (§9-C &amp; §8) EditMode verification:
    /// Verifies Oc2AssetCatalog.asset keeps its original GUID while stripping all
    /// Map and WorldEnv serialized references into Resources/Catalog/ shards.
    /// </summary>
    public sealed class CatalogShardingTests
    {
        private static readonly string[] ExpectedWorldKeys =
        {
            "story-1", "story-2", "story-3", "story-4",
            "story-5", "story-6", "story-7", "story-8",
            "kevin", "beach", "winter"
        };

        [Test]
        public void CoreCatalogYamlPreservesGuidAndExcludesShardedAssets()
        {
            string meta = File.ReadAllText("Assets/Resources/Oc2AssetCatalog.asset.meta");
            StringAssert.Contains("guid: d0e554b4525b2f842bd81626da765b40", meta,
                "Oc2AssetCatalog.asset GUID must be preserved (§8).");

            string yaml = File.ReadAllText("Assets/Resources/Oc2AssetCatalog.asset");
            Assert.That(yaml, Does.Not.Contain("worldMapConnectedFbx"));
            Assert.That(yaml, Does.Not.Contain("foodTruckFbx"));
            Assert.That(yaml, Does.Not.Contain("truckPontoonsFbx"));
            Assert.That(yaml, Does.Not.Contain("winterWorldMapIslandFbx"));
            Assert.That(yaml, Does.Not.Contain("story16BalloonFbx"));
            Assert.That(yaml, Does.Not.Contain("story15GondolaFbx"));
            Assert.That(yaml, Does.Not.Contain("story21RiverRaftsFbx"));
            Assert.That(yaml, Does.Not.Contain("beachPalmTreeFbx"));
            Assert.That(yaml, Does.Not.Contain("winterSantaHatFbx"));
            Assert.That(yaml, Does.Not.Contain("winterCobbleAlbedo"));

            // Core assets remain directly serialized on Oc2AssetCatalog.asset.
            StringAssert.Contains("chefAnimatedFbx:", yaml);
            StringAssert.Contains("equipmentFbx:", yaml);
            StringAssert.Contains("baseIngredientsFbx:", yaml);
            StringAssert.Contains("fkChefRosterFbxs:", yaml);
        }

        [Test]
        public void MapAndAllWorldEnvShardsLoadAndPartitionAssetsWithoutCrossContamination()
        {
            var map = Resources.Load<Oc2MapCatalog>(Oc2MapCatalog.ResourcePath);
            Assert.That(map, Is.Not.Null, "Oc2MapCatalog must exist under Resources/Catalog/.");
            Assert.That(map.worldMapConnectedFbx, Is.Not.Null);
            Assert.That(map.foodTruckFbx, Is.Not.Null);
            Assert.That(map.truckPontoonsFbx, Is.Not.Null);
            Assert.That(map.winterWorldMapIslandFbx, Is.Not.Null);

            foreach (string key in ExpectedWorldKeys)
            {
                var shard = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + key);
                Assert.That(shard, Is.Not.Null, $"Missing WorldEnv shard for '{key}'.");
                Assert.That(shard.worldKey, Is.EqualTo(key));
            }

            var s1 = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "story-1");
            Assert.That(s1.story16BalloonFbx, Is.Not.Null);
            Assert.That(s1.story15GondolaFbx, Is.Not.Null);
            Assert.That(s1.castleNorthWallFbx, Is.Not.Null);
            Assert.That(s1.beachPalmTreeFbx, Is.Null, "Beach props must not sit in story-1 shard.");
            Assert.That(s1.winterSantaHatFbx, Is.Null, "Winter props must not sit in story-1 shard.");

            var s2 = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "story-2");
            Assert.That(s2.story21RiverRaftsFbx, Is.Not.Null);
            Assert.That(s2.story22SkyGondolasFbx, Is.Not.Null);
            Assert.That(s2.story24MineShellFbx, Is.Not.Null);
            Assert.That(s2.story25CrystalBlueFbx, Is.Not.Null);
            Assert.That(s2.beachPalmTreeFbx, Is.Null);

            var s3 = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "story-3");
            Assert.That(s3.beachPalmTreeFbx, Is.Null);
            Assert.That(s3.story15GondolaFbx, Is.Null);
            Assert.That(s3.winterSantaHatFbx, Is.Null);

            var s5 = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "story-5");
            Assert.That(s5.joystickFbx, Is.Not.Null);
            Assert.That(s5.beachPalmTreeFbx, Is.Null);

            var beach = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "beach");
            Assert.That(beach.beachPalmTreeFbx, Is.Not.Null);
            Assert.That(beach.beachParasolFbx, Is.Not.Null);
            Assert.That(beach.beachLifeRingFbx, Is.Not.Null);
            Assert.That(beach.beachStarfishFbx, Is.Not.Null);
            Assert.That(beach.story15GondolaFbx, Is.Null);
            Assert.That(beach.winterSantaHatFbx, Is.Null);

            var winter = Resources.Load<Oc2WorldEnvCatalog>(Oc2WorldEnvCatalog.ResourcePrefix + "winter");
            Assert.That(winter.winterSantaHatFbx, Is.Not.Null);
            Assert.That(winter.winterToyTrainFbx, Is.Not.Null);
            Assert.That(winter.winterSnowAlbedo, Is.Not.Null);
            Assert.That(winter.beachPalmTreeFbx, Is.Null);
            Assert.That(winter.story21RiverRaftsFbx, Is.Null);
        }
    }
}
