"""Generate seamless stylized miniature PBR texture sets (Albedo sRGB, OpenGL Normal, URP MetallicSmoothness, AO)
using deterministic seeded procedural synthesis (numpy + Blender image I/O).

Run with Blender CLI:
  blender --background --factory-startup --python-exit-code 1 --python generate_stylized_textures.py -- --out <dir>
"""
import argparse
import json
import math
import os
import sys
import bpy
import numpy as np


def smoothstep(t):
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


def tileable_fbm(res, base_cells, octaves, seed, persistence=0.5):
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


def tileable_voronoi(res, cells, seed, jitter=0.75):
    """Returns (f1_dist, edge_dist, cell_id_hash) tileable Voronoi for stylized cobbles/stones."""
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
            # Shortest toroidal delta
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


def height_to_normal_opengl(height, strength=2.2):
    """Sobel-style wrap-around OpenGL tangent-space normal map (+X right, +Y up, +Z out)."""
    h = height.astype(np.float32)
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5 * strength
    # Note: image row 0 in Blender pixels is bottom (v=0), so roll(-1, axis=0) is +Y (up)!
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
    """Save HxWx3 or HxWx4 float [0..1] array as 8-bit PNG via Blender image API."""
    h, w, c = arr_rgb_or_rgba.shape
    if c == 3:
        rgba = np.concatenate([arr_rgb_or_rgba, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    else:
        rgba = arr_rgb_or_rgba.astype(np.float32)
    rgba = np.ascontiguousarray(np.clip(rgba, 0.0, 1.0), dtype=np.float32)

    # Blender PNG save applies view/display transform ONLY on save_render; image.save() writes raw
    # pixel buffer encoded with colorspace! Setting colorspace='Non-Color' before writing pixels
    # writes exact numeric bytes [0..255] without double-gamma!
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
    """Painterly stylized clover meadow grass (subtle soft strokes, never muddy)."""
    n_broad = tileable_fbm(res, 4, 3, 101, 0.55)
    n_mid = tileable_fbm(res, 12, 3, 107, 0.5)
    # Soft vertical blade brush strokes (stretched noise)
    blade_y = tileable_value_noise(res, 32, 113)
    blade_x = tileable_value_noise(res, 16, 127)
    blades = 0.6 * blade_y + 0.4 * blade_x

    mix1 = np.clip(n_broad * 0.65 + n_mid * 0.35, 0.0, 1.0)
    col = lerp_rgb(hex_srgb("#6BA44E"), hex_srgb("#9AC96B"), mix1)
    col = lerp_rgb(col, hex_srgb("#B3D97E"), np.clip((blades - 0.55) * 1.4, 0.0, 0.5))
    # Tiny clover/daisy warm flecks (very subtle, high readability)
    flecks = np.clip((tileable_value_noise(res, 48, 139) - 0.86) * 7.0, 0.0, 0.35)
    col = lerp_rgb(col, hex_srgb("#D8E89A"), flecks)

    height = np.clip(0.5 + (n_mid - 0.5) * 0.4 + (blades - 0.5) * 0.35, 0.0, 1.0)
    rough = np.clip(0.84 + (0.5 - blades) * 0.14 + (n_broad - 0.5) * 0.08, 0.72, 0.95)
    ao = np.clip(0.88 + height * 0.12, 0.78, 1.0)
    return col, height_to_normal_opengl(height, 1.5), np.zeros_like(rough), rough, ao


def gen_cliff_rock(res):
    """Stylized miniature diorama stratified cliff rock (soft horizontal bands + rounded stone blocks)."""
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)[:, None]
    warp = tileable_fbm(res, 4, 3, 201, 0.5) * 0.12
    strata = 0.5 + 0.5 * np.sin((y + warp) * math.pi * 12.0)
    strata_fine = 0.5 + 0.5 * np.sin((y + warp * 1.5) * math.pi * 28.0)
    d1, edge, cid = tileable_voronoi(res, 6, 211, jitter=0.65)
    crevice = smoothstep(np.clip(edge / 0.14, 0.0, 1.0))
    grain = tileable_fbm(res, 16, 3, 223, 0.5)

    # Neutral warm-ochre base so vertex color / biome tint works across grassland, canyon, marsh, snow!
    col = lerp_rgb(hex_srgb("#8E6B4B"), hex_srgb("#CFA87E"), strata * 0.6 + cid * 0.25 + grain * 0.15)
    col = lerp_rgb(hex_srgb("#5E4330"), col, 0.45 + 0.55 * crevice)
    height = np.clip(crevice * 0.65 + strata * 0.22 + strata_fine * 0.08 + grain * 0.05, 0.0, 1.0)
    rough = np.clip(0.82 - strata * 0.1 + (1.0 - crevice) * 0.14, 0.68, 0.96)
    ao = np.clip(0.62 + 0.38 * crevice, 0.55, 1.0)
    return col, height_to_normal_opengl(height, 3.2), np.zeros_like(rough), rough, ao


def gen_cobble_road(res):
    """Rounded miniature cobblestone / warm slate paver road with soft mortar."""
    d1, edge, cid = tileable_voronoi(res, 10, 307, jitter=0.55)
    stone_mask = smoothstep(np.clip(edge / 0.12, 0.0, 1.0))
    dome = np.clip(1.0 - d1 * 0.85, 0.0, 1.0)
    grain = tileable_fbm(res, 16, 3, 313, 0.5)

    stone_col = lerp_rgb(hex_srgb("#68747E"), hex_srgb("#949EA6"), cid * 0.65 + grain * 0.35)
    mortar_col = hex_srgb("#4A525A")
    col = lerp_rgb(mortar_col, stone_col, stone_mask)

    height = np.clip(stone_mask * (0.55 + 0.45 * dome) + grain * 0.06, 0.0, 1.0)
    rough = np.clip(0.72 + (1.0 - stone_mask) * 0.20 + (cid - 0.5) * 0.12, 0.58, 0.94)
    ao = np.clip(0.60 + 0.40 * stone_mask, 0.55, 1.0)
    return col, height_to_normal_opengl(height, 2.8), np.zeros_like(rough), rough, ao


def gen_roof_tiles(res):
    """Scalloped storybook roof tiles (neutral warm-terracotta value range, tintable)."""
    cols = 12
    rows = 12
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cols, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    row_i = np.floor(yy).astype(np.int32)
    x_shift = (xx + (row_i % 2) * 0.5) % cols
    col_i = np.floor(x_shift).astype(np.int32)
    u = x_shift - np.floor(x_shift)  # [0..1) across tile
    v = yy - np.floor(yy)            # [0..1) up tile

    # Scalloped curved bottom lip
    lip_y = 0.22 * (1.0 - (2.0 * u - 1.0) ** 2)
    in_tile = smoothstep(np.clip((v - lip_y + 0.08) / 0.10, 0.0, 1.0))
    seam_x = smoothstep(np.clip(np.minimum(u, 1.0 - u) / 0.07, 0.0, 1.0))
    arch = 1.0 - 0.35 * (2.0 * u - 1.0) ** 2
    tile_h = (0.35 + 0.55 * (1.0 - v) * arch) * seam_x

    rng = np.random.default_rng(401)
    tile_rand = rng.random((rows, cols), dtype=np.float32)[row_i % rows, col_i % cols]
    grain = tileable_fbm(res, 16, 3, 409, 0.5)

    # Neutral bright value (~0.76) so material _BaseColor tints cleanly to terracotta, slate, teal, green, cobalt!
    base_v = 0.68 + 0.20 * tile_rand + 0.10 * (1.0 - v) + (grain - 0.5) * 0.06
    shade = 0.62 + 0.38 * (in_tile * seam_x)
    lum = np.clip(base_v * shade, 0.35, 0.98)
    col = np.stack([lum, lum * 0.98, lum * 0.95], axis=-1)

    height = np.clip(tile_h * (0.4 + 0.6 * in_tile) + grain * 0.05, 0.0, 1.0)
    rough = np.clip(0.62 + (1.0 - seam_x) * 0.25 + (tile_rand - 0.5) * 0.14, 0.48, 0.92)
    ao = np.clip(0.58 + 0.42 * (in_tile * seam_x), 0.52, 1.0)
    return col, height_to_normal_opengl(height, 3.0), np.zeros_like(rough), rough, ao


def gen_plaster_stucco(res):
    """Hand-troweled warm miniature cottage plaster (neutral bright for tinting)."""
    n1 = tileable_fbm(res, 6, 4, 503, 0.55)
    n2 = tileable_fbm(res, 24, 2, 509, 0.5)
    lum = np.clip(0.84 + (n1 - 0.5) * 0.14 + (n2 - 0.5) * 0.06, 0.68, 0.98)
    col = np.stack([lum, lum * 0.99, lum * 0.96], axis=-1)
    height = np.clip(0.5 + (n1 - 0.5) * 0.55 + (n2 - 0.5) * 0.25, 0.0, 1.0)
    rough = np.clip(0.76 + (0.5 - n1) * 0.14, 0.64, 0.90)
    ao = np.clip(0.90 + (height - 0.5) * 0.12, 0.82, 1.0)
    return col, height_to_normal_opengl(height, 1.4), np.zeros_like(rough), rough, ao


def gen_wood_plank(res):
    """Stylized miniature wood planks with subtle grain & beveled joints (neutral bright for tinting)."""
    planks = 8
    y = np.linspace(0.0, planks, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    pi = np.floor(yy).astype(np.int32) % planks
    v = yy - np.floor(yy)
    seam = smoothstep(np.clip(np.minimum(v, 1.0 - v) / 0.06, 0.0, 1.0))

    # Wood grain stretched along X
    gx = tileable_value_noise(res, 6, 601)
    gy = tileable_value_noise(res, 48, 607)
    grain = 0.5 + 0.5 * np.sin((yy * 5.0 + gx * 2.5 + gy * 0.5) * math.pi)
    rng = np.random.default_rng(613)
    p_rand = rng.random(planks, dtype=np.float32)[pi]

    lum = np.clip((0.72 + 0.16 * p_rand + 0.09 * grain) * (0.55 + 0.45 * seam), 0.32, 0.98)
    col = np.stack([lum, lum * 0.96, lum * 0.90], axis=-1)
    height = np.clip(seam * (0.72 + 0.18 * grain), 0.0, 1.0)
    rough = np.clip(0.72 + (1.0 - seam) * 0.20 + (0.5 - grain) * 0.12, 0.56, 0.94)
    ao = np.clip(0.62 + 0.38 * seam, 0.55, 1.0)
    return col, height_to_normal_opengl(height, 2.2), np.zeros_like(rough), rough, ao


def gen_sand_beach(res):
    """Warm tropical sand with gentle wind/wave ripples."""
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    warp = tileable_fbm(res, 4, 3, 701, 0.5) * 0.08
    ripples = 0.5 + 0.5 * np.sin((yy * 10.0 + xx * 2.0 + warp * 8.0) * math.pi * 2.0)
    sparkle = tileable_fbm(res, 32, 2, 709, 0.5)
    col = lerp_rgb(hex_srgb("#DCBC82"), hex_srgb("#F6E3B2"), ripples * 0.65 + sparkle * 0.35)
    height = np.clip(ripples * 0.72 + sparkle * 0.28, 0.0, 1.0)
    rough = np.clip(0.84 - sparkle * 0.12, 0.68, 0.92)
    ao = np.clip(0.88 + ripples * 0.12, 0.80, 1.0)
    return col, height_to_normal_opengl(height, 1.6), np.zeros_like(rough), rough, ao


def gen_foliage(res):
    """Soft painterly stylized leaf clusters (neutral bright for biome tinting)."""
    d1, edge, cid = tileable_voronoi(res, 12, 809, jitter=0.8)
    n = tileable_fbm(res, 8, 3, 811, 0.55)
    puff = np.clip(1.0 - d1 * 0.9, 0.0, 1.0)
    lum = np.clip(0.72 + 0.18 * puff + 0.12 * (cid - 0.5) + 0.10 * (n - 0.5), 0.52, 0.98)
    col = np.stack([lum * 0.96, lum, lum * 0.93], axis=-1)
    height = np.clip(puff * 0.65 + n * 0.35, 0.0, 1.0)
    rough = np.clip(0.76 + (0.5 - puff) * 0.14, 0.62, 0.90)
    ao = np.clip(0.76 + 0.24 * puff, 0.70, 1.0)
    return col, height_to_normal_opengl(height, 1.9), np.zeros_like(rough), rough, ao


def gen_stone_brick(res):
    """Miniature castle ashlar masonry blocks (neutral light stone for tinting)."""
    rows = 8
    cols = 4
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, cols, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    ri = np.floor(yy).astype(np.int32)
    xs = (xx + (ri % 2) * 0.5) % cols
    ci = np.floor(xs).astype(np.int32)
    u = xs - np.floor(xs)
    v = yy - np.floor(yy)
    sx = smoothstep(np.clip(np.minimum(u, 1.0 - u) / 0.055, 0.0, 1.0))
    sy = smoothstep(np.clip(np.minimum(v, 1.0 - v) / 0.085, 0.0, 1.0))
    block = sx * sy
    rng = np.random.default_rng(907)
    b_rand = rng.random((rows, cols), dtype=np.float32)[ri % rows, ci % cols]
    grain = tileable_fbm(res, 16, 3, 911, 0.5)

    lum = np.clip((0.76 + 0.14 * b_rand + (grain - 0.5) * 0.08) * (0.64 + 0.36 * block), 0.42, 0.98)
    col = np.stack([lum * 0.99, lum, lum * 1.01], axis=-1)
    height = np.clip(block * (0.72 + 0.18 * b_rand) + grain * 0.10, 0.0, 1.0)
    rough = np.clip(0.76 + (1.0 - block) * 0.18 + (b_rand - 0.5) * 0.10, 0.62, 0.94)
    ao = np.clip(0.65 + 0.35 * block, 0.60, 1.0)
    return col, height_to_normal_opengl(height, 2.5), np.zeros_like(rough), rough, ao


def gen_thatch_roof(res):
    """Woven golden tropical straw thatch layers for Beach Tiki Cabanas."""
    rows = 10
    y = np.linspace(0.0, rows, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    v = yy - np.floor(yy)
    # Fine vertical straw reeds + staggered overlapping bundle rows
    reed_a = tileable_value_noise(res, 64, 941)
    reed_b = tileable_value_noise(res, 32, 947)
    straw = 0.55 * reed_a + 0.45 * reed_b
    tier_edge = smoothstep(np.clip((v - 0.14 * straw) / 0.16, 0.0, 1.0))
    n_broad = tileable_fbm(res, 6, 3, 953, 0.5)

    col = lerp_rgb(hex_srgb("#B88946"), hex_srgb("#EAC478"), np.clip(straw * 0.65 + n_broad * 0.35, 0.0, 1.0))
    col *= (0.68 + 0.32 * tier_edge)[..., None]
    height = np.clip(tier_edge * (0.55 + 0.45 * straw), 0.0, 1.0)
    rough = np.clip(0.86 - 0.10 * straw, 0.72, 0.96)
    ao = np.clip(0.62 + 0.38 * tier_edge, 0.55, 1.0)
    return col, height_to_normal_opengl(height, 2.8), np.zeros_like(rough), rough, ao


def gen_star_stone(res):
    """Engraved twilight celestial stone tiles with subtle golden star-chart grooves (World 5/6)."""
    d1, edge, cid = tileable_voronoi(res, 6, 971, jitter=0.45)
    grout = smoothstep(np.clip(edge / 0.09, 0.0, 1.0))
    grain = tileable_fbm(res, 16, 3, 977, 0.5)
    y = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    x = np.linspace(0.0, 1.0, res, endpoint=False, dtype=np.float32)
    xx, yy = np.meshgrid(x, y)
    # Concentric astrolabe brass inlay arcs
    r = np.sqrt((xx - 0.5) ** 2 + (yy - 0.5) ** 2)
    ring1 = np.exp(-((r - 0.34) / 0.012) ** 2)
    ring2 = np.exp(-((r - 0.18) / 0.010) ** 2)
    cross = np.exp(-((np.abs(xx - 0.5)) / 0.008) ** 2) * (r < 0.35) + np.exp(-((np.abs(yy - 0.5)) / 0.008) ** 2) * (r < 0.35)
    inlay = np.clip(ring1 + ring2 + cross * 0.7, 0.0, 1.0)

    stone = lerp_rgb(hex_srgb("#555D8E"), hex_srgb("#7C84BA"), cid * 0.55 + grain * 0.45)
    col = lerp_rgb(hex_srgb("#373C63"), stone, grout)
    col = lerp_rgb(col, hex_srgb("#EAC466"), inlay * 0.75)

    height = np.clip(grout * (0.68 + 0.22 * cid) + inlay * 0.16, 0.0, 1.0)
    metal = np.clip(inlay * 0.75, 0.0, 1.0)
    rough = np.clip(0.68 - inlay * 0.38 + (1.0 - grout) * 0.20, 0.24, 0.92)
    ao = np.clip(0.66 + 0.34 * grout, 0.58, 1.0)
    return col, height_to_normal_opengl(height, 2.4), metal, rough, ao


def gen_mossy_stone(res):
    """Weathered storybook mossy stepping flagstones (World 3 Forest & World 4 Marsh)."""
    d1, edge, cid = tileable_voronoi(res, 8, 991, jitter=0.62)
    stone_mask = smoothstep(np.clip(edge / 0.13, 0.0, 1.0))
    moss_noise = tileable_fbm(res, 8, 3, 997, 0.55)
    moss_mask = np.clip((1.0 - stone_mask) * 0.85 + np.clip((moss_noise - 0.56) * 2.2, 0.0, 0.65), 0.0, 1.0)
    grain = tileable_fbm(res, 16, 3, 1009, 0.5)

    stone_col = lerp_rgb(hex_srgb("#778382"), hex_srgb("#A5B0AA"), cid * 0.6 + grain * 0.4)
    moss_col = lerp_rgb(hex_srgb("#4A7A44"), hex_srgb("#78A85B"), moss_noise)
    col = lerp_rgb(stone_col, moss_col, moss_mask)

    height = np.clip(stone_mask * (0.65 + 0.30 * (1.0 - d1)) + moss_mask * 0.14, 0.0, 1.0)
    rough = np.clip(0.76 + moss_mask * 0.14, 0.62, 0.94)
    ao = np.clip(0.64 + 0.36 * stone_mask, 0.58, 1.0)
    return col, height_to_normal_opengl(height, 2.7), np.zeros_like(rough), rough, ao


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
    ap.add_argument("--res", type=int, default=512, help="Texture resolution (power of 2)")
    ap.add_argument("--manifest-out", default=None)
    args = ap.parse_args(argv)

    os.makedirs(args.out, exist_ok=True)
    manifest = {"resolution": args.res, "normal_convention": "OpenGL_Y_Plus", "textures": {}}

    for name, fn in GENERATORS.items():
        albedo, normal, metallic, roughness, ao = fn(args.res)
        smoothness = np.clip(1.0 - roughness, 0.0, 1.0)
        # Unity URP Lit MetallicGlossMap: R=Metallic, G=0, B=0, A=Smoothness
        urp_ms = np.stack([metallic, np.zeros_like(metallic), np.zeros_like(metallic), smoothness], axis=-1)
        # glTF/neutral ORM: R=AO, G=Roughness, B=Metallic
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
