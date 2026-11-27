"""Biome Signature Landmarks & Environmental Storytelling Props (Section 10).

All landmarks are parameterized bmesh generators with clean UVs, vertex color AO, beveled forms,
and distinct animated pivots (`WM_Anim_*`) driven by WorldMapAmbientAnimator in Unity.
"""
import math
import random
import bmesh
import bpy
from mathutils import Euler, Vector

from wrm_palette import PALETTE_HEX
from wrm_mesh_lib import (
    add_beveled_box,
    add_cylinder,
    add_hip_roof,
    add_pitched_gable_roof,
    add_quad_sphere,
    finalize_mesh,
    get_or_create_material,
)


def build_onion_kingdom_castle(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """Grand Onion Kingdom Royal Castle (Tutorial / Home Valley Hero Landmark)."""
    m_stone = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_trim = get_or_create_material("MAT_WM_Castle_Trim", PALETTE_HEX["stone_castle_trim"], "plaster", tex_dir, "T_WM_Plaster")
    m_cobalt = get_or_create_material("MAT_WM_Roof_roof_cobalt", PALETTE_HEX["roof_cobalt"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_gold = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_banner = get_or_create_material("MAT_WM_Banner_Royal", PALETTE_HEX["banner_royal"], "fabric")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_dark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.65)

    bm = bmesh.new()
    # 0=stone, 1=trim, 2=cobalt, 3=gold, 4=banner, 5=wood, 6=glass
    # Tiered ashlar courtyard base plinth
    add_beveled_box(bm, (0.0, 0.0, 0.14 * scale), (2.75 * scale, 2.35 * scale, 0.34 * scale), bevel=0.04 * scale, segments=2, mat_idx=0)
    # Main keep hall
    add_beveled_box(bm, (0.0, 0.12 * scale, 0.72 * scale), (1.75 * scale, 1.48 * scale, 0.92 * scale), bevel=0.04 * scale, segments=2, mat_idx=0)
    # Upper stone cornice belt + crenelated merlons along front & sides
    add_beveled_box(bm, (0.0, 0.12 * scale, 1.18 * scale), (1.86 * scale, 1.58 * scale, 0.09 * scale), bevel=0.02 * scale, segments=1, mat_idx=1)
    for mx in (-0.72, -0.36, 0.0, 0.36, 0.72):
        for sy in (-0.64, 0.88):
            add_beveled_box(bm, (mx * scale, sy * scale, 1.29 * scale), (0.20 * scale, 0.14 * scale, 0.16 * scale), bevel=0.015 * scale, segments=1, mat_idx=1)

    # Central Royal Keep Spire + Golden Onion Dome Crown!
    add_cylinder(bm, (0.0, 0.16 * scale, 1.54 * scale), 0.56 * scale, 0.52 * scale, 0.72 * scale, segs=14, mat_idx=1)
    add_cylinder(bm, (0.0, 0.16 * scale, 2.02 * scale), 0.64 * scale, 0.18 * scale, 0.42 * scale, segs=14, mat_idx=2)
    # Iconic golden onion dome topper!
    add_quad_sphere(bm, (0.0, 0.16 * scale, 2.30 * scale), (0.30 * scale, 0.30 * scale, 0.24 * scale), subdiv=2, mat_idx=3)
    add_cylinder(bm, (0.0, 0.16 * scale, 2.60 * scale), 0.09 * scale, 0.015 * scale, 0.38 * scale, segs=10, mat_idx=3)

    # 4 Corner Turrets with Cobalt Conical Roofs & Gold Pennants
    turrets = [
        (-1.02, -0.78, 1.24, 0.34),
        ( 1.02, -0.78, 1.24, 0.34),
        (-1.08,  0.96, 1.44, 0.38),
        ( 1.08,  0.96, 1.44, 0.38),
    ]
    for tx, ty, th, tr in turrets:
        add_cylinder(bm, (tx * scale, ty * scale, (th * 0.5 + 0.15) * scale), (tr * 1.06) * scale, tr * scale, th * scale, segs=12, mat_idx=0)
        add_cylinder(bm, (tx * scale, ty * scale, (th + 0.18) * scale), (tr * 1.18) * scale, (tr * 1.18) * scale, 0.10 * scale, segs=12, mat_idx=1)
        add_cylinder(bm, (tx * scale, ty * scale, (th + 0.56) * scale), (tr * 1.24) * scale, 0.03 * scale, 0.72 * scale, segs=12, mat_idx=2)
        add_quad_sphere(bm, (tx * scale, ty * scale, (th + 0.94) * scale), (0.06 * scale, 0.06 * scale, 0.06 * scale), subdiv=1, mat_idx=3)
        # Turret glowing slit window
        add_beveled_box(bm, (tx * scale, (ty - tr) * scale, (th * 0.68 + 0.15) * scale), (0.11 * scale, 0.05 * scale, 0.22 * scale), bevel=0.01 * scale, segments=1, mat_idx=6)

    # Grand Arched Front Gatehouse & Portcullis (-Y face)
    add_beveled_box(bm, (0.0, -0.72 * scale, 0.62 * scale), (0.94 * scale, 0.52 * scale, 0.86 * scale), bevel=0.03 * scale, segments=2, mat_idx=1)
    add_beveled_box(bm, (0.0, -0.96 * scale, 0.44 * scale), (0.48 * scale, 0.10 * scale, 0.56 * scale), bevel=0.02 * scale, segments=1, mat_idx=5)
    # Royal red banners flanking the gate
    for sx in (-0.36, 0.36):
        add_beveled_box(bm, (sx * scale, -0.99 * scale, 0.74 * scale), (0.14 * scale, 0.025 * scale, 0.42 * scale), bevel=0.005 * scale, segments=1, mat_idx=4)
        add_beveled_box(bm, (sx * scale, -0.99 * scale, 0.96 * scale), (0.18 * scale, 0.035 * scale, 0.03 * scale), bevel=0.005 * scale, segments=1, mat_idx=3)
    # Warm glowing palace windows
    for wx in (-0.48, 0.48):
        add_beveled_box(bm, (wx * scale, -0.63 * scale, 0.86 * scale), (0.18 * scale, 0.06 * scale, 0.26 * scale), bevel=0.012 * scale, segments=1, mat_idx=6)

    return finalize_mesh(
        name,
        bm,
        [m_stone, m_trim, m_cobalt, m_gold, m_banner, m_wood, m_glass],
        collection,
        loc=loc,
        rot_z=rot_z,
        uv_scale=0.9,
        vcol_bottom_dark=0.72,
    )


def build_waterwheel_mill(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 3 Forest River Landmark: timber mill house + animated spinning wooden waterwheel!"""
    m_wall = get_or_create_material("MAT_WM_Wall_wall_plaster_warm", PALETTE_HEX["wall_plaster_warm"], "plaster", tex_dir, "T_WM_Plaster")
    m_roof = get_or_create_material("MAT_WM_Roof_roof_forest", PALETTE_HEX["roof_forest"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.55)

    bm = bmesh.new()
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (1.35 * scale, 1.05 * scale, 0.36 * scale), bevel=0.03 * scale, segments=2, mat_idx=3)
    add_beveled_box(bm, (0.0, 0.0, 0.64 * scale), (1.22 * scale, 0.94 * scale, 0.66 * scale), bevel=0.025 * scale, segments=2, mat_idx=0)
    add_pitched_gable_roof(bm, (0.0, 0.0), 0.96 * scale, 1.24 * scale, 0.96 * scale, 0.48 * scale, overhang=0.14 * scale, thickness=0.06 * scale, mat_idx=1)
    add_beveled_box(bm, (0.0, 0.0, 1.48 * scale), (1.52 * scale, 0.09 * scale, 0.07 * scale), bevel=0.015 * scale, segments=1, mat_idx=2)
    # Warm windows & stone chimney
    add_beveled_box(bm, (0.0, -0.48 * scale, 0.64 * scale), (0.26 * scale, 0.06 * scale, 0.24 * scale), bevel=0.01 * scale, segments=1, mat_idx=4)
    add_beveled_box(bm, (-0.36 * scale, 0.20 * scale, 1.38 * scale), (0.20 * scale, 0.20 * scale, 0.54 * scale), bevel=0.018 * scale, segments=1, mat_idx=3)
    house = finalize_mesh(f"{name}_Mill", bm, [m_wall, m_roof, m_wood, m_stone, m_glass], collection, loc=loc, rot_z=rot_z, uv_scale=1.2)

    # Separate spinning waterwheel on +X side!
    bm_w = bmesh.new()
    add_cylinder(bm_w, (0.0, 0.0, 0.0), 0.10 * scale, 0.10 * scale, 0.32 * scale, segs=10, mat_idx=0, rot_euler=(0.0, math.radians(90.0), 0.0))
    r = 0.52 * scale
    for i in range(8):
        a = (i / 8.0) * math.pi * 2.0
        cy = math.cos(a) * r
        cz = math.sin(a) * r
        add_beveled_box(bm_w, (0.0, cy * 0.5, cz * 0.5), (0.06 * scale, r, 0.05 * scale), bevel=0.008 * scale, segments=1, mat_idx=0, rot_euler=(a, 0.0, 0.0))
        add_beveled_box(bm_w, (0.0, cy, cz), (0.26 * scale, 0.14 * scale, 0.045 * scale), bevel=0.008 * scale, segments=1, mat_idx=0, rot_euler=(a + 1.57, 0.0, 0.0))

    wheel_off = Euler((0.0, 0.0, rot_z), "XYZ").to_matrix() @ Vector((0.78 * scale, 0.0, 0.44 * scale))
    wheel = finalize_mesh(f"WM_Anim_Waterwheel_{name}", bm_w, m_wood, collection, loc=Vector(loc) + wheel_off, rot_z=rot_z, uv_scale=1.5)
    return [house, wheel]


def build_minehead_landmark(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 2 Crystal Mine Landmark: timber A-frame headframe, pulley wheel, ore cart & rails."""
    m_wood = get_or_create_material("MAT_WM_Mine_Timber", PALETTE_HEX["mine_timber"], "timber", tex_dir, "T_WM_WoodPlank")
    m_iron = get_or_create_material("MAT_WM_Iron", PALETTE_HEX["iron_dark"], "chrome")
    m_rock = get_or_create_material("MAT_WM_Mine_Rock", PALETTE_HEX["mine_rock"], "rock", tex_dir, "T_WM_CliffRock")
    m_crys = get_or_create_material("MAT_WM_Crystal_crystal_cyan", PALETTE_HEX["crystal_cyan"], "crystal", emission_hex=PALETTE_HEX["crystal_cyan"], emission_strength=1.5)

    bm = bmesh.new()
    # Timber mine portal frame + angled A-frame headframe struts
    for sx in (-0.42, 0.42):
        add_beveled_box(bm, (sx * scale, 0.0, 0.55 * scale), (0.14 * scale, 0.14 * scale, 1.15 * scale), bevel=0.015 * scale, segments=1, mat_idx=0)
        add_beveled_box(bm, (sx * scale, 0.44 * scale, 0.52 * scale), (0.12 * scale, 0.12 * scale, 1.25 * scale), bevel=0.012 * scale, segments=1, mat_idx=0, rot_euler=(math.radians(34.0), 0.0, 0.0))
    add_beveled_box(bm, (0.0, 0.0, 1.12 * scale), (1.08 * scale, 0.22 * scale, 0.16 * scale), bevel=0.018 * scale, segments=1, mat_idx=0)
    # Iron pulley wheel at top
    add_cylinder(bm, (0.0, 0.0, 1.26 * scale), 0.24 * scale, 0.24 * scale, 0.08 * scale, segs=14, mat_idx=1, rot_euler=(0.0, math.radians(90.0), 0.0))
    # Mine cart filled with glowing cyan crystals sitting on wooden tracks in front!
    for ty in (-0.85, -0.58, -0.32, -0.06):
        add_beveled_box(bm, (0.0, ty * scale, 0.03 * scale), (0.64 * scale, 0.09 * scale, 0.04 * scale), bevel=0.006 * scale, segments=1, mat_idx=0)
    for rx in (-0.22, 0.22):
        add_beveled_box(bm, (rx * scale, -0.45 * scale, 0.06 * scale), (0.04 * scale, 0.96 * scale, 0.035 * scale), bevel=0.004 * scale, segments=1, mat_idx=1)
    # Ore cart body + glowing crystal chunks
    add_beveled_box(bm, (0.0, -0.56 * scale, 0.24 * scale), (0.44 * scale, 0.54 * scale, 0.28 * scale), bevel=0.02 * scale, segments=2, mat_idx=1)
    for cx, cy, ch in ((-0.08, -0.58, 0.26), (0.09, -0.52, 0.30), (0.0, -0.62, 0.22)):
        add_cylinder(bm, (cx * scale, cy * scale, (0.38 + ch * 0.35) * scale), 0.08 * scale, 0.015 * scale, ch * scale, segs=6, mat_idx=3)
    # Rocky mine cave backdrop behind frame
    add_quad_sphere(bm, (0.0, 0.65 * scale, 0.45 * scale), (0.85 * scale, 0.62 * scale, 0.58 * scale), subdiv=2, mat_idx=2, noise_amp=0.14, seed=42)

    return finalize_mesh(name, bm, [m_wood, m_iron, m_rock, m_crys], collection, loc=loc, rot_z=rot_z, uv_scale=1.3)


def build_sushi_torii_and_lanterns(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 4 Lantern Sushi City Landmark: vermilion Torii arch + warm glowing hanging lanterns."""
    m_red = get_or_create_material("MAT_WM_Torii_Red", PALETTE_HEX["marsh_pagoda_red"], "paint")
    m_roof = get_or_create_material("MAT_WM_Roof_marsh_pagoda_roof", PALETTE_HEX["marsh_pagoda_roof"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.9)

    bm = bmesh.new()
    for sx in (-0.64, 0.64):
        add_cylinder(bm, (sx * scale, 0.0, 0.12 * scale), 0.14 * scale, 0.12 * scale, 0.24 * scale, segs=10, mat_idx=2)
        add_cylinder(bm, (sx * scale, 0.0, 0.78 * scale), 0.095 * scale, 0.082 * scale, 1.32 * scale, segs=10, mat_idx=0)
    # Lower tie beam + curved upper kasagi lintel
    add_beveled_box(bm, (0.0, 0.0, 1.18 * scale), (1.62 * scale, 0.12 * scale, 0.11 * scale), bevel=0.015 * scale, segments=1, mat_idx=0)
    add_beveled_box(bm, (0.0, 0.0, 1.44 * scale), (1.92 * scale, 0.18 * scale, 0.13 * scale), bevel=0.02 * scale, segments=2, mat_idx=1)
    for sx in (-0.98, 0.98):
        add_beveled_box(bm, (sx * scale, 0.0, 1.49 * scale), (0.28 * scale, 0.18 * scale, 0.11 * scale), bevel=0.015 * scale, segments=1, mat_idx=1, rot_euler=(0.0, math.radians(-18.0 * (1 if sx > 0 else -1)), 0.0))
    # Hanging warm glowing paper lanterns
    for lx in (-0.42, 0.42):
        add_quad_sphere(bm, (lx * scale, 0.0, 1.00 * scale), (0.11 * scale, 0.11 * scale, 0.15 * scale), subdiv=2, mat_idx=3)
    return finalize_mesh(name, bm, [m_red, m_roof, m_stone, m_glow], collection, loc=loc, rot_z=rot_z, uv_scale=1.4)


def build_giant_mushroom_cluster(name: str, collection, loc, scale=1.0, seed=1):
    """World 4 Storybook Swamp Giant Mushrooms with glowing spotted caps."""
    rng = random.Random(seed)
    m_stem = get_or_create_material("MAT_WM_Mush_Stem", PALETTE_HEX["wall_cream"], "plaster")
    m_cap = get_or_create_material("MAT_WM_Mush_Cap", PALETTE_HEX["mushroom_cap"], "paint")
    m_spot = get_or_create_material("MAT_WM_Mush_Glow", PALETTE_HEX["mushroom_glow"], "glass", emission_hex=PALETTE_HEX["mushroom_glow"], emission_strength=1.2)

    bm = bmesh.new()
    specs = [(0.0, 0.0, 0.56, 0.36), (0.34, 0.18, 0.34, 0.24), (-0.28, 0.22, 0.26, 0.18)]
    for mx, my, mh, mr in specs:
        add_cylinder(bm, (mx * scale, my * scale, (mh * 0.45) * scale), (mr * 0.34) * scale, (mr * 0.22) * scale, mh * scale, segs=10, mat_idx=0)
        add_quad_sphere(bm, (mx * scale, my * scale, mh * scale), (mr * scale, mr * scale, (mr * 0.56) * scale), subdiv=2, mat_idx=1)
        for si in range(3):
            a = si * 2.1 + rng.uniform(-0.2, 0.2)
            add_quad_sphere(
                bm,
                ((mx + math.cos(a) * mr * 0.55) * scale, (my + math.sin(a) * mr * 0.55) * scale, (mh + mr * 0.38) * scale),
                (mr * 0.16 * scale, mr * 0.16 * scale, mr * 0.08 * scale),
                subdiv=1,
                mat_idx=2,
            )
    return finalize_mesh(name, bm, [m_stem, m_cap, m_spot], collection, loc=loc, rot_z=rng.uniform(0, 6.28))


def build_arcane_wizard_spire(name: str, collection, loc, scale=1.0, tex_dir=None):
    """World 5/7 Hero Landmark: Wizard Academy Spire + animated orbiting amethyst crystal ring!"""
    m_stone = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_roof = get_or_create_material("MAT_WM_Roof_wizard_roof", PALETTE_HEX["wizard_roof"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_gold = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_crys = get_or_create_material("MAT_WM_Crystal_crystal_amethyst", PALETTE_HEX["crystal_amethyst"], "crystal", emission_hex=PALETTE_HEX["crystal_amethyst"], emission_strength=1.8)
    m_glow = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.9)

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.25 * scale), 0.92 * scale, 0.78 * scale, 0.54 * scale, segs=10, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 1.05 * scale), 0.68 * scale, 0.52 * scale, 1.15 * scale, segs=10, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 1.66 * scale), 0.72 * scale, 0.72 * scale, 0.12 * scale, segs=10, mat_idx=2)
    # Tall whimsical tilted wizard hat spire
    add_cylinder(bm, (0.0, 0.0, 2.32 * scale), 0.74 * scale, 0.05 * scale, 1.24 * scale, segs=12, mat_idx=1, rot_euler=(0.08, -0.06, 0.0))
    add_quad_sphere(bm, (-0.06 * scale, -0.06 * scale, 2.98 * scale), (0.14 * scale, 0.14 * scale, 0.14 * scale), subdiv=1, mat_idx=3)
    # Glowing arched windows around tower
    for wi in range(4):
        wa = wi * math.pi * 0.5
        add_beveled_box(bm, (math.cos(wa) * 0.58 * scale, math.sin(wa) * 0.58 * scale, 1.15 * scale), (0.14 * scale, 0.14 * scale, 0.30 * scale), bevel=0.015 * scale, segments=1, mat_idx=4, rot_euler=(0.0, 0.0, wa))
    tower = finalize_mesh(f"{name}_Spire", bm, [m_stone, m_roof, m_gold, m_crys, m_glow], collection, loc=loc, uv_scale=1.1)

    # Orbiting arcane ring of 6 glowing amethyst crystals!
    bm_r = bmesh.new()
    for i in range(6):
        a = (i / 6.0) * math.pi * 2.0
        add_cylinder(bm_r, (math.cos(a) * 1.12 * scale, math.sin(a) * 1.12 * scale, 0.0), 0.10 * scale, 0.02 * scale, 0.36 * scale, segs=6, mat_idx=0)
        add_beveled_box(bm_r, (math.cos(a + 0.52) * 1.12 * scale, math.sin(a + 0.52) * 1.12 * scale, 0.0), (0.54 * scale, 0.05 * scale, 0.05 * scale), bevel=0.008 * scale, segments=1, mat_idx=1, rot_euler=(0.0, 0.0, a + 0.52 + 1.57))
    ring = finalize_mesh(f"WM_Anim_ArcaneRing_{name}", bm_r, [m_crys, m_gold], collection, loc=Vector(loc) + Vector((0.0, 0.0, 1.95 * scale)))
    return [tower, ring]


def build_cosmic_observatory(name: str, collection, loc, scale=1.0, tex_dir=None):
    """World 6/8 Hero Landmark: Starlight Brass Observatory Dome + Rotating Golden Orrery!"""
    m_base = get_or_create_material("MAT_WM_Cosmos_Stone", PALETTE_HEX["cosmos_ground"], "rock", tex_dir, "T_WM_StoneBrick")
    m_dome = get_or_create_material("MAT_WM_Cosmos_Dome", PALETTE_HEX["cosmos_dome"], "roof_metal")
    m_gold = get_or_create_material("MAT_WM_Cosmos_Gold", PALETTE_HEX["cosmos_gold"], "brass")
    m_glow = get_or_create_material("MAT_WM_Cosmos_Glow", PALETTE_HEX["cosmos_glow"], "glass", emission_hex=PALETTE_HEX["cosmos_glow"], emission_strength=2.0)

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.36 * scale), 1.08 * scale, 0.96 * scale, 0.78 * scale, segs=16, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.78 * scale), 1.04 * scale, 1.04 * scale, 0.12 * scale, segs=16, mat_idx=2)
    # Hemisphere celestial dome
    add_quad_sphere(bm, (0.0, 0.0, 0.84 * scale), (0.94 * scale, 0.94 * scale, 0.86 * scale), subdiv=2, mat_idx=1)
    # Brass telescope tube emerging at 35 deg elevation
    add_cylinder(bm, (0.0, -0.78 * scale, 1.48 * scale), 0.22 * scale, 0.16 * scale, 1.10 * scale, segs=12, mat_idx=2, rot_euler=(math.radians(52.0), 0.0, 0.0))
    add_cylinder(bm, (0.0, -1.24 * scale, 1.84 * scale), 0.18 * scale, 0.18 * scale, 0.08 * scale, segs=12, mat_idx=3, rot_euler=(math.radians(52.0), 0.0, 0.0))
    obs = finalize_mesh(f"{name}_Dome", bm, [m_base, m_dome, m_gold, m_glow], collection, loc=loc, uv_scale=1.0)

    # Rotating Golden Celestial Orrery floating above the dome!
    bm_o = bmesh.new()
    add_quad_sphere(bm_o, (0.0, 0.0, 0.0), (0.20 * scale, 0.20 * scale, 0.20 * scale), subdiv=2, mat_idx=1)
    for i in range(12):
        a = (i / 12.0) * math.pi * 2.0
        add_beveled_box(bm_o, (math.cos(a) * 0.82 * scale, math.sin(a) * 0.82 * scale, 0.0), (0.44 * scale, 0.045 * scale, 0.045 * scale), bevel=0.008 * scale, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, a + 1.57))
    for pa, pr in ((0.4, 0.12), (2.5, 0.15), (4.6, 0.10)):
        add_quad_sphere(bm_o, (math.cos(pa) * 0.82 * scale, math.sin(pa) * 0.82 * scale, 0.0), (pr * scale, pr * scale, pr * scale), subdiv=1, mat_idx=1)
    orrery = finalize_mesh(f"WM_Anim_Orrery_{name}", bm_o, [m_gold, m_glow], collection, loc=Vector(loc) + Vector((0.0, 0.0, 2.25 * scale)))
    return [obs, orrery]


def build_wooden_pier(name: str, collection, loc, rot_z=0.0, length=3.0, width=1.1, tex_dir=None):
    """Wooden fishing pier with weathered planks, pilings & rope bollards (Beach & World 3)."""
    m_wood = get_or_create_material("MAT_WM_Pier_Wood", PALETTE_HEX["beach_pier_wood"], "timber", tex_dir, "T_WM_WoodPlank")
    m_post = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    bm = bmesh.new()
    # Plank boards along length (+Y)
    n_planks = max(6, int(length / 0.26))
    for i in range(n_planks):
        py = (i + 0.5) * (length / n_planks)
        add_beveled_box(bm, (0.0, py, 0.18), (width, (length / n_planks) * 0.86, 0.065), bevel=0.008, segments=1, mat_idx=0)
    # Stringer beams underneath
    for sx in (-width * 0.36, width * 0.36):
        add_beveled_box(bm, (sx, length * 0.5, 0.10), (0.09, length, 0.09), bevel=0.01, segments=1, mat_idx=1)
    # Corner and mid timber pilings extending below waterline (-0.45m)
    for py in (0.25, length * 0.5, length - 0.20):
        for sx in (-width * 0.44, width * 0.44):
            add_cylinder(bm, (sx, py, 0.02), 0.075, 0.068, 0.92, segs=8, mat_idx=1)
    return finalize_mesh(name, bm, [m_wood, m_post], collection, loc=loc, rot_z=rot_z, uv_scale=1.4)


def build_sandcastle_prop(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Playful miniature beach sandcastle with 4 turreted towers & tiny pennant."""
    m_sand = get_or_create_material("MAT_WM_Beach_Sand", PALETTE_HEX["beach_sand"], "sand", tex_dir, "T_WM_SandBeach")
    m_flag = get_or_create_material("MAT_WM_Awning_awning_red", PALETTE_HEX["awning_red"], "fabric")
    bm = bmesh.new()
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (0.68 * scale, 0.68 * scale, 0.32 * scale), bevel=0.03 * scale, segments=2, mat_idx=0)
    for sx in (-0.30, 0.30):
        for sy in (-0.30, 0.30):
            add_cylinder(bm, (sx * scale, sy * scale, 0.26 * scale), 0.13 * scale, 0.11 * scale, 0.52 * scale, segs=10, mat_idx=0)
            add_cylinder(bm, (sx * scale, sy * scale, 0.58 * scale), 0.14 * scale, 0.02 * scale, 0.18 * scale, segs=10, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.42 * scale), 0.16 * scale, 0.13 * scale, 0.34 * scale, segs=10, mat_idx=0)
    add_beveled_box(bm, (0.10 * scale, 0.0, 0.72 * scale), (0.20 * scale, 0.025 * scale, 0.12 * scale), bevel=0.004 * scale, segments=1, mat_idx=1)
    return finalize_mesh(name, bm, [m_sand, m_flag], collection, loc=loc, rot_z=0.4, uv_scale=1.6)


def build_channel_buoy(name: str, collection, loc, scale=1.0):
    """Bobbing red-and-white maritime navigation buoy for the Beach Lagoon entry channel."""
    m_red = get_or_create_material("MAT_WM_LH_Red", PALETTE_HEX["beach_lighthouse_red"], "paint")
    m_white = get_or_create_material("MAT_WM_LH_White", PALETTE_HEX["beach_lighthouse_white"], "paint")
    m_glow = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=1.5)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.06 * scale), 0.26 * scale, 0.22 * scale, 0.22 * scale, segs=12, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.24 * scale), 0.18 * scale, 0.12 * scale, 0.20 * scale, segs=12, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.42 * scale), 0.10 * scale, 0.05 * scale, 0.20 * scale, segs=10, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, 0.56 * scale), (0.07 * scale, 0.07 * scale, 0.07 * scale), subdiv=1, mat_idx=2)
    return finalize_mesh(f"WM_Anim_Buoy_{name}", bm, [m_red, m_white, m_glow], collection, loc=loc)


def build_hot_air_balloon(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Silky-smooth lathed gore-ribbed miniature hot-air balloon moored above World 1-6 & World 2!"""
    m_red = get_or_create_material("MAT_WM_Awning_awning_red", PALETTE_HEX["awning_red"], "fabric")
    m_yel = get_or_create_material("MAT_WM_Truck_Yellow", PALETTE_HEX["truck_accent_yellow"], "fabric")
    m_blu = get_or_create_material("MAT_WM_Awning_awning_blue", PALETTE_HEX["awning_blue"], "fabric")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    bm = bmesh.new()
    # Braided wicker basket + brass rim + 4 rope rigging struts
    add_beveled_box(bm, (0.0, 0.0, 0.18 * scale), (0.42 * scale, 0.42 * scale, 0.34 * scale), bevel=0.035 * scale, segments=2, mat_idx=3)
    add_beveled_box(bm, (0.0, 0.0, 0.36 * scale), (0.46 * scale, 0.46 * scale, 0.05 * scale), bevel=0.015 * scale, segments=1, mat_idx=4)
    for sx in (-0.17, 0.17):
        for sy in (-0.17, 0.17):
            add_cylinder(bm, (sx * scale, sy * scale, 0.56 * scale), 0.014 * scale, 0.014 * scale, 0.42 * scale, segs=6, mat_idx=3)
    # Brass burner ring
    add_cylinder(bm, (0.0, 0.0, 0.78 * scale), 0.22 * scale, 0.24 * scale, 0.09 * scale, segs=16, mat_idx=4)

    # Single clean manifold lathed teardrop envelope with 18 gently ribbed gores (ZERO sphere overlap!)
    segs = 18
    profile = [
        (0.82, 0.23),
        (0.96, 0.36),
        (1.14, 0.54),
        (1.36, 0.69),
        (1.60, 0.76),
        (1.84, 0.74),
        (2.04, 0.63),
        (2.18, 0.45),
        (2.26, 0.22),
    ]
    rings = []
    for pz, pr in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            # Subtle inflatable gore pillowing on every segment
            rib = 1.0 + 0.035 * abs(math.sin(s * math.pi / 1.5))
            ring.append(bm.verts.new((math.cos(a) * pr * rib * scale, math.sin(a) * pr * rib * scale, pz * scale)))
        rings.append(ring)
    v_bot = bm.verts.new((0.0, 0.0, 0.80 * scale))
    v_top = bm.verts.new((0.0, 0.0, 2.30 * scale))
    for ri in range(len(rings) - 1):
        for s in range(segs):
            sj = (s + 1) % segs
            f = bm.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s]))
            # Alternating 3-color vertical gores + sunny gold equator sash!
            f.material_index = 1 if ri == 4 else ((s // 2) % 3)
    for s in range(segs):
        sj = (s + 1) % segs
        ft = bm.faces.new((rings[-1][s], rings[-1][sj], v_top))
        ft.material_index = 4
        fb = bm.faces.new((rings[0][sj], rings[0][s], v_bot))
        fb.material_index = 4
    # Cute brass crown finial
    add_quad_sphere(bm, (0.0, 0.0, 2.33 * scale), (0.06 * scale, 0.06 * scale, 0.06 * scale), subdiv=1, mat_idx=4)

    return finalize_mesh(f"WM_Anim_Balloon_{name}", bm, [m_red, m_yel, m_blu, m_wood, m_brass], collection, loc=loc, sharp_angle_deg=None)
