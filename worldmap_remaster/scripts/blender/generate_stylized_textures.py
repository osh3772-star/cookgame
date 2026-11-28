"""Generate high-craft seamless 1024x1024 stylized miniature PBR texture sets
(Albedo sRGB, OpenGL Normal, URP MetallicSmoothness, AO, glTF ORM) using deterministic
seeded procedural painting (numpy + Blender image I/O).

v3 Art Upgrade:
  - T_WM_Grass: Painterly Tiny-Glade grass blade strokes & lush tonal depth (NO flat matte green!)
  - T_WM_CobbleRoad: Tight, charming warm European cobblestones (18x18 grid, NOT giant hex blocks!)
  - T_WM_StarStone: Refined deep twilight celestial masonry with delicate star flecks & fine gold seams
    (replaces garish oversized repeating bullseye circles!)
  - T_WM_RoofTiles: Hand-painted scalloped storybook clay tiles with crisp bevel shadow & warmth
  - T_WM_Foliage: Rich clustered stylized leaf-sprig brushwork with strong readable depth
  - T_WM_CliffRock: Bold stylized layered strata ledges & carved rock block crevices

Run with Blender CLI:
  blender --background --factory-startup --python-exit-code 1 --python generate_stylized_textures.py -- --out <dir> --res 1024
"""
import argparse
import json
import math
import os
import sys
import bpy
import numpy as np


def smoothstep(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def tileable_value_noise(res, cells, seed):
    rng = np.random.default_rng(seed)
    grid = rng.random((cells, cells), dtype=np.float32)
    y = np.linspace(0.0, cells, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cells, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    x0 = np.floor(xx).astype(np.int32) % cells
    y0 = np.floor(yy).astype(np.int32) % cells
    x1 = (x0 + 1) % cells
    y1 = (y0 + 1) % cells
    fx = smoothstep(xx - np.floor(xx))
    fy = smoothstep(yy - np.floor(yy))
    c00 = grid[y0, x0]
    c10 = grid[y0, x1]
    c01 = grid[y1, x0]
    c11 = grid[y1, x1]
    nx0 = c00 * (1.0 - fx) + c10 * fx
    nx1 = c01 * (1.0 - fx) + c11 * fx
    return nx0 * (1.0 - fy) + nx1 * fy


def tileable_fbm(res, base_cells, octaves, seed, persistence=0.52):
    acc = np.zeros((res, res), dtype=np.float32)
    amp = 1.0
    norm = 0.0
    cells = base_cells
    for i in range(octaves):
        acc += tileable_value_noise(res, cells, seed + i * 97) * amp
        norm += amp
        amp *= persistence
        cells *= 2
    return acc / max(norm, 1e-6)


def tileable_voronoi(res, cells, seed, jitter=0.72):
    """Returns (f1_dist, edge_dist, cell_id_hash) tileable Voronoi for stylized stones/leaves."""
    rng = np.random.default_rng(seed)
    pts_x = (np.arange(cells)[None, :] + 0.5 + (rng.random((cells, cells)) - 0.5) * jitter) % cells
    pts_y = (np.arange(cells)[:, None] + 0.5 + (rng.random((cells, cells)) - 0.5) * jitter) % cells
    cell_val = rng.random((cells, cells), dtype=np.float32)

    y = np.linspace(0.0, cells, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cells, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    ix = np.floor(xx).astype(np.int32) % cells
    iy = np.floor(yy).astype(np.int32) % cells

    d1 = np.full((res, res), 1e9, dtype=np.float32)
    d2 = np.full((res, res), 1e9, dtype=np.float32)
    cid = np.zeros((res, res), dtype=np.float32)

    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            nx = (ix + dx) % cells
            ny = (iy + dy) % cells
            px = pts_x[ny, nx]
            py = pts_y[ny, nx]
            ddx = px - xx
            ddx -= np.round(ddx / cells) * cells
            ddy = py - yy
            ddy -= np.round(ddy / cells) * cells
            dist = np.sqrt(ddx * ddx + ddy * ddy)
            mask1 = dist < d1
            d2 = np.where(mask1, d1, np.minimum(d2, dist))
            d1 = np.where(mask1, dist, d1)
            cid = np.where(mask1, cell_val[ny, nx], cid)

    edge = np.clip(d2 - d1, 0.0, 1.0)
    return d1, edge, cid


def height_to_normal_opengl(height, strength=2.6):
    """Sobel-style wrap-around OpenGL tangent-space normal map (+X right, +Y up, +Z out)."""
    h = height.astype(np.float32)
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(h)
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    nx *= inv_len
    ny *= inv_len
    nz *= inv_len
    rgb = np.stack([nx * 0.5 + 0.5, ny * 0.5 + 0.5, nz * 0.5 + 0.5], axis=-1)
    return np.clip(rgb, 0.0, 1.0)


def save_png(arr_rgb_or_rgba, filepath, is_srgb=True):
    h, w, c = arr_rgb_or_rgba.shape
    if c == 3:
        rgba = np.concatenate([arr_rgb_or_rgba, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    else:
        rgba = arr_rgb_or_rgba.astype(np.float32)
    rgba = np.ascontiguousarray(np.clip(rgba, 0.0, 1.0), dtype=np.float32)

    img = bpy.data.images.new(os.path.basename(filepath), width=w, height=h, alpha=(c == 4))
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(rgba.ravel())
    img.filepath_raw = filepath
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def lerp_rgb(c0, c1, t):
    t3 = np.clip(t, 0.0, 1.0)[..., None]
    return np.array(c0, dtype=np.float32) * (1.0 - t3) + np.array(c1, dtype=np.float32) * t3


def hex_srgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def gen_grass(res):
    """Painterly Tiny-Glade / Overcooked 2 meadow grass with directional brush tufts & clover depth."""
    n_broad = tileable_fbm(res, 4, 3, 101, 0.55)
    n_mid = tileable_fbm(res, 10, 3, 107, 0.52)

    # Anisotropic painted grass blade tufts (crisp directional strokes!)
    rng = np.random.default_rng(113)
    tuft_map = np.zeros((res, res), dtype=np.float32)
    shadow_map = np.zeros((res, res), dtype=np.float32)
    y_idx, x_idx = np.mgrid[0:res, 0:res]
    # Fast vectorized directional blade waves + Voronoi clover clumps
    d1, edge, cid = tileable_voronoi(res, 16, 121, jitter=0.82)
    clump = smoothstep(np.clip(1.0 - d1 * 1.15, 0.0, 1.0))

    # Stretched blade strokes along tilted axis
    u_rot = (x_idx * 0.92 + y_idx * 0.39) / res
    v_rot = (-x_idx * 0.39 + y_idx * 0.92) / res
    warp = tileable_fbm(res, 8, 2, 131, 0.5) * 0.08
    blades_a = 0.5 + 0.5 * np.sin((u_rot * 44.0 + warp * 14.0) * math.pi * 2.0)
    blades_b = tileable_value_noise(res, 24, 137)
    blades = np.clip(blades_a * 0.45 + blades_b * 0.55, 0.0, 1.0)
    tuft_hi = smoothstep((blades * clump - 0.18) * 2.2)

    # Rich, high-readability spring-meadow palette (strong sunlit vs lush shadow value contrast!)
    base_mix = np.clip(n_broad * 0.55 + n_mid * 0.45, 0.0, 1.0)
    col = lerp_rgb(hex_srgb("#4B8D41"), hex_srgb("#8CCB54"), base_mix)
    # Deep clover pocket occlusion
    pocket = smoothstep(np.clip((d1 - 0.38) * 2.4, 0.0, 1.0)) * (0.45 + 0.55 * (1.0 - n_mid))
    col = lerp_rgb(col, hex_srgb("#377137"), pocket * 0.48)
    # Bright painted sunlit grass tuft tips
    col = lerp_rgb(col, hex_srgb("#BEE36E"), tuft_hi * 0.55)
    # Tiny crisp sunny daisy/clover highlights
    specks = smoothstep(np.clip((tileable_value_noise(res, 40, 149) - 0.87) * 9.0, 0.0, 1.0))
    col = lerp_rgb(col, hex_srgb("#EAF5A0"), specks * 0.45)

    height = np.clip(0.45 + clump * 0.32 + tuft_hi * 0.28 - pocket * 0.22, 0.0, 1.0)
    rough = np.clip(0.84 - tuft_hi * 0.10 + pocket * 0.10, 0.70, 0.95)
    ao = np.clip(0.76 + 0.24 * (1.0 - pocket), 0.65, 1.0)
    return col, height_to_normal_opengl(height, 2.4), np.zeros_like(rough), rough, ao


def gen_cliff_rock(res):
    """Bold stylized miniature diorama stratified cliff rock (chunky carved ledges + warm earth)."""
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)[:, None]
    warp = tileable_fbm(res, 4, 3, 201, 0.52) * 0.14
    strata = 0.5 + 0.5 * np.sin((y + warp) * math.pi * 10.0)
    strata_step = smoothstep(strata)
    d1, edge, cid = tileable_voronoi(res, 7, 211, jitter=0.62)
    crevice = smoothstep(np.clip(edge / 0.14, 0.0, 1.0))
    grain = tileable_fbm(res, 16, 3, 223, 0.5)

    col = lerp_rgb(hex_srgb("#885B3B"), hex_srgb("#DAB07E"), strata_step * 0.55 + cid * 0.30 + grain * 0.15)
    col = lerp_rgb(hex_srgb("#4F3322"), col, 0.38 + 0.62 * crevice)
    height = np.clip(crevice * 0.60 + strata_step * 0.28 + cid * 0.08 + grain * 0.04, 0.0, 1.0)
    rough = np.clip(0.82 - strata_step * 0.10 + (1.0 - crevice) * 0.14, 0.66, 0.96)
    ao = np.clip(0.56 + 0.44 * crevice, 0.50, 1.0)
    return col, height_to_normal_opengl(height, 3.6), np.zeros_like(rough), rough, ao


def gen_cobble_road(res):
    """Charming tight European storybook cobblestones (18x18 scale, warm stone tones, deep mortar)."""
    # Tight 18x18 running-bond / organic cobble pavers so road looks miniature-scale, NOT giant hexes!
    rows = 18
    cols = 12
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cols, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    # Organic slight wobble so stones look hand-laid, never rigid bathroom tile!
    wx = (tileable_fbm(res, 8, 2, 301, 0.5) - 0.5) * 0.28
    wy = (tileable_fbm(res, 8, 2, 307, 0.5) - 0.5) * 0.28
    yy_w = (yy + wy) % rows
    ri = np.floor(yy_w).astype(np.int32)
    xx_w = (xx + wx + (ri % 2) * 0.5) % cols
    ci = np.floor(xx_w).astype(np.int32)
    u = xx_w - np.floor(xx_w)
    v = yy_w - np.floor(yy_w)

    # Rounded pillowy cobble distance from edge
    dx = np.minimum(u, 1.0 - u) * 2.0
    dy = np.minimum(v, 1.0 - v) * 2.0
    corner = np.minimum(dx, dy)
    pillow = smoothstep(np.clip(corner / 0.26, 0.0, 1.0))
    dome = np.clip(np.sin(u * math.pi) * np.sin(v * math.pi), 0.0, 1.0)

    rng = np.random.default_rng(311)
    tone = rng.random((rows, cols), dtype=np.float32)[ri % rows, ci % cols]
    warmth = rng.random((rows, cols), dtype=np.float32)[(ri + 3) % rows, (ci + 5) % cols]
    grain = tileable_fbm(res, 24, 3, 317, 0.5)

    # Warm storybook slate-and-sandstone cobbles (never flat dull cold grey!)
    cool_stone = lerp_rgb(hex_srgb("#727B86"), hex_srgb("#9CA5AE"), tone)
    warm_stone = lerp_rgb(hex_srgb("#9B9182"), hex_srgb("#C2B6A3"), tone)
    stone_col = lerp_rgb(cool_stone, warm_stone, warmth * 0.55) * (0.90 + 0.18 * grain)[..., None]
    mortar_col = hex_srgb("#504D48")
    col = lerp_rgb(mortar_col, stone_col, pillow)

    height = np.clip(pillow * (0.58 + 0.36 * dome) + grain * 0.06, 0.0, 1.0)
    rough = np.clip(0.70 + (1.0 - pillow) * 0.22 + (tone - 0.5) * 0.14, 0.56, 0.94)
    ao = np.clip(0.55 + 0.45 * pillow, 0.50, 1.0)
    return col, height_to_normal_opengl(height, 3.0), np.zeros_like(rough), rough, ao


def gen_roof_tiles(res):
    """Hand-painted scalloped storybook roof shingles (high-readability overlap & warm tint base)."""
    cols = 14
    rows = 14
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cols, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    row_i = np.floor(yy).astype(np.int32)
    x_shift = (xx + (row_i % 2) * 0.5) % cols
    col_i = np.floor(x_shift).astype(np.int32)
    u = x_shift - np.floor(x_shift)
    v = yy - np.floor(yy)

    lip_y = 0.24 * (1.0 - (2.0 * u - 1.0) ** 2)
    in_tile = smoothstep(np.clip((v - lip_y + 0.08) / 0.10, 0.0, 1.0))
    seam_x = smoothstep(np.clip(np.minimum(u, 1.0 - u) / 0.08, 0.0, 1.0))
    arch = 1.0 - 0.38 * (2.0 * u - 1.0) ** 2
    tile_h = (0.34 + 0.58 * (1.0 - v) * arch) * seam_x

    rng = np.random.default_rng(401)
    tile_rand = rng.random((rows, cols), dtype=np.float32)[row_i % rows, col_i % cols]
    grain = tileable_fbm(res, 16, 3, 409, 0.5)

    # Strong readable tile variation (0.58..0.98) with crisp overlap shadow under each scalloped lip!
    base_v = 0.64 + 0.24 * tile_rand + 0.12 * (1.0 - v) + (grain - 0.5) * 0.06
    shade = 0.54 + 0.46 * (in_tile * seam_x)
    lum = np.clip(base_v * shade, 0.30, 0.98)
    col = np.stack([lum, lum * 0.98, lum * 0.95], axis=-1)

    height = np.clip(tile_h * (0.35 + 0.65 * in_tile) + grain * 0.05, 0.0, 1.0)
    rough = np.clip(0.58 + (1.0 - seam_x) * 0.26 + (tile_rand - 0.5) * 0.16, 0.44, 0.92)
    ao = np.clip(0.52 + 0.48 * (in_tile * seam_x), 0.48, 1.0)
    return col, height_to_normal_opengl(height, 3.4), np.zeros_like(rough), rough, ao


def gen_plaster_stucco(res):
    """Hand-troweled warm miniature cottage plaster (clean cozy warmth for tinting)."""
    n1 = tileable_fbm(res, 6, 4, 503, 0.55)
    n2 = tileable_fbm(res, 24, 2, 509, 0.5)
    lum = np.clip(0.86 + (n1 - 0.5) * 0.16 + (n2 - 0.5) * 0.06, 0.68, 0.99)
    col = np.stack([lum, lum * 0.99, lum * 0.96], axis=-1)
    height = np.clip(0.5 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.25, 0.0, 1.0)
    rough = np.clip(0.74 + (0.5 - n1) * 0.14, 0.62, 0.90)
    ao = np.clip(0.88 + (height - 0.5) * 0.12, 0.80, 1.0)
    return col, height_to_normal_opengl(height, 1.6), np.zeros_like(rough), rough, ao


def gen_wood_plank(res):
    """Rich stylized storybook timber planks with readable grain, knot variation & beveled seams."""
    planks = 8
    y = np.linspace(0.0, planks, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    pi = np.floor(yy).astype(np.int32) % planks
    v = yy - np.floor(yy)
    seam = smoothstep(np.clip(np.minimum(v, 1.0 - v) / 0.07, 0.0, 1.0))

    gx = tileable_value_noise(res, 6, 601)
    gy = tileable_value_noise(res, 48, 607)
    grain = 0.5 + 0.5 * np.sin((yy * 5.5 + gx * 2.8 + gy * 0.6) * math.pi)
    rng = np.random.default_rng(613)
    p_rand = rng.random(planks, dtype=np.float32)[pi]

    lum = np.clip((0.70 + 0.18 * p_rand + 0.12 * grain) * (0.48 + 0.52 * seam), 0.28, 0.98)
    col = np.stack([lum, lum * 0.96, lum * 0.89], axis=-1)
    height = np.clip(seam * (0.68 + 0.24 * grain), 0.0, 1.0)
    rough = np.clip(0.70 + (1.0 - seam) * 0.22 + (0.5 - grain) * 0.14, 0.54, 0.94)
    ao = np.clip(0.56 + 0.44 * seam, 0.50, 1.0)
    return col, height_to_normal_opengl(height, 2.6), np.zeros_like(rough), rough, ao


def gen_sand_beach(res):
    """Warm golden tropical beach sand with soft wind-sculpted ripples & sunlit shell sparkles."""
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    warp = tileable_fbm(res, 4, 3, 701, 0.5) * 0.10
    ripples = 0.5 + 0.5 * np.sin((yy * 9.0 + xx * 1.5 + warp * 7.0) * math.pi * 2.0)
    sparkle = tileable_fbm(res, 32, 2, 709, 0.5)
    col = lerp_rgb(hex_srgb("#E2C07E"), hex_srgb("#FCE9BA"), ripples * 0.62 + sparkle * 0.38)
    height = np.clip(ripples * 0.72 + sparkle * 0.28, 0.0, 1.0)
    rough = np.clip(0.82 - sparkle * 0.14, 0.66, 0.92)
    ao = np.clip(0.86 + ripples * 0.14, 0.78, 1.0)
    return col, height_to_normal_opengl(height, 1.9), np.zeros_like(rough), rough, ao


def gen_foliage(res):
    """Lush hand-painted stylized leaf-cluster brushwork (high contrast, crisp readable leaf puffs)."""
    d1, edge, cid = tileable_voronoi(res, 14, 809, jitter=0.82)
    d1b, _, cidb = tileable_voronoi(res, 28, 823, jitter=0.85)
    n = tileable_fbm(res, 8, 3, 811, 0.55)
    puff = smoothstep(np.clip(1.0 - d1 * 1.05, 0.0, 1.0))
    leaflet = smoothstep(np.clip(1.0 - d1b * 1.15, 0.0, 1.0))
    # Rich painterly light/shadow leaf separation (0.48..0.98) so trees NEVER look like flat blobs!
    lum = np.clip(0.56 + 0.24 * puff + 0.14 * leaflet + 0.14 * (cid - 0.5) + 0.08 * (n - 0.5), 0.42, 0.99)
    col = np.stack([lum * 0.96, lum, lum * 0.92], axis=-1)
    height = np.clip(puff * 0.55 + leaflet * 0.30 + n * 0.15, 0.0, 1.0)
    rough = np.clip(0.74 + (0.5 - puff) * 0.16, 0.58, 0.90)
    ao = np.clip(0.68 + 0.32 * puff, 0.60, 1.0)
    return col, height_to_normal_opengl(height, 2.5), np.zeros_like(rough), rough, ao


def gen_stone_brick(res):
    """Storybook castle ashlar stone blocks with warm chisel bevels & clear mortar depth."""
    rows = 10
    cols = 5
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cols, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    ri = np.floor(yy).astype(np.int32)
    xs = (xx + (ri % 2) * 0.5) % cols
    ci = np.floor(xs).astype(np.int32)
    u = xs - np.floor(xs)
    v = yy - np.floor(yy)
    sx = smoothstep(np.clip(np.minimum(u, 1.0 - u) / 0.06, 0.0, 1.0))
    sy = smoothstep(np.clip(np.minimum(v, 1.0 - v) / 0.09, 0.0, 1.0))
    block = sx * sy
    rng = np.random.default_rng(907)
    b_rand = rng.random((rows, cols), dtype=np.float32)[ri % rows, ci % cols]
    grain = tileable_fbm(res, 16, 3, 911, 0.5)

    lum = np.clip((0.76 + 0.16 * b_rand + (grain - 0.5) * 0.08) * (0.58 + 0.42 * block), 0.38, 0.98)
    col = np.stack([lum * 1.00, lum * 0.99, lum * 0.98], axis=-1)
    height = np.clip(block * (0.72 + 0.18 * b_rand) + grain * 0.10, 0.0, 1.0)
    rough = np.clip(0.74 + (1.0 - block) * 0.20 + (b_rand - 0.5) * 0.10, 0.60, 0.94)
    ao = np.clip(0.60 + 0.40 * block, 0.54, 1.0)
    return col, height_to_normal_opengl(height, 2.8), np.zeros_like(rough), rough, ao


def gen_thatch_roof(res):
    """Woven golden tropical straw thatch layers for Beach Tiki Cabanas."""
    rows = 12
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    v = yy - np.floor(yy)
    reed_a = tileable_value_noise(res, 64, 941)
    reed_b = tileable_value_noise(res, 32, 947)
    straw = 0.55 * reed_a + 0.45 * reed_b
    tier_edge = smoothstep(np.clip((v - 0.16 * straw) / 0.18, 0.0, 1.0))
    n_broad = tileable_fbm(res, 6, 3, 953, 0.5)

    col = lerp_rgb(hex_srgb("#C29044"), hex_srgb("#F5D282"), np.clip(straw * 0.65 + n_broad * 0.35, 0.0, 1.0))
    col *= (0.62 + 0.38 * tier_edge)[..., None]
    height = np.clip(tier_edge * (0.55 + 0.45 * straw), 0.0, 1.0)
    rough = np.clip(0.86 - 0.10 * straw, 0.72, 0.96)
    ao = np.clip(0.58 + 0.42 * tier_edge, 0.52, 1.0)
    return col, height_to_normal_opengl(height, 3.0), np.zeros_like(rough), rough, ao


def gen_star_stone(res):
    """Refined deep twilight celestial flagstones with delicate star-dust flecks & subtle gold mortar
    (replaces garish oversized repeating bullseye circles in World 6!)."""
    d1, edge, cid = tileable_voronoi(res, 8, 971, jitter=0.52)
    grout = smoothstep(np.clip(edge / 0.10, 0.0, 1.0))
    fine_gold_vein = smoothstep(np.clip((0.045 - edge) / 0.035, 0.0, 1.0)) * smoothstep(
        np.clip((tileable_fbm(res, 6, 2, 983, 0.5) - 0.42) * 3.0, 0.0, 1.0)
    )
    grain = tileable_fbm(res, 16, 3, 977, 0.5)
    # Delicate scattered celestial star flecks embedded in the stone
    stars = smoothstep(np.clip((tileable_value_noise(res, 48, 989) - 0.91) * 14.0, 0.0, 1.0))

    stone = lerp_rgb(hex_srgb("#485086"), hex_srgb("#6C76B2"), cid * 0.58 + grain * 0.42)
    col = lerp_rgb(hex_srgb("#2C325A"), stone, grout)
    col = lerp_rgb(col, hex_srgb("#D8B45E"), fine_gold_vein * 0.55)
    col = lerp_rgb(col, hex_srgb("#B8E8FF"), stars * 0.65)

    height = np.clip(grout * (0.68 + 0.24 * cid) + grain * 0.08, 0.0, 1.0)
    metal = np.clip(fine_gold_vein * 0.65 + stars * 0.35, 0.0, 1.0)
    rough = np.clip(0.64 - fine_gold_vein * 0.30 + (1.0 - grout) * 0.22, 0.28, 0.92)
    ao = np.clip(0.62 + 0.38 * grout, 0.55, 1.0)
    return col, height_to_normal_opengl(height, 2.6), metal, rough, ao


def gen_mossy_stone(res):
    """Weathered storybook mossy flagstones (World 3 Forest & World 4 Marsh)."""
    d1, edge, cid = tileable_voronoi(res, 10, 991, jitter=0.64)
    stone_mask = smoothstep(np.clip(edge / 0.13, 0.0, 1.0))
    moss_noise = tileable_fbm(res, 8, 3, 997, 0.55)
    moss_mask = np.clip((1.0 - stone_mask) * 0.88 + np.clip((moss_noise - 0.54) * 2.3, 0.0, 0.68), 0.0, 1.0)
    grain = tileable_fbm(res, 16, 3, 1009, 0.5)

    stone_col = lerp_rgb(hex_srgb("#788584"), hex_srgb("#AAB6AF"), cid * 0.6 + grain * 0.4)
    moss_col = lerp_rgb(hex_srgb("#3F7D40"), hex_srgb("#74B655"), moss_noise)
    col = lerp_rgb(stone_col, moss_col, moss_mask)

    height = np.clip(stone_mask * (0.65 + 0.30 * (1.0 - d1)) + moss_mask * 0.14, 0.0, 1.0)
    rough = np.clip(0.76 + moss_mask * 0.14, 0.62, 0.94)
    ao = np.clip(0.60 + 0.40 * stone_mask, 0.54, 1.0)
    return col, height_to_normal_opengl(height, 2.9), np.zeros_like(rough), rough, ao


GENERATORS = {
    "T_WM_Grass": gen_grass,
    "T_WM_CliffRock": gen_cliff_rock,
    "T_WM_CobbleRoad": gen_cobble_road,
    "T_WM_RoofTiles": gen_roof_tiles,
    "T_WM_Plaster": gen_plaster_stucco,
    "T_WM_WoodPlank": gen_wood_plank,
    "T_WM_SandBeach": gen_sand_beach,
    "T_WM_Foliage": gen_foliage,
    "T_WM_StoneBrick": gen_stone_brick,
    "T_WM_Thatch": gen_thatch_roof,
    "T_WM_StarStone": gen_star_stone,
    "T_WM_MossyStone": gen_mossy_stone,
}


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True, help="Output texture directory")
    ap.add_argument("--res", type=int, default=1024, help="Texture resolution (power of 2)")
    ap.add_argument("--manifest-out", default=None)
    args = ap.parse_args(argv)

    os.makedirs(args.out, exist_ok=True)
    manifest = {"resolution": args.res, "normal_convention": "OpenGL_Y_Plus", "textures": {}}

    for name, fn in GENERATORS.items():
        albedo, normal, metallic, roughness, ao = fn(args.res)
        smoothness = np.clip(1.0 - roughness, 0.0, 1.0)
        urp_ms = np.stack([metallic, np.zeros_like(metallic), np.zeros_like(metallic), smoothness], axis=-1)
        orm = np.stack([ao, roughness, metallic], axis=-1)
        ao_rgb = np.stack([ao, ao, ao], axis=-1)

        p_bc = os.path.join(args.out, f"{name}_BaseColor.png")
        p_n = os.path.join(args.out, f"{name}_Normal.png")
        p_ms = os.path.join(args.out, f"{name}_URP_MetSmooth.png")
        p_ao = os.path.join(args.out, f"{name}_AO.png")
        p_orm = os.path.join(args.out, f"{name}_ORM.png")

        save_png(albedo, p_bc, is_srgb=True)
        save_png(normal, p_n, is_srgb=False)
        save_png(urp_ms, p_ms, is_srgb=False)
        save_png(ao_rgb, p_ao, is_srgb=False)
        save_png(orm, p_orm, is_srgb=False)

        manifest["textures"][name] = {
            "base_color": {"file": os.path.basename(p_bc), "colorspace": "sRGB"},
            "normal": {"file": os.path.basename(p_n), "colorspace": "Non-Color", "convention": "OpenGL"},
            "urp_metallic_smoothness": {"file": os.path.basename(p_ms), "colorspace": "Non-Color", "channels": "R=Metallic,A=Smoothness"},
            "ao": {"file": os.path.basename(p_ao), "colorspace": "Non-Color"},
            "orm_neutral": {"file": os.path.basename(p_orm), "colorspace": "Non-Color", "channels": "R=AO,G=Roughness,B=Metallic"},
        }
        print(f"Generated {name} ({args.res}x{args.res})")

    if args.manifest_out:
        os.makedirs(os.path.dirname(os.path.abspath(args.manifest_out)), exist_ok=True)
        with open(args.manifest_out, "w", encoding="utf-8") as f:
            json.dump(manifest, f, ensure_ascii=False, indent=2)

    print(f"OK {args.out}")


if __name__ == "__main__":
    main()
