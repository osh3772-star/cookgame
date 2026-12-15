using System;
using UnityEngine;

namespace Overcooked
{
    [Serializable]
    public sealed class WorldMapSpawnJson
    {
        public float x;
        public float y;
        public float z;
        public float yaw;
    }

    [Serializable]
    public sealed class WorldMapStageJson
    {
        public string id;
        public string label;
        public string world;
        public string kind;
        public string courseId;
        public float[] pos;
    }

    [Serializable]
    public sealed class WorldMapTerrainGridJson
    {
        public float blMinX;
        public float blMaxX;
        public float blMinY;
        public float blMaxY;
        public float step;
        public int nx;
        public int ny;
        public int[] kindCodes;
        public float[] heights;
    }

    [Serializable]
    public sealed class WorldMapConnectedJson
    {
        public string version;
        public float[] boundsXZ;
        public float groundY;
        public WorldMapSpawnJson spawn;
        public float enterRadius;
        public float exitRadius;
        public float topSpeed;
        public WorldMapStageJson[] stages;
        public WorldMapTerrainGridJson terrainGrid;
    }

    public readonly struct WorldMapTerrainSample
    {
        public readonly int kind;
        public readonly float heightY;
        public bool IsWaterLane => kind == 3;
        public bool IsDrivable => kind > 0;

        public WorldMapTerrainSample(int kind, float heightY)
        {
            this.kind = kind;
            this.heightY = heightY;
        }
    }

    /// <summary>
    /// Parses Resources/Data/worldmap_connected.json and provides bilinear terrain elevation
    /// and water-lane sampling in Unity coordinates (+X East, +Z North = -z_json).
    /// </summary>
    public sealed class WorldMapTerrainSampler
    {
        public WorldMapConnectedJson Data { get; }

        public float MinX { get; }
        public float MaxX { get; }
        public float MinZUnity { get; }
        public float MaxZUnity { get; }

        public WorldMapTerrainSampler(string jsonText)
        {
            Data = JsonUtility.FromJson<WorldMapConnectedJson>(jsonText);
            if (Data == null) throw new InvalidOperationException("Failed to parse worldmap_connected.json");

            if (Data.boundsXZ != null && Data.boundsXZ.Length == 4)
            {
                MinX = Data.boundsXZ[0];
                MaxX = Data.boundsXZ[1];
                // JSON boundsXZ[2..3] = [minZ_gl, maxZ_gl] -> Unity Z = -z_gl
                MinZUnity = -Data.boundsXZ[3];
                MaxZUnity = -Data.boundsXZ[2];
            }
            else
            {
                MinX = -65.5f;
                MaxX = 49.5f;
                MinZUnity = -46.5f;
                MaxZUnity = 74.5f;
            }
        }

        public static WorldMapTerrainSampler LoadFromResources()
        {
            var asset = Resources.Load<TextAsset>("Data/worldmap_connected");
            if (asset == null) throw new MissingReferenceException("Resources/Data/worldmap_connected.json missing");
            return new WorldMapTerrainSampler(asset.text);
        }

        public static Vector3 JsonPosToUnity(float[] pos)
        {
            if (pos == null || pos.Length < 3) return Vector3.zero;
            return new Vector3(pos[0], pos[1], -pos[2]);
        }

        public Vector3 GetSpawnUnityPos()
        {
            if (Data.spawn == null) return new Vector3(1.9f, 0.02f, -5.66f);
            return new Vector3(Data.spawn.x, Data.spawn.y, -Data.spawn.z);
        }

        public Vector2 ClampXZ(float x, float z)
        {
            return new Vector2(Mathf.Clamp(x, MinX, MaxX), Mathf.Clamp(z, MinZUnity, MaxZUnity));
        }

        public WorldMapTerrainSample Sample(float unityX, float unityZ)
        {
            var g = Data.terrainGrid;
            if (g == null || g.nx < 2 || g.ny < 2 || g.kindCodes == null || g.heights == null
                || g.kindCodes.Length < g.nx * g.ny || g.heights.Length < g.nx * g.ny || g.step <= 0f)
            {
                return new WorldMapTerrainSample(1, Data.groundY);
            }

            float fx = (unityX - g.blMinX) / g.step;
            float fy = (unityZ - g.blMinY) / g.step;
            int ix0 = Mathf.Clamp(Mathf.FloorToInt(fx), 0, g.nx - 2);
            int iy0 = Mathf.Clamp(Mathf.FloorToInt(fy), 0, g.ny - 2);
            float tx = Mathf.Clamp01(fx - ix0);
            float ty = Mathf.Clamp01(fy - iy0);

            int nIx = Mathf.Clamp(Mathf.RoundToInt(fx), 0, g.nx - 1);
            int nIy = Mathf.Clamp(Mathf.RoundToInt(fy), 0, g.ny - 1);
            int centerKind = g.kindCodes[nIy * g.nx + nIx];

            int[] corners =
            {
                g.nx * iy0 + ix0,
                g.nx * iy0 + ix0 + 1,
                g.nx * (iy0 + 1) + ix0,
                g.nx * (iy0 + 1) + ix0 + 1
            };
            float[] weights =
            {
                (1f - tx) * (1f - ty),
                tx * (1f - ty),
                (1f - tx) * ty,
                tx * ty
            };

            float wSum = 0f;
            float hSum = 0f;
            int fallbackKind = centerKind;
            for (int i = 0; i < 4; i++)
            {
                int idx = corners[i];
                int k = g.kindCodes[idx];
                if (k > 0)
                {
                    wSum += weights[i];
                    hSum += g.heights[idx] * weights[i];
                    if (fallbackKind == 0) fallbackKind = k;
                }
            }

            float heightY = wSum > 1e-4f ? hSum / wSum : g.heights[nIy * g.nx + nIx];
            int finalKind = centerKind > 0 ? centerKind : (wSum > 0.25f ? fallbackKind : 0);
            return new WorldMapTerrainSample(finalKind, heightY);
        }
    }
}
