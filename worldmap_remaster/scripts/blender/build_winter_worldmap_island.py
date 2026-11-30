"""Premium Stylized Miniature 3D Winter World Map Island Builder v2 (Blender 5.3 CLI).

Transforms the Map Selection Winter Seasonal Island (xmas-01..05 Christmas Market +
xmas-06, 08, 10 Winter Wonderland) into a commercial-grade Overcooked! 2 / Tiny Glade
miniature diorama matching WorldMapConnected.fbx Remaster v3:

  - Silky 64-segment smooth organic polar-contour island terrain (ZERO jagged grid edges
    or stray notches!), exact bilinear height sync to worldmap_connected.json drivable grid,
    sculpted recessed pond/creek basins, and deep glacier-rock coastal cliff skirts (z=-1.10m)
  - Seamless continuous extruded 3D cobblestone & timber road ribbons (ZERO overlapping box
    z-fighting!), 8 sculpted octagonal frosted-slate stage plazas, snow-capped stone arch bridge
    connecting W1-5 -> W2-1, and icicle-draped stone terrace retaining wall
  - Hero Landmarks:
    * Santa's Two-Story Alpine Chalet Lodge & Clock-Tower + spinning Gold Star (WM_Anim_WinterStar_Lodge)
    * Grand 6-Tier Illuminated Christmas Tree + wrapped gifts + spinning Gold Star (WM_Anim_WinterStar_Tree)
    * Animated Festive Toy Carousel Pavilion (WM_Anim_WinterCarousel_Plaza)
    * Storybook West Alpine Bakery Chalet & East Gingerbread Workshop Cottage
    * 3 Handcrafted Christmas Market Timber Stalls with red/cream & evergreen/cream striped awnings
    * Festive Overhead Fairy-Light Garland Arches spanning the Market Promenade
    * ac219837 Stage Miniatures (xmas-10 Chef Cannon & Portal Arch, xmas-06 Snow Bunker & Swap Button)
    * Bold Chiseled Crystalline Alpine Glacier Mountain Crags (ZERO egg domes or fridge cubes!)
    * 18 L/M/S Sculpted Multi-Tier Snow-Laden Alpine Pines + Holly Bushes
    * Victorian Street Lamps, Top-Hat Snowmen, Seamless Candy Canes, Lantern-Lit SW Entry Pier,
      Winter Channel Buoys, Moored Holiday Rowboat & Floating Drift-Ice Floes (WM_Anim_*)

Run via Blender 5.3 CLI:
  blender --background --factory-startup --python-exit-code 1 --python build_winter_worldmap_island.py
"""
import argparse
import json
import math
import os
import random
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from wrm_palette import PALETTE_HEX, hex_to_linear, hex_to_srgb
from wrm_mesh_lib import (
    add_beveled_box,
    add_curved_gable_roof,
    add_cylinder,
    add_gable_wall_triangles,
    add_quad_sphere,
    finalize_mesh,
    get_or_create_material,
)

# Exact Unity placement anchor (WorldMapDirector spawns at (32.5, 0.0, -10.5), yaw=180 deg)
ORIGIN_UX = 32.5
ORIGIN_UZ = -10.5

WINTER_PALETTE = {
    "snow_bright": "#EBF4FC",
    "snow_soft": "#D3E6F6",
    "snow_shadow": "#9BC0E2",
    "glacier_deep": "#396D9E",
    "glacier_mid": "#5AA4DA",
    "glacier_crystal": "#8CE0FC",
    "glacier_pond": "#64C8EC",
    "plinth_slate": "#2A405C",
    "plinth_trim": "#5B7898",
    "cobble_frost": "#A8A4AA",
    "timber_alpine": "#7B4A2A",
    "timber_dark": "#4B2B18",
    "timber_warm": "#B47A46",
    "wall_cream": "#FAF0DC",
    "wall_ginger": "#D88952",
    "wall_coral": "#DE6B56",
    "roof_crimson": "#C92D32",
    "roof_pine": "#276B46",
    "roof_slate": "#3B5372",
    "pine_dark": "#1D4E35",
    "pine_mid": "#2B6E46",
    "pine_tip": "#438E58",
    "festive_red": "#DF2935",
    "festive_green": "#2C8E4B",
    "festive_gold": "#F7C53A",
    "festive_blue": "#358AE6",
    "festive_pink": "#F26A9E",
    "candy_white": "#FAF7F2",
    "lamp_iron": "#28313D",
    "lantern_warm": "#FFD878",
    "window_warm": "#FFE28E",
    "portal_cyan": "#42F0FF",
    "stone_frost": "#B8C4D0",
}


class WinterGridSampler:
    """Reads exact drivable grid heights & 8 Winter stage positions from worldmap_connected.json."""

    def __init__(self, json_path):
        with open(json_path, "r", encoding="utf-8") as f:
            data = json.load(f)
        g = data["terrainGrid"]
        self.nx = g["nx"]
        self.ny = g["ny"]
        self.step = g["step"]
        self.min_x = g["blMinX"]
        self.min_y = g["blMinY"]
        self.kinds = g["kindCodes"]
        self.heights = g["heights"]
        self.winter_stages = []
        for st in data["stages"]:
            if st.get("kind") == "winter":
                ux = float(st["pos"][0])
                uy = float(st["pos"][1])
                uz = float(-st["pos"][2])
                self.winter_stages.append({
                    "id": st["id"],
                    "label": st["label"],
                    "world": st["world"],
                    "ux": ux,
                    "uy": uy,
                    "uz": uz,
                    "lx": ux - ORIGIN_UX,
                    "ly": uz - ORIGIN_UZ,
                })

    def sample_unity_bilinear(self, ux, uz):
        fx = (ux - self.min_x) / self.step
        fy = (uz - self.min_y) / self.step
        ix0 = max(0, min(self.nx - 2, int(math.floor(fx))))
        iy0 = max(0, min(self.ny - 2, int(math.floor(fy))))
        tx = max(0.0, min(1.0, fx - ix0))
        ty = max(0.0, min(1.0, fy - iy0))
        cs = [
            iy0 * self.nx + ix0,
            iy0 * self.nx + ix0 + 1,
            (iy0 + 1) * self.nx + ix0,
            (iy0 + 1) * self.nx + ix0 + 1,
        ]
        ws = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty]
        w_sum = 0.0
        h_sum = 0.0
        for idx, w in zip(cs, ws):
            if self.kinds[idx] == 1:
                w_sum += w
                h_sum += self.heights[idx] * w
        if w_sum > 1e-4:
            return h_sum / w_sum
        north_t = max(0.0, min(1.35, (uz - (-15.0)) / 9.0))
        ux_cl = max(20.0, min(45.0, ux))
        center_dome = math.sin(((ux_cl - 20.0) / 25.0) * math.pi) * 0.08
        return 0.48 + north_t * 0.18 + center_dome

    def height_local(self, lx, ly):
        ux = ORIGIN_UX + lx
        uz = ORIGIN_UZ + ly
        base_h = self.sample_unity_bilinear(ux, uz)
        # Keep drivable zone (ly <= +3.85) at exact worldmap_connected.json height!
        # Gently swell the northern scenic alpine ridge (ly > +3.85) for commanding silhouette.
        if ly > 3.85:
            t_north = min(1.0, (ly - 3.85) / 2.6)
            knoll = (t_north * t_north * (3.0 - 2.0 * t_north)) * (
                0.30 + 0.14 * math.cos(lx * 0.28) + 0.08 * math.sin(lx * 0.72)
            )
            base_h += knoll
        return base_h


def coastline_boundary_xy(angle):
    """Smooth parametric 360-deg island snow-rim contour (lx, ly) with organic coves & headlands.

    Guaranteed:
      - Encloses every drivable cell (ux in [20..45], uz in [-15..-6]) cleanly.
      - South rim scallops north of Beach North Cove (lx=-6.5, ly=-8.3) & NE Tiki (lx=+6.0, ly=-8.1)
        palm fronds (max southern reach ly ≈ -5.05 except gentle SW pier promontory at lx=-10.5).
      - North rim arcs gracefully up to ly ≈ +6.85 (still 3.6m clear of World 3 at ly=+10.5!).
    """
    ca, sa = math.cos(angle), math.sin(angle)
    # Superellipse exponent 0.56 gives charming organic rounded storybook headland silhouette
    sx = math.copysign(abs(ca) ** 0.56, ca)
    sy = math.copysign(abs(sa) ** 0.56, sa)

    # Asymmetric center shifted slightly north (+0.78m) so north alpine backdrop is spacious
    # while south shore stays tight & clear of Beach palms!
    cx, cy = 0.0, 0.78
    rx = 13.15
    ry = 5.95 if sa >= 0.0 else 5.72

    lx = cx + sx * rx
    ly = cy + sy * ry

    # Organic coastal coves & rocky promontories (smooth low-frequency harmonics!)
    if sa < 0.0:
        # Tuck south coves gently inward opposite Beach palms; slight headland at SW Entry Pier (-10.5)
        w_s = abs(sa) ** 0.8
        cove_w = 0.30 * math.exp(-((lx + 6.0) / 3.2) ** 2)
        cove_e = 0.28 * math.exp(-((lx - 6.0) / 3.2) ** 2)
        pier_bump = -0.18 * math.exp(-((lx + 10.5) / 2.2) ** 2)
        ly += w_s * (cove_w + cove_e + pier_bump + 0.14 * math.sin(lx * 0.45))
    else:
        w_n = abs(sa) ** 0.8
        ly += w_n * (0.28 * math.cos(lx * 0.24) + 0.18 * math.sin(lx * 0.62 + 0.5))

    # Subtle east/west rocky cove scallops
    lx += (abs(ca) ** 0.8) * (0.26 * math.sin(ly * 0.58 + 0.6))
    return lx, ly


def wm_mat(name, color_hex, preset="plaster", tex_dir=None, tex_prefix=None, emission_hex=None, emission_strength=0.0):
    return get_or_create_material(
        name,
        color_hex,
        preset=preset,
        tex_dir=tex_dir,
        tex_prefix=tex_prefix,
        emission_hex=emission_hex,
        emission_strength=emission_strength,
    )


def add_snow_cap_slab(bm, center_xy, z_eave, width, depth, ridge_h, roof_thick=0.075, overhang=0.20, thickness=0.085, mat_idx=0, steps=4):
    """Real 3D thick rounded snow blanket resting cleanly ON TOP of a curved roof (zero coplanar z-fighting!)."""
    # Offset upward strictly clear of roof top face (roof_thick + 0.014m) with slightly wider overhang & gentler ridge!
    z_snow = z_eave + roof_thick + 0.014
    add_curved_gable_roof(
        bm,
        center_xy,
        z_snow,
        width + 0.03,
        depth + 0.03,
        ridge_h + 0.012,
        overhang=overhang,
        thickness=thickness,
        flare=0.17,
        mat_idx=mat_idx,
        steps=steps,
    )
    cx, cy = center_xy
    add_cylinder(
        bm,
        (cx, cy, z_snow + ridge_h + thickness + 0.01),
        0.078,
        0.078,
        width + overhang * 2.0 + 0.04,
        segs=8,
        mat_idx=mat_idx,
        rot_euler=(0.0, math.radians(90.0), 0.0),
    )


def add_icicle_row(bm, x0, x1, y_pos, z_top, count, mat_idx, seed=1, scale=1.0):
    """Delicate crystal icicles anchored solidly into snow eaves/ledges (zero floating!)."""
    rng = random.Random(seed)
    for i in range(count):
        t = (i + 0.5) / max(1, count)
        ix = x0 + (x1 - x0) * t + rng.uniform(-0.03, 0.03) * scale
        ih = rng.uniform(0.14, 0.26) * scale
        ir = rng.uniform(0.024, 0.038) * scale
        # Top of icicle embeds +0.05m UP into the snow lip so it's 100% attached!
        add_cylinder(bm, (ix, y_pos, z_top + 0.05 * scale - ih * 0.5), 0.004 * scale, ir, ih, segs=6, mat_idx=mat_idx)


def add_extruded_ribbon(bm, center_pts_xyz, half_w, top_mat_idx, side_mat_idx=None, depth_bot=0.14):
    """Build a 100% seamless continuous 3D quad ribbon along a polyline (ZERO overlapping box z-fighting!)."""
    if side_mat_idx is None:
        side_mat_idx = top_mat_idx
    n = len(center_pts_xyz)
    if n < 2:
        return
    rings = []
    for i, (cx, cy, cz) in enumerate(center_pts_xyz):
        if i == 0:
            dx, dy = center_pts_xyz[1][0] - cx, center_pts_xyz[1][1] - cy
        elif i == n - 1:
            dx, dy = cx - center_pts_xyz[i - 1][0], cy - center_pts_xyz[i - 1][1]
        else:
            dx = center_pts_xyz[i + 1][0] - center_pts_xyz[i - 1][0]
            dy = center_pts_xyz[i + 1][1] - center_pts_xyz[i - 1][1]
        l = max(math.hypot(dx, dy), 1e-5)
        px, py = -dy / l, dx / l
        tl = bm.verts.new((cx + px * half_w, cy + py * half_w, cz))
        tr = bm.verts.new((cx - px * half_w, cy - py * half_w, cz))
        bl = bm.verts.new((cx + px * (half_w + 0.03), cy + py * (half_w + 0.03), cz - depth_bot))
        br = bm.verts.new((cx - px * (half_w + 0.03), cy - py * (half_w + 0.03), cz - depth_bot))
        rings.append((tl, tr, bl, br))

    for i in range(n - 1):
        tl0, tr0, bl0, br0 = rings[i]
        tl1, tr1, bl1, br1 = rings[i + 1]
        bm.faces.new((tl0, tr0, tr1, tl1)).material_index = top_mat_idx
        bm.faces.new((bl0, tl0, tl1, bl1)).material_index = side_mat_idx
        bm.faces.new((tr0, br0, br1, tr1)).material_index = side_mat_idx
        bm.faces.new((br0, bl0, bl1, br1)).material_index = side_mat_idx
    # End caps
    bm.faces.new((rings[0][2], rings[0][3], rings[0][1], rings[0][0])).material_index = side_mat_idx
    bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][3], rings[-1][2])).material_index = side_mat_idx


def add_seamless_candy_cane(bm, cx, cy, z0, stripe_mat, white_mat, height=1.02, radius=0.068):
    """Build a single continuous segmented candy-cane pole + curved hook with guaranteed outward normals."""
    tmp = bmesh.new()
    segs = 8
    # Build smooth polyline spine (straight shaft + semicircular curved hook arching +X)
    spine = []
    n_shaft = 6
    for i in range(n_shaft + 1):
        spine.append((Vector((cx, cy, z0 + (i / n_shaft) * height)), Vector((0.0, 0.0, 1.0))))
    hook_r = 0.14
    for hi in range(1, 7):
        th = (hi / 6.0) * math.pi
        pos = Vector((cx + hook_r * (1.0 - math.cos(th)), cy, z0 + height + hook_r * math.sin(th)))
        tan = Vector((math.sin(th), 0.0, math.cos(th))).normalized()
        spine.append((pos, tan))

    rings = []
    for pos, tan in spine:
        # Local frame: binormal is always +Y, normal is tan x +Y (continuous, zero flip!)
        bi = Vector((0.0, 1.0, 0.0))
        nrm = tan.cross(bi).normalized()
        ring = []
        for s in range(segs):
            a = (s / segs) * math.tau
            p = pos + nrm * (math.cos(a) * radius) + bi * (math.sin(a) * radius)
            ring.append(tmp.verts.new(p))
        rings.append(ring)

    v_bot = tmp.verts.new(spine[0][0])
    v_top = tmp.verts.new(spine[-1][0])
    for s in range(segs):
        sj = (s + 1) % segs
        tmp.faces.new((rings[0][sj], rings[0][s], v_bot)).material_index = stripe_mat
        tmp.faces.new((rings[-1][s], rings[-1][sj], v_top)).material_index = white_mat
    for ri in range(len(rings) - 1):
        mi = stripe_mat if (ri % 2 == 0) else white_mat
        for s in range(segs):
            sj = (s + 1) % segs
            tmp.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s])).material_index = mi

    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
    vmap = [bm.verts.new(v.co) for v in tmp.verts]
    for f in tmp.faces:
        nf = bm.faces.new([vmap[v.index] for v in f.verts])
        nf.material_index = f.material_index
    tmp.free()


# ---------------------------------------------------------------------------
# 1. Silky Smooth Polar-Contour Multi-Tier Winter Island Terrain (ZERO Jaggies!)
# ---------------------------------------------------------------------------
def build_winter_island_terrain(grid: WinterGridSampler, col_terrain, tex_dir):
    m_terrain = wm_mat("MAT_WM_Terrain_WinterSnow", WINTER_PALETTE["snow_soft"], "sand", tex_dir, "T_WM_WinterSnow")

    bm = bmesh.new()
    segs = 72
    cx_i, cy_i = 0.0, 0.78

    # Concentric radial rings: 12 interior rings (r in 0.08..0.98) + 1 rounded snow lip (1.00) + 3 cliff skirt rings (1.02..1.095)!
    interior_rs = [0.08, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.76, 0.84, 0.90, 0.95, 0.985, 1.00]
    skirt_specs = [
        (1.022, -0.04),   # rounded snow overhang lip
        (1.048, -0.34),   # upper glacier cliff face (crosses water at -0.14m cleanly!)
        (1.076, -0.78),   # mid submerged glacier rock skirt
        (1.098, -1.12),   # deep submerged base (gives WrmStylizedWater silky foam!)
    ]

    def interior_height(lx, ly):
        h = grid.height_local(lx, ly)
        # Subtle visual terrace step between Lower Market (ly < 0.0) and Upper Wonderland (ly > 1.0)
        if -0.1 <= ly <= 1.25 and -8.2 <= lx <= 7.6:
            u_t = max(0.0, min(1.0, (ly - (-0.1)) / 1.35))
            h += (u_t * u_t * (3.0 - 2.0 * u_t) - u_t) * 0.07
        # Recessed frozen skating pond basin at (lx=+1.1, ly=-0.75)
        pond_d = math.hypot((lx - 1.1) / 1.92, (ly + 0.75) / 1.12)
        if pond_d < 1.05:
            h -= max(0.0, 1.0 - pond_d * pond_d) * 0.22
        # Glacial creek gully under East Arch Bridge (lx=+9.5, ly=-0.5)
        creek_d = math.hypot((lx - 9.5) / 2.05, (ly + 0.45) / 1.02)
        if creek_d < 1.0:
            h -= (1.0 - creek_d * creek_d) * 0.34
        return h

    ring_verts = []
    ring_is_cliff = []

    for r_f in interior_rs:
        rv = []
        for s in range(segs):
            a = (s / segs) * math.tau
            bx, by = coastline_boundary_xy(a)
            lx = cx_i + (bx - cx_i) * r_f
            ly = cy_i + (by - cy_i) * r_f
            z = interior_height(lx, ly)
            if r_f >= 0.995:
                z -= 0.04
            rv.append(bm.verts.new((lx, ly, z)))
        ring_verts.append(rv)
        ring_is_cliff.append(False)

    for r_f, z_fixed in skirt_specs:
        rv = []
        for s in range(segs):
            a = (s / segs) * math.tau
            bx, by = coastline_boundary_xy(a)
            lx = cx_i + (bx - cx_i) * r_f
            ly = cy_i + (by - cy_i) * r_f
            # Subtle organic rock ledge crinkles on submerged cliff skirt
            if z_fixed < -0.1:
                crinkle = 1.0 + 0.012 * math.sin(a * 11.0 + z_fixed * 4.0)
                lx = cx_i + (lx - cx_i) * crinkle
                ly = cy_i + (ly - cy_i) * crinkle
                z = z_fixed
            else:
                z = interior_height(bx, by) - 0.14
            rv.append(bm.verts.new((lx, ly, z)))
        ring_verts.append(rv)
        ring_is_cliff.append(z_fixed < -0.05)

    v_center = bm.verts.new((cx_i, cy_i, interior_height(cx_i, cy_i)))
    v_bot_center = bm.verts.new((cx_i, cy_i, -1.16))

    col_layer = bm.loops.layers.color.new("Color")
    c_market = hex_to_srgb("#D6E8F8")
    c_wonder = hex_to_srgb("#DCECF9")
    c_ridge = hex_to_srgb("#CBE0F4")
    c_cliff = hex_to_srgb("#5482B2")
    c_pond = hex_to_srgb("#9ECAE8")

    def vert_col(co, is_cliff):
        if is_cliff or co.z < 0.22:
            cc = c_cliff
        elif co.y > 4.2:
            cc = c_ridge
        elif co.y > 0.8:
            cc = c_wonder
        else:
            cc = c_market
        if not is_cliff and math.hypot((co.x - 1.1) / 2.2, (co.y + 0.75) / 1.35) < 1.0:
            cc = tuple(cc[k] * 0.55 + c_pond[k] * 0.45 for k in range(3))
        wav = 0.96 + 0.05 * math.sin(co.x * 0.42 + co.y * 0.35)
        return (min(1.0, cc[0] * wav), min(1.0, cc[1] * wav), min(1.0, cc[2] * wav), 1.0)

    # Center fan
    for s in range(segs):
        sj = (s + 1) % segs
        f = bm.faces.new((v_center, ring_verts[0][s], ring_verts[0][sj]))
        for lp in f.loops:
            lp[col_layer] = vert_col(lp.vert.co, False)

    # Concentric quads from inner ring to deep submerged cliff skirt
    for ri in range(len(ring_verts) - 1):
        r0, r1 = ring_verts[ri], ring_verts[ri + 1]
        cl0, cl1 = ring_is_cliff[ri], ring_is_cliff[ri + 1]
        for s in range(segs):
            sj = (s + 1) % segs
            f = bm.faces.new((r0[s], r1[s], r1[sj], r0[sj]))
            for li, lp in enumerate(f.loops):
                lp[col_layer] = vert_col(lp.vert.co, cl1 if li in (1, 2) else cl0)

    # Watertight bottom cap (zero boundary edges!)
    bot_r = ring_verts[-1]
    for s in range(segs):
        sj = (s + 1) % segs
        f = bm.faces.new((bot_r[sj], bot_r[s], v_bot_center))
        for lp in f.loops:
            lp[col_layer] = vert_col(lp.vert.co, True)

    return finalize_mesh(
        "Winter_Terrain_Island",
        bm,
        m_terrain,
        col_terrain,
        uv_scale=0.25,
        smooth=True,
        sharp_angle_deg=None,
    )


# ---------------------------------------------------------------------------
# 2. Seamless Continuous Roads, Octagonal Stage Plazas, East Bridge & Terrace Wall
# ---------------------------------------------------------------------------
def build_winter_roads_and_plazas(grid: WinterGridSampler, col_roads, tex_dir):
    m_cobble = wm_mat("MAT_WM_Winter_Cobble", WINTER_PALETTE["cobble_frost"], "road", tex_dir, "T_WM_CobbleRoad")
    m_curb = wm_mat("MAT_WM_Winter_Curb", WINTER_PALETTE["stone_frost"], "rock", tex_dir, "T_WM_StoneBrick")
    m_plank = wm_mat("MAT_WM_Winter_WalkwayWood", WINTER_PALETTE["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_plinth = wm_mat("MAT_WM_Winter_Plinth", WINTER_PALETTE["plinth_slate"], "rock", tex_dir, "T_WM_StoneBrick")
    m_plinth_rim = wm_mat("MAT_WM_Winter_PlinthRim", WINTER_PALETTE["plinth_trim"], "rock", tex_dir, "T_WM_StoneBrick")
    m_brass = wm_mat("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_ice = wm_mat("MAT_WM_Winter_GlacierIce", WINTER_PALETTE["glacier_crystal"], "glass", tex_dir, "T_WM_WinterIceCliff")
    m_lantern = wm_mat("MAT_WM_Lantern_Glow", WINTER_PALETTE["lantern_warm"], "glass", emission_hex=WINTER_PALETTE["lantern_warm"], emission_strength=1.8)
    m_iron = wm_mat("MAT_WM_Winter_Iron", WINTER_PALETTE["lamp_iron"], "chrome")

    bm = bmesh.new()
    # 0=cobble, 1=curb, 2=plank, 3=plinth, 4=plinth_rim, 5=brass, 6=snow, 7=ice, 8=lantern, 9=iron

    def sample_poly(waypoints_xy, step_m=0.65, z_lift=0.044):
        out = []
        for i in range(len(waypoints_xy) - 1):
            x0, y0 = waypoints_xy[i]
            x1, y1 = waypoints_xy[i + 1]
            dist = math.hypot(x1 - x0, y1 - y0)
            n = max(1, int(math.ceil(dist / step_m)))
            for s in range(n + (1 if i == len(waypoints_xy) - 2 else 0)):
                t = s / n
                px = x0 + (x1 - x0) * t
                py = y0 + (y1 - y0) * t
                out.append((px, py, grid.height_local(px, py) + z_lift))
        return out

    def build_curbed_road(waypoints_xy, half_w, road_mat, curb_mat, z_lift=0.044, add_berms=True, seed_base=100):
        pts = sample_poly(waypoints_xy, step_m=0.70, z_lift=z_lift)
        add_extruded_ribbon(bm, pts, half_w, top_mat_idx=road_mat, side_mat_idx=curb_mat, depth_bot=0.16)
        # Continuous left & right raised stone curbs (strictly outside half_w so ZERO coplanar overlap!)
        for side in (-1.0, 1.0):
            curb_pts = []
            for i, (cx, cy, cz) in enumerate(pts):
                if i == 0:
                    dx, dy = pts[1][0] - cx, pts[1][1] - cy
                elif i == len(pts) - 1:
                    dx, dy = cx - pts[i - 1][0], cy - pts[i - 1][1]
                else:
                    dx, dy = pts[i + 1][0] - pts[i - 1][0], pts[i + 1][1] - pts[i - 1][1]
                l = max(math.hypot(dx, dy), 1e-5)
                nx, ny = -dy / l, dx / l
                off = half_w + 0.115
                curb_pts.append((cx + nx * side * off, cy + ny * side * off, cz + 0.026))
                if add_berms and (i % 3 == 1) and i < len(pts) - 1:
                    boff = half_w + 0.28
                    add_quad_sphere(bm, (cx + nx * side * boff, cy + ny * side * boff, cz - 0.015), (0.34, 0.24, 0.11), subdiv=1, mat_idx=6, noise_amp=0.10, seed=seed_base + i)
            add_extruded_ribbon(bm, curb_pts, 0.095, top_mat_idx=curb_mat, side_mat_idx=curb_mat, depth_bot=0.18)

    # 1. SW Entry Spur shifted slightly west (-11.45) to stay 100% clear of Beach North Cove palms!
    build_curbed_road([(-11.45, -4.92), (-11.45, -4.58)], half_w=0.90, road_mat=0, curb_mat=1, z_lift=0.042, add_berms=False, seed_base=110)

    # 2. Christmas Market Cobblestone Promenade: W1-1 (-10.5, -3.5) -> W1-5 (+9.5, -3.5)
    build_curbed_road([(-12.15, -3.5), (10.4, -3.5)], half_w=1.06, road_mat=0, curb_mat=1, z_lift=0.056, add_berms=True, seed_base=150)

    # 3. East Approach South (meets north edge of Market Promenade -> Bridge) & North (Bridge -> south edge of Wonderland!)
    build_curbed_road([(9.5, -2.42), (9.5, -1.86)], half_w=0.94, road_mat=0, curb_mat=1, z_lift=0.044, add_berms=False, seed_base=210)
    build_curbed_road([(9.5, 0.96), (9.5, 1.44)], half_w=0.94, road_mat=0, curb_mat=1, z_lift=0.044, add_berms=False, seed_base=240)

    # 4. Seamless Continuous Arched Snow-Capped Stone & Timber Bridge (ly in [-1.85 .. +0.95] at lx=+9.5)
    b_y0, b_y1 = -1.85, 0.95
    b_pts = []
    b_lwall, b_rwall = [], []
    b_lsnow, b_rsnow = [], []
    for bi in range(11):
        tm = bi / 10.0
        by = b_y0 + (b_y1 - b_y0) * tm
        hz = grid.height_local(9.5, by) + 0.056 + math.sin(tm * math.pi) * 0.075
        b_pts.append((9.5, by, hz))
        b_lwall.append((9.5 - 1.12, by, hz + 0.25))
        b_rwall.append((9.5 + 1.12, by, hz + 0.25))
        b_lsnow.append((9.5 - 1.12, by, hz + 0.34))
        b_rsnow.append((9.5 + 1.12, by, hz + 0.34))
    add_extruded_ribbon(bm, b_pts, half_w=1.02, top_mat_idx=2, side_mat_idx=1, depth_bot=0.22)
    add_extruded_ribbon(bm, b_lwall, half_w=0.10, top_mat_idx=1, side_mat_idx=1, depth_bot=0.40)
    add_extruded_ribbon(bm, b_rwall, half_w=0.10, top_mat_idx=1, side_mat_idx=1, depth_bot=0.40)
    add_extruded_ribbon(bm, b_lsnow, half_w=0.125, top_mat_idx=6, side_mat_idx=6, depth_bot=0.075)
    add_extruded_ribbon(bm, b_rsnow, half_w=0.125, top_mat_idx=6, side_mat_idx=6, depth_bot=0.075)

    # 4 Corner Stone Bridge Pillars + Warm Brass Lanterns!
    for py in (b_y0 + 0.08, b_y1 - 0.08):
        pz = grid.height_local(9.5, py) + 0.06
        for side in (-1.0, 1.0):
            px_p = 9.5 + side * 1.14
            add_beveled_box(bm, (px_p, py, pz + 0.24), (0.32, 0.32, 0.56), bevel=0.03, segments=2, mat_idx=1)
            add_beveled_box(bm, (px_p, py, pz + 0.565), (0.37, 0.37, 0.085), bevel=0.02, segments=1, mat_idx=6)
            add_cylinder(bm, (px_p, py, pz + 0.70), 0.062, 0.082, 0.19, segs=8, mat_idx=8)
            add_cylinder(bm, (px_p, py, pz + 0.83), 0.115, 0.02, 0.10, segs=8, mat_idx=9)
    # Sparkling frozen blue creek ice recessed beneath the East Arch Bridge!
    add_beveled_box(bm, (9.5, -0.45, 0.34), (3.5, 1.48, 0.14), bevel=0.03, segments=1, mat_idx=7)

    # 5. Winter Wonderland Alpine Timber-Plank Avenue: W2-1 (+9.5, +2.5) -> W2-3 (-6.5, +2.5)
    build_curbed_road([(9.5, 2.5), (-6.5, 2.5)], half_w=1.04, road_mat=2, curb_mat=1, z_lift=0.048, add_berms=True, seed_base=310)

    # 6. Sculpted Frosted-Slate & Brass Octagonal Stage Plazas under ALL 8 Winter Beacons!
    for st in grid.winter_stages:
        sx, sy = st["lx"], st["ly"]
        sz = grid.height_local(sx, sy)
        add_cylinder(bm, (sx, sy, sz + 0.005), 1.42, 1.35, 0.145, segs=12, mat_idx=4)
        add_cylinder(bm, (sx, sy, sz + 0.056), 1.20, 1.17, 0.068, segs=12, mat_idx=3)
        for ci in range(4):
            ca = ci * math.pi * 0.5 + math.pi * 0.25
            add_beveled_box(
                bm,
                (sx + math.cos(ca) * 1.26, sy + math.sin(ca) * 1.26, sz + 0.088),
                (0.14, 0.14, 0.045),
                bevel=0.01,
                segments=1,
                mat_idx=5,
                rot_euler=(0.0, 0.0, ca),
            )

    # 7. Seamless Stone Retaining Terrace Wall + Snow Cap + Solidly-Embedded Hanging Icicles!
    wall_pts_xy = [(-8.4, 0.78), (-4.2, 0.86), (0.0, 0.88), (4.2, 0.86), (7.2, 0.78)]
    wall_pts_3d = [(x, y, grid.height_local(x, y) + 0.22) for x, y in wall_pts_xy]
    snow_pts_3d = [(x, y, grid.height_local(x, y) + 0.31) for x, y in wall_pts_xy]
    add_extruded_ribbon(bm, wall_pts_3d, half_w=0.14, top_mat_idx=1, side_mat_idx=1, depth_bot=0.38)
    add_extruded_ribbon(bm, snow_pts_3d, half_w=0.185, top_mat_idx=6, side_mat_idx=6, depth_bot=0.08)
    for wi in range(len(wall_pts_xy) - 1):
        x0, y0 = wall_pts_xy[wi]
        x1, y1 = wall_pts_xy[wi + 1]
        my = 0.5 * (y0 + y1)
        hz = grid.height_local(0.5 * (x0 + x1), my)
        # Embed top of icicles inside south overhang of snow cap (y = my - 0.145, z_top = hz + 0.25)
        add_icicle_row(bm, x0 + 0.40, x1 - 0.40, my - 0.145, hz + 0.25, count=6, mat_idx=7, seed=400 + wi, scale=0.85)
    for px_w, py_w in wall_pts_xy:
        hz = grid.height_local(px_w, py_w)
        add_beveled_box(bm, (px_w, py_w, hz + 0.14), (0.42, 0.42, 0.50), bevel=0.03, segments=2, mat_idx=1)
        add_quad_sphere(bm, (px_w, py_w, hz + 0.41), (0.25, 0.25, 0.11), subdiv=1, mat_idx=6)

    # 8. Recessed Frozen Ice-Skating Pond Surface & Snowbank Rim in Central Market Plaza (lx=+1.1, ly=-0.75)
    pond_z = grid.height_local(1.1, -0.75) - 0.04
    add_cylinder(bm, (1.1, -0.75, pond_z), 1.85, 1.85, 0.11, segs=24, mat_idx=7)
    for si in range(14):
        sa = (si / 14.0) * math.tau
        px_s = 1.1 + math.cos(sa) * 1.85
        py_s = -0.75 + math.sin(sa) * 1.08
        add_quad_sphere(bm, (px_s, py_s, pond_z + 0.075), (0.42, 0.32, 0.16), subdiv=1, mat_idx=6, noise_amp=0.12, seed=500 + si)

    return finalize_mesh(
        "Winter_Roads_Plazas_Bridge",
        bm,
        [m_cobble, m_curb, m_plank, m_plinth, m_plinth_rim, m_brass, m_snow, m_ice, m_lantern, m_iron],
        col_roads,
        uv_scale=1.15,
        vcol_bottom_dark=0.78,
    )


# ---------------------------------------------------------------------------
# 3. Hero Winter Landmarks & Architecture (ZERO Floating / ZERO Z-Fighting!)
# ---------------------------------------------------------------------------
def build_santas_alpine_lodge(grid: WinterGridSampler, col_arch, col_anim, tex_dir):
    """HERO #1: Santa's Two-Story Alpine Chalet Lodge & Clock-Tower + Spinning North Pole Star!"""
    lx, ly = 0.2, 5.75
    lz = grid.height_local(lx, ly) - 0.08
    sc = 1.18

    m_stone = wm_mat("MAT_WM_Foundation_Stone", WINTER_PALETTE["stone_frost"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wall = wm_mat("MAT_WM_Wall_WinterCream", WINTER_PALETTE["wall_cream"], "plaster", tex_dir, "T_WM_Plaster")
    m_wood = wm_mat("MAT_WM_Timber_WinterAlpine", WINTER_PALETTE["timber_alpine"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dark = wm_mat("MAT_WM_Timber_WinterDark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_roof = wm_mat("MAT_WM_Roof_WinterCrimson", WINTER_PALETTE["roof_crimson"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_glass = wm_mat("MAT_WM_Window_Warm", WINTER_PALETTE["window_warm"], "glass", emission_hex=WINTER_PALETTE["window_warm"], emission_strength=0.95)
    m_gold = wm_mat("MAT_WM_Winter_StarGold", WINTER_PALETTE["festive_gold"], "brass", emission_hex=WINTER_PALETTE["festive_gold"], emission_strength=1.35)
    m_wreath = wm_mat("MAT_WM_Pine_WinterMid", WINTER_PALETTE["pine_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_red = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")
    m_ice = wm_mat("MAT_WM_Winter_GlacierIce", WINTER_PALETTE["glacier_crystal"], "glass", tex_dir, "T_WM_WinterIceCliff")
    m_cream = wm_mat("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")

    bm = bmesh.new()
    # 0=stone, 1=wall, 2=wood, 3=dark, 4=roof, 5=snow, 6=glass, 7=gold, 8=wreath, 9=red, 10=ice, 11=cream
    add_beveled_box(bm, (0.0, 0.0, 0.14 * sc), (3.10 * sc, 2.15 * sc, 0.42 * sc), bevel=0.05 * sc, segments=2, mat_idx=0)
    add_beveled_box(bm, (0.0, -1.16 * sc, 0.12 * sc), (1.36 * sc, 0.46 * sc, 0.22 * sc), bevel=0.025 * sc, segments=1, mat_idx=2)
    add_beveled_box(bm, (0.0, -1.44 * sc, 0.05 * sc), (1.05 * sc, 0.26 * sc, 0.12 * sc), bevel=0.02 * sc, segments=1, mat_idx=0)

    # First-floor cozy timber chalet hall + warm plaster second floor
    add_beveled_box(bm, (0.0, 0.0, 0.68 * sc), (2.72 * sc, 1.76 * sc, 0.72 * sc), bevel=0.035 * sc, segments=2, mat_idx=2)
    add_beveled_box(bm, (0.0, 0.0, 1.24 * sc), (2.56 * sc, 1.66 * sc, 0.52 * sc), bevel=0.03 * sc, segments=2, mat_idx=1)
    # Half-timber beams projecting cleanly outward (no coplanar front/back faces with wall!)
    for sx in (-1.24, -0.45, 0.45, 1.24):
        add_beveled_box(bm, (sx * sc, -0.845 * sc, 1.24 * sc), (0.09 * sc, 0.075 * sc, 0.50 * sc), bevel=0.01 * sc, segments=1, mat_idx=3)
    add_beveled_box(bm, (0.0, 0.0, 1.02 * sc), (2.82 * sc, 1.88 * sc, 0.095 * sc), bevel=0.015 * sc, segments=1, mat_idx=3)

    # Upper wooden balcony overlooking Wonderland plaza
    add_beveled_box(bm, (0.0, -0.96 * sc, 1.00 * sc), (1.32 * sc, 0.36 * sc, 0.075 * sc), bevel=0.015 * sc, segments=1, mat_idx=2)
    for bx in (-0.60, -0.20, 0.20, 0.60):
        add_beveled_box(bm, (bx * sc, -1.10 * sc, 1.15 * sc), (0.055 * sc, 0.055 * sc, 0.26 * sc), bevel=0.008 * sc, segments=1, mat_idx=3)
    add_beveled_box(bm, (0.0, -1.10 * sc, 1.27 * sc), (1.36 * sc, 0.075 * sc, 0.055 * sc), bevel=0.01 * sc, segments=1, mat_idx=2)

    # Steep curved crimson chalet roof + non-overlapping thick snow blanket + embedded icicles!
    add_gable_wall_triangles(bm, (0.0, 0.0), 1.46 * sc, 2.50 * sc, 1.60 * sc, 0.84 * sc, mat_idx=1)
    add_curved_gable_roof(bm, (0.0, 0.0), 1.46 * sc, 2.66 * sc, 1.72 * sc, 0.88 * sc, overhang=0.22 * sc, thickness=0.078 * sc, flare=0.16, mat_idx=4, steps=4)
    add_snow_cap_slab(bm, (0.0, 0.0), 1.46 * sc, 2.66 * sc, 1.72 * sc, 0.88 * sc, roof_thick=0.078 * sc, overhang=0.25 * sc, thickness=0.095 * sc, mat_idx=5, steps=4)
    add_icicle_row(bm, -1.32 * sc, 1.32 * sc, -1.03 * sc, 1.50 * sc, count=11, mat_idx=10, seed=101, scale=1.0)

    # Central Alpine Clock-Tower Cupola
    add_beveled_box(bm, (0.0, 0.06 * sc, 2.52 * sc), (0.76 * sc, 0.76 * sc, 0.78 * sc), bevel=0.03 * sc, segments=2, mat_idx=1)
    for cx in (-0.36, 0.36):
        for cy in (-0.30, 0.42):
            add_beveled_box(bm, (cx * sc, cy * sc, 2.52 * sc), (0.085 * sc, 0.085 * sc, 0.74 * sc), bevel=0.01 * sc, segments=1, mat_idx=3)
    add_cylinder(bm, (0.0, -0.34 * sc, 2.58 * sc), 0.24 * sc, 0.24 * sc, 0.08 * sc, segs=16, mat_idx=7, rot_euler=(math.radians(90.0), 0.0, 0.0))
    add_cylinder(bm, (0.0, -0.37 * sc, 2.58 * sc), 0.18 * sc, 0.18 * sc, 0.05 * sc, segs=16, mat_idx=6, rot_euler=(math.radians(90.0), 0.0, 0.0))
    add_cylinder(bm, (0.0, 0.06 * sc, 3.18 * sc), 0.56 * sc, 0.06 * sc, 0.66 * sc, segs=8, mat_idx=4)
    add_cylinder(bm, (0.0, 0.06 * sc, 3.31 * sc), 0.50 * sc, 0.05 * sc, 0.58 * sc, segs=8, mat_idx=5)

    # Cozy stone chimney on right roof slope
    add_beveled_box(bm, (0.96 * sc, 0.34 * sc, 2.22 * sc), (0.34 * sc, 0.34 * sc, 1.05 * sc), bevel=0.03 * sc, segments=1, mat_idx=0, rot_euler=(0.02, -0.03, 0.0))
    add_beveled_box(bm, (0.96 * sc, 0.34 * sc, 2.79 * sc), (0.44 * sc, 0.44 * sc, 0.11 * sc), bevel=0.025 * sc, segments=1, mat_idx=5)

    # Warm arched doorway, festive entrance awning (anchored into wall bar!), wreath & glowing windows
    add_beveled_box(bm, (0.0, -0.89 * sc, 0.62 * sc), (0.50 * sc, 0.12 * sc, 0.62 * sc), bevel=0.02 * sc, segments=1, mat_idx=3)
    for wi in range(10):
        wa = (wi / 10.0) * math.tau
        add_quad_sphere(bm, (math.cos(wa) * 0.16 * sc, -0.94 * sc, 1.12 * sc + math.sin(wa) * 0.16 * sc), (0.058 * sc, 0.055 * sc, 0.058 * sc), subdiv=1, mat_idx=8)
    add_quad_sphere(bm, (0.0, -0.98 * sc, 0.96 * sc), (0.068 * sc, 0.055 * sc, 0.052 * sc), subdiv=1, mat_idx=9)
    # Awning header bar anchored into wall + 7 overlapping red/cream stripes
    add_beveled_box(bm, (0.0, -0.90 * sc, 0.97 * sc), (1.28 * sc, 0.14 * sc, 0.08 * sc), bevel=0.01 * sc, segments=1, mat_idx=3)
    for si in range(7):
        ax = (-0.54 + si * 0.18) * sc
        add_beveled_box(bm, (ax, -1.03 * sc, 0.92 * sc), (0.172 * sc, 0.38 * sc, 0.062 * sc), bevel=0.01 * sc, segments=1, mat_idx=(9 if si % 2 == 0 else 11), rot_euler=(math.radians(24.0), 0.0, 0.0))

    for wx in (-0.86, 0.86):
        add_beveled_box(bm, (wx * sc, -0.89 * sc, 0.72 * sc), (0.44 * sc, 0.09 * sc, 0.40 * sc), bevel=0.012 * sc, segments=1, mat_idx=11)
        add_beveled_box(bm, (wx * sc, -0.93 * sc, 0.72 * sc), (0.36 * sc, 0.05 * sc, 0.32 * sc), bevel=0.008 * sc, segments=1, mat_idx=6)
        add_beveled_box(bm, (wx * sc, -0.96 * sc, 0.72 * sc), (0.38 * sc, 0.03 * sc, 0.035 * sc), bevel=0.004 * sc, segments=1, mat_idx=3)
        add_beveled_box(bm, (wx * sc, -0.96 * sc, 0.72 * sc), (0.035 * sc, 0.03 * sc, 0.34 * sc), bevel=0.004 * sc, segments=1, mat_idx=3)
        add_beveled_box(bm, (wx * sc, -0.84 * sc, 1.26 * sc), (0.34 * sc, 0.09 * sc, 0.30 * sc), bevel=0.01 * sc, segments=1, mat_idx=11)
        add_beveled_box(bm, (wx * sc, -0.88 * sc, 1.26 * sc), (0.26 * sc, 0.05 * sc, 0.22 * sc), bevel=0.006 * sc, segments=1, mat_idx=6)

    lodge_obj = finalize_mesh(
        "Winter_Hero_SantasAlpineLodge",
        bm,
        [m_stone, m_wall, m_wood, m_dark, m_roof, m_snow, m_glass, m_gold, m_wreath, m_red, m_ice, m_cream],
        col_arch,
        loc=(lx, ly, lz),
        rot_z=0.0,
        uv_scale=1.15,
        vcol_bottom_dark=0.72,
    )

    # Animated Spinning Radiant 6-Point Golden North Pole Star crowning the Clock Tower!
    bm_star = bmesh.new()
    add_cylinder(bm_star, (0.0, 0.0, 0.0), 0.045 * sc, 0.03 * sc, 0.36 * sc, segs=8, mat_idx=0)
    add_quad_sphere(bm_star, (0.0, 0.0, 0.28 * sc), (0.13 * sc, 0.13 * sc, 0.13 * sc), subdiv=2, mat_idx=0)
    for si in range(6):
        sa = (si / 6.0) * math.tau
        add_cylinder(
            bm_star,
            (math.cos(sa) * 0.21 * sc, 0.0, 0.28 * sc + math.sin(sa) * 0.21 * sc),
            0.068 * sc,
            0.008 * sc,
            0.30 * sc,
            segs=5,
            mat_idx=0,
            rot_euler=(0.0, math.pi * 0.5 - sa, 0.0),
        )
    star_obj = finalize_mesh(
        "WM_Anim_WinterStar_Lodge",
        bm_star,
        m_gold,
        col_anim,
        loc=(lx, ly + 0.06 * sc, lz + 3.60 * sc),
        uv_scale=2.0,
    )
    return [lodge_obj, star_obj]


def build_hero_christmas_tree(grid: WinterGridSampler, col_arch, col_anim, tex_dir, lx=-3.6, ly=5.0, sc=1.24):
    """HERO #2: Grand 6-Tier Sculpted Illuminated Christmas Tree + Gifts + Spinning Gold Star (0 loose verts!)."""
    lz = grid.height_local(lx, ly) - 0.05

    m_stone = wm_mat("MAT_WM_Foundation_Stone", WINTER_PALETTE["stone_frost"], "rock", tex_dir, "T_WM_StoneBrick")
    m_bark = wm_mat("MAT_WM_Timber_WinterDark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dk = wm_mat("MAT_WM_Pine_WinterDark", WINTER_PALETTE["pine_dark"], "foliage", tex_dir, "T_WM_Foliage")
    m_mid = wm_mat("MAT_WM_Pine_WinterMid", WINTER_PALETTE["pine_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_red = wm_mat("MAT_WM_Winter_BulbRed", WINTER_PALETTE["festive_red"], "glass", emission_hex=WINTER_PALETTE["festive_red"], emission_strength=0.95)
    m_gold = wm_mat("MAT_WM_Winter_StarGold", WINTER_PALETTE["festive_gold"], "brass", emission_hex=WINTER_PALETTE["festive_gold"], emission_strength=1.35)
    m_cyan = wm_mat("MAT_WM_Winter_BulbCyan", WINTER_PALETTE["portal_cyan"], "glass", emission_hex=WINTER_PALETTE["portal_cyan"], emission_strength=1.05)
    m_pink = wm_mat("MAT_WM_Winter_BulbPink", WINTER_PALETTE["festive_pink"], "glass", emission_hex=WINTER_PALETTE["festive_pink"], emission_strength=0.90)
    m_gift_g = wm_mat("MAT_WM_Winter_FestiveGreen", WINTER_PALETTE["festive_green"], "paint")
    m_gift_b = wm_mat("MAT_WM_Winter_FestiveBlue", WINTER_PALETTE["festive_blue"], "paint")

    bm = bmesh.new()
    # 0=stone, 1=bark, 2=dk, 3=mid, 4=snow, 5=red, 6=gold, 7=cyan, 8=pink, 9=gift_g, 10=gift_b
    add_cylinder(bm, (0.0, 0.0, 0.14 * sc), 1.15 * sc, 1.08 * sc, 0.28 * sc, segs=16, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.305 * sc), 1.12 * sc, 1.05 * sc, 0.065 * sc, segs=16, mat_idx=4)
    add_cylinder(bm, (0.0, 0.0, 0.56 * sc), 0.24 * sc, 0.12 * sc, 0.80 * sc, segs=10, mat_idx=1)

    tiers = [
        (0.54, 1.18, 0.62, 2),
        (0.96, 1.00, 0.56, 3),
        (1.36, 0.82, 0.50, 2),
        (1.72, 0.64, 0.45, 3),
        (2.04, 0.46, 0.40, 3),
        (2.34, 0.28, 0.38, 3),
    ]
    orn_mats = (5, 6, 7, 8)
    for ti, (z0, rad, h, mi) in enumerate(tiers):
        segs = 16
        z_bot = z0 * sc
        z_top = (z0 + h) * sc
        twist = ti * 0.42
        r_bot, r_mid = [], []
        for si in range(segs):
            a = (si / segs) * math.tau + twist
            is_lobe = (si % 2 == 0)
            scallop = 1.15 if is_lobe else 0.84
            rb = rad * sc * scallop
            lift = 0.03 * sc if is_lobe else -0.025 * sc
            r_bot.append(bm.verts.new((math.cos(a) * rb, math.sin(a) * rb, z_bot + lift)))
            r_mid.append(bm.verts.new((math.cos(a) * rb * 0.60, math.sin(a) * rb * 0.60, z_bot + h * 0.52 * sc)))
        v_apex = bm.verts.new((0.0, 0.0, z_top))
        v_under = bm.verts.new((0.0, 0.0, z_bot + 0.08 * sc))
        for si in range(segs):
            sj = (si + 1) % segs
            bm.faces.new((r_bot[si], r_bot[sj], r_mid[sj], r_mid[si])).material_index = mi
            bm.faces.new((r_mid[si], r_mid[sj], v_apex)).material_index = mi
            bm.faces.new((r_bot[sj], r_bot[si], v_under)).material_index = 2

        # Snow garlands & glowing ornaments embedded solidly inside the boughs (rad*0.76 -> ZERO floating!)
        n_orn = max(4, 10 - ti)
        for oi in range(n_orn):
            oa = (oi / n_orn) * math.tau + ti * 0.55
            if oi % 2 == 0:
                add_quad_sphere(
                    bm,
                    (math.cos(oa) * rad * 0.68 * sc, math.sin(oa) * rad * 0.68 * sc, z_bot + h * 0.30 * sc),
                    (0.18 * sc, 0.16 * sc, 0.085 * sc),
                    subdiv=1,
                    mat_idx=4,
                )
            ob_a = oa + math.pi / n_orn
            add_quad_sphere(
                bm,
                (math.cos(ob_a) * rad * 0.78 * sc, math.sin(ob_a) * rad * 0.78 * sc, z_bot + 0.12 * sc),
                (0.095 * sc, 0.095 * sc, 0.095 * sc),
                subdiv=1,
                mat_idx=orn_mats[(ti + oi) % len(orn_mats)],
            )

    # Festive stack of wrapped gift boxes nestled solidly onto the circular planter rim!
    gifts = [
        (-0.72, -0.62, 0.34, 0.30, 0.28, 5, 6, 0.2),
        (-0.34, -0.78, 0.28, 0.26, 0.24, 9, 5, -0.3),
        (0.54, -0.72, 0.32, 0.28, 0.26, 10, 6, 0.4),
        (0.78, -0.44, 0.26, 0.24, 0.30, 5, 4, -0.2),
    ]
    for gx, gy, gw, gd, gh, bm_i, rib_i, rot in gifts:
        gz = (0.31 + gh * 0.48) * sc
        add_beveled_box(bm, (gx * sc, gy * sc, gz), (gw * sc, gd * sc, gh * sc), bevel=0.02 * sc, segments=1, mat_idx=bm_i, rot_euler=(0.0, 0.0, rot))
        add_beveled_box(bm, (gx * sc, gy * sc, gz), ((gw + 0.032) * sc, 0.065 * sc, (gh + 0.028) * sc), bevel=0.008 * sc, segments=1, mat_idx=rib_i, rot_euler=(0.0, 0.0, rot))
        add_beveled_box(bm, (gx * sc, gy * sc, gz), (0.065 * sc, (gd + 0.032) * sc, (gh + 0.034) * sc), bevel=0.008 * sc, segments=1, mat_idx=rib_i, rot_euler=(0.0, 0.0, rot))

    tree_obj = finalize_mesh(
        "Winter_Hero_GrandChristmasTree",
        bm,
        [m_stone, m_bark, m_dk, m_mid, m_snow, m_red, m_gold, m_cyan, m_pink, m_gift_g, m_gift_b],
        col_arch,
        loc=(lx, ly, lz),
        uv_scale=1.4,
        vcol_bottom_dark=0.70,
    )

    bm_st = bmesh.new()
    add_quad_sphere(bm_st, (0.0, 0.0, 0.0), (0.14 * sc, 0.14 * sc, 0.14 * sc), subdiv=2, mat_idx=0)
    for si in range(5):
        sa = (si / 5.0) * math.tau + math.pi * 0.5
        add_cylinder(
            bm_st,
            (math.cos(sa) * 0.21 * sc, 0.0, math.sin(sa) * 0.21 * sc),
            0.075 * sc,
            0.008 * sc,
            0.28 * sc,
            segs=5,
            mat_idx=0,
            rot_euler=(0.0, math.pi * 0.5 - sa, 0.0),
        )
    star_obj = finalize_mesh(
        "WM_Anim_WinterStar_Tree",
        bm_st,
        m_gold,
        col_anim,
        loc=(lx, ly, lz + 2.94 * sc),
        uv_scale=2.0,
    )
    return [tree_obj, star_obj]


def build_festive_carousel_pavilion(grid: WinterGridSampler, col_arch, col_anim, tex_dir, lx=5.6, ly=5.2, sc=1.08):
    """HERO #3: Animated Festive Holiday Carousel / Snowglobe Pavilion (WM_Anim_WinterCarousel_Plaza)!"""
    lz = grid.height_local(lx, ly) - 0.06

    m_stone = wm_mat("MAT_WM_Foundation_Stone", WINTER_PALETTE["stone_frost"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wood = wm_mat("MAT_WM_Timber_WinterAlpine", WINTER_PALETTE["timber_alpine"], "timber", tex_dir, "T_WM_WoodPlank")
    m_red = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")
    m_cream = wm_mat("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_gold = wm_mat("MAT_WM_Winter_StarGold", WINTER_PALETTE["festive_gold"], "brass", emission_hex=WINTER_PALETTE["festive_gold"], emission_strength=1.2)
    m_glow = wm_mat("MAT_WM_Lantern_Glow", WINTER_PALETTE["lantern_warm"], "glass", emission_hex=WINTER_PALETTE["lantern_warm"], emission_strength=1.7)
    m_blue = wm_mat("MAT_WM_Winter_FestiveBlue", WINTER_PALETTE["festive_blue"], "paint")
    m_green = wm_mat("MAT_WM_Winter_FestiveGreen", WINTER_PALETTE["festive_green"], "paint")

    bm_base = bmesh.new()
    # 0=stone, 1=wood, 2=red, 3=cream, 4=snow, 5=gold, 6=glow
    add_cylinder(bm_base, (0.0, 0.0, 0.14 * sc), 1.38 * sc, 1.28 * sc, 0.30 * sc, segs=12, mat_idx=0)
    add_cylinder(bm_base, (0.0, 0.0, 0.32 * sc), 1.22 * sc, 1.22 * sc, 0.08 * sc, segs=12, mat_idx=1)
    for pi in range(6):
        pa = (pi / 6.0) * math.tau
        px, py = math.cos(pa) * 1.08 * sc, math.sin(pa) * 1.08 * sc
        add_cylinder(bm_base, (px, py, 0.96 * sc), 0.055 * sc, 0.048 * sc, 1.24 * sc, segs=8, mat_idx=1)
        add_quad_sphere(bm_base, (px * 1.03, py * 1.03, 1.50 * sc), (0.072 * sc, 0.072 * sc, 0.072 * sc), subdiv=1, mat_idx=6)

    n_gores = 12
    z_eave = 1.56 * sc
    z_peak = 2.48 * sc
    r_eave = 1.32 * sc
    v_peak = bm_base.verts.new((0.0, 0.0, z_peak))
    v_center = bm_base.verts.new((0.0, 0.0, z_eave + 0.04 * sc))
    ring_out = [bm_base.verts.new((math.cos((i / n_gores) * math.tau) * r_eave, math.sin((i / n_gores) * math.tau) * r_eave, z_eave)) for i in range(n_gores)]
    ring_mid = [bm_base.verts.new((math.cos((i / n_gores) * math.tau) * r_eave * 0.56, math.sin((i / n_gores) * math.tau) * r_eave * 0.56, z_eave + (z_peak - z_eave) * 0.48)) for i in range(n_gores)]
    for i in range(n_gores):
        j = (i + 1) % n_gores
        mi = 2 if (i % 2 == 0) else 3
        bm_base.faces.new((ring_out[i], ring_out[j], ring_mid[j], ring_mid[i])).material_index = mi
        bm_base.faces.new((ring_mid[i], ring_mid[j], v_peak)).material_index = mi
        bm_base.faces.new((ring_out[j], ring_out[i], v_center)).material_index = 1
    add_cylinder(bm_base, (0.0, 0.0, z_eave + 0.04 * sc), r_eave * 1.04, r_eave * 1.00, 0.11 * sc, segs=12, mat_idx=4)
    add_cylinder(bm_base, (0.0, 0.0, z_peak + 0.16 * sc), 0.05 * sc, 0.015 * sc, 0.34 * sc, segs=8, mat_idx=5)
    add_quad_sphere(bm_base, (0.0, 0.0, z_peak + 0.34 * sc), (0.10 * sc, 0.10 * sc, 0.10 * sc), subdiv=2, mat_idx=5)

    pav_obj = finalize_mesh(
        "Winter_Hero_CarouselPavilion",
        bm_base,
        [m_stone, m_wood, m_red, m_cream, m_snow, m_gold, m_glow],
        col_arch,
        loc=(lx, ly, lz),
        uv_scale=1.3,
        vcol_bottom_dark=0.72,
    )

    bm_spin = bmesh.new()
    add_cylinder(bm_spin, (0.0, 0.0, 0.62 * sc), 0.22 * sc, 0.18 * sc, 1.18 * sc, segs=12, mat_idx=0)
    add_cylinder(bm_spin, (0.0, 0.0, 0.05 * sc), 0.94 * sc, 0.94 * sc, 0.08 * sc, segs=16, mat_idx=1)
    sleigh_mats = (1, 2, 3, 4)
    for si in range(4):
        sa = (si / 4.0) * math.tau
        sx, sy = math.cos(sa) * 0.66 * sc, math.sin(sa) * 0.66 * sc
        add_cylinder(bm_spin, (sx, sy, 0.62 * sc), 0.030 * sc, 0.030 * sc, 1.12 * sc, segs=8, mat_idx=0)
        rot_t = sa + math.pi * 0.5
        s_z = (0.36 + (0.08 if si % 2 == 0 else -0.04)) * sc
        add_beveled_box(bm_spin, (sx, sy, s_z), (0.38 * sc, 0.22 * sc, 0.20 * sc), bevel=0.03 * sc, segments=1, mat_idx=sleigh_mats[si], rot_euler=(0.0, 0.0, rot_t))
        add_beveled_box(bm_spin, (sx, sy, s_z + 0.14 * sc), (0.18 * sc, 0.16 * sc, 0.14 * sc), bevel=0.02 * sc, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, rot_t))
    spin_obj = finalize_mesh(
        "WM_Anim_WinterCarousel_Plaza",
        bm_spin,
        [m_gold, m_red, m_blue, m_green, m_cream, m_glow],
        col_anim,
        loc=(lx, ly, lz + 0.36 * sc),
        uv_scale=1.6,
    )
    return [pav_obj, spin_obj]


def build_winter_storybook_chalet(name, grid: WinterGridSampler, col_arch, tex_dir, lx, ly, rot_z=0.0, scale=1.0, wall_key="wall_cream", roof_key="roof_pine"):
    """Cozy snow-blanketed Alpine Chalet Cottage (West Bakery & East Gingerbread Workshop)."""
    lz = grid.height_local(lx, ly) - 0.07
    sc = scale

    m_stone = wm_mat("MAT_WM_Foundation_Stone", WINTER_PALETTE["stone_frost"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wall = wm_mat(f"MAT_WM_Wall_{wall_key}", WINTER_PALETTE[wall_key], "plaster", tex_dir, "T_WM_Plaster")
    m_wood = wm_mat("MAT_WM_Timber_WinterAlpine", WINTER_PALETTE["timber_alpine"], "timber", tex_dir, "T_WM_WoodPlank")
    m_roof = wm_mat(f"MAT_WM_Roof_{roof_key}", WINTER_PALETTE[roof_key], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_glass = wm_mat("MAT_WM_Window_Warm", WINTER_PALETTE["window_warm"], "glass", emission_hex=WINTER_PALETTE["window_warm"], emission_strength=0.90)
    m_red = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")
    m_cream = wm_mat("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_ice = wm_mat("MAT_WM_Winter_GlacierIce", WINTER_PALETTE["glacier_crystal"], "glass", tex_dir, "T_WM_WinterIceCliff")

    w, d, wh, rh = 1.78 * sc, 1.38 * sc, 0.88 * sc, 0.68 * sc
    bm = bmesh.new()
    # 0=stone, 1=wall, 2=wood, 3=roof, 4=snow, 5=glass, 6=red, 7=cream, 8=ice
    add_beveled_box(bm, (0.0, 0.0, 0.12 * sc), (w + 0.18 * sc, d + 0.18 * sc, 0.34 * sc), bevel=0.035 * sc, segments=2, mat_idx=0)
    add_beveled_box(bm, (0.0, 0.0, 0.24 * sc + wh * 0.5), (w, d, wh), bevel=0.03 * sc, segments=2, mat_idx=1)
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            add_beveled_box(bm, (sx * (w * 0.5 + 0.015), sy * (d * 0.5 + 0.015), 0.24 * sc + wh * 0.5), (0.098 * sc, 0.098 * sc, wh - 0.04 * sc), bevel=0.012 * sc, segments=1, mat_idx=2)
    add_beveled_box(bm, (0.0, 0.0, 0.24 * sc + wh - 0.02), (w + 0.13 * sc, d + 0.13 * sc, 0.08 * sc), bevel=0.015 * sc, segments=1, mat_idx=2)

    z_eave = 0.24 * sc + wh - 0.03
    add_gable_wall_triangles(bm, (0.0, 0.0), z_eave, w - 0.05, d - 0.05, rh - 0.02, mat_idx=1)
    add_curved_gable_roof(bm, (0.0, 0.0), z_eave, w, d, rh, overhang=0.18 * sc, thickness=0.068 * sc, flare=0.16, mat_idx=3, steps=4)
    add_snow_cap_slab(bm, (0.0, 0.0), z_eave, w, d, rh, roof_thick=0.068 * sc, overhang=0.21 * sc, thickness=0.092 * sc, mat_idx=4, steps=4)
    add_icicle_row(bm, -w * 0.46, w * 0.46, -d * 0.5 - 0.14 * sc, z_eave + 0.03 * sc, count=7, mat_idx=8, seed=210, scale=0.88 * sc)

    # Crooked stone chimney + snow cap
    add_beveled_box(bm, (w * 0.30, d * 0.18, z_eave + rh * 0.74), (0.26 * sc, 0.26 * sc, 0.84 * sc), bevel=0.025 * sc, segments=1, mat_idx=0, rot_euler=(0.03, -0.04, 0.0))
    add_beveled_box(bm, (w * 0.30, d * 0.18, z_eave + rh * 0.74 + 0.45 * sc), (0.34 * sc, 0.34 * sc, 0.09 * sc), bevel=0.02 * sc, segments=1, mat_idx=4)

    # Door, windows & solidly mounted striped awning (header beam welds all 5 slats into wall!)
    fy = -d * 0.5
    add_beveled_box(bm, (0.0, fy - 0.02, 0.24 * sc + 0.28 * sc), (0.36 * sc, 0.09 * sc, 0.52 * sc), bevel=0.015 * sc, segments=1, mat_idx=2)
    for wx in (-w * 0.31, w * 0.31):
        add_beveled_box(bm, (wx, fy - 0.02, 0.24 * sc + wh * 0.52), (0.34 * sc, 0.08 * sc, 0.32 * sc), bevel=0.01 * sc, segments=1, mat_idx=7)
        add_beveled_box(bm, (wx, fy - 0.05, 0.24 * sc + wh * 0.52), (0.26 * sc, 0.045 * sc, 0.24 * sc), bevel=0.006 * sc, segments=1, mat_idx=5)
        add_beveled_box(bm, (wx, fy - 0.072, 0.24 * sc + wh * 0.52), (0.28 * sc, 0.025 * sc, 0.028 * sc), bevel=0.003 * sc, segments=1, mat_idx=2)
        add_beveled_box(bm, (wx, fy - 0.072, 0.24 * sc + wh * 0.52), (0.028 * sc, 0.025 * sc, 0.26 * sc), bevel=0.003 * sc, segments=1, mat_idx=2)
    add_beveled_box(bm, (0.0, fy - 0.03 * sc, 0.24 * sc + wh * 0.83), (0.96 * sc, 0.14 * sc, 0.07 * sc), bevel=0.01 * sc, segments=1, mat_idx=2)
    for si in range(5):
        ax = (-0.36 + si * 0.18) * sc
        add_beveled_box(bm, (ax, fy - 0.12 * sc, 0.24 * sc + wh * 0.78), (0.172 * sc, 0.28 * sc, 0.055 * sc), bevel=0.008 * sc, segments=1, mat_idx=(6 if si % 2 == 0 else 7), rot_euler=(math.radians(24.0), 0.0, 0.0))

    return finalize_mesh(
        name,
        bm,
        [m_stone, m_wall, m_wood, m_roof, m_snow, m_glass, m_red, m_cream, m_ice],
        col_arch,
        loc=(lx, ly, lz),
        rot_z=rot_z,
        uv_scale=1.25,
        vcol_bottom_dark=0.72,
    )


def build_christmas_market_stall(name, grid: WinterGridSampler, col_arch, tex_dir, lx, ly, rot_z=0.0, scale=1.0, stripe_key="festive_red"):
    """Storybook Christmas Market Timber Booth with solidly attached awning, wired hanging bulbs & cocoa barrel!"""
    lz = grid.height_local(lx, ly) - 0.04
    sc = scale

    m_wood = wm_mat("MAT_WM_Timber_WinterAlpine", WINTER_PALETTE["timber_alpine"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dark = wm_mat("MAT_WM_Timber_WinterDark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_stripe = wm_mat(f"MAT_WM_Awning_{stripe_key}", WINTER_PALETTE[stripe_key], "fabric")
    m_cream = wm_mat("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_glow = wm_mat("MAT_WM_Lantern_Glow", WINTER_PALETTE["lantern_warm"], "glass", emission_hex=WINTER_PALETTE["lantern_warm"], emission_strength=1.55)
    m_wreath = wm_mat("MAT_WM_Pine_WinterMid", WINTER_PALETTE["pine_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_gold = wm_mat("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_red = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")

    bm = bmesh.new()
    # 0=wood, 1=dark, 2=snow, 3=stripe, 4=cream, 5=glow, 6=wreath, 7=gold, 8=red
    w, d = 1.92 * sc, 1.12 * sc
    add_beveled_box(bm, (0.0, 0.0, 0.30 * sc), (w, d, 0.62 * sc), bevel=0.025 * sc, segments=2, mat_idx=0)
    add_beveled_box(bm, (0.0, -d * 0.5 - 0.06 * sc, 0.58 * sc), (w + 0.14 * sc, 0.24 * sc, 0.08 * sc), bevel=0.015 * sc, segments=1, mat_idx=1)
    # Inset rear wall cleanly between corner posts (zero coplanar overlap!)
    add_beveled_box(bm, (0.0, d * 0.43, 0.90 * sc), (w - 0.18 * sc, 0.12 * sc, 0.78 * sc), bevel=0.015 * sc, segments=1, mat_idx=1)
    for sx in (-w * 0.46, w * 0.46):
        for sy in (-d * 0.44, d * 0.44):
            add_beveled_box(bm, (sx, sy, 0.88 * sc), (0.11 * sc, 0.11 * sc, 1.12 * sc), bevel=0.012 * sc, segments=1, mat_idx=1)
    # Solid front timber header beam connecting front posts -> awning slats & hanging bulbs attach cleanly!
    add_beveled_box(bm, (0.0, -d * 0.44, 1.33 * sc), (w + 0.12 * sc, 0.14 * sc, 0.11 * sc), bevel=0.015 * sc, segments=1, mat_idx=1)

    for mx in (-0.54, -0.18, 0.18, 0.54):
        add_cylinder(bm, (mx * sc, -d * 0.48, 0.67 * sc), 0.075 * sc, 0.085 * sc, 0.12 * sc, segs=8, mat_idx=4)
        # Hanging bulb wired cleanly up into header beam (ZERO floating bulbs!)
        add_cylinder(bm, (mx * sc, -d * 0.40, 1.29 * sc), 0.016 * sc, 0.016 * sc, 0.13 * sc, segs=6, mat_idx=1)
        add_quad_sphere(bm, (mx * sc, -d * 0.40, 1.21 * sc), (0.058 * sc, 0.058 * sc, 0.058 * sc), subdiv=1, mat_idx=5)

    for wi in range(8):
        wa = (wi / 8.0) * math.tau
        add_quad_sphere(bm, (math.cos(wa) * 0.14 * sc, -d * 0.50, 0.30 * sc + math.sin(wa) * 0.14 * sc), (0.052 * sc, 0.048 * sc, 0.052 * sc), subdiv=1, mat_idx=6)
    add_quad_sphere(bm, (0.0, -d * 0.54, 0.17 * sc), (0.058 * sc, 0.045 * sc, 0.045 * sc), subdiv=1, mat_idx=8)

    # Prominent Striped Sloping Front Awning anchored solidly onto the front header beam!
    n_stripes = 7
    awn_w = w + 0.16 * sc
    sw = awn_w / n_stripes
    for si in range(n_stripes):
        ax = -awn_w * 0.5 + (si + 0.5) * sw
        add_beveled_box(
            bm,
            (ax, -d * 0.5 - 0.16 * sc, 1.25 * sc),
            (sw * 0.96, 0.52 * sc, 0.068 * sc),
            bevel=0.012 * sc,
            segments=1,
            mat_idx=(3 if si % 2 == 0 else 4),
            rot_euler=(math.radians(24.0), 0.0, 0.0),
        )

    # Snow-blanketed wooden pitched booth roof (non-overlapping snow cap!)
    add_curved_gable_roof(bm, (0.0, 0.06 * sc), 1.36 * sc, w + 0.08 * sc, d + 0.14 * sc, 0.42 * sc, overhang=0.14 * sc, thickness=0.06 * sc, flare=0.12, mat_idx=1, steps=3)
    add_snow_cap_slab(bm, (0.0, 0.06 * sc), 1.36 * sc, w + 0.08 * sc, d + 0.14 * sc, 0.42 * sc, roof_thick=0.06 * sc, overhang=0.17 * sc, thickness=0.082 * sc, mat_idx=2, steps=3)
    add_beveled_box(bm, (0.0, -d * 0.44, 1.56 * sc), (0.76 * sc, 0.09 * sc, 0.22 * sc), bevel=0.015 * sc, segments=1, mat_idx=7)

    # Side cocoa barrel anchored cleanly against booth flank
    add_cylinder(bm, (w * 0.58, -0.22 * sc, 0.24 * sc), 0.18 * sc, 0.16 * sc, 0.46 * sc, segs=10, mat_idx=0)
    add_cylinder(bm, (w * 0.58, -0.22 * sc, 0.49 * sc), 0.16 * sc, 0.14 * sc, 0.06 * sc, segs=10, mat_idx=2)

    return finalize_mesh(
        name,
        bm,
        [m_wood, m_dark, m_snow, m_stripe, m_cream, m_glow, m_wreath, m_gold, m_red],
        col_arch,
        loc=(lx, ly, lz),
        rot_z=rot_z,
        uv_scale=1.4,
        vcol_bottom_dark=0.76,
    )


def build_festive_garland_arch(name, grid: WinterGridSampler, col_arch, tex_dir, lx, ly, rot_z=0.0, span=2.85, height=2.28):
    """Graceful Christmas Market timber garland archway with wrought-iron lantern brackets (ZERO floating!)."""
    lz = grid.height_local(lx, ly) - 0.04
    m_wood = wm_mat("MAT_WM_Timber_WinterDark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_wreath = wm_mat("MAT_WM_Pine_WinterMid", WINTER_PALETTE["pine_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_red = wm_mat("MAT_WM_Winter_BulbRed", WINTER_PALETTE["festive_red"], "glass", emission_hex=WINTER_PALETTE["festive_red"], emission_strength=1.35)
    m_gold = wm_mat("MAT_WM_Lantern_Glow", WINTER_PALETTE["lantern_warm"], "glass", emission_hex=WINTER_PALETTE["lantern_warm"], emission_strength=1.8)
    m_cyan = wm_mat("MAT_WM_Winter_BulbCyan", WINTER_PALETTE["portal_cyan"], "glass", emission_hex=WINTER_PALETTE["portal_cyan"], emission_strength=1.35)

    bm = bmesh.new()
    # 0=wood, 1=snow, 2=wreath, 3=red, 4=gold, 5=cyan
    half = span * 0.5
    for sx in (-half, half):
        add_cylinder(bm, (sx, 0.0, height * 0.5), 0.10, 0.075, height, segs=8, mat_idx=0)
        add_quad_sphere(bm, (sx, 0.0, height + 0.05), (0.12, 0.12, 0.07), subdiv=1, mat_idx=1)
        # Wrought bracket arm connecting lantern solidly to timber post!
        inner_x = sx * 0.85
        add_beveled_box(bm, (0.5 * (sx + inner_x), 0.0, height - 0.24), (abs(sx - inner_x) + 0.08, 0.045, 0.045), bevel=0.008, segments=1, mat_idx=0)
        add_cylinder(bm, (inner_x, 0.0, height - 0.30), 0.02, 0.02, 0.12, segs=6, mat_idx=0)
        add_quad_sphere(bm, (inner_x, 0.0, height - 0.39), (0.075, 0.075, 0.095), subdiv=1, mat_idx=4)

    n_seg = 12
    bulb_mats = (4, 3, 5)
    for i in range(n_seg):
        tm = (i + 0.5) / n_seg
        x = -half + span * tm
        sag = math.sin(tm * math.pi) * 0.30
        z = height - 0.08 - sag
        add_quad_sphere(bm, (x, 0.0, z), (span / n_seg * 0.78, 0.11, 0.11), subdiv=1, mat_idx=2)
        if i % 3 == 1:
            add_quad_sphere(bm, (x, 0.0, z + 0.09), (0.13, 0.09, 0.055), subdiv=1, mat_idx=1)
        if i % 2 == 0:
            add_quad_sphere(bm, (x, 0.0, z - 0.11), (0.092, 0.092, 0.092), subdiv=1, mat_idx=bulb_mats[(i // 2) % 3])
    zc = height - 0.40
    for wi in range(10):
        wa = (wi / 10.0) * math.tau
        add_quad_sphere(bm, (math.cos(wa) * 0.24, 0.0, zc + math.sin(wa) * 0.24), (0.080, 0.060, 0.080), subdiv=1, mat_idx=2)
    add_quad_sphere(bm, (0.0, 0.0, zc - 0.24), (0.105, 0.065, 0.080), subdiv=1, mat_idx=3)

    return finalize_mesh(
        name,
        bm,
        [m_wood, m_snow, m_wreath, m_red, m_gold, m_cyan],
        col_arch,
        loc=(lx, ly, lz),
        rot_z=rot_z,
        uv_scale=1.5,
    )


def build_stage_easter_egg_vignettes(grid: WinterGridSampler, col_arch, tex_dir):
    """Charming miniatures of ac219837's iconic Winter gimmicks: xmas-10 Cannon + Portal & xmas-06 Snow Bunker!"""
    m_wood = wm_mat("MAT_WM_Timber_WinterAlpine", WINTER_PALETTE["timber_alpine"], "timber", tex_dir, "T_WM_WoodPlank")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_red = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")
    m_blue = wm_mat("MAT_WM_Winter_FestiveBlue", WINTER_PALETTE["festive_blue"], "paint")
    m_gold = wm_mat("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_portal = wm_mat("MAT_WM_Winter_PortalCyan", WINTER_PALETTE["portal_cyan"], "glass", emission_hex=WINTER_PALETTE["portal_cyan"], emission_strength=1.85)
    m_dark = wm_mat("MAT_WM_Timber_WinterDark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")

    objs = []

    cx, cy = -9.8, 0.95
    cz = grid.height_local(cx, cy) - 0.02
    bm_c = bmesh.new()
    add_beveled_box(bm_c, (0.0, 0.0, 0.16), (0.58, 0.44, 0.18), bevel=0.025, segments=1, mat_idx=0)
    for wy in (-0.25, 0.25):
        add_cylinder(bm_c, (-0.12, wy, 0.14), 0.15, 0.15, 0.07, segs=12, mat_idx=6, rot_euler=(math.radians(90.0), 0.0, 0.0))
    add_cylinder(bm_c, (0.14, 0.0, 0.44), 0.20, 0.15, 0.72, segs=14, mat_idx=2, rot_euler=(0.0, math.radians(52.0), 0.0))
    add_cylinder(bm_c, (0.20, 0.0, 0.49), 0.195, 0.175, 0.24, segs=14, mat_idx=3, rot_euler=(0.0, math.radians(52.0), 0.0))
    add_cylinder(bm_c, (0.42, 0.0, 0.65), 0.195, 0.195, 0.08, segs=14, mat_idx=4, rot_euler=(0.0, math.radians(52.0), 0.0))

    px, py = -0.95, 0.95
    add_beveled_box(bm_c, (px - 0.42, py, 0.52), (0.15, 0.16, 1.04), bevel=0.02, segments=1, mat_idx=0)
    add_beveled_box(bm_c, (px + 0.42, py, 0.52), (0.15, 0.16, 1.04), bevel=0.02, segments=1, mat_idx=0)
    add_beveled_box(bm_c, (px, py, 1.04), (1.08, 0.22, 0.16), bevel=0.02, segments=1, mat_idx=0)
    add_beveled_box(bm_c, (px, py, 1.16), (1.14, 0.26, 0.09), bevel=0.02, segments=1, mat_idx=1)
    add_cylinder(bm_c, (px, py, 0.54), 0.34, 0.34, 0.07, segs=18, mat_idx=4, rot_euler=(math.radians(90.0), 0.0, 0.0))
    add_cylinder(bm_c, (px, py, 0.54), 0.26, 0.26, 0.095, segs=18, mat_idx=5, rot_euler=(math.radians(90.0), 0.0, 0.0))

    objs.append(
        finalize_mesh(
            "Winter_Vignette_CannonPortal",
            bm_c,
            [m_wood, m_snow, m_red, m_blue, m_gold, m_portal, m_dark],
            col_arch,
            loc=(cx, cy, cz),
            rot_z=-0.35,
            uv_scale=1.5,
        )
    )

    bx, by = 11.4, 1.2
    bz = grid.height_local(bx, by) - 0.04
    bm_b = bmesh.new()
    add_beveled_box(bm_b, (-0.52, 0.0, 0.36), (0.18, 0.86, 0.72), bevel=0.02, segments=1, mat_idx=0)
    add_beveled_box(bm_b, (0.52, 0.0, 0.36), (0.18, 0.86, 0.72), bevel=0.02, segments=1, mat_idx=0)
    add_beveled_box(bm_b, (0.0, 0.38, 0.36), (0.94, 0.16, 0.72), bevel=0.02, segments=1, mat_idx=0)
    add_beveled_box(bm_b, (0.0, 0.08, 0.32), (0.88, 0.12, 0.62), bevel=0.01, segments=1, mat_idx=6)
    add_beveled_box(bm_b, (0.0, -0.38, 0.66), (1.26, 0.20, 0.14), bevel=0.02, segments=1, mat_idx=2)
    add_beveled_box(bm_b, (0.0, 0.0, 0.81), (1.42, 1.06, 0.16), bevel=0.03, segments=2, mat_idx=1)
    add_quad_sphere(bm_b, (0.0, 0.0, 0.93), (0.64, 0.46, 0.14), subdiv=2, mat_idx=1)
    add_cylinder(bm_b, (0.0, -0.78, 0.16), 0.16, 0.14, 0.32, segs=10, mat_idx=4)
    add_cylinder(bm_b, (0.0, -0.78, 0.35), 0.11, 0.11, 0.08, segs=10, mat_idx=2)

    objs.append(
        finalize_mesh(
            "Winter_Vignette_SnowBunker",
            bm_b,
            [m_wood, m_snow, m_red, m_blue, m_gold, m_portal, m_dark],
            col_arch,
            loc=(bx, by, bz),
            rot_z=-0.45,
            uv_scale=1.5,
        )
    )
    return objs


# ---------------------------------------------------------------------------
# 4. Bold Chiseled Alpine Glacier Mountain Crags, Snowy Pines, Lamps & Pier!
# ---------------------------------------------------------------------------
def build_alpine_glacier_peaks(grid: WinterGridSampler, col_arch, tex_dir):
    """Luminous faceted turquoise-cyan alpine glacier mountain crags with crisp snow shoulders."""
    m_ice_dk = wm_mat("MAT_WM_Winter_GlacierDeep", "#4D8CC4", "crystal", tex_dir, "T_WM_WinterIceCliff")
    m_ice_md = wm_mat("MAT_WM_Winter_GlacierIce", "#78C8F2", "glass", tex_dir, "T_WM_WinterIceCliff")
    m_ice_hi = wm_mat("MAT_WM_Winter_IceCrystal", "#ACEAFF", "glass", tex_dir, "T_WM_WinterIceCliff", emission_hex="#7AD8FF", emission_strength=0.30)
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")

    bm = bmesh.new()
    # 0=ice_dk, 1=ice_md, 2=ice_hi, 3=snow
    peaks = [
        (-11.8, 4.7, 1.38, 11),
        (-6.8, 5.7, 1.52, 22),
        (3.2, 6.2, 1.48, 33),
        (11.6, 4.8, 1.42, 44),
        (-12.3, -0.4, 0.96, 55),
        (12.2, -1.6, 1.00, 66),
    ]
    for px, py, sc, seed in peaks:
        rng = random.Random(seed)
        pz = grid.height_local(px, py) - 0.16
        # Chiseled stepped alpine crag cluster (sharp faceted 5/6-sided mountain spires!)
        spires = [
            # (ox, oy, h, r_bot, r_top, tilt_x, tilt_y, mat_idx)
            ( 0.00,  0.14, 2.05, 0.68, 0.06,  0.07, -0.05, 0),
            (-0.52, -0.06, 1.48, 0.52, 0.05,  0.15,  0.16, 1),
            ( 0.54,  0.02, 1.56, 0.54, 0.05, -0.10, -0.18, 1),
            (-0.18, -0.34, 1.15, 0.42, 0.04, -0.16,  0.10, 2),
            ( 0.28, -0.28, 1.02, 0.36, 0.03, -0.12, -0.14, 2),
        ]
        for si, (ox, oy, sh, rb, rt, rx, ry, mi) in enumerate(spires):
            add_cylinder(
                bm,
                (px + ox * sc, py + oy * sc, pz + sh * 0.44 * sc),
                rb * sc,
                rt * sc,
                sh * sc,
                segs=6 if si % 2 == 0 else 5,
                mat_idx=mi,
                rot_euler=(rx, ry, rng.uniform(0.2, 2.8) + si * 0.7),
            )
        # Crisp angular snow-shelf blanket draped onto the front shoulder of the crag
        add_cylinder(bm, (px - 0.08 * sc, py - 0.18 * sc, pz + 0.58 * sc), 0.72 * sc, 0.24 * sc, 0.42 * sc, segs=7, mat_idx=3, rot_euler=(0.14, -0.06, seed * 0.4))

    return finalize_mesh(
        "Winter_Alpine_GlacierPeaks",
        bm,
        [m_ice_dk, m_ice_md, m_ice_hi, m_snow],
        col_arch,
        uv_scale=0.85,
        sharp_angle_deg=28.0,
        vcol_bottom_dark=0.72,
    )


def build_snowy_pine_forest(grid: WinterGridSampler, col_foliage, tex_dir):
    """18 Varied L/M/S Sculpted Multi-Tier Snow-Laden Alpine Pines + Holly Bushes."""
    m_bark = wm_mat("MAT_WM_Pine_Bark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dk = wm_mat("MAT_WM_Pine_WinterDark", WINTER_PALETTE["pine_dark"], "foliage", tex_dir, "T_WM_Foliage")
    m_mid = wm_mat("MAT_WM_Pine_WinterMid", WINTER_PALETTE["pine_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_tip = wm_mat("MAT_WM_Pine_WinterTip", WINTER_PALETTE["pine_tip"], "foliage", tex_dir, "T_WM_Foliage")
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_berry = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")

    bm = bmesh.new()
    # 0=bark, 1=dk, 2=mid, 3=tip, 4=snow, 5=berry

    pines = [
        (-12.1, -2.5, 1.05, 101), (-11.7, 0.6, 1.24, 102), (-12.2, 2.5, 0.96, 103),
        (-8.6, 4.9, 1.32, 104),  (-5.4, 5.2, 1.04, 105),  (-2.2, 6.1, 1.18, 106),
        (2.4, 5.8, 1.10, 107),   (4.1, 5.9, 1.26, 108),   (7.5, 5.6, 1.18, 109),
        (11.1, 3.6, 1.05, 110),  (12.1, 0.4, 1.22, 111),  (11.8, -2.7, 0.98, 112),
        (11.4, -4.1, 0.86, 113), (-8.2, -0.7, 0.94, 114), (-4.7, -0.5, 0.84, 115),
        (6.4, -0.4, 0.92, 116),  (-11.8, -4.2, 0.86, 117),(8.1, 4.4, 0.88, 118),
    ]

    for px, py, sc, seed in pines:
        rng = random.Random(seed)
        pz = grid.height_local(px, py) - 0.05
        s = sc * 1.18
        add_cylinder(bm, (px, py, pz + 0.24 * s), 0.11 * s, 0.048 * s, 0.58 * s, segs=8, mat_idx=0)
        tiers = [
            (0.28, 0.56, 0.40, 1),
            (0.54, 0.47, 0.36, 2),
            (0.78, 0.37, 0.32, 2),
            (1.00, 0.27, 0.28, 3),
            (1.20, 0.17, 0.26, 3),
        ]
        for ti, (z0, rad, h, mi) in enumerate(tiers):
            segs = 14
            z_bot = pz + z0 * s
            z_top = pz + (z0 + h) * s
            twist = ti * 0.44 + rng.uniform(-0.12, 0.12)
            r_bot, r_mid = [], []
            for si in range(segs):
                a = (si / segs) * math.tau + twist
                is_lobe = (si % 2 == 0)
                scallop = (1.16 if is_lobe else 0.82) + rng.uniform(-0.04, 0.04)
                rb = rad * s * scallop
                lift = 0.02 * s if is_lobe else -0.02 * s
                r_bot.append(bm.verts.new((px + math.cos(a) * rb, py + math.sin(a) * rb, z_bot + lift)))
                r_mid.append(bm.verts.new((px + math.cos(a) * rb * 0.58, py + math.sin(a) * rb * 0.58, z_bot + h * 0.48 * s)))
            v_apex = bm.verts.new((px + rng.uniform(-0.02, 0.02) * s, py + rng.uniform(-0.02, 0.02) * s, z_top))
            v_under = bm.verts.new((px, py, z_bot + 0.05 * s))
            for si in range(segs):
                sj = (si + 1) % segs
                bm.faces.new((r_bot[si], r_bot[sj], r_mid[sj], r_mid[si])).material_index = mi
                bm.faces.new((r_mid[si], r_mid[sj], v_apex)).material_index = mi
                bm.faces.new((r_bot[sj], r_bot[si], v_under)).material_index = 1

            n_caps = 5 if ti < 3 else 3
            for ci in range(n_caps):
                ca = (ci / n_caps) * math.tau + twist + 0.25
                add_quad_sphere(
                    bm,
                    (px + math.cos(ca) * rad * 0.52 * s, py + math.sin(ca) * rad * 0.52 * s, z_bot + h * 0.42 * s),
                    (rad * 0.34 * s, rad * 0.30 * s, 0.078 * s),
                    subdiv=1,
                    mat_idx=4,
                    noise_amp=0.10,
                    seed=seed + ti * 13 + ci,
                )
        add_quad_sphere(bm, (px, py, pz + 1.44 * s), (0.14 * s, 0.14 * s, 0.10 * s), subdiv=1, mat_idx=4)

    holly_spots = [
        (-7.6, -2.0), (-2.6, -2.0), (2.4, -2.0), (7.0, -2.0),
        (-8.6, 3.8), (-1.4, 4.1), (3.4, 4.1), (7.6, 3.8),
        (-11.4, -3.5), (10.8, -2.4),
    ]
    for hi, (hx, hy) in enumerate(holly_spots):
        hz = grid.height_local(hx, hy) - 0.02
        for pi in range(4):
            pa = pi * 1.57 + hi * 0.5
            add_quad_sphere(bm, (hx + math.cos(pa) * 0.15, hy + math.sin(pa) * 0.15, hz + 0.15), (0.20, 0.18, 0.16), subdiv=1, mat_idx=(1 if pi % 2 == 0 else 2), noise_amp=0.12, seed=600 + hi * 5 + pi)
        add_quad_sphere(bm, (hx, hy, hz + 0.26), (0.22, 0.20, 0.09), subdiv=1, mat_idx=4)
        for bi in range(3):
            ba = bi * 2.1 + hi
            add_quad_sphere(bm, (hx + math.cos(ba) * 0.15, hy + math.sin(ba) * 0.15, hz + 0.22), (0.044, 0.044, 0.044), subdiv=1, mat_idx=5)

    return finalize_mesh(
        "Winter_Foliage_SnowyPines",
        bm,
        [m_bark, m_dk, m_mid, m_tip, m_snow, m_berry],
        col_foliage,
        uv_scale=1.5,
        vcol_bottom_dark=0.68,
    )


def build_lamps_snowman_and_pier(grid: WinterGridSampler, col_arch, col_anim, tex_dir):
    """Victorian Street Lamps, Snowmen, Seamless Candy Canes, SW Entry Pier & Animated Strait Props!"""
    m_wood = wm_mat("MAT_WM_Timber_WinterAlpine", WINTER_PALETTE["timber_alpine"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dark = wm_mat("MAT_WM_Timber_WinterDark", WINTER_PALETTE["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_iron = wm_mat("MAT_WM_Winter_Iron", WINTER_PALETTE["lamp_iron"], "chrome")
    m_glow = wm_mat("MAT_WM_Lantern_Glow", WINTER_PALETTE["lantern_warm"], "glass", emission_hex=WINTER_PALETTE["lantern_warm"], emission_strength=1.9)
    m_snow = wm_mat("MAT_WM_Winter_SnowCap", WINTER_PALETTE["snow_bright"], "sand", tex_dir, "T_WM_WinterSnow")
    m_red = wm_mat("MAT_WM_Winter_FestiveRed", WINTER_PALETTE["festive_red"], "paint")
    m_green = wm_mat("MAT_WM_Winter_FestiveGreen", WINTER_PALETTE["festive_green"], "paint")
    m_white = wm_mat("MAT_WM_Winter_CandyWhite", WINTER_PALETTE["candy_white"], "paint")
    m_orange = wm_mat("MAT_WM_Winter_Carrot", "#F07824", "paint")
    m_gold = wm_mat("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_ice = wm_mat("MAT_WM_Winter_IceCrystal", WINTER_PALETTE["glacier_crystal"], "glass", tex_dir, "T_WM_WinterIceCliff")

    bm = bmesh.new()
    # 0=wood, 1=dark, 2=iron, 3=glow, 4=snow, 5=red, 6=green, 7=white, 8=orange, 9=gold

    # 1. Vintage Black-Iron Victorian Winter Street Lamps (strictly outside road curb so ZERO road z-fighting!)
    lamps = [
        (-8.0, -4.76), (-3.0, -4.76), (2.0, -4.76), (7.0, -4.76),
        (-3.2, 1.24),  (5.2, 1.24),   (-8.4, 3.82), (7.8, 3.82),
    ]
    for lx_l, ly_l in lamps:
        lz_l = grid.height_local(lx_l, ly_l) - 0.03
        add_cylinder(bm, (lx_l, ly_l, lz_l + 0.14), 0.12, 0.07, 0.28, segs=8, mat_idx=2)
        add_cylinder(bm, (lx_l, ly_l, lz_l + 0.72), 0.048, 0.038, 1.08, segs=8, mat_idx=2)
        add_beveled_box(bm, (lx_l, ly_l, lz_l + 1.02), (0.18, 0.08, 0.08), bevel=0.015, segments=1, mat_idx=5)
        add_cylinder(bm, (lx_l, ly_l, lz_l + 1.35), 0.09, 0.13, 0.24, segs=6, mat_idx=3)
        add_cylinder(bm, (lx_l, ly_l, lz_l + 1.52), 0.18, 0.03, 0.12, segs=6, mat_idx=2)
        add_quad_sphere(bm, (lx_l, ly_l, lz_l + 1.58), (0.14, 0.14, 0.06), subdiv=1, mat_idx=4)

    # 2. Cheerful Top-Hat Snowmen (non-overlapping hat band radius!)
    for smx, smy, srot in [(3.15, -1.05, -0.45), (-4.9, 3.92, 0.35)]:
        smz = grid.height_local(smx, smy) - 0.03
        add_quad_sphere(bm, (smx, smy, smz + 0.28), (0.34, 0.34, 0.30), subdiv=2, mat_idx=4)
        add_quad_sphere(bm, (smx, smy, smz + 0.66), (0.25, 0.25, 0.23), subdiv=2, mat_idx=4)
        add_quad_sphere(bm, (smx, smy, smz + 0.96), (0.18, 0.18, 0.18), subdiv=2, mat_idx=4)
        add_cylinder(bm, (smx, smy, smz + 0.80), 0.21, 0.21, 0.08, segs=12, mat_idx=5)
        add_cylinder(bm, (smx + math.sin(srot) * 0.20, smy - math.cos(srot) * 0.20, smz + 0.96), 0.038, 0.008, 0.18, segs=6, mat_idx=8, rot_euler=(math.radians(90.0), 0.0, srot))
        add_cylinder(bm, (smx, smy, smz + 1.12), 0.22, 0.22, 0.04, segs=12, mat_idx=2)
        add_cylinder(bm, (smx, smy, smz + 1.25), 0.14, 0.15, 0.22, segs=12, mat_idx=2)
        add_cylinder(bm, (smx, smy, smz + 1.17), 0.165, 0.165, 0.055, segs=12, mat_idx=5)
        for side in (-1.0, 1.0):
            add_cylinder(bm, (smx + side * 0.30, smy, smz + 0.70), 0.022, 0.015, 0.32, segs=5, mat_idx=1, rot_euler=(0.0, side * math.radians(65.0), 0.0))

    # 3. Seamless Candy Canes flanking the SW Entry Pier (strictly clear of W1-1 plaza!) & East Bridge!
    for ccx, ccy, cmat in [(-12.60, -4.65, 5), (-8.90, -4.78, 6), (8.1, -2.3, 5), (10.9, -2.3, 6)]:
        ccz = grid.height_local(ccx, ccy) - 0.02
        add_seamless_candy_cane(bm, ccx, ccy, ccz, cmat, 7, height=1.02, radius=0.068)

    # 4. Southwest Lantern-Lit Timber Entry Harbor Pier shifted cleanly west (-11.45 -> Unity x=21.05, 100% clear of Beach palms!)
    pier_x = -11.45
    for pi in range(6):
        py_p = -4.96 - pi * 0.27
        add_beveled_box(bm, (pier_x, py_p, 0.175), (2.28, 0.22, 0.09), bevel=0.014, segments=1, mat_idx=0)
    for sx in (-1.04, 1.04):
        add_beveled_box(bm, (pier_x + sx, -5.62, 0.075), (0.14, 1.66, 0.115), bevel=0.012, segments=1, mat_idx=1)
        for py_post in (-5.05, -6.34):
            add_cylinder(bm, (pier_x + sx, py_post, -0.18), 0.11, 0.10, 1.28, segs=8, mat_idx=1)
            add_quad_sphere(bm, (pier_x + sx, py_post, 0.48), (0.12, 0.12, 0.06), subdiv=1, mat_idx=4)
        add_cylinder(bm, (pier_x + sx, -6.34, 0.65), 0.08, 0.10, 0.20, segs=6, mat_idx=3)
        add_cylinder(bm, (pier_x + sx, -6.34, 0.79), 0.14, 0.02, 0.10, segs=6, mat_idx=2)

    props_obj = finalize_mesh(
        "Winter_Props_Lamps_Pier",
        bm,
        [m_wood, m_dark, m_iron, m_glow, m_snow, m_red, m_green, m_white, m_orange, m_gold],
        col_arch,
        uv_scale=1.5,
        vcol_bottom_dark=0.76,
    )

    anim_objs = []

    # 5. Animated Candy-Striped Winter Channel Buoys marking the open turquoise strait from Beach -> Winter Pier!
    for bi, (bx, by) in enumerate([(-13.0, -6.8), (-9.8, -6.7)]):
        bm_b = bmesh.new()
        add_cylinder(bm_b, (0.0, 0.0, 0.02), 0.34, 0.28, 0.24, segs=12, mat_idx=0)
        add_cylinder(bm_b, (0.0, 0.0, 0.23), 0.26, 0.18, 0.20, segs=12, mat_idx=1)
        add_cylinder(bm_b, (0.0, 0.0, 0.45), 0.05, 0.04, 0.32, segs=8, mat_idx=0)
        add_quad_sphere(bm_b, (0.0, 0.0, 0.65), (0.11, 0.11, 0.11), subdiv=1, mat_idx=2)
        anim_objs.append(
            finalize_mesh(
                f"WM_Anim_Buoy_Winter_{bi}",
                bm_b,
                [m_red, m_white, m_glow],
                col_anim,
                loc=(bx, by, -0.14),
            )
        )

    # 6. Animated Moored Arctic Holiday Rowboat loaded with wrapped presents in West Cove!
    bm_boat = bmesh.new()
    add_quad_sphere(bm_boat, (0.0, 0.0, 0.06), (0.72, 0.36, 0.22), subdiv=2, mat_idx=0)
    add_beveled_box(bm_boat, (0.0, 0.0, 0.16), (0.98, 0.44, 0.08), bevel=0.02, segments=1, mat_idx=1)
    add_beveled_box(bm_boat, (-0.18, 0.0, 0.30), (0.28, 0.24, 0.22), bevel=0.02, segments=1, mat_idx=2)
    add_beveled_box(bm_boat, (0.16, 0.02, 0.28), (0.22, 0.22, 0.18), bevel=0.02, segments=1, mat_idx=3)
    add_quad_sphere(bm_boat, (0.48, 0.0, 0.22), (0.18, 0.16, 0.07), subdiv=1, mat_idx=4)
    anim_objs.append(
        finalize_mesh(
            "WM_Anim_Boat_Winter_0",
            bm_boat,
            [m_red, m_wood, m_green, m_gold, m_snow],
            col_anim,
            loc=(-14.1, -3.1, -0.14),
            rot_z=0.55,
        )
    )

    # 7. Animated Faceted Floating Drift-Ice Floes framing the Arctic Strait around Winter Island!
    floes = [
        (-14.8, 1.8, (1.18, 0.88, 0.26), 0.35),
        (-14.0, 5.4, (0.96, 0.74, 0.24), -0.45),
        (14.5, -2.4, (1.14, 0.84, 0.26), 0.62),
        (14.4, 2.8, (1.02, 0.78, 0.24), -0.25),
        (-2.6, 7.6, (1.28, 0.76, 0.25), 0.15),
        (7.2, 7.4, (1.08, 0.72, 0.24), -0.32),
    ]
    for fi, (fx, fy, (rx, ry, rz), frot) in enumerate(floes):
        bm_f = bmesh.new()
        segs = 7
        bot_v, mid_v, top_v = [], [], []
        rng = random.Random(900 + fi)
        for s in range(segs):
            a = (s / segs) * math.tau
            wob = 0.88 + rng.uniform(0.0, 0.26)
            bot_v.append(bm_f.verts.new((math.cos(a) * rx * 1.05 * wob, math.sin(a) * ry * 1.05 * wob, -0.16)))
            mid_v.append(bm_f.verts.new((math.cos(a) * rx * 0.98 * wob, math.sin(a) * ry * 0.98 * wob, rz * 0.55)))
            top_v.append(bm_f.verts.new((math.cos(a) * rx * 0.86 * wob, math.sin(a) * ry * 0.86 * wob, rz)))
        vc_t = bm_f.verts.new((0.0, 0.0, rz + 0.03))
        vc_b = bm_f.verts.new((0.0, 0.0, -0.18))
        for s in range(segs):
            sj = (s + 1) % segs
            bm_f.faces.new((bot_v[s], bot_v[sj], mid_v[sj], mid_v[s])).material_index = 0
            bm_f.faces.new((mid_v[s], mid_v[sj], top_v[sj], top_v[s])).material_index = 1
            bm_f.faces.new((top_v[s], top_v[sj], vc_t)).material_index = 1
            bm_f.faces.new((bot_v[sj], bot_v[s], vc_b)).material_index = 0
        anim_objs.append(
            finalize_mesh(
                f"WM_Anim_IceFloe_{fi}",
                bm_f,
                [m_ice, m_snow],
                col_anim,
                loc=(fx, fy, -0.12),
                rot_z=frot,
                sharp_angle_deg=35.0,
            )
        )

    return [props_obj] + anim_objs


# ---------------------------------------------------------------------------
# Main Assembly & FBX Export
# ---------------------------------------------------------------------------
def build_all(json_path, tex_dir, out_fbx, out_blend):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    def make_col(name):
        c = bpy.data.collections.new(name)
        scene.collection.children.link(c)
        return c

    col_terrain = make_col("WIN_Terrain")
    col_roads = make_col("WIN_Roads")
    col_arch = make_col("WIN_Architecture")
    col_foliage = make_col("WIN_Foliage")
    col_anim = make_col("WIN_Animated")

    grid = WinterGridSampler(json_path)
    assert len(grid.winter_stages) == 8, f"Expected 8 winter stages, got {len(grid.winter_stages)}"

    build_winter_island_terrain(grid, col_terrain, tex_dir)
    build_winter_roads_and_plazas(grid, col_roads, tex_dir)
    build_santas_alpine_lodge(grid, col_arch, col_anim, tex_dir)
    build_hero_christmas_tree(grid, col_arch, col_anim, tex_dir, lx=-3.6, ly=5.0, sc=1.24)
    build_festive_carousel_pavilion(grid, col_arch, col_anim, tex_dir, lx=5.6, ly=5.2, sc=1.08)

    build_winter_storybook_chalet("Winter_Chalet_WestBakery", grid, col_arch, tex_dir, lx=-9.8, ly=4.7, rot_z=-0.22, scale=1.04, wall_key="wall_cream", roof_key="roof_pine")
    build_winter_storybook_chalet("Winter_Chalet_EastWorkshop", grid, col_arch, tex_dir, lx=9.6, ly=4.8, rot_z=0.26, scale=1.06, wall_key="wall_ginger", roof_key="roof_crimson")

    build_christmas_market_stall("Winter_MarketStall_West", grid, col_arch, tex_dir, lx=-7.5, ly=-1.15, rot_z=0.08, scale=1.04, stripe_key="festive_red")
    build_christmas_market_stall("Winter_MarketStall_Center", grid, col_arch, tex_dir, lx=-2.3, ly=-1.12, rot_z=-0.04, scale=1.06, stripe_key="festive_green")
    build_christmas_market_stall("Winter_MarketStall_East", grid, col_arch, tex_dir, lx=4.6, ly=-1.15, rot_z=-0.08, scale=1.04, stripe_key="festive_red")

    build_festive_garland_arch("Winter_GarlandArch_West", grid, col_arch, tex_dir, lx=-8.0, ly=-3.5, rot_z=math.pi * 0.5, span=2.85, height=2.28)
    build_festive_garland_arch("Winter_GarlandArch_East", grid, col_arch, tex_dir, lx=7.0, ly=-3.5, rot_z=math.pi * 0.5, span=2.85, height=2.28)

    build_stage_easter_egg_vignettes(grid, col_arch, tex_dir)
    build_alpine_glacier_peaks(grid, col_arch, tex_dir)
    build_snowy_pine_forest(grid, col_foliage, tex_dir)
    build_lamps_snowman_and_pier(grid, col_arch, col_anim, tex_dir)

    bpy.context.view_layer.update()

    total_objs = len(bpy.data.objects)
    total_tris = sum(sum(max(0, len(p.vertices) - 2) for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH")
    total_mats = len(bpy.data.materials)
    anim_names = sorted(o.name for o in bpy.data.objects if o.name.startswith("WM_Anim_"))

    os.makedirs(os.path.dirname(out_blend), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=out_blend)

    os.makedirs(os.path.dirname(out_fbx), exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=out_fbx,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_ALL",
        bake_space_transform=True,
        axis_forward="-Z",
        axis_up="Y",
        mesh_smooth_type="FACE",
        use_mesh_modifiers=True,
        path_mode="AUTO",
        embed_textures=False,
    )
    size_kb = os.path.getsize(out_fbx) / 1024.0
    print(
        f"[WINTER_WM] Built & Exported {out_fbx} ({size_kb:.1f} KB) | "
        f"objects={total_objs} tris={total_tris} mats={total_mats} anim={len(anim_names)}"
    )
    print(f"[WINTER_WM] Animated parts: {anim_names}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--json", default=r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Resources\Data\worldmap_connected.json")
    ap.add_argument("--tex-dir", default=r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Resources\WorldMapRemaster\Textures")
    ap.add_argument("--out-fbx", default=r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Art\Models\Winter\WinterWorldMapIsland.fbx")
    ap.add_argument("--out-blend", default=r"c:\Users\eric5\OneDrive\Desktop\오버쿡\worldmap_remaster\work\winter_worldmap_island.blend")
    args = ap.parse_args(argv)
    build_all(args.json, args.tex_dir, args.out_fbx, args.out_blend)


if __name__ == "__main__":
    main()
