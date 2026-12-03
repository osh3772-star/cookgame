using UnityEngine;

namespace Overcooked
{
    // Theme furniture and small perimeter landmarks, all authored at metre scale.
    internal static class StageWorkshop
    {
        private const string Models = "StageCraft/";
        private enum Setting { Market, Harbour, Air, Quarry, Castle, Marsh, Lagoon, Winter }

        private static Setting Location(KitchenCourseSpec course)
        {
            switch (course.theme)
            {
                case KitchenTheme.World5:
                    return course.stageId switch
                    {
                        "story-5-1" or "story-7-1" => Setting.Marsh,
                        "story-5-2" or "story-7-2" => Setting.Air,
                        "story-5-3" or "story-7-3" => Setting.Quarry,
                        "story-5-6" or "story-7-6" => Setting.Lagoon,
                        _ => Setting.Castle
                    };
                case KitchenTheme.World6:
                    return course.stageId switch
                    {
                        "story-6-1" or "story-6-4" or "story-8-1" or "story-8-4" => Setting.Air,
                        "story-6-6" or "story-8-6" => Setting.Castle,
                        _ => Setting.Lagoon
                    };
                case KitchenTheme.SkyGondola:
                case KitchenTheme.SkyGondola22:
                case KitchenTheme.SkyShuttle23:
                case KitchenTheme.SkyBalloon: return Setting.Air;
                case KitchenTheme.CrystalMine:
                case KitchenTheme.MineChasm:
                case KitchenTheme.MineTurntable:
                case KitchenTheme.MineDiner: return Setting.Quarry;
                case KitchenTheme.World3Water:
                case KitchenTheme.RiverRafts:
                case KitchenTheme.WatersidePier:
                case KitchenTheme.Beach: return Setting.Harbour;
                case KitchenTheme.SwampCamp:
                case KitchenTheme.SwampRiver:
                case KitchenTheme.SwampRafts: return Setting.Marsh;
                case KitchenTheme.Castle:
                case KitchenTheme.World3Castle: return Setting.Castle;
                case KitchenTheme.WinterMarket:
                case KitchenTheme.WinterWonderland: return Setting.Winter;
                default: return Setting.Market;
            }
        }

        internal static GameObject Load(string name) => Resources.Load<GameObject>(Models + name);

        internal static GameObject Spawn(GameObject model, Transform parent, Vector3 position, Vector3 scale, float yaw = 0f, Color? tint = null)
        {
            if (model == null) return null;
            var prop = Object.Instantiate(model, parent, false);
            prop.transform.localPosition = position;
            prop.transform.localRotation = Quaternion.Euler(0f, yaw, 0f);
            prop.transform.localScale = Vector3.Scale(prop.transform.localScale, scale);
            if (tint.HasValue)
            {
                var renderer = prop.GetComponentInChildren<MeshRenderer>();
                if (renderer != null)
                {
                    var properties = new MaterialPropertyBlock();
                    renderer.GetPropertyBlock(properties);
                    properties.SetColor("_BaseColor", tint.Value);
                    renderer.SetPropertyBlock(properties);
                }
            }
            return prop;
        }

        internal static bool HasSunlitBackdrop(KitchenCourseSpec course) =>
            course.theme == KitchenTheme.Beach || Location(course) == Setting.Air;

        internal static GameObject LoadBench(KitchenCourseSpec course)
        {
            var name = Location(course) switch
            {
                Setting.Marsh or Setting.Harbour or Setting.Air => "GalleyBench",
                Setting.Quarry or Setting.Castle => "FoundryBench",
                Setting.Lagoon => "LagoonBench",
                Setting.Winter => "ChaletBench",
                _ => "BistroBench"
            };
            return Load(name);
        }

        internal static void Dress(Transform room, KitchenCourseSpec course)
        {
            float x = course.halfX, z = course.halfZ;
            void Place(string name, float px, float py, float pz, float yaw, float size)
            {
                Spawn(Load(name), room, new Vector3(px, py, pz), Vector3.one * size, yaw);
            }

            switch (Location(course))
            {
                case Setting.Market:
                    bool east = course.stageId is "kevin-2" or "kevin-5" or "story-1-3" or "story-4-1";
                    float side = east ? 1f : -1f;
                    float ground = course.theme is KitchenTheme.Kevin or KitchenTheme.SushiCross ? -0.68f : -0.12f;
                    Place("HerbWindowBox", -side * (x + 1.00f), ground, z * 0.28f, side * 82f, 1.35f);
                    Place("OrchardCart", side * (x + 1.72f), ground, z * 0.53f, side * -25f, 1.20f);
                    break;
                case Setting.Harbour:
                    float water = course.theme == KitchenTheme.Beach ? 0f : -0.40f;
                    Place("ChannelLightBuoy", x + 1.85f, course.theme == KitchenTheme.Beach ? -0.07f : -0.33f, -z * 0.49f, -16f, 1.26f);
                    Place("HarbourRing", -x - 0.82f, water, -z * 0.54f, 12f, 1.08f);
                    Place("HarbourRing", x + 1.14f, water, z * 0.36f, -28f, 0.84f);
                    break;
                case Setting.Air:
                    // The miniature coastline sits below the cloud layer, on the distant sea.
                    float shore = course.theme == KitchenTheme.World6 ? -4.49f :
                        course.theme == KitchenTheme.World5 ? -4.90f : -11.84f;
                    Place("AerialHarbourRidge", -x - 2.95f, shore, z + 4.3f, -23f, 1.17f);
                    Place("AerialHarbourRidge", x + 3.45f, shore, -z * 0.26f, 142f, .84f);
                    Place("WindsockMast", x + 1.53f, -0.64f, -z * 0.37f, 22f, 1.14f);
                    Place("CourierBalloon", -x - 2.40f, -0.65f, z * 0.34f, 24f, 1.32f);
                    Place("CourierBalloon", x + 2.60f, -1.15f, z + 1.8f, -36f, 0.83f);
                    break;
                case Setting.Quarry:
                    Place("CableWindlass", -x - 1.31f, -0.32f, z * 0.29f, 52f, 1.16f);
                    Place("ProspectorsQuartz", -x - 0.68f, -0.36f, -z * 0.52f, 16f, 1.36f);
                    Place("ProspectorsQuartz", x + 0.76f, -0.36f, z * 0.43f, 128f, 1.04f);
                    break;
                case Setting.Castle:
                    Place("StoneKitchenUrn", -x - 1.05f, -0.44f, -z * 0.30f, 12f, 1.24f);
                    Place("PennantTower", -x - 0.76f, -0.46f, z * 0.66f, 18f, 1.22f);
                    Place("PennantTower", x + 0.76f, -0.43f, -z * 0.63f, -26f, 0.94f);
                    break;
                case Setting.Marsh:
                    Place("ReedBoardwalk", x + 1.02f, -0.27f, -z * 0.37f, -79f, 1.24f);
                    Place("ReedBank", -x - 0.95f, -0.25f, -z * 0.45f, 20f, 1.22f);
                    Place("ReedBank", x + 0.86f, -0.21f, z * 0.39f, -55f, 1.48f);
                    break;
                case Setting.Lagoon:
                    Place("LagoonShellGarden", -x - 1.18f, -0.49f, z * 0.40f, -15f, 1.36f);
                    Place("LagoonFungi", -x - 0.87f, -0.61f, -z * 0.39f, -28f, 1.47f);
                    Place("LagoonFungi", x + 0.91f, -0.62f, z * 0.57f, 104f, 1.15f);
                    break;
                case Setting.Winter:
                    Place("AlpineLanternBench", x + 1.40f, -0.55f, -z * 0.24f, -66f, 1.23f);
                    Place("ParcelSled", -x - 1.17f, -0.62f, -z * 0.22f, -32f, 1.16f);
                    break;
            }
        }
    }
}
