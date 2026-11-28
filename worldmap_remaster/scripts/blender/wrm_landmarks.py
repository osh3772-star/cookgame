"""Biome Signature Landmarks & Environmental Storytelling Props v3 (Section 10).

Upgraded to collectible fairytale diorama quality:
  - Onion Kingdom Royal Castle: ivory limestone + flared curved cobalt turret roofs, fluttering
    royal crimson banners, rose stained-glass window, flanking manicured topiaries & courtyard lamps
  - Waterwheel Mill: curved storybook roof, mossy stone base, spinning wooden wheel & flour crates
  - Crystal Minehead: carved rock cavern arch, timber trestle, ore cart spilling bright crystals
  - Sushi Torii Gate: curved overhanging Japanese kasagi roof beam & hanging glowing red lanterns
  - Giant Bioluminescent Toadstools: organic curved stems + gilled umbrella caps + recessed glow spots
  - Arcane Wizard Academy Spire: sculpted floating rock crag + twin crooked wizard spires + crystal ring
  - Cosmic Observatory: ribbed celestial dome + brass telescope + rotating golden orrery
  - Hot-Air Balloon: silky 20-segment gore-ribbed teardrop + glowing burner flame + sandbags!
"""
import math
import random
import bmesh
import bpy
from mathutils import Euler, Vector

from wrm_palette import PALETTE_HEX
from wrm_mesh_lib import (
    add_beveled_box,
    add_curved_gable_roof,
    add_cylinder,
    add_hip_roof,
    add_pitched_gable_roof,
    add_quad_sphere,
    finalize_mesh,
    get_or_create_material,
)


def add_flared_turret_roof(bm, center_xy, z_base, radius, height, segs=14, mat_idx=2):
    """Graceful curved fairytale spire roof (concave flare at eave -> slender pointed tip)."""
    cx, cy = center_xy
    profile = [
        (0.00, 1.18),
        (0.18, 0.92),
        (0.45, 0.62),
        (0.75, 0.30),
        (0.95, 0.09),
    ]
    rings = []
    for u, rm in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            ring.append(bm.verts.new((cx + math.cos(a) * radius * rm, cy + math.sin(a) * radius * rm, z_base + height * u)))
        rings.append(ring)
    v_top = bm.verts.new((cx, cy, z_base + height))
    v_bot = bm.verts.new((cx, cy, z_base + 0.02))
    for ri in range(len(rings) - 1):
        for s in range(segs):
            sj = (s + 1) % segs
            bm.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s])).material_index = mat_idx
    for s in range(segs):
        sj = (s + 1) % segs
        bm.faces.new((rings[-1][s], rings[-1][sj], v_top)).material_index = mat_idx
        bm.faces.new((rings[0][sj], rings[0][s], v_bot)).material_index = mat_idx


def build_onion_kingdom_castle(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """Fairytale Onion Kingdom Royal Palace (Hero Landmark — Home Valley Centerpiece!)."""
    m_stone = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_trim = get_or_create_material("MAT_WM_Castle_Trim", PALETTE_HEX["stone_castle_trim"], "plaster", tex_dir, "T_WM_Plaster")
    m_cobalt = get_or_create_material("MAT_WM_Roof_roof_cobalt", PALETTE_HEX["roof_cobalt"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_gold = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_banner = get_or_create_material("MAT_WM_Banner_Royal", PALETTE_HEX["banner_royal"], "fabric")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_dark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.80)
    m_hedge = get_or_create_material("MAT_WM_Leaf_foliage_mid", PALETTE_HEX["foliage_mid"], "foliage", tex_dir, "T_WM_Foliage")

    bm = bmesh.new()
    # 0=stone, 1=trim, 2=cobalt, 3=gold, 4=banner, 5=wood, 6=glass, 7=hedge
    # Two-tier grand ashlar courtyard plinth + royal entrance steps
    add_beveled_box(bm, (0.0, 0.0, 0.14 * scale), (2.90 * scale, 2.48 * scale, 0.36 * scale), bevel=0.045 * scale, segments=2, mat_idx=0)
    add_beveled_box(bm, (0.0, -1.26 * scale, 0.06 * scale), (1.10 * scale, 0.34 * scale, 0.14 * scale), bevel=0.02 * scale, segments=1, mat_idx=1)
    # Main sunlit ivory palace keep hall
    add_beveled_box(bm, (0.0, 0.12 * scale, 0.76 * scale), (1.84 * scale, 1.54 * scale, 0.98 * scale), bevel=0.04 * scale, segments=2, mat_idx=1)
    add_beveled_box(bm, (0.0, 0.12 * scale, 1.24 * scale), (1.96 * scale, 1.66 * scale, 0.10 * scale), bevel=0.02 * scale, segments=1, mat_idx=0)
    for mx in (-0.76, -0.38, 0.0, 0.38, 0.76):
        for sy in (-0.68, 0.92):
            add_beveled_box(bm, (mx * scale, sy * scale, 1.36 * scale), (0.20 * scale, 0.14 * scale, 0.18 * scale), bevel=0.015 * scale, segments=1, mat_idx=0)

    # Central Royal Keep Spire + Flared Cobalt Roof + Iconic Golden Onion Crown!
    add_cylinder(bm, (0.0, 0.16 * scale, 1.60 * scale), 0.60 * scale, 0.54 * scale, 0.78 * scale, segs=16, mat_idx=1)
    add_flared_turret_roof(bm, (0.0, 0.16 * scale), 1.94 * scale, 0.62 * scale, 0.62 * scale, segs=16, mat_idx=2)
    # Sculpted golden onion bulb + spire + royal crimson pennant
    add_quad_sphere(bm, (0.0, 0.16 * scale, 2.52 * scale), (0.30 * scale, 0.30 * scale, 0.24 * scale), subdiv=2, mat_idx=3)
    add_cylinder(bm, (0.0, 0.16 * scale, 2.86 * scale), 0.08 * scale, 0.015 * scale, 0.44 * scale, segs=10, mat_idx=3)
    add_beveled_box(bm, (0.20 * scale, 0.16 * scale, 2.94 * scale), (0.36 * scale, 0.025 * scale, 0.16 * scale), bevel=0.005 * scale, segments=1, mat_idx=4)

    # 4 Corner Fairytale Turrets with Flared Cobalt Cones, Gold Finials & Crimson Pennants!
    turrets = [
        (-1.08, -0.82, 1.32, 0.35),
        ( 1.08, -0.82, 1.32, 0.35),
        (-1.12,  1.00, 1.54, 0.40),
        ( 1.12,  1.00, 1.54, 0.40),
    ]
    for tx, ty, th, tr in turrets:
        add_cylinder(bm, (tx * scale, ty * scale, (th * 0.5 + 0.15) * scale), (tr * 1.06) * scale, tr * scale, th * scale, segs=14, mat_idx=0)
        add_cylinder(bm, (tx * scale, ty * scale, (th + 0.18) * scale), (tr * 1.20) * scale, (tr * 1.20) * scale, 0.11 * scale, segs=14, mat_idx=1)
        add_flared_turret_roof(bm, (tx * scale, ty * scale), (th + 0.22) * scale, tr * 1.12 * scale, 0.86 * scale, segs=14, mat_idx=2)
        add_cylinder(bm, (tx * scale, ty * scale, (th + 1.12) * scale), 0.022 * scale, 0.012 * scale, 0.24 * scale, segs=8, mat_idx=3)
        add_beveled_box(bm, ((tx + 0.14) * scale, ty * scale, (th + 1.18) * scale), (0.24 * scale, 0.020 * scale, 0.11 * scale), bevel=0.004 * scale, segments=1, mat_idx=4)
        # Warm glowing arched turret window
        add_beveled_box(bm, (tx * scale, (ty - tr) * scale, (th * 0.68 + 0.15) * scale), (0.12 * scale, 0.055 * scale, 0.24 * scale), bevel=0.012 * scale, segments=1, mat_idx=6)

    # Grand Gatehouse + Studded Oak Portcullis + Stained-Glass Rose Window + Flanking Topiaries!
    add_beveled_box(bm, (0.0, -0.76 * scale, 0.66 * scale), (1.02 * scale, 0.56 * scale, 0.94 * scale), bevel=0.035 * scale, segments=2, mat_idx=1)
    add_beveled_box(bm, (0.0, -1.03 * scale, 0.45 * scale), (0.50 * scale, 0.10 * scale, 0.58 * scale), bevel=0.02 * scale, segments=1, mat_idx=5)
    # Glowing circular rose window above gatehouse
    add_cylinder(bm, (0.0, -1.04 * scale, 0.94 * scale), 0.18 * scale, 0.18 * scale, 0.06 * scale, segs=14, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))
    add_cylinder(bm, (0.0, -1.06 * scale, 0.94 * scale), 0.13 * scale, 0.13 * scale, 0.04 * scale, segs=14, mat_idx=6, rot_euler=(math.radians(90.0), 0.0, 0.0))
    # Royal red banners + manicured spiral courtyard topiaries!
    for sx in (-0.38, 0.38):
        add_beveled_box(bm, (sx * scale, -1.06 * scale, 0.72 * scale), (0.15 * scale, 0.025 * scale, 0.44 * scale), bevel=0.005 * scale, segments=1, mat_idx=4)
        add_beveled_box(bm, (sx * scale, -1.06 * scale, 0.95 * scale), (0.20 * scale, 0.035 * scale, 0.03 * scale), bevel=0.005 * scale, segments=1, mat_idx=3)
    for sx in (-0.78, 0.78):
        # Royal trimmed courtyard topiary shrubs in stone planters
        add_cylinder(bm, (sx * scale, -1.16 * scale, 0.14 * scale), 0.14 * scale, 0.16 * scale, 0.18 * scale, segs=8, mat_idx=0)
        add_quad_sphere(bm, (sx * scale, -1.16 * scale, 0.34 * scale), (0.16 * scale, 0.16 * scale, 0.16 * scale), subdiv=2, mat_idx=7)
        add_quad_sphere(bm, (sx * scale, -1.16 * scale, 0.52 * scale), (0.11 * scale, 0.11 * scale, 0.11 * scale), subdiv=2, mat_idx=7)
    for wx in (-0.52, 0.52):
        add_beveled_box(bm, (wx * scale, -0.66 * scale, 0.92 * scale), (0.18 * scale, 0.06 * scale, 0.28 * scale), bevel=0.012 * scale, segments=1, mat_idx=6)

    return finalize_mesh(
        name,
        bm,
        [m_stone, m_trim, m_cobalt, m_gold, m_banner, m_wood, m_glass, m_hedge],
        collection,
        loc=loc,
        rot_z=rot_z,
        uv_scale=0.95,
        vcol_bottom_dark=0.70,
    )


def build_waterwheel_mill(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 3 Forest River Landmark: curved-roof timber mill + mossy stone foundation + spinning wheel."""
    m_wall = get_or_create_material("MAT_WM_Wall_wall_plaster_warm", PALETTE_HEX["wall_plaster_warm"], "plaster", tex_dir, "T_WM_Plaster")
    m_roof = get_or_create_material("MAT_WM_Roof_roof_forest", PALETTE_HEX["roof_forest"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.65)

    bm = bmesh.new()
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (1.42 * scale, 1.10 * scale, 0.38 * scale), bevel=0.03 * scale, segments=2, mat_idx=3)
    add_beveled_box(bm, (0.0, 0.0, 0.66 * scale), (1.26 * scale, 0.96 * scale, 0.68 * scale), bevel=0.025 * scale, segments=2, mat_idx=0)
    add_curved_gable_roof(bm, (0.0, 0.0), 0.98 * scale, 1.28 * scale, 0.98 * scale, 0.52 * scale, overhang=0.16 * scale, thickness=0.065 * scale, mat_idx=1, steps=4)
    add_beveled_box(bm, (0.0, 0.0, 1.54 * scale), (1.60 * scale, 0.095 * scale, 0.075 * scale), bevel=0.015 * scale, segments=1, mat_idx=2)
    add_beveled_box(bm, (0.0, -0.50 * scale, 0.66 * scale), (0.28 * scale, 0.06 * scale, 0.26 * scale), bevel=0.01 * scale, segments=1, mat_idx=4)
    add_beveled_box(bm, (-0.38 * scale, 0.22 * scale, 1.44 * scale), (0.22 * scale, 0.22 * scale, 0.58 * scale), bevel=0.018 * scale, segments=1, mat_idx=3)
    house = finalize_mesh(f"{name}_Mill", bm, [m_wall, m_roof, m_wood, m_stone, m_glass], collection, loc=loc, rot_z=rot_z, uv_scale=1.2)

    bm_w = bmesh.new()
    add_cylinder(bm_w, (0.0, 0.0, 0.0), 0.11 * scale, 0.11 * scale, 0.34 * scale, segs=12, mat_idx=0, rot_euler=(0.0, math.radians(90.0), 0.0))
    r = 0.56 * scale
    for i in range(10):
        a = (i / 10.0) * math.pi * 2.0
        cy = math.cos(a) * r
        cz = math.sin(a) * r
        add_beveled_box(bm_w, (0.0, cy * 0.5, cz * 0.5), (0.06 * scale, r, 0.05 * scale), bevel=0.008 * scale, segments=1, mat_idx=0, rot_euler=(a, 0.0, 0.0))
        add_beveled_box(bm_w, (0.0, cy, cz), (0.28 * scale, 0.14 * scale, 0.048 * scale), bevel=0.008 * scale, segments=1, mat_idx=0, rot_euler=(a + 1.57, 0.0, 0.0))

    wheel_off = Euler((0.0, 0.0, rot_z), "XYZ").to_matrix() @ Vector((0.82 * scale, 0.0, 0.46 * scale))
    wheel = finalize_mesh(f"WM_Anim_Waterwheel_{name}", bm_w, m_wood, collection, loc=Vector(loc) + wheel_off, rot_z=rot_z, uv_scale=1.5)
    return [house, wheel]


def build_minehead_landmark(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 2 Crystal Mine Landmark: rocky tunnel cavern, timber A-frame hoist, glowing ore cart & lanterns."""
    m_wood = get_or_create_material("MAT_WM_Mine_Timber", PALETTE_HEX["mine_timber"], "timber", tex_dir, "T_WM_WoodPlank")
    m_iron = get_or_create_material("MAT_WM_Iron", PALETTE_HEX["iron_dark"], "chrome")
    m_rock = get_or_create_material("MAT_WM_Mine_Rock", PALETTE_HEX["mine_rock"], "rock", tex_dir, "T_WM_CliffRock")
    m_crys = get_or_create_material("MAT_WM_Crystal_crystal_cyan", PALETTE_HEX["crystal_cyan"], "crystal", emission_hex=PALETTE_HEX["crystal_cyan"], emission_strength=1.65)
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.8)

    bm = bmesh.new()
    for sx in (-0.46, 0.46):
        add_beveled_box(bm, (sx * scale, 0.0, 0.58 * scale), (0.15 * scale, 0.15 * scale, 1.22 * scale), bevel=0.015 * scale, segments=1, mat_idx=0)
        add_beveled_box(bm, (sx * scale, 0.46 * scale, 0.56 * scale), (0.13 * scale, 0.13 * scale, 1.32 * scale), bevel=0.012 * scale, segments=1, mat_idx=0, rot_euler=(math.radians(34.0), 0.0, 0.0))
    add_beveled_box(bm, (0.0, 0.0, 1.18 * scale), (1.18 * scale, 0.24 * scale, 0.18 * scale), bevel=0.018 * scale, segments=1, mat_idx=0)
    # Hanging mine entrance lantern!
    add_quad_sphere(bm, (0.36 * scale, -0.14 * scale, 1.00 * scale), (0.068 * scale, 0.068 * scale, 0.088 * scale), subdiv=1, mat_idx=4)
    add_cylinder(bm, (0.0, 0.0, 1.32 * scale), 0.26 * scale, 0.26 * scale, 0.085 * scale, segs=16, mat_idx=1, rot_euler=(0.0, math.radians(90.0), 0.0))
    for ty in (-0.90, -0.62, -0.34, -0.06):
        add_beveled_box(bm, (0.0, ty * scale, 0.03 * scale), (0.68 * scale, 0.095 * scale, 0.045 * scale), bevel=0.006 * scale, segments=1, mat_idx=0)
    for rx in (-0.23, 0.23):
        add_beveled_box(bm, (rx * scale, -0.48 * scale, 0.065 * scale), (0.042 * scale, 1.02 * scale, 0.038 * scale), bevel=0.004 * scale, segments=1, mat_idx=1)
    # Ore cart overflowing with glowing cyan crystal spires
    add_beveled_box(bm, (0.0, -0.58 * scale, 0.25 * scale), (0.48 * scale, 0.58 * scale, 0.30 * scale), bevel=0.022 * scale, segments=2, mat_idx=1)
    for cx, cy, ch in ((-0.09, -0.60, 0.32), (0.10, -0.54, 0.36), (0.0, -0.64, 0.28), (-0.04, -0.48, 0.26)):
        add_cylinder(bm, (cx * scale, cy * scale, (0.39 + ch * 0.35) * scale), 0.085 * scale, 0.012 * scale, ch * scale, segs=6, mat_idx=3, rot_euler=(0.18, -0.15, cx * 4.0))
    # Sculpted sandstone canyon crag backdrop + dark cavern mouth
    add_quad_sphere(bm, (0.0, 0.72 * scale, 0.56 * scale), (1.05 * scale, 0.76 * scale, 0.74 * scale), subdiv=2, mat_idx=2, noise_amp=0.16, seed=42)
    add_quad_sphere(bm, (-0.65 * scale, 0.55 * scale, 0.36 * scale), (0.58 * scale, 0.48 * scale, 0.46 * scale), subdiv=2, mat_idx=2, noise_amp=0.14, seed=43)
    add_beveled_box(bm, (0.0, 0.18 * scale, 0.45 * scale), (0.76 * scale, 0.24 * scale, 0.88 * scale), bevel=0.02 * scale, segments=1, mat_idx=1)

    return finalize_mesh(name, bm, [m_wood, m_iron, m_rock, m_crys, m_glow], collection, loc=loc, rot_z=rot_z, uv_scale=1.3)


def build_sushi_torii_and_lanterns(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 4 Lantern Sushi City Landmark: grand curved vermilion Torii gate + glowing chochin lanterns."""
    m_red = get_or_create_material("MAT_WM_Torii_Red", PALETTE_HEX["marsh_pagoda_red"], "paint")
    m_roof = get_or_create_material("MAT_WM_Roof_marsh_pagoda_roof", PALETTE_HEX["marsh_pagoda_roof"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=2.0)
    m_gold = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")

    bm = bmesh.new()
    for sx in (-0.72, 0.72):
        add_cylinder(bm, (sx * scale, 0.0, 0.14 * scale), 0.16 * scale, 0.13 * scale, 0.28 * scale, segs=12, mat_idx=2)
        add_cylinder(bm, (sx * scale, 0.0, 0.88 * scale), 0.105 * scale, 0.088 * scale, 1.48 * scale, segs=12, mat_idx=0)
    add_beveled_box(bm, (0.0, 0.0, 1.32 * scale), (1.84 * scale, 0.13 * scale, 0.12 * scale), bevel=0.015 * scale, segments=1, mat_idx=0)
    # Central calligraphy plaque between beams
    add_beveled_box(bm, (0.0, 0.0, 1.48 * scale), (0.24 * scale, 0.14 * scale, 0.24 * scale), bevel=0.012 * scale, segments=1, mat_idx=4)
    add_beveled_box(bm, (0.0, 0.0, 1.62 * scale), (2.15 * scale, 0.20 * scale, 0.15 * scale), bevel=0.022 * scale, segments=2, mat_idx=1)
    for sx in (-1.08, 1.08):
        add_beveled_box(bm, (sx * scale, 0.0, 1.68 * scale), (0.34 * scale, 0.20 * scale, 0.12 * scale), bevel=0.016 * scale, segments=1, mat_idx=1, rot_euler=(0.0, math.radians(-20.0 * (1 if sx > 0 else -1)), 0.0))
    for lx in (-0.46, 0.46):
        add_quad_sphere(bm, (lx * scale, 0.0, 1.12 * scale), (0.12 * scale, 0.12 * scale, 0.16 * scale), subdiv=2, mat_idx=3)
    return finalize_mesh(name, bm, [m_red, m_roof, m_stone, m_glow, m_gold], collection, loc=loc, rot_z=rot_z, uv_scale=1.4)


def build_giant_mushroom_cluster(name: str, collection, loc, scale=1.0, seed=1):
    """Sculpted fairytale swamp mushrooms with curved tapered stems, smooth umbrella caps,
    radial underside gills, and soft bioluminescent inset spots (ZERO lumpy spheres!)."""
    rng = random.Random(seed)
    m_stem = get_or_create_material("MAT_WM_Mush_Stem", PALETTE_HEX["wall_cream"], "plaster")
    m_gill = get_or_create_material("MAT_WM_Mush_Gill", "#E8C8A0", "plaster")
    m_cap = get_or_create_material("MAT_WM_Mush_Cap", PALETTE_HEX["mushroom_cap"], "paint")
    m_spot = get_or_create_material("MAT_WM_Mush_Glow", PALETTE_HEX["mushroom_glow"], "glass", emission_hex=PALETTE_HEX["mushroom_glow"], emission_strength=1.45)

    bm = bmesh.new()
    specs = [
        (0.0, 0.0, 0.72, 0.46, 0.08, -0.06),
        (0.42, 0.22, 0.44, 0.30, -0.14, 0.10),
        (-0.36, 0.26, 0.34, 0.23, 0.16, 0.12),
    ]
    for mx, my, mh, mr, tx, ty in specs:
        # Curved smooth tapered stalk (2 stacked segments)
        add_cylinder(bm, (mx * scale, my * scale, mh * 0.25 * scale), mr * 0.34 * scale, mr * 0.24 * scale, mh * 0.52 * scale, segs=12, mat_idx=0, rot_euler=(tx, ty, 0.0))
        add_cylinder(bm, ((mx + ty * 0.15) * scale, (my - tx * 0.15) * scale, mh * 0.68 * scale), mr * 0.24 * scale, mr * 0.18 * scale, mh * 0.46 * scale, segs=12, mat_idx=0, rot_euler=(-tx * 0.5, -ty * 0.5, 0.0))
        # Lathed smooth mushroom umbrella cap (16-seg silky dome + recessed gill underside!)
        cx = (mx + ty * 0.12) * scale
        cy = (my - tx * 0.12) * scale
        cz = mh * 0.90 * scale
        segs = 16
        cap_prof = [
            (0.00, 0.94, 1),   # underside gill rim
            (0.03, 1.02, 2),   # curved rolled cap edge
            (0.14, 0.96, 2),
            (0.28, 0.78, 2),
            (0.40, 0.50, 2),
            (0.47, 0.20, 2),
        ]
        rings = []
        for pz, pr, _ in cap_prof:
            ring = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                wob = 1.0 + 0.04 * math.sin(a * 3.0 + seed)
                ring.append(bm.verts.new((cx + math.cos(a) * mr * pr * wob * scale, cy + math.sin(a) * mr * pr * wob * scale, cz + mr * pz * scale)))
            rings.append(ring)
        v_top = bm.verts.new((cx, cy, cz + mr * 0.50 * scale))
        v_gill = bm.verts.new((cx, cy, cz + mr * 0.06 * scale))
        for ri in range(len(rings) - 1):
            mi = cap_prof[ri + 1][2]
            for s in range(segs):
                sj = (s + 1) % segs
                bm.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s])).material_index = mi
        for s in range(segs):
            sj = (s + 1) % segs
            bm.faces.new((rings[-1][s], rings[-1][sj], v_top)).material_index = 2
            bm.faces.new((rings[0][sj], rings[0][s], v_gill)).material_index = 1
        # Soft flush bioluminescent spots around dome
        for si in range(5):
            a = (si / 5.0) * math.pi * 2.0 + rng.uniform(-0.25, 0.25)
            add_quad_sphere(
                bm,
                (cx + math.cos(a) * mr * 0.58 * scale, cy + math.sin(a) * mr * 0.58 * scale, cz + mr * 0.32 * scale),
                (mr * 0.13 * scale, mr * 0.13 * scale, mr * 0.06 * scale),
                subdiv=1,
                mat_idx=3,
            )
    return finalize_mesh(name, bm, [m_stem, m_gill, m_cap, m_spot], collection, loc=loc, rot_z=rng.uniform(0, 6.28), sharp_angle_deg=50.0)


def build_arcane_wizard_spire(name: str, collection, loc, scale=1.0, tex_dir=None):
    """World 5/7 Hero Landmark: Fairytale Twin-Spire Wizard Academy + animated orbiting amethyst ring!"""
    m_stone = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_trim = get_or_create_material("MAT_WM_Castle_Trim", PALETTE_HEX["stone_castle_trim"], "plaster", tex_dir, "T_WM_Plaster")
    m_roof = get_or_create_material("MAT_WM_Roof_wizard_roof", PALETTE_HEX["wizard_roof"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_gold = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_crys = get_or_create_material("MAT_WM_Crystal_crystal_amethyst", PALETTE_HEX["crystal_amethyst"], "crystal", emission_hex=PALETTE_HEX["crystal_amethyst"], emission_strength=1.9)
    m_glow = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=1.0)

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.28 * scale), 1.00 * scale, 0.84 * scale, 0.58 * scale, segs=12, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 1.12 * scale), 0.72 * scale, 0.56 * scale, 1.22 * scale, segs=12, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 1.76 * scale), 0.78 * scale, 0.78 * scale, 0.12 * scale, segs=12, mat_idx=3)
    # Whimsical flared tilted wizard hat spire
    add_flared_turret_roof(bm, (0.0, 0.0), 1.80 * scale, 0.78 * scale, 1.42 * scale, segs=14, mat_idx=2)
    add_quad_sphere(bm, (0.0, 0.0, 3.28 * scale), (0.15 * scale, 0.15 * scale, 0.15 * scale), subdiv=2, mat_idx=4)
    # Attached side apprentice turret for richer silhouette!
    add_cylinder(bm, (0.76 * scale, -0.24 * scale, 0.72 * scale), 0.36 * scale, 0.32 * scale, 1.05 * scale, segs=10, mat_idx=0)
    add_flared_turret_roof(bm, (0.76 * scale, -0.24 * scale), 1.22 * scale, 0.42 * scale, 0.72 * scale, segs=10, mat_idx=2)
    add_quad_sphere(bm, (0.76 * scale, -0.24 * scale, 1.98 * scale), (0.08 * scale, 0.08 * scale, 0.08 * scale), subdiv=1, mat_idx=4)
    # Warm glowing wizard windows around main keep
    for wi in range(4):
        wa = wi * math.pi * 0.5
        add_beveled_box(bm, (math.cos(wa) * 0.62 * scale, math.sin(wa) * 0.62 * scale, 1.20 * scale), (0.16 * scale, 0.16 * scale, 0.34 * scale), bevel=0.015 * scale, segments=1, mat_idx=5, rot_euler=(0.0, 0.0, wa))
    tower = finalize_mesh(f"{name}_Spire", bm, [m_stone, m_trim, m_roof, m_gold, m_crys, m_glow], collection, loc=loc, uv_scale=1.1)

    bm_r = bmesh.new()
    for i in range(6):
        a = (i / 6.0) * math.pi * 2.0
        add_cylinder(bm_r, (math.cos(a) * 1.18 * scale, math.sin(a) * 1.18 * scale, 0.0), 0.11 * scale, 0.02 * scale, 0.40 * scale, segs=6, mat_idx=0)
        add_beveled_box(bm_r, (math.cos(a + 0.52) * 1.18 * scale, math.sin(a + 0.52) * 1.18 * scale, 0.0), (0.58 * scale, 0.05 * scale, 0.05 * scale), bevel=0.008 * scale, segments=1, mat_idx=1, rot_euler=(0.0, 0.0, a + 0.52 + 1.57))
    ring = finalize_mesh(f"WM_Anim_ArcaneRing_{name}", bm_r, [m_crys, m_gold], collection, loc=Vector(loc) + Vector((0.0, 0.0, 2.08 * scale)))
    return [tower, ring]


def build_cosmic_observatory(name: str, collection, loc, scale=1.0, tex_dir=None):
    """World 6/8 Hero Landmark: Starlight Brass Observatory Dome + Telescope + Rotating Golden Orrery!"""
    m_base = get_or_create_material("MAT_WM_Cosmos_Stone", PALETTE_HEX["cosmos_ground"], "rock", tex_dir, "T_WM_StarStone")
    m_dome = get_or_create_material("MAT_WM_Cosmos_Dome", PALETTE_HEX["cosmos_dome"], "roof_metal")
    m_gold = get_or_create_material("MAT_WM_Cosmos_Gold", PALETTE_HEX["cosmos_gold"], "brass")
    m_glow = get_or_create_material("MAT_WM_Cosmos_Glow", PALETTE_HEX["cosmos_glow"], "glass", emission_hex=PALETTE_HEX["cosmos_glow"], emission_strength=2.1)

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.38 * scale), 1.14 * scale, 1.00 * scale, 0.82 * scale, segs=16, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.82 * scale), 1.10 * scale, 1.10 * scale, 0.14 * scale, segs=16, mat_idx=2)
    add_quad_sphere(bm, (0.0, 0.0, 0.88 * scale), (0.98 * scale, 0.98 * scale, 0.90 * scale), subdiv=3, mat_idx=1)
    add_cylinder(bm, (0.0, -0.82 * scale, 1.54 * scale), 0.24 * scale, 0.17 * scale, 1.16 * scale, segs=14, mat_idx=2, rot_euler=(math.radians(52.0), 0.0, 0.0))
    add_cylinder(bm, (0.0, -1.30 * scale, 1.92 * scale), 0.19 * scale, 0.19 * scale, 0.09 * scale, segs=14, mat_idx=3, rot_euler=(math.radians(52.0), 0.0, 0.0))
    obs = finalize_mesh(f"{name}_Dome", bm, [m_base, m_dome, m_gold, m_glow], collection, loc=loc, uv_scale=1.0)

    bm_o = bmesh.new()
    add_quad_sphere(bm_o, (0.0, 0.0, 0.0), (0.22 * scale, 0.22 * scale, 0.22 * scale), subdiv=2, mat_idx=1)
    for i in range(14):
        a = (i / 14.0) * math.pi * 2.0
        add_beveled_box(bm_o, (math.cos(a) * 0.88 * scale, math.sin(a) * 0.88 * scale, 0.0), (0.42 * scale, 0.048 * scale, 0.048 * scale), bevel=0.008 * scale, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, a + 1.57))
    for pa, pr in ((0.4, 0.13), (2.5, 0.16), (4.6, 0.11)):
        add_quad_sphere(bm_o, (math.cos(pa) * 0.88 * scale, math.sin(pa) * 0.88 * scale, 0.0), (pr * scale, pr * scale, pr * scale), subdiv=2, mat_idx=1)
    orrery = finalize_mesh(f"WM_Anim_Orrery_{name}", bm_o, [m_gold, m_glow], collection, loc=Vector(loc) + Vector((0.0, 0.0, 2.38 * scale)))
    return [obs, orrery]


def build_wooden_pier(name: str, collection, loc, rot_z=0.0, length=3.0, width=1.1, tex_dir=None):
    """Wooden fishing pier with weathered planks, pilings, rope cleats & glowing dock post lantern!"""
    m_wood = get_or_create_material("MAT_WM_Pier_Wood", PALETTE_HEX["beach_pier_wood"], "timber", tex_dir, "T_WM_WoodPlank")
    m_post = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.7)
    bm = bmesh.new()
    n_planks = max(6, int(length / 0.24))
    for i in range(n_planks):
        py = (i + 0.5) * (length / n_planks)
        add_beveled_box(bm, (0.0, py, 0.18), (width, (length / n_planks) * 0.86, 0.068), bevel=0.008, segments=1, mat_idx=0)
    for sx in (-width * 0.36, width * 0.36):
        add_beveled_box(bm, (sx, length * 0.5, 0.10), (0.095, length, 0.095), bevel=0.01, segments=1, mat_idx=1)
    for py in (0.25, length * 0.5, length - 0.18):
        for sx in (-width * 0.44, width * 0.44):
            add_cylinder(bm, (sx, py, 0.04), 0.080, 0.070, 0.98, segs=8, mat_idx=1)
    # Warm glowing bollard lantern on front-right pier post!
    add_quad_sphere(bm, (width * 0.44, length - 0.18, 0.56), (0.072, 0.072, 0.092), subdiv=1, mat_idx=2)
    return finalize_mesh(name, bm, [m_wood, m_post, m_glow], collection, loc=loc, rot_z=rot_z, uv_scale=1.4)


def build_sandcastle_prop(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Playful miniature beach sandcastle with 4 turreted towers, arched doorway & tiny red flag."""
    m_sand = get_or_create_material("MAT_WM_Beach_Sand", PALETTE_HEX["beach_sand"], "sand", tex_dir, "T_WM_SandBeach")
    m_flag = get_or_create_material("MAT_WM_Awning_awning_red", PALETTE_HEX["awning_red"], "fabric")
    bm = bmesh.new()
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (0.72 * scale, 0.72 * scale, 0.34 * scale), bevel=0.03 * scale, segments=2, mat_idx=0)
    for sx in (-0.32, 0.32):
        for sy in (-0.32, 0.32):
            add_cylinder(bm, (sx * scale, sy * scale, 0.28 * scale), 0.14 * scale, 0.12 * scale, 0.56 * scale, segs=12, mat_idx=0)
            add_cylinder(bm, (sx * scale, sy * scale, 0.62 * scale), 0.15 * scale, 0.02 * scale, 0.20 * scale, segs=12, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.44 * scale), 0.18 * scale, 0.14 * scale, 0.38 * scale, segs=12, mat_idx=0)
    add_beveled_box(bm, (0.11 * scale, 0.0, 0.76 * scale), (0.22 * scale, 0.025 * scale, 0.13 * scale), bevel=0.004 * scale, segments=1, mat_idx=1)
    return finalize_mesh(name, bm, [m_sand, m_flag], collection, loc=loc, rot_z=0.4, uv_scale=1.6)


def build_channel_buoy(name: str, collection, loc, scale=1.0):
    """Bobbing red-and-white maritime navigation buoy with glowing beacon top."""
    m_red = get_or_create_material("MAT_WM_LH_Red", PALETTE_HEX["beach_lighthouse_red"], "paint")
    m_white = get_or_create_material("MAT_WM_LH_White", PALETTE_HEX["beach_lighthouse_white"], "paint")
    m_glow = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=1.6)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.06 * scale), 0.26 * scale, 0.22 * scale, 0.22 * scale, segs=14, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.24 * scale), 0.18 * scale, 0.12 * scale, 0.20 * scale, segs=14, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.42 * scale), 0.10 * scale, 0.05 * scale, 0.20 * scale, segs=12, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, 0.56 * scale), (0.075 * scale, 0.075 * scale, 0.075 * scale), subdiv=2, mat_idx=2)
    return finalize_mesh(f"WM_Anim_Buoy_{name}", bm, [m_red, m_white, m_glow], collection, loc=loc)


def build_hot_air_balloon(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Silky 20-segment gore-ribbed teardrop hot-air balloon + glowing burner flame + sandbags!"""
    m_red = get_or_create_material("MAT_WM_Awning_awning_red", PALETTE_HEX["awning_red"], "fabric")
    m_yel = get_or_create_material("MAT_WM_Truck_Yellow", PALETTE_HEX["truck_accent_yellow"], "fabric")
    m_blu = get_or_create_material("MAT_WM_Awning_awning_blue", PALETTE_HEX["awning_blue"], "fabric")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_flame = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=2.2)

    bm = bmesh.new()
    # Wicker basket + brass rim + 4 sandbags + rope rigging + glowing burner flame!
    add_beveled_box(bm, (0.0, 0.0, 0.18 * scale), (0.44 * scale, 0.44 * scale, 0.34 * scale), bevel=0.038 * scale, segments=2, mat_idx=3)
    add_beveled_box(bm, (0.0, 0.0, 0.36 * scale), (0.48 * scale, 0.48 * scale, 0.05 * scale), bevel=0.015 * scale, segments=1, mat_idx=4)
    for sx in (-0.24, 0.24):
        add_quad_sphere(bm, (sx * scale, 0.0, 0.26 * scale), (0.055 * scale, 0.055 * scale, 0.075 * scale), subdiv=1, mat_idx=3)
    for sx in (-0.18, 0.18):
        for sy in (-0.18, 0.18):
            add_cylinder(bm, (sx * scale, sy * scale, 0.56 * scale), 0.014 * scale, 0.014 * scale, 0.44 * scale, segs=6, mat_idx=3)
    add_cylinder(bm, (0.0, 0.0, 0.78 * scale), 0.23 * scale, 0.25 * scale, 0.09 * scale, segs=18, mat_idx=4)
    add_quad_sphere(bm, (0.0, 0.0, 0.68 * scale), (0.085 * scale, 0.085 * scale, 0.11 * scale), subdiv=2, mat_idx=5)

    segs = 20
    profile = [
        (0.82, 0.24), (0.96, 0.38), (1.15, 0.56), (1.38, 0.72),
        (1.62, 0.80), (1.86, 0.77), (2.06, 0.65), (2.20, 0.46), (2.29, 0.22),
    ]
    rings = []
    for pz, pr in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            rib = 1.0 + 0.038 * abs(math.sin(s * math.pi / 2.0))
            ring.append(bm.verts.new((math.cos(a) * pr * rib * scale, math.sin(a) * pr * rib * scale, pz * scale)))
        rings.append(ring)
    v_bot = bm.verts.new((0.0, 0.0, 0.80 * scale))
    v_top = bm.verts.new((0.0, 0.0, 2.34 * scale))
    for ri in range(len(rings) - 1):
        for s in range(segs):
            sj = (s + 1) % segs
            f = bm.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s]))
            f.material_index = 1 if ri == 4 else ((s // 2) % 3)
    for s in range(segs):
        sj = (s + 1) % segs
        bm.faces.new((rings[-1][s], rings[-1][sj], v_top)).material_index = 4
        bm.faces.new((rings[0][sj], rings[0][s], v_bot)).material_index = 4
    add_quad_sphere(bm, (0.0, 0.0, 2.37 * scale), (0.065 * scale, 0.065 * scale, 0.065 * scale), subdiv=1, mat_idx=4)

    return finalize_mesh(f"WM_Anim_Balloon_{name}", bm, [m_red, m_yel, m_blu, m_wood, m_brass, m_flame], collection, loc=loc, sharp_angle_deg=None)
