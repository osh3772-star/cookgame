using System.Collections.Generic;
using UnityEngine;

namespace Overcooked
{
    /// <summary>
    /// Restores vibrant Overcooked! 2 diorama colors onto FBX material slots whose original
    /// Blender procedural shaders exported as pure white (1,1,1) without a base texture map.
    /// Runs deterministically in runtime scenes and builds without mutating source FBX assets.
    /// </summary>
    public static class Oc2MaterialStyler
    {
        public static void StyleWorldMapMaterials(GameObject worldRoot)
        {
            if (worldRoot == null) return;
            var touched = new HashSet<Material>();

            foreach (var r in worldRoot.GetComponentsInChildren<Renderer>(true))
            {
                var mats = r.sharedMaterials;
                for (int i = 0; i < mats.Length; i++)
                {
                    var m = mats[i];
                    if (m == null || !touched.Add(m)) continue;
                    if (!m.HasProperty("_BaseColor")) continue;

                    var c = m.GetColor("_BaseColor");
                    var tex = m.HasProperty("_BaseMap") ? m.GetTexture("_BaseMap") : null;
                    if (tex != null) continue;

                    string n = m.name.ToLowerInvariant();
                    bool isNearlyWhite = c.r > 0.92f && c.g > 0.92f && c.b > 0.92f;
                    if (!isNearlyWhite && !n.Contains("grass") && !n.Contains("plateau") && !n.Contains("marsh"))
                        continue;

                    if (n.Contains("dash") || n.Contains("stripe"))
                    {
                        SetLit(m, Oc2Palette.Hex("#EFE4C6"), 0f, 0.22f);
                    }
                    else if (n.Contains("road") || n.Contains("tarmac") || n.Contains("asphalt") || n.Contains("perimeter"))
                    {
                        SetLit(m, Oc2Palette.Hex("#475161"), 0.05f, 0.30f);
                    }
                    else if (n.Contains("brass") || n.Contains("gold") || n.Contains("flag") && n.Contains("brass"))
                    {
                        SetLit(m, Oc2Palette.RoyalGoldTrim, 0.72f, 0.68f);
                    }
                    else if (n.Contains("violet") || n.Contains("arrow"))
                    {
                        SetLit(m, Oc2Palette.AccentGold, 0.1f, 0.45f);
                    }
                    else if (n.Contains("steel") || n.Contains("frame") || n.Contains("iron"))
                    {
                        SetLit(m, Oc2Palette.BrushedSteel, 0.55f, 0.55f);
                    }
                    else if (n.Contains("metal roof") || n.Contains("blue-green"))
                    {
                        SetLit(m, Oc2Palette.Hex("#2F7D8F"), 0.35f, 0.55f);
                    }
                    else if (n.Contains("battlement") || n.Contains("sandstone") || n.Contains("recess") || n.Contains("wall"))
                    {
                        SetLit(m, n.Contains("recess") ? Oc2Palette.Hex("#5B6778") : Oc2Palette.Hex("#CDD6E0"), 0f, 0.28f);
                    }
                    else if (n.Contains("shoreline") || n.Contains("ochre") || n.Contains("cliff") || n.Contains("dirt") || n.Contains("sand"))
                    {
                        SetLit(m, Oc2Palette.Hex("#C28E5C"), 0f, 0.22f);
                    }
                    else if (n.Contains("water") || n.Contains("ocean") || n.Contains("lake") || n.Contains("sea") || n.Contains("pond"))
                    {
                        SetLit(m, Oc2Palette.StylizedWaterShallow, 0.08f, 0.80f);
                    }
                    else if (n.Contains("ice") || n.Contains("snow") || n.Contains("glacier"))
                    {
                        SetLit(m, Oc2Palette.Hex("#CBEBFB"), 0.1f, 0.65f);
                    }
                    else if (n.Contains("lava") || n.Contains("magma"))
                    {
                        SetLit(m, Oc2Palette.AccentOrange, 0.05f, 0.45f);
                    }
                    else if (n.Contains("marsh"))
                    {
                        SetLit(m, Oc2Palette.Hex("#5E9E47"), 0f, 0.24f);
                    }
                    else if (n.Contains("spring") || n.Contains("plateau") || n.Contains("grass") || n.Contains("sod") || n.Contains("living") || n.Contains("brush"))
                    {
                        SetLit(m, n.Contains("plateau") ? Oc2Palette.Hex("#6FB854") : Oc2Palette.Hex("#5CA848"), 0f, 0.24f);
                    }
                    else if (n.Contains("vermilion") || n.Contains("buoy") || n.Contains("flotation"))
                    {
                        SetLit(m, Oc2Palette.Hex("#EA4E35"), 0.08f, 0.50f);
                    }
                    else
                    {
                        SetLit(m, Oc2Palette.Hex("#88A972"), 0f, 0.25f);
                    }
                }
            }
        }

        public static void StyleBalloonMaterials(GameObject balloonRoot, Oc2AssetCatalog catalog)
        {
            if (balloonRoot == null) return;
            foreach (var r in balloonRoot.GetComponentsInChildren<Renderer>(true))
            {
                string n = r.name.ToLowerInvariant();
                if (n.Contains("hardware") && catalog != null && catalog.brassGoldMat != null)
                {
                    r.sharedMaterial = catalog.brassGoldMat;
                }
                else if (n.Contains("paint") && catalog != null && catalog.counterTimberMat != null)
                {
                    r.sharedMaterial = catalog.counterTimberMat;
                }
            }
        }

        private static void SetLit(Material m, Color col, float metallic, float smoothness)
        {
            m.SetColor("_BaseColor", col);
            if (m.HasProperty("_Metallic")) m.SetFloat("_Metallic", metallic);
            if (m.HasProperty("_Smoothness")) m.SetFloat("_Smoothness", smoothness);
        }
    }
}
