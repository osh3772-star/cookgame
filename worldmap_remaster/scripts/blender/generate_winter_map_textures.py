"""Generate seamless stylized 512x512 Winter World Map PBR texture pairs
(T_WM_WinterSnow + T_WM_WinterIceCliff) into Resources/WorldMapRemaster/Textures/.

Calibrated for Overcooked/WrmStylizedTerrain & Overcooked/WrmStylizedDiorama:
  - T_WM_WinterSnow: Soft sculpted powder-snow drifts, gentle blue-tinted wind dimples,
    and micro crystalline sparkle normals (controlled brightness so zero white blowout!).
  - T_WM_WinterIceCliff: Carved alpine glacial ice & dark blue-slate coastal rock strata
    with crisp bevel crevices so island coastlines look handcrafted & sculptural.

Run via Blender 5.3 CLI:
  blender --background --factory-startup --python-exit-code 1 --python generate_winter_map_textures.py
"""
import argparse
import math
import os
import sys
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from generate_stylized_textures import (
    height_to_normal_opengl,
    hex_srgb,
    lerp_rgb,
    save_png,
    smoothstep,
    tileable_fbm,
    tileable_value_noise,
    tileable_voronoi,
)


def gen_winter_snow(res):
    """Painterly storybook snow blanket with gentle wind-carved sastrugi waves & soft sparkle."""
    y, x = np.mgrid[0:res, 0:res]
    u = x.astype(np.float32) / res
    v = y.astype(np.float32) / res

    warp = tileable_fbm(res, 4, 3, 701, 0.52) * 0.14
    ripples = 0.5 + 0.5 * np.sin(((u * 1.0 + v * 2.0) * 5.0 + warp * 8.0) * math.pi * 2.0)
    drifts = tileable_fbm(res, 6, 3, 709, 0.55)
    soft_dimples = tileable_fbm(res, 14, 3, 719, 0.50)
    sparkle = smoothstep(np.clip((tileable_value_noise(res, 48, 727) - 0.86) * 8.5, 0.0, 1.0))

    blend = np.clip(drifts * 0.52 + ripples * 0.28 + soft_dimples * 0.20, 0.0, 1.0)
    # Calibrated pastel winter snow palette (rich cool-blue crevices -> warm sunlit snow crests)
    col = lerp_rgb(hex_srgb("#9EC2E2"), hex_srgb("#DDECFB"), blend)
    col = lerp_rgb(col, hex_srgb("#F5FAFF"), sparkle * 0.42)

    height = np.clip(0.38 + drifts * 0.34 + ripples * 0.20 + soft_dimples * 0.08, 0.0, 1.0)
    nrm = height_to_normal_opengl(height, strength=1.85)
    return col, nrm


def gen_winter_ice_cliff(res):
    """Sculpted alpine glacial rock & faceted turquoise-blue ice strata for winter cliffs."""
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)[:, None]
    warp = tileable_fbm(res, 4, 3, 809, 0.52) * 0.12
    strata = smoothstep(0.5 + 0.5 * np.sin((y + warp) * math.pi * 8.0))
    d1, edge, cid = tileable_voronoi(res, 7, 811, jitter=0.68)
    crevice = smoothstep(np.clip(edge / 0.15, 0.0, 1.0))
    frost_veins = smoothstep(np.clip((0.12 - edge) / 0.12, 0.0, 1.0))
    grain = tileable_fbm(res, 16, 3, 821, 0.50)

    # Deep arctic slate-cobalt rock strata transitioning into luminous faceted glacier ice!
    base = lerp_rgb(hex_srgb("#3C628E"), hex_srgb("#78B2DC"), strata * 0.52 + cid * 0.32 + grain * 0.16)
    base = lerp_rgb(hex_srgb("#274468"), base, 0.36 + 0.64 * crevice)
    # Frosty pale-cyan fracture glints along glacier facets
    col = lerp_rgb(base, hex_srgb("#BCE8FC"), frost_veins * 0.30 * (0.4 + 0.6 * strata))

    height = np.clip(crevice * 0.58 + strata * 0.28 + cid * 0.10 + grain * 0.04, 0.0, 1.0)
    nrm = height_to_normal_opengl(height, strength=3.2)
    return col, nrm


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument(
        "--out",
        default=r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Resources\WorldMapRemaster\Textures",
    )
    ap.add_argument("--res", type=int, default=512)
    args = ap.parse_args(argv)
    os.makedirs(args.out, exist_ok=True)

    snow_bc, snow_n = gen_winter_snow(args.res)
    save_png(snow_bc, os.path.join(args.out, "T_WM_WinterSnow_BaseColor.png"), is_srgb=True)
    save_png(snow_n, os.path.join(args.out, "T_WM_WinterSnow_Normal.png"), is_srgb=False)

    ice_bc, ice_n = gen_winter_ice_cliff(args.res)
    save_png(ice_bc, os.path.join(args.out, "T_WM_WinterIceCliff_BaseColor.png"), is_srgb=True)
    save_png(ice_n, os.path.join(args.out, "T_WM_WinterIceCliff_Normal.png"), is_srgb=False)

    print(f"[WINTER_TEX] Generated T_WM_WinterSnow & T_WM_WinterIceCliff ({args.res}px) -> {args.out}")


if __name__ == "__main__":
    main()
