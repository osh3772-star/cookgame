using UnityEngine;
using UnityEngine.Rendering;

namespace Overcooked
{
    // Beach theme room shell: sand floor, a sea strip on the far side, wooden deck
    // planks under the stations, and beach props on the sand margins. The hero
    // props (palm-tree, beach-parasol, surfboard, beach-ball, sandcastle,
    // beach-chair, tiki-torch, coconut, life-ring, starfish) use the converted FBX models from the asset
    // catalog when wired: they are parented
    // to the BeachPropSlots anchors and the procedural stand-ins below are
    // skipped. Without a wired model the primitives stand in with the same
    // names/silhouettes (palm-tree, beach-parasol, surfboard, beach-ball,
    // sandcastle, beach-chair, tiki-torch, life-ring, coconut).
    internal static class BeachKitchenEnvironment
    {
        private static Material _surface;
        private static readonly int BaseColor = Shader.PropertyToID("_BaseColor");

        internal static void Build(Transform root, KitchenCourseSpec course, Light keyLight, Light fillLight,
            Oc2AssetCatalog catalog = null)
        {
            RenderSettings.ambientMode = AmbientMode.Trilight;
            RenderSettings.ambientSkyColor = Oc2Palette.Hex("#BFE6F5");
            RenderSettings.ambientEquatorColor = Oc2Palette.Hex("#E8D9AE");
            RenderSettings.ambientGroundColor = Oc2Palette.Hex("#8A6F4D");
            RenderSettings.fog = false;
            if (keyLight != null)
            {
                keyLight.color = Oc2Palette.Hex("#FFF3D6");
                keyLight.intensity = 1.36f;
                keyLight.transform.rotation = Quaternion.Euler(52f, -29f, 0f);
            }
            if (fillLight != null)
            {
                fillLight.color = Oc2Palette.Hex("#BDE8FF");
                fillLight.intensity = 0.54f;
            }

            float w = course.halfX * 2f, d = course.halfZ * 2f;
            // Open water frames the sandbank, including the two outer camera corners.
            bool flooded = course.stageId == "beach-06";
            Panel(root, "Offshore water", 0, 0, 42f, 34f, "#23798E", flooded ? 0.004f : -0.22f);
            string deckColor = course.stageId switch
            {
                "beach-02" or "beach-05" or "beach-08" or "beach-11" => "#9C8C70",
                "beach-03" or "beach-06" or "beach-09" or "beach-12" => "#B4815A",
                _ => "#B69569"
            };
            if (!flooded)
            {
                var island = StageWorkshop.Spawn(StageWorkshop.Load("BeachCove"), root, Vector3.zero,
                    new Vector3(course.halfX + 1.60f, 1f, course.halfZ + 1.60f));
                if (island == null)
                    Panel(root, "Sand floor", 0, 0, w + 3.2f, d + 3.2f, "#E7CF9B", 0.002f);
            }
            // Deck planks under the playable room. beach-06 is the raft
            // course (follow-up): the middle band is open water that the
            // joystick raft crosses, so only the two shore strips get deck
            // panels and the rig draws the raft itself.
            if (flooded)
            {
                Panel(root, "Deck N", 0, 3.3f, w + 0.4f, 1.8f, deckColor, 0.008f);
                Panel(root, "Deck S", 0, -3.3f, w + 0.4f, 1.8f, deckColor, 0.008f);
            }
            else
            {
                Panel(root, "Deck", 0, 0, w + 0.4f, d + 0.4f, deckColor, 0.008f);
            }
            // Low side sills so the room reads as a deck, not a floating slab.
            for (int side = -1; side <= 1; side += 2)
                Block(root, "Deck sill", new Vector3(side * (course.halfX + 0.24f), 0.09f, 0),
                    new Vector3(0.24f, 0.3f, d + 0.6f), "#7A5230");

            // Moorings follow each bank's existing outer sill, clear of the raft channel.
            var mooring = StageWorkshop.Load("MooringBay");
            for (int side = -1; side <= 1; side += 2)
                for (int end = -1; end <= 1; end += 2)
                    StageWorkshop.Spawn(mooring, root,
                        new Vector3(side * (course.halfX + 0.32f), 0.12f, end * (course.halfZ - 1.00f)),
                        Vector3.one, 90f);

            // Pier kitchens identify the local menu from offshore, behind the playable deck.
            bool Has(StationKind kind) => System.Array.Exists(course.stations, station => station.kind == kind);
            string pier = "BoardwalkBurger";
            if (Has(StationKind.Barbecue)) pier = "EmberPier";
            else if (Has(StationKind.Blender)) pier = "CitrusPier";
            else if (Has(StationKind.Steamer)) pier = "BambooSteamPier";
            else if (Has(StationKind.PizzaOven)) pier = "BoardwalkBakery";
            StageWorkshop.Spawn(StageWorkshop.Load(pier), root,
                new Vector3(course.halfX * 0.56f, -0.04f, course.halfZ + 1.53f),
                Vector3.one * 1.16f, -7f);

            StampDeck(root, course, pier, flooded);

            int variant = Mathf.Abs(course.courseId.GetHashCode()) % 3;
            bool palmModel = catalog != null && catalog.beachPalmTreeFbx != null;
            bool parasolModel = catalog != null && catalog.beachParasolFbx != null;
            bool surfboardModel = catalog != null && catalog.beachSurfboardFbx != null;
            bool ballModel = catalog != null && catalog.beachBallFbx != null;
            bool sandcastleModel = catalog != null && catalog.beachSandcastleFbx != null;
            bool lifeRingModel = catalog != null && catalog.beachLifeRingFbx != null;
            bool starfishModel = catalog != null && catalog.beachStarfishFbx != null;
            if (!palmModel)
            {
                Palm(root, -course.halfX - 1.1f, course.halfZ - 0.6f);
                Palm(root, course.halfX + 1.15f, -course.halfZ + 0.8f);
            }
            if (!parasolModel)
            {
                if (variant != 1) Parasol(root, course.halfX + 1.0f, course.halfZ - 1.2f, "#E4572E");
                if (variant != 2) Parasol(root, -course.halfX - 1.0f, -course.halfZ + 1.0f, "#2E86AB");
            }
            if (!surfboardModel)
            {
                Surfboard(root, -course.halfX - 0.9f, -1.2f, "#F2C14E");
                Surfboard(root, course.halfX + 0.95f, 1.6f, "#E4572E");
            }
            if (!ballModel)
            {
                BeachBall(root, -course.halfX - 0.7f, 2.2f, "#E4572E");
                BeachBall(root, course.halfX + 0.8f, -2.4f, "#2E86AB");
            }
            Sandcastle(root, -course.halfX - 0.8f, course.halfZ - 2.2f, !sandcastleModel, !starfishModel);
            if (!lifeRingModel)
                LifeRing(root, course.halfX + 1.05f, 0.2f);

            // Finish layer: prop slot anchors/placeholders (BeachPropSlots) and
            // the shore dressing that keeps those footprints clear
            // (BeachShoreDressing). Both are additive and prop-model free.
            var slotsGroup = BeachPropSlots.Build(root, course);
            BeachShoreDressing.Build(root, course);
            if (catalog != null && slotsGroup != null)
                SwapSlotModels(slotsGroup, catalog);
        }

        private static void StampDeck(Transform root, KitchenCourseSpec course, string pier, bool flooded)
        {
            var sprite = Resources.Load<Sprite>("StageCraft/" + pier + "Stamp");
            if (sprite == null) return;
            float z = flooded ? 3.3f : -0.72f;
            float diameter = flooded ? 1.45f : 2.75f;
            float bestClearance = -1f;
            Vector3 center = Vector3.zero;
            // Pick a clear plank between the existing stations, keeping the raft channel open.
            for (int x = -3; x <= 3; x++)
            {
                var candidate = new Vector3(x, .023f, z);
                float clearance = float.PositiveInfinity;
                foreach (var station in course.stations)
                {
                    var offset = station.position - candidate;
                    clearance = Mathf.Min(clearance, offset.x * offset.x + offset.z * offset.z);
                }
                float rank = Mathf.Min(clearance, 4f) - .08f * Mathf.Abs(x);
                if (rank <= bestClearance) continue;
                bestClearance = rank;
                center = candidate;
            }
            var stamp = new GameObject("Pier menu woodcut", typeof(SpriteRenderer));
            stamp.transform.SetParent(root, false);
            stamp.transform.localPosition = center;
            stamp.transform.localRotation = Quaternion.Euler(90f, 0f, 0f);
            stamp.transform.localScale = Vector3.one * (diameter / sprite.bounds.size.x);
            var renderer = stamp.GetComponent<SpriteRenderer>();
            renderer.sprite = sprite;
            renderer.color = new Color(1f, 1f, 1f, .67f);
        }

        // Parent the converted FBX hero props to their slot anchors (the slot
        // contract in BeachPropSlots). The fit factor rescales each model from
        // its authored height to the slot table's real-world height
        // (BeachPropSlots.PropSizes): palm 1.899->2.00, parasol 1.899->1.65,
        // surfboard 1.899->1.60, beach-ball 1.015->0.55, sandcastle 0.999->0.70,
        // beach-chair 1.004->0.90, tiki-torch 1.006->1.60, coconut 1.000->0.28,
        // life-ring 1.000->0.95, starfish 1.000->0.10.
        private static void SwapSlotModels(Transform slotsGroup, Oc2AssetCatalog catalog)
        {
            for (int i = 0; i < slotsGroup.childCount; i++)
            {
                var anchor = slotsGroup.GetChild(i);
                if (!anchor.name.StartsWith("slot/")) continue;
                string prop = anchor.name.Substring(5).Split('#')[0];
                GameObject prefab = null;
                float fit = 1f;
                float leanZ = 0f;
                switch (prop)
                {
                    case "palm-tree": prefab = catalog.beachPalmTreeFbx; fit = 2.00f / 1.899f; break;
                    case "beach-parasol": prefab = catalog.beachParasolFbx; fit = 1.65f / 1.899f; break;
                    case "surfboard": prefab = catalog.beachSurfboardFbx; fit = 1.60f / 1.899f; leanZ = 8f; break;
                    case "beach-ball": prefab = catalog.beachBallFbx; fit = 0.55f / 1.015f; break;
                    case "sandcastle": prefab = catalog.beachSandcastleFbx; fit = 0.70f / 0.999f; break;
                    case "beach-chair": prefab = catalog.beachChairFbx; fit = 0.90f / 1.004f; break;
                    case "tiki-torch": prefab = catalog.beachTikiTorchFbx; fit = 1.60f / 1.006f; break;
                    case "coconut": prefab = catalog.beachCoconutFbx; fit = 0.28f / 1.000f; break;
                    case "life-ring": prefab = catalog.beachLifeRingFbx; fit = 0.95f / 1.000f; break;
                    case "starfish": prefab = catalog.beachStarfishFbx; fit = 0.10f / 1.000f; break;
                }
                if (prefab == null) continue;
                // Placeholder slots (beach-chair, tiki-torch, coconut) carry a
                // primitive silhouette child under the anchor; the converted
                // model replaces it (the BeachPropSlots swap contract).
                var placeholder = anchor.Find("placeholder");
                if (placeholder != null) Object.DestroyImmediate(placeholder.gameObject);
                var go = Object.Instantiate(prefab, anchor);
                go.name = prop + " (model)";
                // The FBX prefabs carry their unit conversion on the root:
                // localScale 100 and the Z-up -> Y-up rotation. Preserve both;
                // apply only the slot fit factor on the scale, and compose
                // the lean in anchor space ahead of the authored rotation.
                Vector3 authoredScale = go.transform.localScale;
                Quaternion authoredRotation = go.transform.localRotation;
                go.transform.localPosition = Vector3.zero;
                go.transform.localRotation = Quaternion.Euler(0f, 0f, leanZ) * authoredRotation;
                go.transform.localScale = authoredScale * fit;
                foreach (var col in go.GetComponentsInChildren<Collider>())
                    Object.DestroyImmediate(col);
            }
        }

        private static void Palm(Transform room, float x, float z)
        {
            var trunk = Shape(room, "palm-tree trunk", PrimitiveType.Cylinder,
                new Vector3(x, 0.85f, z), new Vector3(0.22f, 0.85f, 0.22f), "#8A6238");
            trunk.transform.localRotation = Quaternion.Euler(0f, 0f, 7f);
            for (int i = 0; i < 5; i++)
            {
                float a = i * 72f * Mathf.Deg2Rad;
                var leaf = Shape(room, "palm-tree leaf", PrimitiveType.Sphere,
                    new Vector3(x + Mathf.Cos(a) * 0.55f, 1.78f, z + Mathf.Sin(a) * 0.55f),
                    new Vector3(1.15f, 0.16f, 0.42f), "#3E9B4F");
                leaf.transform.localRotation = Quaternion.Euler(0f, -i * 72f, 0f);
            }
            Shape(room, "coconut", PrimitiveType.Sphere, new Vector3(x + 0.16f, 1.58f, z + 0.1f),
                new Vector3(0.24f, 0.24f, 0.24f), "#6B4A2A");
            Shape(room, "coconut", PrimitiveType.Sphere, new Vector3(x - 0.14f, 1.55f, z - 0.12f),
                new Vector3(0.22f, 0.22f, 0.22f), "#6B4A2A");
        }

        private static void Parasol(Transform room, float x, float z, string color)
        {
            Shape(room, "beach-parasol pole", PrimitiveType.Cylinder,
                new Vector3(x, 0.7f, z), new Vector3(0.07f, 0.7f, 0.07f), "#EDE6DA");
            Shape(room, "beach-parasol canopy", PrimitiveType.Cylinder,
                new Vector3(x, 1.5f, z), new Vector3(1.5f, 0.16f, 1.5f), color);
        }

        private static void Surfboard(Transform room, float x, float z, string color)
        {
            var board = Shape(room, "surfboard", PrimitiveType.Sphere,
                new Vector3(x, 0.75f, z), new Vector3(0.42f, 1.5f, 0.08f), color);
            board.transform.localRotation = Quaternion.Euler(0f, 0f, 10f);
        }

        private static void BeachBall(Transform room, float x, float z, string color)
        {
            Shape(room, "beach-ball", PrimitiveType.Sphere,
                new Vector3(x, 0.26f, z), new Vector3(0.52f, 0.52f, 0.52f), color);
        }

        private static void Sandcastle(Transform room, float x, float z, bool drawCastle, bool drawStarfish)
        {
            // The starfish silhouette stands in for the neighbouring starfish
            // slot (SlotVisual.Existing) until the converted model is wired;
            // like the castle it is skipped once its model swap is active.
            if (drawCastle)
            {
                Block(room, "sandcastle base", new Vector3(x, 0.18f, z), new Vector3(0.8f, 0.36f, 0.8f), "#DDBE82");
                Block(room, "sandcastle tower", new Vector3(x, 0.5f, z), new Vector3(0.4f, 0.3f, 0.4f), "#DDBE82");
            }
            if (drawStarfish)
                Shape(room, "starfish", PrimitiveType.Sphere, new Vector3(x + 0.62f, 0.06f, z + 0.3f),
                    new Vector3(0.3f, 0.08f, 0.3f), "#F08A3C");
        }

        private static void LifeRing(Transform room, float x, float z)
        {
            Shape(room, "life-ring", PrimitiveType.Cylinder,
                new Vector3(x, 0.8f, z), new Vector3(0.55f, 0.09f, 0.55f), "#F4F1EA");
            Shape(room, "life-ring stripe", PrimitiveType.Cylinder,
                new Vector3(x, 0.8f, z), new Vector3(0.57f, 0.05f, 0.2f), "#E4572E");
        }

        private static void Panel(Transform parent, string name, float x, float z, float width, float depth,
            string color, float top = 0.005f)
            => Block(parent, name, new Vector3(x, top - 0.014f, z), new Vector3(width, 0.028f, depth), color);

        private static void Block(Transform parent, string name, Vector3 position, Vector3 scale, string color)
            => Shape(parent, name, PrimitiveType.Cube, position, scale, color);

        private static GameObject Shape(Transform parent, string name, PrimitiveType type, Vector3 position, Vector3 scale, string color)
        {
            var shape = GameObject.CreatePrimitive(type);
            shape.name = name;
            Object.DestroyImmediate(shape.GetComponent<Collider>());
            shape.transform.SetParent(parent, false);
            shape.transform.localPosition = position;
            shape.transform.localScale = scale;
            if (_surface == null)
            {
                _surface = new Material(Shader.Find("Universal Render Pipeline/Lit")) { name = "Beach room surface" };
                _surface.SetFloat("_Smoothness", 0.18f);
            }
            var renderer = shape.GetComponent<Renderer>();
            if (type == PrimitiveType.Cube && Oc2SurfaceMats.TryApply(renderer, name, scale, color))
                return shape;
            renderer.sharedMaterial = _surface;
            var tint = new MaterialPropertyBlock();
            tint.SetColor(BaseColor, Oc2Palette.Hex(color));
            renderer.SetPropertyBlock(tint);
            return shape;
        }
    }
}
