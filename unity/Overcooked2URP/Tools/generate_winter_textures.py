"""
Generates 16 seamless, tileable 512x512 PBR textures (8 Albedo + 8 Tangent-Space Normal Maps)
for the Overcooked! 2 URP Winter / Christmas seasonal expansion:
  1. T_Winter_Cobble_{Albedo,Normal}.png        (warm European market cobblestones w/ frost mortar)
  2. T_Winter_TimberPlank_{Albedo,Normal}.png   (alpine chalet pine planks w/ woodgrain & bevels)
  3. T_Winter_Snow_{Albedo,Normal}.png          (sculpted wind-rippled snow w/ micro-sparkle)
  4. T_Winter_IceCrystal_{Albedo,Normal}.png    (crystalline faceted glacial ice w/ frost veins)
  5. T_Winter_ArcticWater_{Albedo,Normal}.png   (deep arctic fjord water w/ caustic ripples)
  6. T_Winter_MarketWood_{Albedo,Normal}.png    (warm painted/weathered timber grain for stalls/cabins)
  7. T_Winter_FabricFelt_{Albedo,Normal}.png    (plush woven red felt & sherpa fleece micro-weave)
  8. T_Winter_PineNeedles_{Albedo,Normal}.png   (stylized layered conifer needle clusters)

Run via Blender 5.3 Python (includes numpy + bpy.data.images):
  blender --background --python Tools/generate_winter_textures.py
"""
import math
import os
import numpy as np
import bpy

OUT_DIR = r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Art\Textures\Winter"
os.makedirs(OUT_DIR, exist_ok=True)
N = 512


def tileable_noise(grid_n, seed):
    """Smooth bilinearly-interpolated tileable value noise of shape (N, N) in [0, 1]."""
    rng = np.random.default_rng(seed)
    g = rng.random((grid_n, grid_n), dtype=np.float32)
    y = np.linspace(0, grid_n, N, endpoint=False, dtype=np.float32)
    x = np.linspace(0, grid_n, N, endpoint=False, dtype=np.float32)
    yi = np.floor(y).astype(np.int32)
    xi = np.floor(x).astype(np.int32)
    yf = y - yi
    xf = x - xi
    # Quintic smoothstep for zero grid creases
    u = xf * xf * xf * (xf * (xf * 6.0 - 15.0) + 10.0)
    v = yf * yf * yf * (yf * (yf * 6.0 - 15.0) + 10.0)
    y0 = yi % grid_n
    y1 = (yi + 1) % grid_n
    x0 = xi % grid_n
    x1 = (xi + 1) % grid_n

    c00 = g[y0[:, None], x0[None, :]]
    c10 = g[y0[:, None], x1[None, :]]
    c01 = g[y1[:, None], x0[None, :]]
    c11 = g[y1[:, None], x1[None, :]]
    top = c00 * (1.0 - u[None, :]) + c10 * u[None, :]
    bot = c01 * (1.0 - u[None, :]) + c11 * u[None, :]
    return top * (1.0 - v[:, None]) + bot * v[:, None]


def fbm(octaves, seed_base):
    acc = np.zeros((N, N), dtype=np.float32)
    amp = 0.5
    tot = 0.0
    for idx, freq in enumerate(octaves):
        acc += amp * tileable_noise(freq, seed_base + idx * 37)
        tot += amp
        amp *= 0.5
    return acc / tot


def voronoi_tileable(cells, seed, jitter=0.72, warp_amp=0.0):
    """Returns (f1_dist, f2_minus_f1_edge, cell_id_hash) all seamlessly tileable (N, N) with optional organic domain warp."""
    rng = np.random.default_rng(seed)
    px = (np.arange(cells)[None, :] + 0.5 + (rng.random((cells, cells)) - 0.5) * jitter) / cells
    py = (np.arange(cells)[:, None] + 0.5 + (rng.random((cells, cells)) - 0.5) * jitter) / cells
    chash = rng.random((cells, cells), dtype=np.float32)

    u = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]
    if warp_amp > 0.0:
        wx = (fbm([4, 8, 16], seed + 71) - 0.5) * warp_amp
        wy = (fbm([4, 8, 16], seed + 139) - 0.5) * warp_amp
        u = (u + wx) % 1.0
        v = (v + wy) % 1.0

    # Evaluate nearest 3x3 grid neighbors around each pixel's cell
    cx = np.floor(u * cells).astype(np.int32)
    cy = np.floor(v * cells).astype(np.int32)

    d1 = np.full((N, N), 1e9, dtype=np.float32)
    d2 = np.full((N, N), 1e9, dtype=np.float32)
    cid = np.zeros((N, N), dtype=np.float32)

    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            nx = (cx + dx) % cells
            ny = (cy + dy) % cells
            sx = px[ny, nx]
            sy = py[ny, nx]
            # Wrap-around shortest distance in [0, 1)
            ddx = sx - u
            ddx -= np.round(ddx)
            ddy = sy - v
            ddy -= np.round(ddy)
            dist = np.sqrt(ddx * ddx + ddy * ddy) * cells
            closer = dist < d1
            second = (~closer) & (dist < d2)
            d2 = np.where(closer, d1, np.where(second, dist, d2))
            d1 = np.where(closer, dist, d1)
            cid = np.where(closer, chash[ny, nx], cid)

    return d1, (d2 - d1), cid


def height_to_normal(height, strength=3.0):
    """Converts seamless heightfield [0,1] into tangent-space RGB normal map [0,1]."""
    dx = (np.roll(height, -1, axis=1) - np.roll(height, 1, axis=1)) * 0.5 * strength
    dy = (np.roll(height, -1, axis=0) - np.roll(height, 1, axis=0)) * 0.5 * strength
    nz = np.ones_like(height, dtype=np.float32)
    nx = -dx
    ny = -dy
    inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    rgb = np.stack([nx * inv_len * 0.5 + 0.5, ny * inv_len * 0.5 + 0.5, nz * inv_len * 0.5 + 0.5], axis=-1)
    return np.clip(rgb, 0.0, 1.0)


def save_png(filename, rgb, alpha=None):
    """Writes sRGB/linear 8-bit PNG cleanly using Blender's image saver."""
    h, w, _ = rgb.shape
    if alpha is None:
        rgba = np.concatenate([rgb, np.ones((h, w, 1), dtype=np.float32)], axis=-1)
    else:
        rgba = np.concatenate([rgb, alpha[..., None]], axis=-1)
    # Flip Y for standard image coordinates
    rgba = np.ascontiguousarray(np.flipud(np.clip(rgba, 0.0, 1.0)), dtype=np.float32)
    img = bpy.data.images.new(filename, width=w, height=h, alpha=(alpha is not None))
    img.colorspace_settings.name = "Non-Color" if "Normal" in filename else "sRGB"
    img.pixels.foreach_set(rgba.ravel())
    out_path = os.path.join(OUT_DIR, filename)
    img.filepath_raw = out_path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)
    print(f"  [TEX] Saved {filename} ({w}x{h})")


def hex_rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4)], dtype=np.float32)


def smoothstep(edge0, edge1, x):
    t = np.clip((x - edge0) / (edge1 - edge0 + 1e-8), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


# ---------------------------------------------------------------------------
# 1. Warm Christmas Market Cobblestones with Frost-Dusted Mortar
# ---------------------------------------------------------------------------
def gen_cobble():
    # Classic European brick-bond cobblestone pavers with hand-chiseled organic wobble & frosted mortar!
    u = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]
    wx = (fbm([6, 14], 105) - 0.5) * 0.024
    wy = (fbm([6, 14], 145) - 0.5) * 0.024
    uw = (u + wx) % 1.0
    vw = (v + wy) % 1.0

    rows, cols = 8, 5
    ry = np.floor(vw * rows).astype(np.int32) % rows
    stagger = (ry % 2) * 0.5
    ux = (uw * cols + stagger) % cols
    cx = np.floor(ux).astype(np.int32) % cols
    fu = ux - np.floor(ux)
    fv = (vw * rows) % 1.0

    # Rounded pillowy stone profile inside each brick-bond cobble cell
    du = np.minimum(fu, 1.0 - fu) * 2.0
    dv = np.minimum(fv, 1.0 - fv) * 2.0
    edge = np.minimum(du, dv)
    corner_round = np.sqrt(np.maximum(0.0, 0.22 - du) ** 2 + np.maximum(0.0, 0.22 - dv) ** 2)
    edge = np.maximum(0.0, edge - corner_round * 0.55)

    rng = np.random.default_rng(109)
    tone_grid = rng.random((rows, cols)).astype(np.float32)
    cid = tone_grid[ry, cx]
    grain = fbm([8, 16, 32, 64], 201)

    stone_mask = smoothstep(0.06, 0.14, edge)
    bevel = smoothstep(0.05, 0.28, edge)
    height = bevel * 0.78 + grain * 0.15 * stone_mask + 0.07

    c_warm1 = hex_rgb("#A67F5E")
    c_warm2 = hex_rgb("#8C674B")
    c_warm3 = hex_rgb("#B69270")
    c_mortar = hex_rgb("#685A52")
    c_frost = hex_rgb("#DCEBF8")

    stone_col = (c_warm1 * (1.0 - cid[..., None]) + c_warm2 * cid[..., None]) * (0.90 + 0.20 * grain[..., None])
    stone_col = np.where((cid > 0.68)[..., None], stone_col * 0.65 + c_warm3 * 0.35, stone_col)
    frost_in_mortar = (1.0 - stone_mask) * smoothstep(0.38, 0.68, grain)
    mortar_col = c_mortar * (1.0 - frost_in_mortar[..., None] * 0.62) + c_frost * (frost_in_mortar[..., None] * 0.62)

    albedo = stone_col * stone_mask[..., None] + mortar_col * (1.0 - stone_mask[..., None])
    albedo *= (0.85 + 0.15 * bevel)[..., None]

    save_png("T_Winter_Cobble_Albedo.png", albedo)
    save_png("T_Winter_Cobble_Normal.png", height_to_normal(height, strength=3.8))


# ---------------------------------------------------------------------------
# 2. Wonderland Alpine Chalet Timber Planks
# ---------------------------------------------------------------------------
def gen_timber_plank():
    u = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]

    planks = 6
    plank_idx = np.floor(v * planks).astype(np.int32)
    plank_v = (v * planks) % 1.0

    # Staggered vertical plank end seams
    rng = np.random.default_rng(303)
    plank_tone = rng.uniform(0.86, 1.12, size=planks).astype(np.float32)[plank_idx]
    seam_offset = rng.uniform(0.0, 1.0, size=planks).astype(np.float32)[plank_idx]
    plank_u = (u * 2.0 + seam_offset) % 1.0

    # Edge bevels along horizontal & vertical plank joints
    h_seam = np.minimum(plank_v, 1.0 - plank_v)
    v_seam = np.minimum(plank_u, 1.0 - plank_u)
    plank_mask = smoothstep(0.015, 0.055, h_seam) * smoothstep(0.008, 0.025, v_seam)

    # Woodgrain fibers stretched along X
    n_low = tileable_noise(6, 310)
    n_med = tileable_noise(16, 320)
    n_fine = tileable_noise(48, 330)
    rings = np.sin((v * planks * 14.0 + n_low * 8.0 + n_med * 2.5) * math.pi) * 0.5 + 0.5
    grain = rings * 0.55 + n_fine * 0.30 + n_med * 0.15

    c_wood_a = hex_rgb("#966844")
    c_wood_b = hex_rgb("#734C30")
    c_seam = hex_rgb("#482F1E")
    c_frost = hex_rgb("#D8E8F7")

    wood_col = (c_wood_b * (1.0 - grain[..., None]) + c_wood_a * grain[..., None]) * plank_tone[..., None]
    # Delicate frost rime nestled in plank seams
    seam_frost = (1.0 - plank_mask) * smoothstep(0.55, 0.80, n_med)
    seam_col = c_seam * (1.0 - seam_frost[..., None] * 0.45) + c_frost * (seam_frost[..., None] * 0.45)
    albedo = wood_col * plank_mask[..., None] + seam_col * (1.0 - plank_mask[..., None])

    height = plank_mask * (0.76 + 0.18 * grain) + 0.06
    save_png("T_Winter_TimberPlank_Albedo.png", albedo)
    save_png("T_Winter_TimberPlank_Normal.png", height_to_normal(height, strength=3.6))


# ---------------------------------------------------------------------------
# 3. Sculpted Sparkling Winter Snow
# ---------------------------------------------------------------------------
def gen_snow():
    u = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]

    drift = fbm([4, 8, 16, 32], 401)
    ripple = np.sin((u * 3.0 + v * 2.0 + drift * 1.8) * math.tau) * 0.5 + 0.5
    fine = tileable_noise(64, 420)
    sparkle = smoothstep(0.86, 0.98, tileable_noise(96, 444))

    height = drift * 0.62 + ripple * 0.24 + fine * 0.14

    c_shadow = hex_rgb("#BBD4EC")
    c_mid = hex_rgb("#D5E6F6")
    c_bright = hex_rgb("#EAF4FF")

    albedo = c_shadow * (1.0 - height[..., None]) + c_mid * height[..., None]
    albedo = albedo * (1.0 - sparkle[..., None] * 0.45) + c_bright * (sparkle[..., None] * 0.45)

    save_png("T_Winter_Snow_Albedo.png", albedo)
    save_png("T_Winter_Snow_Normal.png", height_to_normal(height, strength=2.6))


# ---------------------------------------------------------------------------
# 4. Glacial Crystalline Ice with Internal Frost Veins
# ---------------------------------------------------------------------------
def gen_ice_crystal():
    d1, edge, cid = voronoi_tileable(cells=5, seed=501, jitter=0.80, warp_amp=0.06)
    fnoise = fbm([6, 12, 24, 48], 515)
    vein = 1.0 - smoothstep(0.0, 0.075, edge)
    facet_h = smoothstep(0.0, 0.35, edge) * 0.55 + fnoise * 0.30 + cid * 0.15

    c_deep = hex_rgb("#4CAEE8")
    c_mid = hex_rgb("#82D4FF")
    c_vein = hex_rgb("#E2F6FF")

    albedo = c_deep * (1.0 - facet_h[..., None]) + c_mid * facet_h[..., None]
    albedo = albedo * (1.0 - vein[..., None] * 0.58) + c_vein * (vein[..., None] * 0.58)

    save_png("T_Winter_IceCrystal_Albedo.png", albedo)
    save_png("T_Winter_IceCrystal_Normal.png", height_to_normal(facet_h - vein * 0.18, strength=4.2))


# ---------------------------------------------------------------------------
# 5. Deep Arctic Fjord Water with Organic Flowing Wave Caustics
# ---------------------------------------------------------------------------
def gen_arctic_water():
    u = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]

    w1 = fbm([4, 8, 16], 601)
    d1, edge, _ = voronoi_tileable(cells=6, seed=612, jitter=0.85, warp_amp=0.11)
    caustic = 1.0 - smoothstep(0.0, 0.13, edge)
    waves = np.sin((u * 4.0 + w1 * 2.4) * math.tau) * 0.25 + np.cos((v * 3.0 - w1 * 2.0) * math.tau) * 0.25 + 0.5
    height = waves * 0.58 + w1 * 0.32 + caustic * 0.10

    c_deep = hex_rgb("#134770")
    c_mid = hex_rgb("#1F689C")
    c_crest = hex_rgb("#5BB4E8")

    albedo = c_deep * (1.0 - height[..., None]) + c_mid * height[..., None]
    albedo = albedo * (1.0 - caustic[..., None] * 0.28) + c_crest * (caustic[..., None] * 0.28)

    save_png("T_Winter_ArcticWater_Albedo.png", albedo)
    save_png("T_Winter_ArcticWater_Normal.png", height_to_normal(height, strength=3.0))


# ---------------------------------------------------------------------------
# 6. Warm Weathered Market Timber (Stalls, Cabins, Bunkers, Pedestals)
# ---------------------------------------------------------------------------
def gen_market_wood():
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]
    n1 = tileable_noise(8, 701)
    n2 = tileable_noise(24, 711)
    n3 = tileable_noise(64, 721)
    streaks = np.sin((v * 26.0 + n1 * 5.0 + n2 * 1.8) * math.pi) * 0.5 + 0.5
    h = streaks * 0.55 + n2 * 0.30 + n3 * 0.15

    # Neutral light-warm wood albedo so _BaseColor tinting multiplies cleanly without darkening!
    c_lo = hex_rgb("#C9B9AA")
    c_hi = hex_rgb("#F7EFE6")
    albedo = c_lo * (1.0 - h[..., None]) + c_hi * h[..., None]
    save_png("T_Winter_MarketWood_Albedo.png", albedo)
    save_png("T_Winter_MarketWood_Normal.png", height_to_normal(h, strength=2.8))


# ---------------------------------------------------------------------------
# 7. Plush Woven Felt & Sherpa Fleece (Santa Hats, Stockings, Backpacks, Awnings)
# ---------------------------------------------------------------------------
def gen_fabric_felt():
    u = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[None, :]
    v = np.linspace(0.0, 1.0, N, endpoint=False, dtype=np.float32)[:, None]
    weave = (np.sin(u * 48.0 * math.tau) * 0.5 + 0.5) * 0.35 + (np.sin(v * 48.0 * math.tau) * 0.5 + 0.5) * 0.35
    fuzz = fbm([16, 32, 64], 805)
    h = weave * 0.40 + fuzz * 0.60

    c_lo = hex_rgb("#D6D2D0")
    c_hi = hex_rgb("#FFFFFF")
    albedo = c_lo * (1.0 - h[..., None]) + c_hi * h[..., None]
    save_png("T_Winter_FabricFelt_Albedo.png", albedo)
    save_png("T_Winter_FabricFelt_Normal.png", height_to_normal(h, strength=2.4))


# ---------------------------------------------------------------------------
# 8. Stylized Evergreen Pine Needles (Decorated & Snowy Trees, Wreaths)
# ---------------------------------------------------------------------------
def gen_pine_needles():
    _, edge, cid = voronoi_tileable(cells=16, seed=901, jitter=0.88)
    n1 = fbm([12, 32, 64], 915)
    h = smoothstep(0.0, 0.45, edge) * 0.55 + n1 * 0.30 + cid * 0.15

    c_lo = hex_rgb("#B8CCC0")
    c_hi = hex_rgb("#F4FAF6")
    albedo = c_lo * (1.0 - h[..., None]) + c_hi * h[..., None]
    save_png("T_Winter_PineNeedles_Albedo.png", albedo)
    save_png("T_Winter_PineNeedles_Normal.png", height_to_normal(h, strength=3.4))


if __name__ == "__main__":
    print("[WINTER PBR] Generating 16 seamless 512x512 Albedo + Normal textures...")
    gen_cobble()
    gen_timber_plank()
    gen_snow()
    gen_ice_crystal()
    gen_arctic_water()
    gen_market_wood()
    gen_fabric_felt()
    gen_pine_needles()
    print("[WINTER PBR] Done! 16 textures written to", OUT_DIR)
