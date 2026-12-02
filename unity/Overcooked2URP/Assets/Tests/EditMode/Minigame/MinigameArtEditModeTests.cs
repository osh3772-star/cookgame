using System.Collections.Generic;
using NUnit.Framework;
using Overcooked.Minigame;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// The minigame props built in Blender (tools/blender/minigame, Higgsfield
    /// text-to-3D for the textured ones) must import at game scale with the
    /// material naming the runtime parses.
    /// </summary>
    public sealed class MinigameArtEditModeTests
    {
        // Expected rough size (largest extent, metres) for a few anchors; catches unit/axis mistakes.
        private static readonly Dictionary<string, (float min, float max)> Extent = new Dictionary<string, (float, float)>
        {
            { "MgSnowball", (0.9f, 1.1f) },
            { "MgCastleTable", (9.5f, 11f) },
            { "MgSushiPlate", (0.6f, 0.9f) },
            { "MgRuneTile", (1.6f, 1.85f) },
            { "MgVolleyball", (0.38f, 0.46f) },
            { "MgVolleyNet", (5.5f, 6.3f) },
            { "MgGoldenFish", (0.5f, 0.75f) },
            { "MgSeagull", (0.8f, 1.1f) },
            { "MgMineCart", (1.2f, 1.5f) },
            { "MgCauldron", (1.5f, 2.0f) },
            { "MgProduceCrate", (0.45f, 0.65f) },
            { "MgKnife", (1.1f, 1.45f) },
        };

        private static Bounds MeshBounds(GameObject root)
        {
            bool has = false;
            var b = new Bounds();
            foreach (var mf in root.GetComponentsInChildren<MeshFilter>(true))
            {
                if (mf.sharedMesh == null) continue;
                var mb = mf.sharedMesh.bounds;
                var m = mf.transform.localToWorldMatrix;
                foreach (var c in new[] { mb.min, mb.max, new Vector3(mb.min.x, mb.max.y, mb.min.z), new Vector3(mb.max.x, mb.min.y, mb.max.z) })
                {
                    var w = m.MultiplyPoint3x4(c);
                    if (!has) { b = new Bounds(w, Vector3.zero); has = true; }
                    else b.Encapsulate(w);
                }
            }
            return b;
        }

        [Test]
        public void EveryArtAssetLoadsWithMeshesAndMaterials()
        {
            var missing = new List<string>();
            foreach (var name in MgArt.AllAssets)
            {
                var model = Resources.Load<GameObject>(MgArt.Folder + name);
                if (model == null) { missing.Add(name); continue; }
                var renderers = model.GetComponentsInChildren<Renderer>(true);
                Assert.That(renderers.Length, Is.GreaterThan(0), name + " has no renderer");
                foreach (var r in renderers)
                    foreach (var m in r.sharedMaterials)
                        Assert.That(m, Is.Not.Null, name + " has an empty material slot");
            }
            Assert.That(missing, Is.Empty, "missing MinigameArt assets: " + string.Join(", ", missing));
        }

        [Test]
        public void ArtImportsAtGameScaleWithoutAxisSwap()
        {
            foreach (var kv in Extent)
            {
                var model = Resources.Load<GameObject>(MgArt.Folder + kv.Key);
                Assert.That(model, Is.Not.Null, kv.Key);
                var inst = Object.Instantiate(model);
                try
                {
                    var b = MeshBounds(inst);
                    float largest = Mathf.Max(b.size.x, Mathf.Max(b.size.y, b.size.z));
                    Assert.That(largest, Is.InRange(kv.Value.min, kv.Value.max), $"{kv.Key} largest extent {largest:F2} m ({b.size})");
                }
                finally { Object.DestroyImmediate(inst); }
            }
            // Up axis: the pine tree is tall, the table top is flat.
            var pine = Object.Instantiate(Resources.Load<GameObject>(MgArt.Folder + "MgPineTree"));
            var table = Object.Instantiate(Resources.Load<GameObject>(MgArt.Folder + "MgCastleTable"));
            try
            {
                Assert.That(MeshBounds(pine).size.y, Is.GreaterThan(2f), "pine should stand along +Y");
                var tb = MeshBounds(table);
                Assert.That(tb.size.y, Is.LessThan(1f), "table top should lie flat");
                Assert.That(tb.max.y, Is.InRange(-0.05f, 0.1f), "table surface sits at y = 0");
            }
            finally
            {
                Object.DestroyImmediate(pine);
                Object.DestroyImmediate(table);
            }
        }

        [Test]
        public void FlatColourMaterialsKeepTheirRoleAndHex()
        {
            int parsed = 0;
            foreach (var name in MgArt.AllAssets)
            {
                var model = Resources.Load<GameObject>(MgArt.Folder + name);
                if (model == null) continue;
                foreach (var r in model.GetComponentsInChildren<Renderer>(true))
                    foreach (var m in r.sharedMaterials)
                        if (m != null && MgArt.TryParse(m.name, out _, out _)) parsed++;
            }
            Assert.That(parsed, Is.GreaterThan(80), "FBX material names lost the MG_<Role>_<RRGGBB> convention");

            Assert.That(MgArt.TryParse("MG_Slot_4A90D9", out var role, out var c), Is.True);
            Assert.That(role, Is.EqualTo("Slot"));
            Assert.That(ColorUtility.ToHtmlStringRGB(c), Is.EqualTo("4A90D9"));
            Assert.That(MgArt.TryParse("MG_Glow_FFB347 (Instance)", out role, out c), Is.True);
            Assert.That(role, Is.EqualTo("Glow"));
            Assert.That(MgArt.TryParse("tripo_material", out _, out _), Is.False);
        }

        [Test]
        public void SpawnRetintsSlotAndTintRoles()
        {
            var parent = new GameObject("ArtTest");
            try
            {
                var raft = MgArt.Spawn("MgRaft", parent.transform, Vector3.zero, 1f, 0f, Color.red);
                Assert.That(raft, Is.Not.Null);
                bool slotRed = false;
                foreach (var r in raft.GetComponentsInChildren<Renderer>())
                    foreach (var m in r.sharedMaterials)
                        if (m != null && m.HasProperty("_BaseColor") && m.GetColor("_BaseColor") == Color.red) slotRed = true;
                Assert.That(slotRed, Is.True, "slot-coloured flag should take the player colour");

                var tile = MgArt.Spawn("MgRuneTile", parent.transform, Vector3.zero, 1f, 0f, null, Color.blue, 1f);
                MgArt.Retint(tile, Color.green, 1f);
                bool green = false;
                foreach (var r in tile.GetComponentsInChildren<Renderer>())
                    foreach (var m in r.sharedMaterials)
                        if (m != null && m.HasProperty("_BaseColor") && m.GetColor("_BaseColor") == Color.green) green = true;
                Assert.That(green, Is.True, "rune inlay should follow the tile colour");

                var cart = MgArt.Spawn("MgMineCart", parent.transform, Vector3.zero);
                foreach (var r in cart.GetComponentsInChildren<Renderer>())
                    foreach (var m in r.sharedMaterials)
                        Assert.That(m.shader.name, Does.Contain("Universal Render Pipeline"), "textured Higgsfield mesh must render in URP");
            }
            finally
            {
                Object.DestroyImmediate(parent);
            }
        }
    }
}
