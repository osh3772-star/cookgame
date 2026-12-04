using System.Collections.Generic;
using UnityEngine;

namespace Overcooked.Minigame
{
    public enum MgGround { Sand, Grass, Snow, Tiles, Planks, Dirt, Cobble, Tatami, Rock, Water }

    /// <summary>
    /// Procedural, seamlessly tiling ground textures (albedo plus a matching
    /// normal map) so every arena floor has surface detail without shipping
    /// texture files. Built once per style and colour pair, then cached for the
    /// session. The normal map is plain RGB with alpha 1, which URP's
    /// UnpackNormalRGorAG reads correctly on every platform.
    /// </summary>
    public static class MgGroundTex
    {
        private const int N = 256;
        private static readonly Dictionary<long, (Texture2D albedo, Texture2D normal)> Cache = new Dictionary<long, (Texture2D, Texture2D)>();

        /// <summary>Frees every generated texture (scene exit, after the arena's materials are gone).</summary>
        public static void ReleaseCache()
        {
            foreach (var pair in Cache.Values)
            {
                if (pair.albedo != null) Object.Destroy(pair.albedo);
                if (pair.normal != null) Object.Destroy(pair.normal);
            }
            Cache.Clear();
        }

        public static (Texture2D albedo, Texture2D normal) Get(MgGround style, Color dark, Color light)
        {
            Color32 a = dark, b = light;
            long key = ((long)style << 48) ^ ((long)(a.r | a.g << 8 | a.b << 16) << 24) ^ (b.r | b.g << 8 | b.b << 16);
            if (Cache.TryGetValue(key, out var hit) && hit.albedo != null) return hit;

            var col = new Color[N * N];
            var h = new float[N * N];
            for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++)
            {
                float u = (x + 0.5f) / N, v = (y + 0.5f) / N;
                Sample(style, x, y, u, v, dark, light, out col[y * N + x], out h[y * N + x]);
            }

            var albedo = new Texture2D(N, N, TextureFormat.RGBA32, true, false) { name = $"MgGround_{style}", wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear, anisoLevel = 4 };
            albedo.SetPixels(col);
            albedo.Apply(true, true);

            float strength = style switch
            {
                MgGround.Snow => 2.5f, MgGround.Sand => 3.5f, MgGround.Grass => 3f, MgGround.Tatami => 3f,
                MgGround.Planks => 5f, MgGround.Tiles => 7f, MgGround.Cobble => 7f, MgGround.Rock => 6f, MgGround.Water => 2.2f, _ => 5f,
            };
            var nrm = new Color[N * N];
            for (int y = 0; y < N; y++)
            for (int x = 0; x < N; x++)
            {
                float dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N];
                float dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
                var n = new Vector3(-dx * strength, -dy * strength, 1f).normalized;
                // RGB with alpha 1: UnpackNormalRGorAG multiplies alpha by red, so X survives either path.
                nrm[y * N + x] = new Color(n.x * 0.5f + 0.5f, n.y * 0.5f + 0.5f, n.z * 0.5f + 0.5f, 1f);
            }
            var normal = new Texture2D(N, N, TextureFormat.RGBA32, true, true) { name = $"MgGroundN_{style}", wrapMode = TextureWrapMode.Repeat, filterMode = FilterMode.Trilinear, anisoLevel = 4 };
            normal.SetPixels(nrm);
            normal.Apply(true, true);

            Cache[key] = (albedo, normal);
            return (albedo, normal);
        }

        private static void Sample(MgGround style, int px, int py, float u, float v, Color dark, Color light, out Color c, out float height)
        {
            float grain = Hash(px, py, 7);
            switch (style)
            {
                case MgGround.Sand:
                {
                    float n = Fbm(u, v, 4, 4, 11);
                    float warp = Fbm(u, v, 3, 2, 12);
                    float rip = Mathf.Sin((v * 12f + u * 2f + warp * 2.4f) * Mathf.PI * 2f) * 0.5f + 0.5f;
                    c = Color.Lerp(dark, light, Mathf.Clamp01(n * 0.75f + rip * 0.2f)) * (0.95f + grain * 0.1f);
                    if (grain > 0.985f) c *= 0.82f;
                    height = rip * 0.45f + n * 0.4f + grain * 0.15f;
                    break;
                }
                case MgGround.Grass:
                {
                    float n = Fbm(u, v, 4, 4, 21);
                    float patch = Fbm(u, v, 2, 2, 22);
                    c = Color.Lerp(dark, light, Mathf.Clamp01(n * 0.6f + patch * 0.4f));
                    if (grain > 0.82f) c *= 1.12f;
                    else if (grain < 0.14f) c *= 0.84f;
                    float bloom = Hash(px / 3, py / 3, 23);
                    if (bloom > 0.9965f) c = Hash(px / 3, py / 3, 24) > 0.5f ? new Color(1f, 0.97f, 0.86f) : new Color(1f, 0.85f, 0.3f);
                    height = n * 0.4f + grain * 0.45f + patch * 0.15f;
                    break;
                }
                case MgGround.Snow:
                {
                    float n = Fbm(u, v, 3, 4, 31);
                    float drift = Fbm(u, v, 2, 2, 32);
                    c = Color.Lerp(dark, light, Mathf.Clamp01(n * 0.55f + drift * 0.45f + 0.15f));
                    if (grain > 0.996f) c = Color.white * 1.05f;
                    height = n * 0.55f + drift * 0.45f;
                    break;
                }
                case MgGround.Tiles:
                {
                    const int tiles = 4;
                    float tu = u * tiles, tv = v * tiles;
                    int ix = Mathf.FloorToInt(tu), iy = Mathf.FloorToInt(tv);
                    float fx = tu - ix, fy = tv - iy;
                    float edge = Mathf.Min(Mathf.Min(fx, 1f - fx), Mathf.Min(fy, 1f - fy));
                    float shade = Hash(ix, iy, 41);
                    float stain = Fbm(u, v, 4, 3, 42);
                    if (edge < 0.035f)
                    {
                        c = dark * 0.55f;
                        height = 0f;
                    }
                    else
                    {
                        c = Color.Lerp(dark, light, Mathf.Clamp01(0.35f + shade * 0.4f + (stain - 0.5f) * 0.5f)) * (0.97f + grain * 0.06f);
                        height = Mathf.Clamp01((edge - 0.035f) / 0.06f) * 0.8f + stain * 0.2f;
                    }
                    break;
                }
                case MgGround.Planks:
                {
                    const int planks = 5;
                    float pv = v * planks;
                    int row = Mathf.FloorToInt(pv);
                    float fy = pv - row;
                    float seamU = Hash(row, 3, 51);
                    float du = Mathf.Abs(Mathf.Repeat(u - seamU + 0.5f, 1f) - 0.5f);
                    float grainLine = Fbm2(u, v, 2, 64, 3, 52 + row);
                    float shade = Hash(row, 0, 53);
                    c = Color.Lerp(dark, light, Mathf.Clamp01(0.25f + shade * 0.45f + (grainLine - 0.5f) * 0.9f));
                    bool seam = fy < 0.045f || du < 0.005f;
                    if (seam) c *= 0.5f;
                    height = seam ? 0f : 0.75f + grainLine * 0.25f;
                    break;
                }
                case MgGround.Dirt:
                {
                    float n = Fbm(u, v, 4, 5, 61);
                    Voronoi(u, v, 10, 62, out float f1, out _, out float id);
                    c = Color.Lerp(dark, light, Mathf.Clamp01(n));
                    float pebble = Mathf.Clamp01(1f - f1 / 0.17f);
                    if (pebble > 0f && id > 0.45f)
                    {
                        c = Color.Lerp(c, Color.Lerp(dark, light, 0.3f + id * 0.7f) * (0.9f + id * 0.25f), Mathf.Clamp01(pebble * 3f));
                        height = n * 0.4f + pebble * 0.8f;
                    }
                    else height = n * 0.5f;
                    c *= 0.95f + grain * 0.1f;
                    break;
                }
                case MgGround.Cobble:
                {
                    Voronoi(u, v, 8, 71, out float f1, out float f2, out float id);
                    float gap = f2 - f1;
                    float n = Fbm(u, v, 4, 3, 72);
                    if (gap < 0.05f)
                    {
                        c = dark * 0.5f;
                        height = 0f;
                    }
                    else
                    {
                        c = Color.Lerp(dark, light, Mathf.Clamp01(0.2f + id * 0.55f + (n - 0.5f) * 0.4f)) * (0.96f + grain * 0.08f);
                        height = Mathf.SmoothStep(0f, 1f, Mathf.Clamp01((gap - 0.05f) / 0.18f)) * 0.85f + n * 0.15f;
                    }
                    break;
                }
                case MgGround.Tatami:
                {
                    float n = Fbm(u, v, 4, 2, 81);
                    float weave = Mathf.Sin(v * 96f * Mathf.PI) * 0.5f + 0.5f;
                    bool border = u < 0.045f || u > 0.955f;
                    if (border)
                    {
                        c = Color.Lerp(dark, new Color(0.18f, 0.26f, 0.22f), 0.75f);
                        height = 0.5f + (Mathf.Sin(v * 200f * Mathf.PI) * 0.5f + 0.5f) * 0.2f;
                    }
                    else
                    {
                        c = Color.Lerp(dark, light, Mathf.Clamp01(0.3f + weave * 0.35f + (n - 0.5f) * 0.5f));
                        height = 0.3f + weave * 0.6f + n * 0.1f;
                    }
                    break;
                }
                case MgGround.Water:
                {
                    // Rolling swell plus a fine chop; caustic-like light lines from cell edges.
                    float swell = Mathf.Sin((u * 3f + v * 2f) * Mathf.PI * 2f + Fbm(u, v, 2, 2, 101) * 3f) * 0.5f + 0.5f;
                    float chop = Fbm(u, v, 6, 3, 102);
                    Voronoi(u, v, 7, 103, out float f1, out float f2, out _);
                    // Thin, faint caustic lines that break up along the swell (not pool tiles).
                    float caustic = Mathf.Clamp01(1f - (f2 - f1) / 0.05f);
                    caustic *= caustic * Mathf.Clamp01(chop * 1.6f - 0.3f);
                    c = Color.Lerp(dark, light, Mathf.Clamp01(swell * 0.4f + chop * 0.45f + caustic * 0.22f));
                    height = swell * 0.5f + chop * 0.5f;
                    break;
                }
                default: // Rock: dark basalt with cracks and a few craters
                {
                    float n = Fbm(u, v, 4, 5, 91);
                    Voronoi(u, v, 6, 92, out float f1, out float f2, out float id);
                    float crack = f2 - f1;
                    c = Color.Lerp(dark, light, Mathf.Clamp01(n * 0.8f + id * 0.25f)) * (0.95f + grain * 0.1f);
                    height = n * 0.6f + id * 0.2f;
                    if (crack < 0.03f) { c *= 0.45f; height = 0f; }
                    break;
                }
            }
            c.a = 1f;
        }

        // ------------------------------------------------------------------
        // Periodic noise (wraps at u, v = 1 so the texture tiles seamlessly)
        // ------------------------------------------------------------------

        private static float Hash(int x, int y, int seed)
        {
            unchecked
            {
                uint h = (uint)(x * 374761393 + y * 668265263) ^ (uint)(seed * 1274126177);
                h = (h ^ (h >> 13)) * 1274126177u;
                h ^= h >> 16;
                return (h & 0xFFFFFF) / 16777215f;
            }
        }

        private static int Wrap(int i, int p) => ((i % p) + p) % p;

        private static float VNoise(float u, float v, int px, int py, int seed)
        {
            float x = u * px, y = v * py;
            int ix = Mathf.FloorToInt(x), iy = Mathf.FloorToInt(y);
            float fx = x - ix, fy = y - iy;
            fx = fx * fx * (3f - 2f * fx);
            fy = fy * fy * (3f - 2f * fy);
            int x0 = Wrap(ix, px), x1 = Wrap(ix + 1, px), y0 = Wrap(iy, py), y1 = Wrap(iy + 1, py);
            float a = Mathf.Lerp(Hash(x0, y0, seed), Hash(x1, y0, seed), fx);
            float b = Mathf.Lerp(Hash(x0, y1, seed), Hash(x1, y1, seed), fx);
            return Mathf.Lerp(a, b, fy);
        }

        private static float Fbm(float u, float v, int period, int octaves, int seed) => Fbm2(u, v, period, period, octaves, seed);

        private static float Fbm2(float u, float v, int px, int py, int octaves, int seed)
        {
            float sum = 0f, amp = 0.5f, norm = 0f;
            for (int o = 0; o < octaves; o++)
            {
                sum += VNoise(u, v, px, py, seed + o * 17) * amp;
                norm += amp;
                amp *= 0.5f;
                px *= 2;
                py *= 2;
            }
            return sum / norm;
        }

        /// <summary>Periodic Worley noise: distance to the nearest and second-nearest cell point (in cell units) and the nearest cell's id.</summary>
        private static void Voronoi(float u, float v, int period, int seed, out float f1, out float f2, out float id)
        {
            float x = u * period, y = v * period;
            int ix = Mathf.FloorToInt(x), iy = Mathf.FloorToInt(y);
            f1 = f2 = 9f;
            id = 0f;
            for (int oy = -1; oy <= 1; oy++)
            for (int ox = -1; ox <= 1; ox++)
            {
                int cx = ix + ox, cy = iy + oy;
                int wx = Wrap(cx, period), wy = Wrap(cy, period);
                float pxp = cx + 0.15f + 0.7f * Hash(wx, wy, seed);
                float pyp = cy + 0.15f + 0.7f * Hash(wx, wy, seed + 1);
                float d = Mathf.Sqrt((pxp - x) * (pxp - x) + (pyp - y) * (pyp - y));
                if (d < f1) { f2 = f1; f1 = d; id = Hash(wx, wy, seed + 2); }
                else if (d < f2) f2 = d;
            }
        }
    }
}
