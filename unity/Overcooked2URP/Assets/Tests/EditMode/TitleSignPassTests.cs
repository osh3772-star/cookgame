using NUnit.Framework;
using UnityEngine;

namespace Overcooked.Tests
{
    /// <summary>
    /// Title sign replacement (2026-11-27): the title screen used to paste a
    /// reference title-screen image ("title_logo": planks, logo lettering and
    /// decorations baked into one flat picture) onto the UI canvas. That
    /// image is retired; the logo is now a physical wooden sign standing in
    /// the world map (TitleSignBuilder) with our own extruded lettering.
    /// </summary>
    public sealed class TitleSignPassTests
    {
        [Test]
        public void PastedReferenceTitleImageIsRetired()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            Assert.That(catalog, Is.Not.Null, "default asset catalog loads");
            Assert.That(catalog.GetSprite("title_logo"), Is.Null,
                "the pasted reference title image must not come back");
            Assert.That(Resources.Load<Texture2D>("Textures/title_sign_wood"), Is.Not.Null,
                "our own sign wood texture loads");
            Assert.That(Resources.Load<GameObject>("Prefabs/TitleLogoLetters"), Is.Not.Null,
                "our own extruded logo letters load");
        }

        [Test]
        public void TitleSignBuildsRealGeometry()
        {
            var catalog = Oc2AssetCatalog.LoadDefault();
            var sampler = WorldMapTerrainSampler.LoadFromResources();
            var sign = TitleSignBuilder.Build(catalog, sampler, null);
            try
            {
                Assert.That(sign, Is.Not.Null, "sign builds");

                int planks = 0;
                foreach (var t in sign.GetComponentsInChildren<Transform>())
                {
                    if (t.name.StartsWith("Plank_")) planks++;
                }
                Assert.That(planks, Is.EqualTo(5), "five individual planks with real gaps");

                var plaque = sign.transform.Find("LogoPlaque");
                Assert.That(plaque, Is.Not.Null, "raised plaque exists");
                Assert.That(plaque.localPosition.x, Is.EqualTo(0f).Within(0.01f), "plaque centred on the board");
                Assert.That(plaque.localPosition.y, Is.EqualTo(2.43f).Within(0.01f), "plaque at designed height");
                Assert.That(plaque.localPosition.z, Is.EqualTo(0.15f).Within(0.01f), "plaque proud of the planks");
                var letters = sign.transform.Find("TitleLogoLetters");
                var fallback = sign.transform.Find("TitleLogoFallback");
                Assert.That(letters != null || fallback != null, Is.True,
                    "logo lettering is mounted on the plaque");
                if (letters != null)
                {
                    Bounds lb = default;
                    bool hasLetter = false;
                    foreach (var r in letters.GetComponentsInChildren<Renderer>())
                    {
                        if (!hasLetter) { lb = r.bounds; hasLetter = true; }
                        else lb.Encapsulate(r.bounds);
                    }
                    Assert.That(hasLetter, Is.True, "lettering has renderers");
                    Assert.That(lb.size.x, Is.InRange(3.3f, 3.9f),
                        "lettering renders at designed width (FBX unit scale normalised)");
                    Assert.That(lb.size.y, Is.InRange(0.6f, 1.2f),
                        "lettering renders at designed height");
                }

                Bounds pb = default;
                bool hasPlank = false;
                Bounds all = default;
                bool hasAll = false;
                foreach (var r in sign.GetComponentsInChildren<Renderer>())
                {
                    if (!hasAll) { all = r.bounds; hasAll = true; }
                    else all.Encapsulate(r.bounds);
                    if (r.name.StartsWith("Plank_"))
                    {
                        if (!hasPlank) { pb = r.bounds; hasPlank = true; }
                        else pb.Encapsulate(r.bounds);
                    }
                }
                Assert.That(hasPlank, Is.True, "sign has plank renderers");
                Assert.That(pb.size.x, Is.InRange(5.2f, 5.8f),
                    "board width roughly matches the retired overlay footprint");
                Assert.That(all.size.z, Is.GreaterThan(0.3f),
                    "sign has real depth, not a flat plane");
            }
            finally
            {
                if (sign != null) Object.DestroyImmediate(sign);
            }
        }
    }
}
