"""Parameterized Stylized Miniature Diorama 3D Asset Library v3 (Blender 5.3 bmesh).

Crafted to Tiny Glade / Zelda: Link's Awakening / Overcooked! 2 miniature diorama standards:
  - 8 truly distinct architectural archetypes with curved flared eaves, dormers, half-timber
    bracing, hanging signs, balconies, Japanese sori pagoda roofs, log cabins, tiki bars & domes
  - Lush multi-cluster organic trees (broadleaf oaks/cherries, 5-tier alpine pines, curved
    coconut palms, weeping willows, Japanese bamboo groves) scaled for clear L/M/S hierarchy
  - Multi-lobe organic bushes with petaled blossoms, 3D grass blade tufts & dry-stone walls
  - Handcrafted arched timber bridges, arcane crystal bridges, red Japanese drum bridges,
    beach lounge/surfboard sets, desert cacti, ringed mini-planets & plush sculpted clouds
"""
import math
import os
import random
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

from wrm_palette import MATERIAL_PRESETS, PALETTE_HEX, hex_to_linear, hex_to_srgb


# ---------------------------------------------------------------------------
# Material Factory (Engine-clean Principled BSDF + optional PBR image textures)
# ---------------------------------------------------------------------------
def get_or_create_material(
    name: str,
    hex_color: str,
    preset: str = "plaster",
    tex_dir: str = None,
    tex_prefix: str = None,
    emission_hex: str = None,
    emission_strength: float = 0.0,
):
    """Create or reuse a clean URP-compatible Principled BSDF material."""
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name=name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    out.target = "ALL"

    p = MATERIAL_PRESETS.get(preset, MATERIAL_PRESETS["plaster"])
    lin_col = hex_to_linear(hex_color)
    bsdf.inputs["Base Color"].default_value = lin_col
    bsdf.inputs["Roughness"].default_value = p["roughness"]
    bsdf.inputs["Metallic"].default_value = p["metallic"]

    if emission_hex and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    if tex_dir and tex_prefix:
        bc_path = os.path.join(tex_dir, f"{tex_prefix}_BaseColor.png")
        n_path = os.path.join(tex_dir, f"{tex_prefix}_Normal.png")
        if os.path.exists(bc_path):
            img_bc = bpy.data.images.get(os.path.basename(bc_path)) or bpy.data.images.load(bc_path)
            img_bc.colorspace_settings.name = "sRGB"
            tex_bc = nt.nodes.new("ShaderNodeTexImage")
            tex_bc.image = img_bc
            mix = nt.nodes.new("ShaderNodeMix")
            mix.data_type = "RGBA"
            mix.blend_type = "MULTIPLY"
            mix.inputs["Factor"].default_value = 1.0
            mix.inputs["B"].default_value = lin_col
            nt.links.new(tex_bc.outputs["Color"], mix.inputs["A"])
            nt.links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
        if os.path.exists(n_path):
            img_n = bpy.data.images.get(os.path.basename(n_path)) or bpy.data.images.load(n_path)
            img_n.colorspace_settings.name = "Non-Color"
            tex_n = nt.nodes.new("ShaderNodeTexImage")
            tex_n.image = img_n
            nmap = nt.nodes.new("ShaderNodeNormalMap")
            nmap.inputs["Strength"].default_value = 0.65
            nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
            nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


# ---------------------------------------------------------------------------
# Low-level BMesh Geometry Helpers (Bevels, Curves, UVs, Vertex Colors, Normals)
# ---------------------------------------------------------------------------
def assign_box_uvs(bm, scale=0.65):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * scale, co.y * scale)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * scale, co.z * scale)
            else:
                loop[uv_layer].uv = (co.x * scale, co.z * scale)


def assign_ao_vertex_colors(
    bm,
    z_min=0.0,
    z_max=1.0,
    bottom_dark=0.68,
    top_bright=1.06,
    base_rgb=(1.0, 1.0, 1.0),
    bottom_tint=(0.88, 0.92, 1.00),
):
    """Bake miniature contact-occlusion + cool-bottom / warm-top vertical diorama gradient."""
    col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
    span = max(z_max - z_min, 1e-4)
    for f in bm.faces:
        up_lift = 0.92 + 0.11 * max(0.0, f.normal.z)
        for loop in f.loops:
            t = max(0.0, min(1.0, (loop.vert.co.z - z_min) / span))
            g = bottom_dark + (top_bright - bottom_dark) * (t ** 0.72)
            bt_r = bottom_tint[0] + (1.0 - bottom_tint[0]) * t
            bt_g = bottom_tint[1] + (1.0 - bottom_tint[1]) * t
            bt_b = bottom_tint[2] + (1.0 - bottom_tint[2]) * t
            r = min(1.0, base_rgb[0] * g * up_lift * bt_r)
            gr = min(1.0, base_rgb[1] * g * up_lift * bt_g)
            b = min(1.0, base_rgb[2] * g * up_lift * bt_b)
            loop[col_layer] = (r, gr, b, 1.0)


def finalize_mesh(
    name: str,
    bm,
    mat,
    collection,
    loc=(0.0, 0.0, 0.0),
    rot_z=0.0,
    uv_scale=0.65,
    smooth=True,
    sharp_angle_deg=38.0,
    bent_normal_center=None,
    vcol_tint=(1.0, 1.0, 1.0),
    vcol_bottom_dark=0.70,
    vcol_bottom_tint=(0.90, 0.94, 1.00),
):
    """Convert BMesh into clean Unity-ready Mesh object with normals, UVs, and vertex colors."""
    bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges[:])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()

    zs = [v.co.z for v in bm.verts]
    zmin = min(zs) if zs else 0.0
    zmax = max(zs) if zs else 1.0

    assign_box_uvs(bm, scale=uv_scale)
    if bm.loops.layers.color.get("Color") is None:
        assign_ao_vertex_colors(
            bm, zmin, zmax, bottom_dark=vcol_bottom_dark, base_rgb=vcol_tint, bottom_tint=vcol_bottom_tint
        )

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    if isinstance(mat, (list, tuple)):
        used_indices = sorted({p.material_index for p in me.polygons if 0 <= p.material_index < len(mat)})
        if not used_indices and len(mat) > 0:
            used_indices = [0]
        remap = {old_i: new_i for new_i, old_i in enumerate(used_indices)}
        for old_i in used_indices:
            me.materials.append(mat[old_i])
        if len(remap) < len(mat):
            for p in me.polygons:
                p.material_index = remap.get(p.material_index, 0)
    elif mat is not None:
        me.materials.append(mat)

    if smooth:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))

    if bent_normal_center is not None:
        center = Vector(bent_normal_center)
        loop_normals = []
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                vco = me.vertices[vi].co
                d = vco - center
                d.z += 0.28 * max(0.2, d.length)
                if d.length < 1e-5:
                    d = Vector((0.0, 0.0, 1.0))
                else:
                    d.normalize()
                loop_normals.append(d)
        me.normals_split_custom_set(loop_normals)
    elif smooth and sharp_angle_deg is not None:
        rad = math.radians(sharp_angle_deg)
        bm2 = bmesh.new()
        bm2.from_mesh(me)
        bm2.edges.ensure_lookup_table()
        sharp_flags = [False] * len(me.edges)
        for e in bm2.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > rad:
                sharp_flags[e.index] = True
        bm2.free()
        sh_attr = me.attributes.get("sharp_edge") or me.attributes.new("sharp_edge", "BOOLEAN", "EDGE")
        sh_attr.data.foreach_set("value", sharp_flags)

    me.update()
    obj = bpy.data.objects.new(name, me)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler((0.0, 0.0, rot_z), "XYZ")
    collection.objects.link(obj)
    return obj


def add_beveled_box(bm, center, size, bevel=0.02, segments=2, mat_idx=0, rot_euler=(0.0, 0.0, 0.0)):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    sx, sy, sz = size
    for v in tmp.verts:
        v.co.x *= sx
        v.co.y *= sy
        v.co.z *= sz
    b = min(bevel, min(sx, sy, sz) * 0.28)
    if b > 1e-4:
        bmesh.ops.bevel(
            tmp,
            geom=tmp.edges[:],
            offset=b,
            offset_type="OFFSET",
            segments=segments,
            profile=0.5,
            affect="EDGES",
            clamp_overlap=True,
        )
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(Vector(center)) @ rot_m
    bmesh.ops.transform(tmp, matrix=xform, verts=tmp.verts[:])
    vert_map = [bm.verts.new(v.co) for v in tmp.verts]
    for f in tmp.faces:
        nf = bm.faces.new([vert_map[v.index] for v in f.verts])
        nf.material_index = mat_idx
    tmp.free()


def add_cylinder(bm, center, radius_bottom, radius_top, height, segs=12, mat_idx=0, rot_euler=(0.0, 0.0, 0.0)):
    tmp = bmesh.new()
    bmesh.ops.create_cone(
        tmp,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius_bottom,
        radius2=radius_top,
        depth=height,
    )
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    xform = Matrix.Translation(Vector(center)) @ rot_m
    bmesh.ops.transform(tmp, matrix=xform, verts=tmp.verts[:])
    vert_map = [bm.verts.new(v.co) for v in tmp.verts]
    for f in tmp.faces:
        nf = bm.faces.new([vert_map[v.index] for v in f.verts])
        nf.material_index = mat_idx
    tmp.free()


def add_quad_sphere(bm, center, radii, subdiv=2, mat_idx=0, noise_amp=0.0, seed=1):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.subdivide_edges(tmp, edges=tmp.edges[:], cuts=subdiv, use_grid_fill=True)
    rng = random.Random(seed)
    rx, ry, rz = radii
    cx, cy, cz = center
    p1 = rng.uniform(0.0, 6.28)
    p2 = rng.uniform(0.0, 6.28)
    p3 = rng.uniform(0.0, 6.28)
    for v in tmp.verts:
        n = v.co.normalized()
        bump = 1.0
        if noise_amp > 0.0:
            bump += noise_amp * (
                0.55 * math.sin(n.x * 3.1 + p1) * math.cos(n.y * 2.9 + p2)
                + 0.45 * math.sin(n.z * 3.7 + p3)
            )
        v.co = Vector((cx + n.x * rx * bump, cy + n.y * ry * bump, cz + n.z * rz * bump))
    vert_map = [bm.verts.new(v.co) for v in tmp.verts]
    for f in tmp.faces:
        nf = bm.faces.new([vert_map[v.index] for v in f.verts])
        nf.material_index = mat_idx
    tmp.free()


def add_curved_gable_roof(
    bm,
    center_xy,
    z_eave,
    width,
    depth,
    ridge_h,
    overhang=0.13,
    thickness=0.06,
    flare=0.14,
    mat_idx=0,
    steps=4,
):
    """Tiny-Glade style curved sway-back flared gable roof (graceful swooping eaves!)."""
    cx, cy = center_xy
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang

    for side in (-1.0, 1.0):
        # Build curved slope profile from ridge (u=0) to flared eave (u=1)
        prof_bot = []
        prof_top = []
        for i in range(steps + 1):
            u = i / steps
            y = cy + side * hd * u
            # Graceful concave flare near the eaves (like a storybook cottage / Tiny Glade!)
            z = z_eave + ridge_h * ((1.0 - u) ** (1.0 + flare * 2.2))
            # Slightly dip & flare the outer eave edge outward
            if i == steps:
                z -= 0.025
            # Approximate slope outward normal
            dz_du = -ridge_h * (1.0 + flare * 2.2) * max(0.05, 1.0 - u) ** (flare * 2.2)
            n = Vector((0.0, -side * dz_du, hd)).normalized()
            p_l = Vector((cx - hw, y, z))
            p_r = Vector((cx + hw, y, z))
            prof_bot.append((bm.verts.new(p_l), bm.verts.new(p_r)))
            prof_top.append((bm.verts.new(p_l + n * thickness), bm.verts.new(p_r + n * thickness)))

        for i in range(steps):
            bl0, br0 = prof_bot[i]
            bl1, br1 = prof_bot[i + 1]
            tl0, tr0 = prof_top[i]
            tl1, tr1 = prof_top[i + 1]
            for q in (
                (tl0, tr0, tr1, tl1),  # top roof slope
                (bl0, bl1, br1, br0),  # underside
                (bl0, tl0, tl1, bl1),  # left gable trim edge
                (br0, br1, tr1, tr0),  # right gable trim edge
            ):
                f = bm.faces.new(q)
                f.material_index = mat_idx
        # Eave front lip + ridge seam cap
        bm.faces.new((prof_bot[-1][0], prof_bot[-1][1], prof_top[-1][1], prof_top[-1][0])).material_index = mat_idx
        bm.faces.new((prof_bot[0][1], prof_bot[0][0], prof_top[0][0], prof_top[0][1])).material_index = mat_idx


def add_pitched_gable_roof(bm, center_xy, z_eave, width, depth, ridge_h, overhang=0.11, thickness=0.055, mat_idx=0):
    """Alias to graceful curved gable roof so every cottage/mill benefits from Tiny-Glade swoop!"""
    add_curved_gable_roof(bm, center_xy, z_eave, width, depth, ridge_h, overhang=overhang, thickness=thickness, flare=0.12, mat_idx=mat_idx, steps=4)


def add_gable_wall_triangles(bm, center_xy, z_eave, width, depth, ridge_h, mat_idx=0):
    cx, cy = center_xy
    hw = width * 0.5
    hd = depth * 0.5
    for sx in (-1.0, 1.0):
        x_out = cx + sx * hw
        x_in = cx + sx * (hw - 0.06)
        p0 = Vector((x_out, cy - hd, z_eave))
        p1 = Vector((x_out, cy + hd, z_eave))
        p2 = Vector((x_out, cy, z_eave + ridge_h - 0.015))
        q0 = Vector((x_in, cy - hd, z_eave))
        q1 = Vector((x_in, cy + hd, z_eave))
        q2 = Vector((x_in, cy, z_eave + ridge_h - 0.015))
        vs = [bm.verts.new(p) for p in (p0, p1, p2, q0, q1, q2)]
        for tri in ((0, 1, 2), (3, 5, 4)):
            bm.faces.new([vs[i] for i in tri]).material_index = mat_idx
        for quad in ((0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)):
            bm.faces.new([vs[i] for i in quad]).material_index = mat_idx


def add_hip_roof(bm, center_xy, z_eave, width, depth, ridge_h, overhang=0.12, ridge_ratio=0.46, mat_idx=0, flare=0.16):
    """Sculpted flared hip roof with two stacked sloped tiers for gentle curved storybook profile."""
    cx, cy = center_xy
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    # 3 rings: eave (flared wide) -> mid curve -> ridge top
    rings_spec = [
        (hw, hd, z_eave - 0.03),
        (hw * (0.76 - flare * 0.12), hd * (0.64 - flare * 0.12), z_eave + ridge_h * 0.42),
        (hw * ridge_ratio, hd * 0.13, z_eave + ridge_h),
    ]
    rings = []
    for rw, rd, rz in rings_spec:
        rings.append([
            bm.verts.new((cx - rw, cy - rd, rz)),
            bm.verts.new((cx + rw, cy - rd, rz)),
            bm.verts.new((cx + rw, cy + rd, rz)),
            bm.verts.new((cx - rw, cy + rd, rz)),
        ])
    bm.faces.new((rings[0][0], rings[0][3], rings[0][2], rings[0][1])).material_index = mat_idx
    bm.faces.new((rings[-1][0], rings[-1][1], rings[-1][2], rings[-1][3])).material_index = mat_idx
    for ri in range(len(rings) - 1):
        r0, r1 = rings[ri], rings[ri + 1]
        for s in range(4):
            sj = (s + 1) % 4
            bm.faces.new((r0[s], r0[sj], r1[sj], r1[s])).material_index = mat_idx


def add_pagoda_tier_roof(bm, center_xy, z_eave, width, depth, ridge_h, overhang=0.20, mat_idx=0):
    """Authentic upturned Japanese pagoda roof (`sori` curved corners) for World 4 Sushi City!"""
    cx, cy = center_xy
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    # 8-point ring per tier so the 4 corners kick gracefully UPWARD!
    def ring_pts(rx, ry, rz, corner_kick):
        pts = [
            (-rx, -ry, rz + corner_kick),
            (0.0, -ry * 0.96, rz),
            ( rx, -ry, rz + corner_kick),
            ( rx * 0.96, 0.0, rz),
            ( rx,  ry, rz + corner_kick),
            (0.0,  ry * 0.96, rz),
            (-rx,  ry, rz + corner_kick),
            (-rx * 0.96, 0.0, rz),
        ]
        return [bm.verts.new((cx + x, cy + y, z)) for x, y, z in pts]

    r0 = ring_pts(hw, hd, z_eave - 0.02, corner_kick=0.09)
    r1 = ring_pts(hw * 0.72, hd * 0.68, z_eave + ridge_h * 0.44, corner_kick=0.02)
    r2 = ring_pts(hw * 0.42, hd * 0.16, z_eave + ridge_h, corner_kick=0.0)
    for ra, rb in ((r0, r1), (r1, r2)):
        for i in range(8):
            j = (i + 1) % 8
            bm.faces.new((ra[i], ra[j], rb[j], rb[i])).material_index = mat_idx
    bm.faces.new(list(reversed(r0))).material_index = mat_idx
    bm.faces.new(r2).material_index = mat_idx


# ---------------------------------------------------------------------------
# 1. Modular Multi-Archetype Architecture Kit v3 (Section 8)
# ---------------------------------------------------------------------------
def build_stylized_building(
    name_prefix: str,
    collection,
    loc,
    rot_z: float,
    width: float = 1.08,
    depth: float = 0.92,
    wall_h: float = 0.58,
    roof_h: float = 0.38,
    wall_key: str = "wall_cream",
    roof_key: str = "roof_terracotta",
    trim_key: str = "timber_oak",
    awning_key: str = "awning_red",
    roof_style: str = "gable",  # gable | hip | pagoda | flat_cafe | dome | lodge | arcane | tiki | bistro
    has_awning: bool = True,
    has_chimney: bool = True,
    has_shutters: bool = True,
    has_flowers: bool = True,
    has_timber_frame: bool = True,
    has_dormer: bool = False,
    has_sign: bool = False,
    base_embed: float = 0.0,
    tex_dir: str = None,
):
    """Build a richly sculpted collectible miniature building with distinct silhouette & craft detail.

    Preserves exact `name_prefix` on all generated objects (strict Section 3.1 compatibility!).
    """
    m_wall = get_or_create_material(f"MAT_WM_Wall_{wall_key}", PALETTE_HEX[wall_key], "plaster", tex_dir, "T_WM_Plaster")
    roof_tex = "T_WM_Thatch" if roof_key == "roof_thatch" else "T_WM_RoofTiles"
    m_roof = get_or_create_material(f"MAT_WM_Roof_{roof_key}", PALETTE_HEX[roof_key], "roof_tile", tex_dir, roof_tex)
    m_trim = get_or_create_material(f"MAT_WM_Timber_{trim_key}", PALETTE_HEX[trim_key], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_frame = get_or_create_material("MAT_WM_Window_Frame", PALETTE_HEX["window_frame"], "plaster", tex_dir, "T_WM_Plaster")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.62)
    m_awning_a = get_or_create_material(f"MAT_WM_Awning_{awning_key}", PALETTE_HEX[awning_key], "fabric")
    m_awning_b = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_shutter = get_or_create_material(f"MAT_WM_Shutter_{roof_key}", PALETTE_HEX[roof_key], "timber", tex_dir, "T_WM_WoodPlank")
    m_leaf = get_or_create_material("MAT_WM_FlowerBox_Leaf", PALETTE_HEX["foliage_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_flower = get_or_create_material("MAT_WM_FlowerBox_Bloom", PALETTE_HEX["blossom_pink"], "foliage")
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_lantern = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.7)

    objs = []
    plinth_h = 0.095 + base_embed
    body_z0 = 0.082

    # --- Part 1: Stone Plinth + Wall + Half-Timber Framing / Log Corners / L-Wing ---
    bm_body = bmesh.new()
    # 0=wall, 1=stone, 2=trim

    if roof_style == "arcane":
        # Octagonal fairytale wizard cottage tower!
        rad = max(width, depth) * 0.48
        add_cylinder(bm_body, (0.0, 0.0, -base_embed + plinth_h * 0.5), rad * 1.14, rad * 1.08, plinth_h, segs=8, mat_idx=1)
        add_cylinder(bm_body, (0.0, 0.0, body_z0 + wall_h * 0.52), rad * 1.02, rad * 0.94, wall_h * 1.06, segs=8, mat_idx=0)
        add_cylinder(bm_body, (0.0, 0.0, body_z0 + wall_h * 1.04), rad * 1.06, rad * 1.06, 0.065, segs=8, mat_idx=2)
        # Cantilevered timber bay balcony on front-side
        add_beveled_box(bm_body, (rad * 0.78, -rad * 0.35, body_z0 + wall_h * 0.62), (0.34, 0.34, 0.34), bevel=0.015, segments=1, mat_idx=2)
    elif roof_style == "tiki":
        # Open-air coastal bamboo stilt tiki cabana bar!
        add_beveled_box(bm_body, (0.0, 0.0, -base_embed + plinth_h * 0.5), (width + 0.14, depth + 0.14, plinth_h), bevel=0.018, segments=2, mat_idx=2)
        # Half-height bamboo bar counter wrapping 3 sides + 4 corner stilts
        add_beveled_box(bm_body, (0.0, 0.06, body_z0 + wall_h * 0.28), (width * 0.94, depth * 0.84, wall_h * 0.52), bevel=0.02, segments=2, mat_idx=0)
        add_beveled_box(bm_body, (0.0, -depth * 0.38, body_z0 + wall_h * 0.56), (width * 1.04, 0.22, 0.055), bevel=0.012, segments=1, mat_idx=2)
        for sx in (-width * 0.46, width * 0.46):
            for sy in (-depth * 0.42, depth * 0.42):
                add_cylinder(bm_body, (sx, sy, body_z0 + wall_h * 0.55), 0.052, 0.044, wall_h * 1.12, segs=8, mat_idx=2)
    else:
        # Battered stone plinth foundation + warm stepped doorstep
        add_beveled_box(bm_body, (0.0, 0.0, -base_embed + plinth_h * 0.5), (width + 0.10, depth + 0.10, plinth_h), bevel=0.022, segments=2, mat_idx=1)
        add_beveled_box(bm_body, (0.0, -depth * 0.5 - 0.095, 0.042), (0.34, 0.16, 0.068), bevel=0.014, segments=1, mat_idx=1)
        # Main stucco wall body
        add_beveled_box(bm_body, (0.0, 0.0, body_z0 + wall_h * 0.5), (width, depth, wall_h), bevel=0.024, segments=2, mat_idx=0)

        # Extra 2-story L-wing side pavilion for "bistro" archetype!
        if roof_style == "bistro":
            wing_w = width * 0.48
            wing_d = depth * 0.68
            wing_h = wall_h * 0.68
            wx = width * 0.5 + wing_w * 0.42
            add_beveled_box(bm_body, (wx, 0.04, -base_embed + plinth_h * 0.5), (wing_w + 0.06, wing_d + 0.06, plinth_h), bevel=0.016, segments=1, mat_idx=1)
            add_beveled_box(bm_body, (wx, 0.04, body_z0 + wing_h * 0.5), (wing_w, wing_d, wing_h), bevel=0.020, segments=2, mat_idx=0)
            # Upper timber balcony on main front facade
            add_beveled_box(bm_body, (0.0, -depth * 0.5 - 0.11, body_z0 + wall_h * 0.58), (width * 0.62, 0.20, 0.048), bevel=0.010, segments=1, mat_idx=2)
            for bx in (-width * 0.28, 0.0, width * 0.28):
                add_beveled_box(bm_body, (bx, -depth * 0.5 - 0.19, body_z0 + wall_h * 0.72), (0.04, 0.04, 0.22), bevel=0.006, segments=1, mat_idx=2)
            add_beveled_box(bm_body, (0.0, -depth * 0.5 - 0.19, body_z0 + wall_h * 0.82), (width * 0.62, 0.045, 0.042), bevel=0.008, segments=1, mat_idx=2)

        # Raised wooden Japanese engawa deck for "pagoda"
        if roof_style == "pagoda":
            add_beveled_box(bm_body, (0.0, -depth * 0.5 - 0.12, body_z0 + 0.03), (width + 0.22, 0.26, 0.07), bevel=0.014, segments=1, mat_idx=2)

        # Interlocking notched log corners for "lodge"
        if roof_style == "lodge":
            n_logs = 5
            for li in range(n_logs):
                lz = body_z0 + (li + 0.5) * (wall_h / n_logs)
                for sy in (-depth * 0.5, depth * 0.5):
                    add_cylinder(bm_body, (0.0, sy, lz), 0.052, 0.052, width + 0.18, segs=8, mat_idx=2, rot_euler=(0.0, math.radians(90.0), 0.0))
                for sx in (-width * 0.5, width * 0.5):
                    add_cylinder(bm_body, (sx, 0.0, lz + 0.025), 0.052, 0.052, depth + 0.18, segs=8, mat_idx=2, rot_euler=(math.radians(90.0), 0.0, 0.0))

        # Gable end triangles
        if roof_style in ("gable", "lodge", "bistro"):
            add_gable_wall_triangles(bm_body, (0.0, 0.0), body_z0 + wall_h - 0.025, width - 0.04, depth - 0.04, roof_h - 0.02, mat_idx=0)

        # Half-timber framing: corner posts + horizontal belt + diagonal Tudor braces!
        if has_timber_frame and roof_style not in ("lodge",):
            post_w = 0.062
            for sx in (-1.0, 1.0):
                for sy in (-1.0, 1.0):
                    add_beveled_box(
                        bm_body,
                        (sx * (width * 0.5 + 0.010), sy * (depth * 0.5 + 0.010), body_z0 + wall_h * 0.5),
                        (post_w, post_w, wall_h - 0.03),
                        bevel=0.010,
                        segments=1,
                        mat_idx=2,
                    )
            # Horizontal eave timber beam + mid belt rail
            add_beveled_box(bm_body, (0.0, 0.0, body_z0 + wall_h - 0.010), (width + 0.075, depth + 0.075, 0.058), bevel=0.012, segments=1, mat_idx=2)
            # Cute corner diagonal timber knee braces on front facade!
            for sx in (-1.0, 1.0):
                add_beveled_box(
                    bm_body,
                    (sx * (width * 0.40), -depth * 0.5 - 0.016, body_z0 + wall_h * 0.80),
                    (0.038, 0.034, 0.22),
                    bevel=0.005,
                    segments=1,
                    mat_idx=2,
                    rot_euler=(0.0, sx * math.radians(38.0), 0.0),
                )
            # Gable end vertical king-post & collar beam
            if roof_style in ("gable", "bistro"):
                for sx in (-1.0, 1.0):
                    add_beveled_box(bm_body, (sx * (width * 0.5 + 0.006), 0.0, body_z0 + wall_h + roof_h * 0.42), (0.038, 0.044, roof_h * 0.78), bevel=0.006, segments=1, mat_idx=2)
                    add_beveled_box(bm_body, (sx * (width * 0.5 + 0.006), 0.0, body_z0 + wall_h + roof_h * 0.34), (0.038, depth * 0.62, 0.040), bevel=0.006, segments=1, mat_idx=2)

    objs.append(
        finalize_mesh(
            f"{name_prefix}house",
            bm_body,
            [m_wall, m_stone, m_trim],
            collection,
            loc=loc,
            rot_z=rot_z,
            uv_scale=1.25,
            vcol_bottom_dark=0.68,
        )
    )

    # --- Part 2: Sculpted Curved Roof + Dormers + Ridge Cap + Crooked Chimney ---
    bm_roof = bmesh.new()
    # 0=roof, 1=trim, 2=stone, 3=brass, 4=wall, 5=glass
    z_eave = body_z0 + wall_h - 0.02

    if roof_style in ("gable", "lodge", "bistro"):
        add_curved_gable_roof(bm_roof, (0.0, 0.0), z_eave, width, depth, roof_h, overhang=0.14, thickness=0.062, flare=0.16, mat_idx=0, steps=4)
        # Sculpted wooden ridge cap + ornate gable finials
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h + 0.055), (width + 0.32, 0.085, 0.070), bevel=0.018, segments=2, mat_idx=1)
        for sx in (-1.0, 1.0):
            add_cylinder(bm_roof, (sx * (width * 0.5 + 0.14), 0.0, z_eave + roof_h + 0.11), 0.028, 0.008, 0.13, segs=8, mat_idx=3)
        # Exposed rafter tails
        n_rafters = max(4, int(width / 0.22))
        for ri in range(n_rafters):
            rx = -width * 0.46 + (width * 0.92) * (ri / max(1, n_rafters - 1))
            for sy in (-1.0, 1.0):
                add_beveled_box(bm_roof, (rx, sy * (depth * 0.5 + 0.07), z_eave - 0.02), (0.036, 0.14, 0.040), bevel=0.006, segments=1, mat_idx=1)
        # Side L-wing roof for bistro!
        if roof_style == "bistro":
            wing_w = width * 0.48
            wing_d = depth * 0.68
            wx = width * 0.5 + wing_w * 0.42
            add_hip_roof(bm_roof, (wx, 0.04), body_z0 + wall_h * 0.66, wing_w, wing_d, roof_h * 0.58, overhang=0.09, ridge_ratio=0.45, mat_idx=0)
            # Cute rooftop bell cupola!
            add_cylinder(bm_roof, (-width * 0.18, 0.0, z_eave + roof_h + 0.14), 0.11, 0.10, 0.16, segs=8, mat_idx=4)
            add_cylinder(bm_roof, (-width * 0.18, 0.0, z_eave + roof_h + 0.29), 0.14, 0.02, 0.18, segs=8, mat_idx=0)
            add_quad_sphere(bm_roof, (-width * 0.18, 0.0, z_eave + roof_h + 0.39), (0.032, 0.032, 0.032), subdiv=1, mat_idx=3)
        # Cute projecting storybook roof dormer window on front slope!
        if has_dormer:
            dy = -depth * 0.24
            dz = z_eave + roof_h * 0.44
            add_beveled_box(bm_roof, (0.0, dy, dz), (0.28, 0.26, 0.24), bevel=0.012, segments=1, mat_idx=4)
            add_beveled_box(bm_roof, (0.0, dy - 0.135, dz), (0.16, 0.03, 0.14), bevel=0.005, segments=1, mat_idx=5)
            add_curved_gable_roof(bm_roof, (0.0, dy - 0.02), dz + 0.10, 0.30, 0.30, 0.15, overhang=0.05, thickness=0.035, flare=0.10, mat_idx=0, steps=2)

    elif roof_style in ("hip", "tiki"):
        add_hip_roof(bm_roof, (0.0, 0.0), z_eave, width, depth, roof_h, overhang=0.16 if roof_style == "tiki" else 0.12, ridge_ratio=0.44, mat_idx=0, flare=0.22)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h + 0.028), (width * 0.48, 0.080, 0.058), bevel=0.016, segments=2, mat_idx=1)
        for sx in (-1.0, 1.0):
            add_quad_sphere(bm_roof, (sx * width * 0.24, 0.0, z_eave + roof_h + 0.072), (0.036, 0.036, 0.042), subdiv=1, mat_idx=3)

    elif roof_style == "pagoda":
        # Authentic two-tier gracefully upturned Japanese sori eaves!
        add_pagoda_tier_roof(bm_roof, (0.0, 0.0), z_eave, width, depth, roof_h * 0.56, overhang=0.20, mat_idx=0)
        # Upper lantern clerestory box between tiers
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h * 0.58), (width * 0.62, depth * 0.58, roof_h * 0.32), bevel=0.015, segments=1, mat_idx=4)
        add_beveled_box(bm_roof, (0.0, -depth * 0.30, z_eave + roof_h * 0.58), (width * 0.36, 0.03, roof_h * 0.18), bevel=0.005, segments=1, mat_idx=5)
        add_pagoda_tier_roof(bm_roof, (0.0, 0.0), z_eave + roof_h * 0.72, width * 0.74, depth * 0.70, roof_h * 0.56, overhang=0.16, mat_idx=0)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h * 1.28), (width * 0.38, 0.068, 0.064), bevel=0.014, segments=1, mat_idx=3)

    elif roof_style == "flat_cafe":
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.048), (width + 0.16, depth + 0.16, 0.095), bevel=0.022, segments=2, mat_idx=1)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.105), (width + 0.02, depth + 0.02, 0.055), bevel=0.015, segments=2, mat_idx=0)
        add_hip_roof(bm_roof, (0.0, 0.0), z_eave + 0.12, width * 0.60, depth * 0.56, roof_h * 0.65, overhang=0.05, ridge_ratio=0.45, mat_idx=0)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.12 + roof_h * 0.65), (width * 0.32, 0.065, 0.048), bevel=0.012, segments=1, mat_idx=3)

    elif roof_style == "arcane":
        # Whimsical tilted witch-hat fairytale conical spire!
        rad = max(width, depth) * 0.58
        add_cylinder(bm_roof, (0.0, 0.0, z_eave + roof_h * 0.42), rad * 1.15, rad * 0.48, roof_h * 0.85, segs=10, mat_idx=0)
        add_cylinder(bm_roof, (0.04, 0.02, z_eave + roof_h * 1.12), rad * 0.48, 0.03, roof_h * 0.82, segs=10, mat_idx=0, rot_euler=(0.06, 0.14, 0.0))
        add_quad_sphere(bm_roof, (0.10, -0.02, z_eave + roof_h * 1.56), (0.065, 0.065, 0.065), subdiv=1, mat_idx=3)

    elif roof_style == "dome":
        # Celestial ribbed observatory dome + golden astrolabe ring finial!
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.035), (width + 0.10, depth + 0.10, 0.07), bevel=0.018, segments=2, mat_idx=2)
        add_quad_sphere(bm_roof, (0.0, 0.0, z_eave + 0.07), (width * 0.48, depth * 0.48, roof_h * 1.12), subdiv=3, mat_idx=0)
        add_cylinder(bm_roof, (0.0, 0.0, z_eave + roof_h * 1.24), 0.038, 0.010, 0.22, segs=10, mat_idx=3)
        add_quad_sphere(bm_roof, (0.0, 0.0, z_eave + roof_h * 1.38), (0.065, 0.065, 0.065), subdiv=2, mat_idx=5)

    # Cozy crooked stone chimney with twin clay pots!
    if has_chimney and roof_style in ("gable", "hip", "lodge", "bistro"):
        ch_x = width * 0.30
        ch_y = depth * 0.16
        ch_z0 = z_eave + roof_h * 0.32
        ch_h = roof_h * 0.96 + 0.16
        add_beveled_box(bm_roof, (ch_x, ch_y, ch_z0 + ch_h * 0.5), (0.16, 0.16, ch_h), bevel=0.018, segments=1, mat_idx=2, rot_euler=(0.03, -0.04, 0.0))
        add_beveled_box(bm_roof, (ch_x - 0.01, ch_y, ch_z0 + ch_h + 0.025), (0.21, 0.21, 0.048), bevel=0.012, segments=1, mat_idx=2)
        add_cylinder(bm_roof, (ch_x - 0.04, ch_y, ch_z0 + ch_h + 0.088), 0.044, 0.034, 0.09, segs=10, mat_idx=0)
        add_cylinder(bm_roof, (ch_x + 0.04, ch_y, ch_z0 + ch_h + 0.075), 0.038, 0.030, 0.07, segs=10, mat_idx=0)

    objs.append(
        finalize_mesh(
            f"{name_prefix}roof",
            bm_roof,
            [m_roof, m_trim, m_stone, m_brass, m_wall, m_glass],
            collection,
            loc=loc,
            rot_z=rot_z,
            uv_scale=1.65,
            vcol_bottom_dark=0.76,
        )
    )

    # --- Part 3: Doors, Windows, Shutters, Striped Awning, Hanging Signs & Lanterns ---
    bm_det = bmesh.new()
    # 0=frame, 1=glass, 2=trim, 3=shutter, 4=awning_a, 5=awning_b, 6=leaf, 7=flower, 8=brass, 9=lantern
    front_y = -depth * 0.5 if roof_style != "arcane" else -max(width, depth) * 0.45

    if roof_style != "tiki":
        # Framed arched/wooden doorway with tiny canopy overhang & brass handle
        door_w, door_h = min(0.24, width * 0.24), min(0.35, wall_h * 0.60)
        add_beveled_box(bm_det, (0.0, front_y - 0.012, body_z0 + door_h * 0.5 + 0.01), (door_w + 0.062, 0.052, door_h + 0.040), bevel=0.009, segments=1, mat_idx=0)
        add_beveled_box(bm_det, (0.0, front_y - 0.030, body_z0 + door_h * 0.5 + 0.01), (door_w, 0.032, door_h), bevel=0.006, segments=1, mat_idx=2)
        add_quad_sphere(bm_det, (door_w * 0.30, front_y - 0.050, body_z0 + door_h * 0.48 + 0.01), (0.020, 0.020, 0.020), subdiv=1, mat_idx=8)
        # Warm glowing doorway sconce lantern!
        add_quad_sphere(bm_det, (door_w * 0.68, front_y - 0.055, body_z0 + door_h * 0.88), (0.032, 0.032, 0.044), subdiv=1, mat_idx=9)

        # Front multi-pane glowing windows + shutters + lush flower boxes
        win_w = min(0.20, width * 0.19)
        win_h = min(0.20, wall_h * 0.35)
        win_z = body_z0 + wall_h * 0.54
        win_xs = (-width * 0.31, width * 0.31) if roof_style != "arcane" else (-width * 0.24, width * 0.24)
        for wx in win_xs:
            add_beveled_box(bm_det, (wx, front_y - 0.010, win_z), (win_w + 0.052, 0.048, win_h + 0.052), bevel=0.008, segments=1, mat_idx=0)
            add_beveled_box(bm_det, (wx, front_y - 0.028, win_z), (win_w, 0.028, win_h), bevel=0.004, segments=1, mat_idx=1)
            add_beveled_box(bm_det, (wx, front_y - 0.040, win_z), (win_w + 0.01, 0.022, 0.017), bevel=0.002, segments=1, mat_idx=0)
            add_beveled_box(bm_det, (wx, front_y - 0.048, win_z), (0.017, 0.022, win_h + 0.01), bevel=0.002, segments=1, mat_idx=0)
            if has_shutters and roof_style not in ("pagoda", "arcane", "dome"):
                for side in (-1.0, 1.0):
                    add_beveled_box(
                        bm_det,
                        (wx + side * (win_w * 0.5 + 0.058), front_y - 0.018, win_z),
                        (0.050, 0.042, win_h + 0.025),
                        bevel=0.006,
                        segments=1,
                        mat_idx=3,
                        rot_euler=(0.0, 0.0, side * math.radians(-12.0)),
                    )
            if has_flowers and roof_style not in ("pagoda", "dome"):
                fb_z = win_z - win_h * 0.5 - 0.048
                add_beveled_box(bm_det, (wx, front_y - 0.046, fb_z), (win_w + 0.06, 0.11, 0.052), bevel=0.008, segments=1, mat_idx=2)
                for fx in (-0.06, 0.0, 0.06):
                    add_quad_sphere(bm_det, (wx + fx, front_y - 0.062, fb_z + 0.038), (0.046, 0.042, 0.036), subdiv=1, mat_idx=6)
                    add_quad_sphere(bm_det, (wx + fx * 0.9, front_y - 0.076, fb_z + 0.056), (0.026, 0.026, 0.024), subdiv=1, mat_idx=7)

        # Side windows
        if roof_style != "arcane":
            for sx in (-1.0, 1.0):
                add_beveled_box(bm_det, (sx * (width * 0.5 + 0.010), 0.0, win_z), (0.048, win_w + 0.050, win_h + 0.050), bevel=0.008, segments=1, mat_idx=0)
                add_beveled_box(bm_det, (sx * (width * 0.5 + 0.028), 0.0, win_z), (0.028, win_w, win_h), bevel=0.004, segments=1, mat_idx=1)

    # Hanging red Japanese chochin lanterns under pagoda eaves!
    if roof_style == "pagoda":
        for lx in (-width * 0.38, width * 0.38):
            add_quad_sphere(bm_det, (lx, front_y - 0.16, z_eave - 0.08), (0.068, 0.068, 0.095), subdiv=2, mat_idx=9)
            add_cylinder(bm_det, (lx, front_y - 0.16, z_eave - 0.18), 0.042, 0.042, 0.024, segs=8, mat_idx=2)

    # Hanging wrought-iron culinary sign swinging off right corner!
    if has_sign or roof_style in ("bistro", "gable"):
        sx_sign = width * 0.5 + 0.12
        sz_sign = body_z0 + wall_h * 0.78
        add_beveled_box(bm_det, (width * 0.5 + 0.09, front_y + 0.05, sz_sign), (0.22, 0.024, 0.024), bevel=0.004, segments=1, mat_idx=8)
        add_beveled_box(bm_det, (sx_sign, front_y + 0.05, sz_sign - 0.11), (0.17, 0.032, 0.14), bevel=0.007, segments=1, mat_idx=4)
        add_beveled_box(bm_det, (sx_sign, front_y + 0.05, sz_sign - 0.11), (0.12, 0.038, 0.09), bevel=0.005, segments=1, mat_idx=5)

    # Striped scalloped fabric awning
    if has_awning and roof_style not in ("arcane", "dome"):
        n_stripes = 7
        awn_w = width * 0.88
        stripe_w = awn_w / n_stripes
        awn_z = body_z0 + wall_h * (0.80 if roof_style != "tiki" else 0.90)
        for si in range(n_stripes):
            sx_pos = -awn_w * 0.5 + (si + 0.5) * stripe_w
            mi = 4 if (si % 2 == 0) else 5
            add_beveled_box(
                bm_det,
                (sx_pos, front_y - 0.11, awn_z),
                (stripe_w * 0.97, 0.25, 0.048),
                bevel=0.010,
                segments=1,
                mat_idx=mi,
                rot_euler=(math.radians(24.0), 0.0, 0.0),
            )

    # Bistro tiny outdoor café table + stools in front of side wing!
    if roof_style == "bistro":
        tx, ty = width * 0.72, -depth * 0.42
        add_cylinder(bm_det, (tx, ty, 0.11), 0.03, 0.03, 0.22, segs=8, mat_idx=2)
        add_cylinder(bm_det, (tx, ty, 0.23), 0.16, 0.16, 0.03, segs=12, mat_idx=5)
        for ox in (-0.20, 0.20):
            add_cylinder(bm_det, (tx + ox, ty, 0.08), 0.055, 0.055, 0.14, segs=8, mat_idx=4)

    objs.append(
        finalize_mesh(
            f"{name_prefix}details",
            bm_det,
            [m_frame, m_glass, m_trim, m_shutter, m_awning_a, m_awning_b, m_leaf, m_flower, m_brass, m_lantern],
            collection,
            loc=loc,
            rot_z=rot_z,
            uv_scale=1.8,
            vcol_bottom_dark=0.82,
        )
    )
    return objs


# ---------------------------------------------------------------------------
# 2. Lush Properly-Scaled Organic Vegetation & Rocks v3 (Section 9)
# ---------------------------------------------------------------------------
def build_broadleaf_tree(
    name: str,
    collection,
    loc,
    scale: float = 1.0,
    seed: int = 1,
    foliage_key: str = "foliage_mid",
    foliage_hi_key: str = "foliage_bright",
    tex_dir: str = None,
):
    """Grand storybook broadleaf tree (~1.6–2.4m tall!) with flared roots, 3 visible curved boughs
    and a rich 11-cluster asymmetrical sculpted crown with sunlit tip color variation."""
    rng = random.Random(seed)
    m_bark = get_or_create_material("MAT_WM_Tree_Bark", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_leaf_dk = get_or_create_material(
        f"MAT_WM_Leaf_dk_{foliage_key}",
        PALETTE_HEX["blossom_deep" if "blossom" in foliage_key else ("foliage_autumn" if "autumn" in foliage_key else "foliage_dark")],
        "foliage",
        tex_dir,
        "T_WM_Foliage",
    )
    m_leaf = get_or_create_material(f"MAT_WM_Leaf_{foliage_key}", PALETTE_HEX[foliage_key], "foliage", tex_dir, "T_WM_Foliage")
    m_leaf_hi = get_or_create_material(f"MAT_WM_Leaf_{foliage_hi_key}", PALETTE_HEX[foliage_hi_key], "foliage", tex_dir, "T_WM_Foliage")

    # Scale up 1.38x over v2 so trees establish proper Large/Medium hierarchy over cottages!
    s = scale * 1.38
    trunk_h = (0.68 + rng.uniform(-0.08, 0.16)) * s
    r_base = 0.115 * s
    r_top = 0.056 * s

    bm_trunk = bmesh.new()
    lean_x = rng.uniform(-0.06, 0.06) * s
    lean_y = rng.uniform(-0.06, 0.06) * s
    # Root flare base + 3 surface buttress roots
    add_cylinder(bm_trunk, (0.0, 0.0, 0.02 * s), r_base * 1.55, r_base * 1.04, 0.18 * s, segs=10, mat_idx=0)
    for ri in range(3):
        ra = ri * 2.094 + rng.uniform(-0.3, 0.3)
        add_cylinder(
            bm_trunk,
            (math.cos(ra) * r_base * 0.95, math.sin(ra) * r_base * 0.95, 0.03 * s),
            r_base * 0.45,
            r_base * 0.22,
            0.22 * s,
            segs=6,
            mat_idx=0,
            rot_euler=(math.sin(ra) * 1.05, -math.cos(ra) * 1.05, 0.0),
        )
    # Tapered gently curved main trunk
    add_cylinder(bm_trunk, (lean_x * 0.45, lean_y * 0.45, trunk_h * 0.46), r_base, r_top * 1.15, trunk_h * 0.78, segs=10, mat_idx=0, rot_euler=(lean_y * 0.32, -lean_x * 0.32, 0.0))
    # 3 visible primary limbs spreading into the asymmetrical canopy
    branch_angles = [rng.uniform(0.0, 6.28) + bi * 2.094 + rng.uniform(-0.25, 0.25) for bi in range(3)]
    for ang in branch_angles:
        tilt = rng.uniform(0.42, 0.60)
        bx = lean_x * 0.7 + math.cos(ang) * 0.15 * s
        by = lean_y * 0.7 + math.sin(ang) * 0.15 * s
        add_cylinder(
            bm_trunk,
            (bx, by, trunk_h * 0.86),
            r_top * 0.86,
            r_top * 0.42,
            0.34 * s,
            segs=7,
            mat_idx=0,
            rot_euler=(math.sin(ang) * tilt, -math.cos(ang) * tilt, 0.0),
        )

    trunk_obj = finalize_mesh(f"{name}_Trunk", bm_trunk, m_bark, collection, loc=loc, rot_z=rng.uniform(0, 6.28), uv_scale=2.0, vcol_bottom_dark=0.64)

    # Rich 11-cluster multi-tier sculpted foliage cloud canopy (3 color depths + spherical bent normals!)
    bm_crown = bmesh.new()
    crown_cz = trunk_h + 0.38 * s
    # Shaded dense interior core
    add_quad_sphere(bm_crown, (lean_x, lean_y, crown_cz - 0.04 * s), (0.40 * s, 0.38 * s, 0.30 * s), subdiv=2, mat_idx=0, noise_amp=0.11, seed=seed + 11)
    # Lower outer bough clusters (6 asymmetrical lobes)
    for pi in range(6):
        ang = (pi / 6.0) * math.pi * 2.0 + rng.uniform(-0.28, 0.28)
        dist = rng.uniform(0.24, 0.36) * s
        pz = crown_cz + rng.uniform(-0.12, 0.08) * s
        pr = rng.uniform(0.24, 0.33) * s
        mi = 0 if pz < crown_cz - 0.03 * s else 1
        add_quad_sphere(
            bm_crown,
            (lean_x + math.cos(ang) * dist, lean_y + math.sin(ang) * dist, pz),
            (pr, pr * rng.uniform(0.88, 1.12), pr * rng.uniform(0.76, 0.94)),
            subdiv=2,
            mat_idx=mi,
            noise_amp=0.11,
            seed=seed + 31 + pi,
        )
    # Sunlit upper shoulder puffs (3 clusters) + crowning sunlit crest!
    for pi in range(3):
        ang = branch_angles[pi] + rng.uniform(-0.2, 0.2)
        dist = rng.uniform(0.16, 0.24) * s
        pr = rng.uniform(0.22, 0.28) * s
        add_quad_sphere(
            bm_crown,
            (lean_x + math.cos(ang) * dist, lean_y + math.sin(ang) * dist, crown_cz + rng.uniform(0.14, 0.24) * s),
            (pr, pr * rng.uniform(0.9, 1.1), pr * 0.82),
            subdiv=2,
            mat_idx=2,
            noise_amp=0.10,
            seed=seed + 71 + pi,
        )
    add_quad_sphere(bm_crown, (lean_x * 1.1, lean_y * 1.1, crown_cz + 0.30 * s), (0.26 * s, 0.25 * s, 0.20 * s), subdiv=2, mat_idx=2, noise_amp=0.09, seed=seed + 99)

    crown_obj = finalize_mesh(
        f"{name}_Canopy",
        bm_crown,
        [m_leaf_dk, m_leaf, m_leaf_hi],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        uv_scale=1.6,
        bent_normal_center=(lean_x, lean_y, crown_cz - 0.16 * s),
        vcol_bottom_dark=0.62,
    )
    return [trunk_obj, crown_obj]


def build_pine_tree(
    name: str,
    collection,
    loc,
    scale: float = 1.0,
    seed: int = 1,
    pine_key: str = "forest_pine_mid",
    tip_key: str = "forest_pine_tip",
    tex_dir: str = None,
):
    """Tall plush 5-tier storybook alpine spruce/pine (~1.8–2.8m) with curved sculpted bough fronds."""
    rng = random.Random(seed)
    m_bark = get_or_create_material("MAT_WM_Pine_Bark", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dark = get_or_create_material("MAT_WM_Pine_Dark", PALETTE_HEX["forest_pine_dark"], "foliage", tex_dir, "T_WM_Foliage")
    m_pine = get_or_create_material(f"MAT_WM_Pine_{pine_key}", PALETTE_HEX[pine_key], "foliage", tex_dir, "T_WM_Foliage")
    m_tip = get_or_create_material(f"MAT_WM_Pine_{tip_key}", PALETTE_HEX[tip_key], "foliage", tex_dir, "T_WM_Foliage")

    s = scale * 1.42
    bm = bmesh.new()
    # Visible sturdy flared trunk
    add_cylinder(bm, (0.0, 0.0, 0.26 * s), 0.11 * s, 0.045 * s, 0.62 * s, segs=10, mat_idx=0)

    # 5 lush drooping bough skirts with 16 sculpted scalloped fronds + sunlit upper tiers!
    tiers = [
        (0.28, 0.56, 0.40, 1),
        (0.54, 0.48, 0.36, 2),
        (0.78, 0.39, 0.32, 2),
        (1.00, 0.29, 0.28, 3),
        (1.20, 0.19, 0.27, 3),
    ]
    for ti, (z0, rad, h, mi) in enumerate(tiers):
        segs = 16
        z_bot = z0 * s
        z_top = (z0 + h) * s
        twist = ti * 0.39 + rng.uniform(-0.10, 0.10)
        ring_bot = []
        ring_mid = []
        for si in range(segs):
            a = (si / segs) * math.pi * 2.0 + twist
            is_lobe = (si % 2 == 0)
            scallop = (1.16 if is_lobe else 0.82) + rng.uniform(-0.04, 0.04)
            rb = rad * s * scallop
            # Graceful upward curl on outer frond tips!
            tip_lift = 0.018 * s if is_lobe else -0.025 * s
            ring_bot.append(bm.verts.new((math.cos(a) * rb, math.sin(a) * rb, z_bot + tip_lift)))
            ring_mid.append(bm.verts.new((math.cos(a) * rb * 0.60, math.sin(a) * rb * 0.60, z_bot + h * 0.48 * s)))
        v_apex = bm.verts.new((rng.uniform(-0.015, 0.015) * s, rng.uniform(-0.015, 0.015) * s, z_top))
        v_under = bm.verts.new((0.0, 0.0, z_bot + 0.06 * s))
        for si in range(segs):
            sj = (si + 1) % segs
            f1 = bm.faces.new((ring_bot[si], ring_bot[sj], ring_mid[sj], ring_mid[si]))
            f2 = bm.faces.new((ring_mid[si], ring_mid[sj], v_apex))
            f3 = bm.faces.new((ring_bot[sj], ring_bot[si], v_under))
            f1.material_index = mi
            f2.material_index = mi
            f3.material_index = 1

    return finalize_mesh(
        name,
        bm,
        [m_bark, m_dark, m_pine, m_tip],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        uv_scale=1.6,
        bent_normal_center=(0.0, 0.0, 0.42 * s),
        vcol_bottom_dark=0.72,
    )


def build_palm_tree(name: str, collection, loc, scale: float = 1.0, seed: int = 1, tex_dir: str = None):
    """Lush tall gracefully curved tropical coconut palm with 9 arched V-folded fronds."""
    rng = random.Random(seed)
    m_trunk = get_or_create_material("MAT_WM_Palm_Trunk", PALETTE_HEX["beach_palm_trunk"], "timber", tex_dir, "T_WM_WoodPlank")
    m_frond = get_or_create_material("MAT_WM_Palm_Frond", PALETTE_HEX["beach_palm_frond"], "foliage", tex_dir, "T_WM_Foliage")
    m_frond_hi = get_or_create_material("MAT_WM_Palm_FrondHi", PALETTE_HEX["beach_palm_hi"], "foliage", tex_dir, "T_WM_Foliage")
    m_coco = get_or_create_material("MAT_WM_Coconut", PALETTE_HEX["timber_dark"], "soil")

    s = scale * 1.32
    bm = bmesh.new()
    lean = rng.uniform(0.36, 0.58) * s
    h_tot = rng.uniform(1.32, 1.68) * s
    prev_p = Vector((0.0, 0.0, -0.06 * s))
    for i in range(7):
        t0 = i / 7.0
        t1 = (i + 1) / 7.0
        p0 = Vector((lean * (t0 ** 1.55), 0.0, h_tot * t0 - 0.06 * s))
        p1 = Vector((lean * (t1 ** 1.55), 0.0, h_tot * t1))
        mid = (p0 + p1) * 0.5
        seg_v = p1 - p0
        ang_y = math.atan2(seg_v.x, max(seg_v.z, 1e-4))
        r0 = (0.108 - 0.046 * t0) * s
        r1 = (0.108 - 0.046 * t1) * s
        add_cylinder(bm, mid, r0 * 1.10, r1 * 0.90, seg_v.length * 1.06, segs=9, mat_idx=0, rot_euler=(0.0, ang_y, 0.0))
        prev_p = p1

    top = prev_p
    for ci in range(4):
        ca = ci * 1.57 + rng.uniform(-0.2, 0.2)
        add_quad_sphere(bm, (top.x + math.cos(ca) * 0.095 * s, top.y + math.sin(ca) * 0.095 * s, top.z - 0.05 * s), (0.062 * s, 0.062 * s, 0.068 * s), subdiv=1, mat_idx=3)

    # 9 lush arching V-creased palm fronds (alternating lower emerald & upper sunlit lime!)
    n_fronds = 9
    for fi in range(n_fronds):
        fa = (fi / n_fronds) * math.pi * 2.0 + rng.uniform(-0.15, 0.15)
        is_upper = (fi % 2 == 0)
        flen = rng.uniform(0.84, 1.08) * s
        dir_xy = Vector((math.cos(fa), math.sin(fa), 0.0))
        perp = Vector((-math.sin(fa), math.cos(fa), 0.0))
        rings = []
        steps = 6
        for si in range(steps):
            u = si / (steps - 1)
            reach = flen * u
            lift = 0.34 if is_upper else 0.22
            arc_z = (lift * math.sin(u * math.pi * 0.85) - 0.34 * (u ** 2.05)) * s
            w = (0.20 * math.sin(u * math.pi) + 0.025) * s
            c = top + dir_xy * reach + Vector((0.0, 0.0, arc_z))
            v_l = bm.verts.new(c - perp * w - Vector((0.0, 0.0, 0.040 * s)))
            v_c = bm.verts.new(c + Vector((0.0, 0.0, 0.025 * s)))
            v_r = bm.verts.new(c + perp * w - Vector((0.0, 0.0, 0.040 * s)))
            rings.append((v_l, v_c, v_r))
        mi = 2 if is_upper else 1
        for si in range(steps - 1):
            a0, a1, a2 = rings[si]
            b0, b1, b2 = rings[si + 1]
            for quad in ((a0, a1, b1, b0), (a1, a2, b2, b1)):
                bm.faces.new(quad).material_index = mi

    return finalize_mesh(
        name,
        bm,
        [m_trunk, m_frond, m_frond_hi, m_coco],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        uv_scale=1.5,
        bent_normal_center=(top.x, top.y, top.z - 0.28 * s),
        vcol_bottom_dark=0.72,
    )


def build_willow_tree(name: str, collection, loc, scale: float = 1.0, seed: int = 1, tex_dir: str = None):
    """Graceful Japanese Marsh Weeping Willow with leaning trunk, soft jade umbrella & slender drooping curtains."""
    rng = random.Random(seed)
    m_bark = get_or_create_material("MAT_WM_Pine_Bark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dk = get_or_create_material("MAT_WM_Leaf_marsh_bog", PALETTE_HEX["marsh_bog"], "foliage", tex_dir, "T_WM_Foliage")
    m_mid = get_or_create_material("MAT_WM_Leaf_marsh_ground", PALETTE_HEX["marsh_ground"], "foliage", tex_dir, "T_WM_Foliage")
    m_hi = get_or_create_material("MAT_WM_Leaf_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")

    s = scale * 1.28
    bm = bmesh.new()
    # Leaning graceful trunk + 2 spreading boughs
    add_cylinder(bm, (0.0, 0.0, 0.44 * s), 0.13 * s, 0.075 * s, 0.96 * s, segs=8, mat_idx=0, rot_euler=(0.14, -0.09, 0.0))
    top = Vector((0.08 * s, 0.06 * s, 1.08 * s))
    # Layered soft sunlit umbrella crown
    add_quad_sphere(bm, top, (0.48 * s, 0.46 * s, 0.26 * s), subdiv=2, mat_idx=2, noise_amp=0.09, seed=seed)
    add_quad_sphere(bm, (top.x - 0.14 * s, top.y + 0.12 * s, top.z + 0.16 * s), (0.34 * s, 0.32 * s, 0.18 * s), subdiv=1, mat_idx=3, noise_amp=0.08, seed=seed + 3)
    add_quad_sphere(bm, (top.x + 0.16 * s, top.y - 0.10 * s, top.z + 0.10 * s), (0.30 * s, 0.28 * s, 0.16 * s), subdiv=1, mat_idx=3, noise_amp=0.08, seed=seed + 5)
    # 12 delicate tapered drooping willow frond drapes (slender weeping silhouette, zero chunky sausages!)
    for i in range(12):
        a = (i / 12.0) * math.pi * 2.0 + rng.uniform(-0.14, 0.14)
        dist = rng.uniform(0.36, 0.50) * s
        h_drape = rng.uniform(0.56, 0.82) * s
        cx = top.x + math.cos(a) * dist
        cy = top.y + math.sin(a) * dist
        cz = top.z - h_drape * 0.48 + 0.04 * s
        # Tapered hanging curtain: fuller at top, wispy pointed tip at bottom!
        add_cylinder(
            bm,
            (cx, cy, cz),
            0.022 * s,
            0.095 * s,
            h_drape,
            segs=6,
            mat_idx=(1 if i % 3 == 0 else (2 if i % 3 == 1 else 3)),
            rot_euler=(math.sin(a) * 0.10, -math.cos(a) * 0.10, a),
        )
    return finalize_mesh(name, bm, [m_bark, m_dk, m_mid, m_hi], collection, loc=loc, rot_z=rng.uniform(0, 6.28), bent_normal_center=(top.x, top.y, top.z - 0.10 * s), vcol_bottom_dark=0.68)


def build_bamboo_grove(name: str, collection, loc, scale: float = 1.0, seed: int = 1, tex_dir: str = None):
    """Cluster of 7 tall segmented Japanese bamboo stalks with feathery jade leaf tufts (World 4)."""
    rng = random.Random(seed)
    m_stalk = get_or_create_material("MAT_WM_Bamboo_Stalk", PALETTE_HEX["bamboo_green"], "foliage", tex_dir, "T_WM_WoodPlank")
    m_leaf = get_or_create_material("MAT_WM_Leaf_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")

    s = scale * 1.28
    bm = bmesh.new()
    for i in range(7):
        ox = rng.uniform(-0.34, 0.34) * s
        oy = rng.uniform(-0.34, 0.34) * s
        h = rng.uniform(1.15, 1.75) * s
        tilt_x = rng.uniform(-0.10, 0.10)
        tilt_y = rng.uniform(-0.10, 0.10)
        add_cylinder(bm, (ox, oy, h * 0.48), 0.044 * s, 0.032 * s, h, segs=7, mat_idx=0, rot_euler=(tilt_x, tilt_y, 0.0))
        # Bamboo segment rings
        for seg_z in (0.30, 0.60, 0.90):
            if seg_z * s < h * 0.92:
                add_cylinder(bm, (ox, oy, seg_z * s), 0.048 * s, 0.048 * s, 0.028 * s, segs=7, mat_idx=0)
        # Feathery top leaf cluster
        add_quad_sphere(bm, (ox + tilt_y * h * 0.4, oy - tilt_x * h * 0.4, h * 0.94), (0.22 * s, 0.20 * s, 0.14 * s), subdiv=1, mat_idx=1, noise_amp=0.14, seed=seed + i)
    return finalize_mesh(name, bm, [m_stalk, m_leaf], collection, loc=loc, rot_z=rng.uniform(0, 6.28), bent_normal_center=(0.0, 0.0, 0.8 * s), vcol_bottom_dark=0.70)


def build_bush_or_flower_cluster(name: str, collection, loc, scale=1.0, seed=1, foliage_key="foliage_mid", with_flowers=True, flower_hex="#F0A6BD", tex_dir=None):
    """Rich 9-lobe handcrafted storybook bush with deep base foliage, sunlit leaf puffs & petaled flowers
    (completely replaces primitive 2-sphere + 3-dot bushes!)."""
    rng = random.Random(seed)
    m_dk = get_or_create_material("MAT_WM_Bush_Dark", PALETTE_HEX["foliage_dark"], "foliage", tex_dir, "T_WM_Foliage")
    m_leaf = get_or_create_material(f"MAT_WM_Bush_{foliage_key}", PALETTE_HEX[foliage_key], "foliage", tex_dir, "T_WM_Foliage")
    m_leaf_hi = get_or_create_material("MAT_WM_Bush_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")
    m_fl = get_or_create_material(f"MAT_WM_Flower_{flower_hex.lstrip('#')}", flower_hex, "foliage")
    m_pollen = get_or_create_material("MAT_WM_Flower_Pollen", "#FFE36E", "foliage")

    bm = bmesh.new()
    # 1. Grounded dark emerald base ring (5 irregular puffs)
    for i in range(5):
        a = (i / 5.0) * 6.28 + rng.uniform(-0.30, 0.30)
        d = rng.uniform(0.11, 0.21) * scale
        r = rng.uniform(0.14, 0.20) * scale
        add_quad_sphere(bm, (math.cos(a) * d, math.sin(a) * d, r * 0.55), (r, r * rng.uniform(0.85, 1.15), r * 0.74), subdiv=1, mat_idx=(0 if i % 2 == 0 else 1), noise_amp=0.14, seed=seed + i)
    # 2. Mid & upper sunlit crown puffs (4 overlapping organic tufts)
    for i in range(4):
        a = (i / 4.0) * 6.28 + 0.5 + rng.uniform(-0.3, 0.3)
        d = rng.uniform(0.03, 0.11) * scale if i > 0 else 0.0
        r = rng.uniform(0.13, 0.18) * scale
        z = (0.18 if i > 0 else 0.24) * scale
        add_quad_sphere(bm, (math.cos(a) * d, math.sin(a) * d, z), (r, r * 0.94, r * 0.80), subdiv=1, mat_idx=(2 if i < 2 else 1), noise_amp=0.13, seed=seed + 20 + i)
        if with_flowers:
            # Tiny 4-petal blossom + warm yellow stamen center!
            fx = math.cos(a) * (d + r * 0.52)
            fy = math.sin(a) * (d + r * 0.52)
            fz = z + r * 0.65
            add_quad_sphere(bm, (fx, fy, fz + 0.012 * scale), (0.024 * scale, 0.024 * scale, 0.018 * scale), subdiv=1, mat_idx=4)
            add_quad_sphere(bm, (fx, fy, fz), (0.048 * scale, 0.048 * scale, 0.018 * scale), subdiv=1, mat_idx=3)

    return finalize_mesh(
        name,
        bm,
        [m_dk, m_leaf, m_leaf_hi, m_fl, m_pollen],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        bent_normal_center=(0.0, 0.0, 0.04 * scale),
        vcol_bottom_dark=0.66,
    )


def add_grass_tuft_to_bmesh(bm, cx, cy, cz, scale=1.0, seed=1, mat_grass=0, mat_flower=None):
    """Add crisp stylized 3D grass blade cluster (5 solid tapered 3-sided blades + optional blossom)."""
    rng = random.Random(seed)
    n_blades = 5
    for bi in range(n_blades):
        a = (bi / n_blades) * 6.28 + rng.uniform(-0.35, 0.35)
        h = rng.uniform(0.14, 0.24) * scale
        w = 0.044 * scale
        t = 0.022 * scale
        lean = rng.uniform(0.06, 0.13) * scale
        dx, dy = math.cos(a), math.sin(a)
        px, py = -dy, dx
        v0 = bm.verts.new((cx + px * w, cy + py * w, cz - 0.02))
        v1 = bm.verts.new((cx - px * w, cy - py * w, cz - 0.02))
        v2 = bm.verts.new((cx - dx * t, cy - dy * t, cz - 0.02))
        vt = bm.verts.new((cx + dx * lean, cy + dy * lean, cz + h))
        for tri in ((v0, v1, vt), (v1, v2, vt), (v2, v0, vt)):
            bm.faces.new(tri).material_index = mat_grass
    if mat_flower is not None:
        add_quad_sphere(bm, (cx, cy, cz + 0.16 * scale), (0.048 * scale, 0.048 * scale, 0.032 * scale), subdiv=1, mat_idx=mat_flower)


def build_stylized_rock(name: str, collection, loc, scale=(0.45, 0.36, 0.28), seed=1, rock_key="rock_warm", mossy=True, tex_dir=None):
    """Chunky sculpted multi-boulder rock outcrop with grounded flat skirt & lush mossy cap."""
    rng = random.Random(seed)
    m_rock = get_or_create_material(f"MAT_WM_Rock_{rock_key}", PALETTE_HEX[rock_key], "rock", tex_dir, "T_WM_CliffRock")
    m_moss = get_or_create_material("MAT_WM_Rock_Moss", PALETTE_HEX["rock_moss"], "grass", tex_dir, "T_WM_Grass")
    bm = bmesh.new()
    sx, sy, sz = scale
    add_quad_sphere(bm, (0.0, 0.0, sz * 0.34), (sx * 0.58, sy * 0.56, sz * 0.54), subdiv=2, mat_idx=0, noise_amp=0.16, seed=seed)
    ang = rng.uniform(0.0, 6.28)
    add_quad_sphere(bm, (math.cos(ang) * sx * 0.42, math.sin(ang) * sy * 0.42, sz * 0.22), (sx * 0.34, sy * 0.30, sz * 0.34), subdiv=2, mat_idx=0, noise_amp=0.14, seed=seed + 7)
    ang2 = ang + rng.uniform(1.8, 3.2)
    add_quad_sphere(bm, (math.cos(ang2) * sx * 0.36, math.sin(ang2) * sy * 0.36, sz * 0.16), (sx * 0.24, sy * 0.22, sz * 0.24), subdiv=1, mat_idx=0, noise_amp=0.12, seed=seed + 13)
    if mossy:
        for f in bm.faces:
            if f.normal.z > 0.68 and f.calc_center_median().z > sz * 0.46:
                f.material_index = 1
    return finalize_mesh(name, bm, [m_rock, m_moss], collection, loc=loc, rot_z=rng.uniform(0, 6.28), uv_scale=1.4, sharp_angle_deg=42.0, vcol_bottom_dark=0.64)


def build_sculpted_cloud(name: str, collection, loc, scale=(1.4, 1.0, 0.55), seed=1):
    """Plush silky multi-lobe diorama cloud pillow (7 smooth billows, cool sky-blue belly gradient)."""
    rng = random.Random(seed)
    m_cloud = get_or_create_material("MAT_WM_Cloud_Fluffy", PALETTE_HEX["cloud_top"], "cloud")
    bm = bmesh.new()
    sx, sy, sz = scale
    # Core plush dome + 6 encircling soft puffs
    add_quad_sphere(bm, (0.0, 0.0, sz * 0.08), (sx * 0.48, sy * 0.44, sz * 0.50), subdiv=2, mat_idx=0, noise_amp=0.05, seed=seed)
    for i in range(6):
        a = (i / 6.0) * 6.28 + rng.uniform(-0.25, 0.25)
        dist = rng.uniform(0.30, 0.42)
        add_quad_sphere(
            bm,
            (math.cos(a) * sx * dist, math.sin(a) * sy * dist, rng.uniform(-0.10, 0.12) * sz),
            (sx * rng.uniform(0.24, 0.34), sy * rng.uniform(0.24, 0.34), sz * rng.uniform(0.30, 0.42)),
            subdiv=2,
            mat_idx=0,
            noise_amp=0.04,
            seed=seed + i + 3,
        )
    return finalize_mesh(
        name,
        bm,
        m_cloud,
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        bent_normal_center=(0.0, 0.0, -sz * 0.28),
        vcol_bottom_dark=0.76,
        vcol_bottom_tint=(0.74, 0.84, 1.00),
    )


def build_stone_wall_run(name: str, collection, pts_xyz, height=0.28, thickness=0.18, tex_dir=None):
    """Tiny-Glade storybook dry-stone garden wall with rounded capstones & pillar posts!"""
    m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
    m_cap = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle_trim"], "rock", tex_dir, "T_WM_StoneBrick")
    bm = bmesh.new()
    for i in range(len(pts_xyz) - 1):
        p0 = Vector(pts_xyz[i])
        p1 = Vector(pts_xyz[i + 1])
        diff = p1 - p0
        seg_len = math.hypot(diff.x, diff.y)
        if seg_len < 0.05:
            continue
        ang = math.atan2(diff.y, diff.x)
        mid = (p0 + p1) * 0.5
        add_beveled_box(bm, (mid.x, mid.y, mid.z + height * 0.45), (seg_len, thickness, height), bevel=0.022, segments=2, mat_idx=0, rot_euler=(0.0, 0.0, ang))
        add_beveled_box(bm, (mid.x, mid.y, mid.z + height * 0.94), (seg_len + 0.04, thickness + 0.04, 0.065), bevel=0.015, segments=1, mat_idx=1, rot_euler=(0.0, 0.0, ang))
    for p in pts_xyz:
        add_beveled_box(bm, (p[0], p[1], p[2] + height * 0.56), (thickness * 1.45, thickness * 1.45, height * 1.24), bevel=0.025, segments=2, mat_idx=1)
    return finalize_mesh(name, bm, [m_stone, m_cap], collection, uv_scale=1.6, vcol_bottom_dark=0.68)


# ---------------------------------------------------------------------------
# 3. Hero Theme Landmarks (Section 10)
# ---------------------------------------------------------------------------
def build_windmill_landmark(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """Grand Grassland Windmill: battered stone base, gallery balcony, arched door, spinning lattice sails & grain sacks!"""
    m_wall = get_or_create_material("MAT_WM_Wall_wall_cream", PALETTE_HEX["wall_cream"], "plaster", tex_dir, "T_WM_Plaster")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_roof = get_or_create_material("MAT_WM_Roof_roof_terracotta", PALETTE_HEX["roof_terracotta"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_sail = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.60)
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")

    bm = bmesh.new()
    # Battered stone plinth + tapered plaster tower + wooden wrap-around gallery deck & rail posts
    add_cylinder(bm, (0.0, 0.0, 0.24 * scale), 0.82 * scale, 0.70 * scale, 0.56 * scale, segs=14, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 1.00 * scale), 0.68 * scale, 0.46 * scale, 1.12 * scale, segs=14, mat_idx=0)
    # Wrap-around gallery deck + railing posts
    add_cylinder(bm, (0.0, 0.0, 0.58 * scale), 0.88 * scale, 0.88 * scale, 0.07 * scale, segs=14, mat_idx=3)
    for gi in range(10):
        ga = (gi / 10.0) * math.pi * 2.0
        add_beveled_box(bm, (math.cos(ga) * 0.82 * scale, math.sin(ga) * 0.82 * scale, 0.72 * scale), (0.045 * scale, 0.045 * scale, 0.22 * scale), bevel=0.006 * scale, segments=1, mat_idx=3)
    add_cylinder(bm, (0.0, 0.0, 1.56 * scale), 0.58 * scale, 0.58 * scale, 0.08 * scale, segs=14, mat_idx=3)
    # Flared conical terracotta shingle cap + golden finial
    add_cylinder(bm, (0.0, 0.0, 1.88 * scale), 0.64 * scale, 0.05 * scale, 0.66 * scale, segs=14, mat_idx=2)
    add_quad_sphere(bm, (0.0, 0.0, 2.24 * scale), (0.07 * scale, 0.07 * scale, 0.07 * scale), subdiv=1, mat_idx=5)
    # Front doorway + warm glowing upper windows + flour sacks at base!
    add_beveled_box(bm, (0.0, -0.68 * scale, 0.28 * scale), (0.28 * scale, 0.16 * scale, 0.38 * scale), bevel=0.016, segments=1, mat_idx=3)
    for wa in (-math.pi * 0.5, 0.0, math.pi):
        add_beveled_box(bm, (math.cos(wa) * 0.54 * scale, math.sin(wa) * 0.54 * scale, 1.04 * scale), (0.20 * scale, 0.12 * scale, 0.24 * scale), bevel=0.012, segments=1, mat_idx=4, rot_euler=(0.0, 0.0, wa + math.pi * 0.5))
    # Stacked grain sacks beside entrance
    for sx, sy, sz in ((-0.52, -0.58, 0.12), (-0.38, -0.66, 0.10), (0.50, -0.60, 0.12)):
        add_quad_sphere(bm, (sx * scale, sy * scale, sz * scale), (0.12 * scale, 0.10 * scale, 0.13 * scale), subdiv=1, mat_idx=6)
    # Hub housing jutting forward
    add_cylinder(bm, (0.0, -0.54 * scale, 1.44 * scale), 0.11 * scale, 0.09 * scale, 0.28 * scale, segs=12, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))

    tower_obj = finalize_mesh(f"{name}_Tower", bm, [m_wall, m_stone, m_roof, m_wood, m_glass, m_brass, m_sail], collection, loc=loc, rot_z=rot_z, uv_scale=1.2)

    # Separate spinning sails with wooden cross-lattice frames & billowing canvas!
    bm_s = bmesh.new()
    add_cylinder(bm_s, (0.0, 0.0, 0.0), 0.12 * scale, 0.10 * scale, 0.16 * scale, segs=12, mat_idx=0, rot_euler=(math.radians(90.0), 0.0, 0.0))
    for i in range(4):
        ang = i * math.pi * 0.5 + math.pi * 0.25
        sx = math.sin(ang)
        sz = math.cos(ang)
        px = math.cos(ang)
        pz = -math.sin(ang)
        # Main spar
        add_beveled_box(bm_s, (sx * 0.66 * scale, 0.0, sz * 0.66 * scale), (0.058 * scale, 0.048 * scale, 1.32 * scale), bevel=0.008, segments=1, mat_idx=0, rot_euler=(0.0, ang, 0.0))
        # Lattice cross-ribs
        for rdist in (0.38, 0.66, 0.94, 1.20):
            add_beveled_box(bm_s, (sx * rdist * scale + px * 0.15 * scale, 0.0, sz * rdist * scale + pz * 0.15 * scale), (0.30 * scale, 0.032 * scale, 0.030 * scale), bevel=0.004, segments=1, mat_idx=0, rot_euler=(0.0, ang, 0.0))
        # Woven cloth sail panel
        add_beveled_box(bm_s, (sx * 0.78 * scale + px * 0.16 * scale, -0.022 * scale, sz * 0.78 * scale + pz * 0.16 * scale), (0.28 * scale, 0.022 * scale, 0.90 * scale), bevel=0.005, segments=1, mat_idx=1, rot_euler=(0.0, ang, 0.0))

    hub_offset = Euler((0.0, 0.0, rot_z), "XYZ").to_matrix() @ Vector((0.0, -0.68 * scale, 1.44 * scale))
    sail_obj = finalize_mesh(
        f"WM_Anim_WindmillBlades_{name}",
        bm_s,
        [m_wood, m_sail],
        collection,
        loc=Vector(loc) + hub_offset,
        rot_z=rot_z,
        uv_scale=1.5,
    )
    return [tower_obj, sail_obj]


def build_lighthouse_landmark(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Grand Beach Headland Lighthouse: coastal rock plinth, banded masonry tower, iron gallery,
    keeper's cottage tucked beside, and sweeping golden Fresnel beacon!"""
    m_white = get_or_create_material("MAT_WM_LH_White", PALETTE_HEX["beach_lighthouse_white"], "plaster", tex_dir, "T_WM_Plaster")
    m_red = get_or_create_material("MAT_WM_LH_Red", PALETTE_HEX["beach_lighthouse_red"], "plaster", tex_dir, "T_WM_Plaster")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_iron = get_or_create_material("MAT_WM_Iron", PALETTE_HEX["iron_dark"], "chrome")
    m_glow = get_or_create_material("MAT_WM_LH_Glow", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=2.2)

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.16 * scale), 1.15 * scale, 0.88 * scale, 0.48 * scale, segs=14, mat_idx=2)
    z_cur = 0.36 * scale
    r_cur = 0.66 * scale
    for bi in range(5):
        bh = 0.44 * scale
        r_nxt = r_cur - 0.062 * scale
        add_cylinder(bm, (0.0, 0.0, z_cur + bh * 0.5), r_cur, r_nxt, bh + 0.01, segs=16, mat_idx=(bi % 2))
        z_cur += bh
        r_cur = r_nxt
    # Iron gallery deck + railing posts + lantern drum + domed red roof
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.04 * scale), r_cur * 1.44, r_cur * 1.48, 0.10 * scale, segs=16, mat_idx=3)
    for ri in range(8):
        ra = (ri / 8.0) * math.pi * 2.0
        add_cylinder(bm, (math.cos(ra) * r_cur * 1.38, math.sin(ra) * r_cur * 1.38, z_cur + 0.20 * scale), 0.022 * scale, 0.020 * scale, 0.24 * scale, segs=6, mat_idx=3)
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.30 * scale), r_cur * 0.94, r_cur * 0.94, 0.44 * scale, segs=14, mat_idx=4)
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.68 * scale), r_cur * 1.18, 0.06 * scale, 0.40 * scale, segs=14, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.94 * scale), 0.042 * scale, 0.010 * scale, 0.24 * scale, segs=8, mat_idx=3)
    # Attached little keeper's cottage on side!
    add_beveled_box(bm, (0.86 * scale, 0.0, 0.44 * scale), (0.64 * scale, 0.68 * scale, 0.52 * scale), bevel=0.02 * scale, segments=2, mat_idx=0)
    add_curved_gable_roof(bm, (0.86 * scale, 0.0), 0.68 * scale, 0.66 * scale, 0.70 * scale, 0.32 * scale, overhang=0.08 * scale, thickness=0.04 * scale, mat_idx=1, steps=3)
    add_beveled_box(bm, (0.86 * scale, -0.35 * scale, 0.48 * scale), (0.20 * scale, 0.04 * scale, 0.18 * scale), bevel=0.008 * scale, segments=1, mat_idx=4)

    tower = finalize_mesh(f"{name}_Tower", bm, [m_white, m_red, m_stone, m_iron, m_glow], collection, loc=loc, uv_scale=1.1)

    bm_b = bmesh.new()
    add_cylinder(bm_b, (0.0, -0.58 * scale, 0.0), 0.11 * scale, 0.40 * scale, 0.92 * scale, segs=12, mat_idx=0, rot_euler=(math.radians(90.0), 0.0, 0.0))
    beacon = finalize_mesh(
        f"WM_Anim_LighthouseBeacon_{name}",
        bm_b,
        m_glow,
        collection,
        loc=Vector(loc) + Vector((0.0, 0.0, z_cur + 0.30 * scale)),
    )
    return [tower, beacon]


def build_moored_boat(name: str, collection, loc, rot_z=0.0, scale=1.0, hull_key="beach_boat_teal", tex_dir=None):
    """Charming stylized wooden sailboat with curved hull, trim gunwale, rudder & billowing curved sail."""
    m_hull = get_or_create_material(f"MAT_WM_Boat_{hull_key}", PALETTE_HEX[hull_key], "paint")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_sail = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_stripe = get_or_create_material("MAT_WM_Awning_awning_red", PALETTE_HEX["awning_red"], "fabric")

    bm = bmesh.new()
    add_quad_sphere(bm, (0.0, 0.0, 0.09 * scale), (0.36 * scale, 0.78 * scale, 0.20 * scale), subdiv=2, mat_idx=0)
    for v in bm.verts:
        if v.co.z > 0.15 * scale:
            v.co.z = 0.15 * scale
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (0.52 * scale, 0.18 * scale, 0.045 * scale), bevel=0.008, segments=1, mat_idx=1)
    add_cylinder(bm, (0.0, 0.08 * scale, 0.64 * scale), 0.032 * scale, 0.022 * scale, 0.98 * scale, segs=8, mat_idx=1)
    # Curved billowing triangular mainsail (2 angled panels for fullness!)
    add_beveled_box(bm, (0.04 * scale, -0.14 * scale, 0.66 * scale), (0.035 * scale, 0.50 * scale, 0.62 * scale), bevel=0.010, segments=1, mat_idx=2, rot_euler=(0.0, math.radians(10.0), math.radians(14.0)))
    # Top pennant flag
    add_beveled_box(bm, (0.0, -0.06 * scale, 1.12 * scale), (0.02 * scale, 0.18 * scale, 0.08 * scale), bevel=0.004, segments=1, mat_idx=3)
    return finalize_mesh(f"WM_Anim_Boat_{name}", bm, [m_hull, m_wood, m_sail, m_stripe], collection, loc=loc, rot_z=rot_z, uv_scale=1.5)


def build_crystal_cluster(name: str, collection, loc, scale=1.0, seed=1, crystal_key="crystal_cyan"):
    """Glowing faceted hero crystal cluster (5 varied angled hexagonal spires)."""
    rng = random.Random(seed)
    m_crys = get_or_create_material(
        f"MAT_WM_Crystal_{crystal_key}",
        PALETTE_HEX[crystal_key],
        "crystal",
        emission_hex=PALETTE_HEX[crystal_key],
        emission_strength=1.55,
    )
    bm = bmesh.new()
    for i in range(5):
        h = rng.uniform(0.36, 0.78) * scale if i > 0 else 0.92 * scale
        r = rng.uniform(0.09, 0.15) * scale
        ang = i * 1.45 + rng.uniform(-0.25, 0.25)
        tilt = 0.06 if i == 0 else rng.uniform(0.22, 0.48)
        ox = math.cos(ang) * 0.12 * scale if i > 0 else 0.0
        oy = math.sin(ang) * 0.12 * scale if i > 0 else 0.0
        add_cylinder(bm, (ox, oy, h * 0.44), r, r * 0.10, h, segs=6, mat_idx=0, rot_euler=(math.sin(ang) * tilt, -math.cos(ang) * tilt, ang))
    return finalize_mesh(name, bm, m_crys, collection, loc=loc, rot_z=rng.uniform(0, 6.28), smooth=False)


def build_beach_parasol(name: str, collection, loc, scale=1.0, stripe_key="awning_red"):
    """Colorful striped beach parasol + wooden lounge chair + striped towel & standing surfboard!"""
    m_a = get_or_create_material(f"MAT_WM_Awning_{stripe_key}", PALETTE_HEX[stripe_key], "fabric")
    m_b = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_w = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber")
    m_surf = get_or_create_material("MAT_WM_Boat_beach_boat_teal", PALETTE_HEX["beach_boat_teal"], "paint")
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.36 * scale), 0.025 * scale, 0.022 * scale, 0.76 * scale, segs=8, mat_idx=2)
    segs = 10
    top = bm.verts.new((0.0, 0.0, 0.76 * scale))
    ring = [bm.verts.new((math.cos(i * 6.28318 / segs) * 0.46 * scale, math.sin(i * 6.28318 / segs) * 0.46 * scale, 0.58 * scale)) for i in range(segs)]
    under = bm.verts.new((0.0, 0.0, 0.66 * scale))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((ring[i], ring[j], top)).material_index = i % 2
        bm.faces.new((ring[j], ring[i], under)).material_index = i % 2
    # Beach towel + reclined wooden lounge chair beside the umbrella!
    add_beveled_box(bm, (0.32 * scale, 0.05 * scale, 0.03 * scale), (0.34 * scale, 0.54 * scale, 0.04 * scale), bevel=0.008 * scale, segments=1, mat_idx=0)
    add_beveled_box(bm, (0.32 * scale, 0.24 * scale, 0.14 * scale), (0.34 * scale, 0.22 * scale, 0.04 * scale), bevel=0.008 * scale, segments=1, mat_idx=1, rot_euler=(math.radians(42.0), 0.0, 0.0))
    # Colorful surfboard planted upright in the sand!
    add_quad_sphere(bm, (-0.38 * scale, -0.18 * scale, 0.36 * scale), (0.11 * scale, 0.035 * scale, 0.40 * scale), subdiv=2, mat_idx=3)
    return finalize_mesh(name, bm, [m_a, m_b, m_w, m_surf], collection, loc=loc, rot_z=0.35)


# ---------------------------------------------------------------------------
# 4. Bridges, Arches & Biome Storytelling Props v3
# ---------------------------------------------------------------------------
def build_arched_timber_bridge(name: str, collection, start_xyz, end_xyz, width=1.55, arch_h=0.22, style="timber", tex_dir=None):
    """Grand curved 3D bridge with solid planks, stone abutments, curved side rails & glowing bridge lanterns.
    Supports `style`: 'timber' (W3 forest), 'red_drum' (W4 Japanese Taikobashi), 'arcane' (W5 stone+amethyst)."""
    if style == "red_drum":
        m_plank = get_or_create_material("MAT_WM_Bridge_Wood", PALETTE_HEX["road_plank"], "timber", tex_dir, "T_WM_WoodPlank")
        m_post = get_or_create_material("MAT_WM_Torii_Red", PALETTE_HEX["marsh_pagoda_red"], "paint")
        m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
        m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.85)
    elif style == "arcane":
        m_plank = get_or_create_material("MAT_WM_Ramp_Arcane", PALETTE_HEX["arcane_ramp"], "rock", tex_dir, "T_WM_StoneBrick")
        m_post = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
        m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle_shadow"], "rock", tex_dir, "T_WM_StoneBrick")
        m_glow = get_or_create_material("MAT_WM_Crystal_crystal_amethyst", PALETTE_HEX["crystal_amethyst"], "crystal", emission_hex=PALETTE_HEX["crystal_amethyst"], emission_strength=1.8)
    else:
        m_plank = get_or_create_material("MAT_WM_Bridge_Wood", PALETTE_HEX["road_plank"], "timber", tex_dir, "T_WM_WoodPlank")
        m_post = get_or_create_material("MAT_WM_Timber_timber_dark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
        m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
        m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.75)

    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")

    p0 = Vector(start_xyz)
    p1 = Vector(end_xyz)
    diff = p1 - p0
    length = math.hypot(diff.x, diff.y)
    rot_z = math.atan2(diff.y, diff.x) - math.pi * 0.5
    dz = p1.z - p0.z

    bm = bmesh.new()
    n_planks = max(8, int(length / 0.22))
    for i in range(n_planks):
        u = (i + 0.5) / n_planks
        py = u * length
        pz = dz * u + math.sin(u * math.pi) * arch_h
        slope_x = math.atan2(dz + math.cos(u * math.pi) * math.pi * arch_h, max(length, 0.1))
        add_beveled_box(bm, (0.0, py, pz), (width, (length / n_planks) * 0.94, 0.10), bevel=0.012, segments=1, mat_idx=0, rot_euler=(slope_x, 0.0, 0.0))

    n_posts = max(4, int(length / 0.72) + 1)
    for sx in (-width * 0.47, width * 0.47):
        prev_top = None
        for pi in range(n_posts):
            u = pi / (n_posts - 1)
            py = u * length
            pz = dz * u + math.sin(u * math.pi) * arch_h
            is_end = (pi == 0 or pi == n_posts - 1)
            ph = 0.60 if is_end else 0.44
            add_beveled_box(bm, (sx, py, pz + ph * 0.44), (0.095, 0.095, ph), bevel=0.012, segments=1, mat_idx=1)
            if is_end:
                add_beveled_box(bm, (sx, py, pz - 0.22), (0.26, 0.28, 0.56), bevel=0.025, segments=1, mat_idx=2)
                add_quad_sphere(bm, (sx, py, pz + ph * 0.94 + 0.06), (0.080, 0.080, 0.095), subdiv=1, mat_idx=3)
                add_cylinder(bm, (sx, py, pz + ph * 0.94 + 0.16), 0.10, 0.018, 0.075, segs=8, mat_idx=4)
            cur_top = Vector((sx, py, pz + 0.38))
            if prev_top is not None:
                mid = (prev_top + cur_top) * 0.5
                seg = cur_top - prev_top
                seg_ang = math.atan2(seg.z, max(seg.y, 1e-4))
                add_beveled_box(bm, mid, (0.068, seg.length + 0.04, 0.068), bevel=0.008, segments=1, mat_idx=1, rot_euler=(seg_ang, 0.0, 0.0))
                add_beveled_box(bm, mid - Vector((0.0, 0.0, 0.16)), (0.052, seg.length + 0.04, 0.052), bevel=0.006, segments=1, mat_idx=1, rot_euler=(seg_ang, 0.0, 0.0))
            prev_top = cur_top

    return finalize_mesh(name, bm, [m_plank, m_post, m_stone, m_glow, m_brass], collection, loc=p0, rot_z=rot_z, uv_scale=1.4)


def build_market_stall(name: str, collection, loc, rot_z=0.0, scale=1.0, stripe_key="awning_red", tex_dir=None):
    """Charming Overcooked culinary market stall with striped fabric canopy & fruit/veggie crates."""
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dark = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_a = get_or_create_material(f"MAT_WM_Awning_{stripe_key}", PALETTE_HEX[stripe_key], "fabric")
    m_b = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_fr1 = get_or_create_material("MAT_WM_Produce_Tomato", "#EB4638", "paint")
    m_fr2 = get_or_create_material("MAT_WM_Produce_Citrus", "#FCC038", "paint")
    m_fr3 = get_or_create_material("MAT_WM_Produce_Lettuce", "#6BC84C", "foliage")

    bm = bmesh.new()
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (0.94 * scale, 0.48 * scale, 0.34 * scale), bevel=0.02 * scale, segments=2, mat_idx=0)
    add_beveled_box(bm, (0.0, 0.0, 0.35 * scale), (1.02 * scale, 0.56 * scale, 0.055 * scale), bevel=0.01 * scale, segments=1, mat_idx=1)
    for sx in (-0.44, 0.44):
        for sy in (-0.21, 0.21):
            add_beveled_box(bm, (sx * scale, sy * scale, 0.52 * scale), (0.058 * scale, 0.058 * scale, 0.72 * scale), bevel=0.008 * scale, segments=1, mat_idx=1)
    for si in range(5):
        px = (-0.42 + si * 0.21) * scale
        add_beveled_box(bm, (px, -0.02 * scale, 0.88 * scale), (0.20 * scale, 0.72 * scale, 0.048 * scale), bevel=0.009 * scale, segments=1, mat_idx=(2 if si % 2 == 0 else 3), rot_euler=(math.radians(17.0), 0.0, 0.0))
    for cx, mi in ((-0.28, 4), (0.0, 5), (0.28, 6)):
        add_beveled_box(bm, (cx * scale, 0.0, 0.41 * scale), (0.23 * scale, 0.30 * scale, 0.08 * scale), bevel=0.01 * scale, segments=1, mat_idx=0)
        for ox, oy in ((-0.05, -0.05), (0.05, -0.04), (0.0, 0.05)):
            add_quad_sphere(bm, ((cx + ox) * scale, oy * scale, 0.47 * scale), (0.056 * scale, 0.056 * scale, 0.050 * scale), subdiv=1, mat_idx=mi)
    return finalize_mesh(name, bm, [m_wood, m_dark, m_a, m_b, m_fr1, m_fr2, m_fr3], collection, loc=loc, rot_z=rot_z, uv_scale=1.8)


def build_village_well(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Storybook stone wishing well with curved terracotta roof, wooden crank & turquoise water basin."""
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_roof = get_or_create_material("MAT_WM_Roof_roof_terracotta", PALETTE_HEX["roof_terracotta"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_water = get_or_create_material("MAT_WM_Water_Pond", PALETTE_HEX["water_shallow"], "water")

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.17 * scale), 0.36 * scale, 0.34 * scale, 0.36 * scale, segs=14, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.36 * scale), 0.40 * scale, 0.40 * scale, 0.065 * scale, segs=14, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.35 * scale), 0.27 * scale, 0.27 * scale, 0.04 * scale, segs=14, mat_idx=3)
    for sx in (-0.30, 0.30):
        add_beveled_box(bm, (sx * scale, 0.0, 0.58 * scale), (0.065 * scale, 0.065 * scale, 0.48 * scale), bevel=0.008 * scale, segments=1, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.58 * scale), 0.03 * scale, 0.03 * scale, 0.62 * scale, segs=8, mat_idx=1, rot_euler=(0.0, math.radians(90.0), 0.0))
    add_curved_gable_roof(bm, (0.0, 0.0), 0.78 * scale, 0.72 * scale, 0.60 * scale, 0.28 * scale, overhang=0.07 * scale, thickness=0.042 * scale, mat_idx=2, steps=3)
    return finalize_mesh(name, bm, [m_stone, m_wood, m_roof, m_water], collection, loc=loc, uv_scale=1.8)


def build_stone_toro_lantern(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Traditional Japanese stone garden lantern (tōrō) with warm glowing paper hearth (World 4)."""
    m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.9)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.07 * scale), 0.22 * scale, 0.18 * scale, 0.14 * scale, segs=6, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.30 * scale), 0.10 * scale, 0.088 * scale, 0.38 * scale, segs=6, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.50 * scale), 0.20 * scale, 0.18 * scale, 0.08 * scale, segs=6, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.62 * scale), 0.12 * scale, 0.12 * scale, 0.18 * scale, segs=6, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.76 * scale), 0.27 * scale, 0.06 * scale, 0.16 * scale, segs=6, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, 0.86 * scale), (0.052 * scale, 0.052 * scale, 0.062 * scale), subdiv=1, mat_idx=0)
    return finalize_mesh(name, bm, [m_stone, m_glow], collection, loc=loc, uv_scale=2.0)


def build_astrolabe_arch(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 6 Cosmic Starlight Brass Astrolabe Pillar & Glowing Star Orb."""
    m_stone = get_or_create_material("MAT_WM_Cosmos_Stone", PALETTE_HEX["cosmos_ground"], "rock", tex_dir, "T_WM_StarStone")
    m_gold = get_or_create_material("MAT_WM_Cosmos_Gold", PALETTE_HEX["cosmos_gold"], "brass")
    m_glow = get_or_create_material("MAT_WM_Cosmos_Glow", PALETTE_HEX["cosmos_glow"], "glass", emission_hex=PALETTE_HEX["cosmos_glow"], emission_strength=2.0)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.12 * scale), 0.32 * scale, 0.26 * scale, 0.24 * scale, segs=8, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.60 * scale), 0.14 * scale, 0.12 * scale, 0.78 * scale, segs=8, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 1.02 * scale), 0.22 * scale, 0.20 * scale, 0.09 * scale, segs=8, mat_idx=1)
    for ri in range(10):
        a = (ri / 10.0) * math.pi * 2.0
        add_beveled_box(bm, (math.cos(a) * 0.28 * scale, 0.0, (1.36 + math.sin(a) * 0.28) * scale), (0.19 * scale, 0.032 * scale, 0.032 * scale), bevel=0.005 * scale, segments=1, mat_idx=1, rot_euler=(0.0, -a + 1.57, 0.0))
    add_quad_sphere(bm, (0.0, 0.0, 1.36 * scale), (0.13 * scale, 0.13 * scale, 0.13 * scale), subdiv=2, mat_idx=2)
    return finalize_mesh(name, bm, [m_stone, m_gold, m_glow], collection, loc=loc, rot_z=rot_z, uv_scale=1.6)


def build_ringed_mini_planet(name: str, collection, loc, scale=1.0, planet_hex="#5A78C8"):
    """Charming sculpted miniature ringed planet hovering above World 6 Cosmos with sleek celestial Saturn ring."""
    m_body = get_or_create_material(f"MAT_WM_Planet_{planet_hex.lstrip('#')}", planet_hex, "paint")
    m_ring = get_or_create_material("MAT_WM_Cosmos_Gold", PALETTE_HEX["cosmos_gold"], "brass")
    m_glow = get_or_create_material("MAT_WM_Cosmos_Glow", PALETTE_HEX["cosmos_glow"], "glass", emission_hex=PALETTE_HEX["cosmos_glow"], emission_strength=1.5)
    bm = bmesh.new()
    add_quad_sphere(bm, (0.0, 0.0, 0.0), (0.44 * scale, 0.44 * scale, 0.42 * scale), subdiv=2, mat_idx=0)
    # Sleek delicate tilted Saturn ring (graceful thin celestial ribbon, not chunky donut!)
    segs = 24
    tilt = Euler((0.40, -0.26, 0.0), "XYZ").to_matrix()
    r_in, r_out = 0.60 * scale, 0.78 * scale
    ring_in = [bm.verts.new(tilt @ Vector((math.cos(i * 6.28318 / segs) * r_in, math.sin(i * 6.28318 / segs) * r_in, 0.0))) for i in range(segs)]
    ring_out = [bm.verts.new(tilt @ Vector((math.cos(i * 6.28318 / segs) * r_out, math.sin(i * 6.28318 / segs) * r_out, 0.0))) for i in range(segs)]
    ring_in_b = [bm.verts.new(v.co + tilt @ Vector((0, 0, -0.022 * scale))) for v in ring_in]
    ring_out_b = [bm.verts.new(v.co + tilt @ Vector((0, 0, -0.022 * scale))) for v in ring_out]
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((ring_in[i], ring_out[i], ring_out[j], ring_in[j])).material_index = 1
        bm.faces.new((ring_out_b[i], ring_in_b[i], ring_in_b[j], ring_out_b[j])).material_index = 1
        bm.faces.new((ring_out[i], ring_out_b[i], ring_out_b[j], ring_out[j])).material_index = 1
        bm.faces.new((ring_in_b[i], ring_in[i], ring_in[j], ring_in_b[j])).material_index = 1
    # Tiny glowing orbiting moonlet
    add_quad_sphere(bm, tuple(tilt @ Vector((0.88 * scale, 0.0, 0.16 * scale))), (0.095 * scale, 0.095 * scale, 0.095 * scale), subdiv=1, mat_idx=2)
    return finalize_mesh(f"WM_Anim_Balloon_{name}", bm, [m_body, m_ring, m_glow], collection, loc=loc, sharp_angle_deg=None)


def build_desert_cactus(name: str, collection, loc, scale=1.0, seed=1):
    """Playful sculpted saguaro cactus with tiny coral blossom for World 2 Canyon Mines."""
    rng = random.Random(seed)
    m_cac = get_or_create_material("MAT_WM_Cactus", PALETTE_HEX["cactus_green"], "foliage")
    m_fl = get_or_create_material("MAT_WM_Flower_Pink", "#FF7AA2", "foliage")
    bm = bmesh.new()
    h = rng.uniform(0.68, 0.95) * scale
    r = 0.11 * scale
    add_cylinder(bm, (0.0, 0.0, h * 0.48), r * 1.05, r * 0.95, h, segs=10, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, h * 0.96), (r * 0.96, r * 0.96, r * 0.96), subdiv=2, mat_idx=0)
    # 2 side arms
    for side, az in ((-1.0, 0.42), (1.0, 0.56)):
        add_cylinder(bm, (side * 0.16 * scale, 0.0, h * az), r * 0.72, r * 0.72, 0.24 * scale, segs=8, mat_idx=0, rot_euler=(0.0, math.radians(90.0), 0.0))
        add_cylinder(bm, (side * 0.26 * scale, 0.0, h * az + 0.14 * scale), r * 0.74, r * 0.68, 0.28 * scale, segs=8, mat_idx=0)
        add_quad_sphere(bm, (side * 0.26 * scale, 0.0, h * az + 0.28 * scale), (r * 0.70, r * 0.70, r * 0.70), subdiv=1, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, h * 0.96 + r), (0.055 * scale, 0.055 * scale, 0.042 * scale), subdiv=1, mat_idx=1)
    return finalize_mesh(name, bm, [m_cac, m_fl], collection, loc=loc, rot_z=rng.uniform(0, 6.28), vcol_bottom_dark=0.72)


def build_tiki_torch(name: str, collection, loc, scale=1.0):
    """Tropical bamboo tiki torch with warm glowing flame crown (Beach Archipelago)."""
    m_bamb = get_or_create_material("MAT_WM_Palm_Trunk", PALETTE_HEX["beach_palm_trunk"], "timber")
    m_fire = get_or_create_material("MAT_WM_Lantern_Glow", "#FFB84D", "glass", emission_hex="#FFA834", emission_strength=2.2)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.38 * scale), 0.040 * scale, 0.032 * scale, 0.80 * scale, segs=8, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.80 * scale), 0.044 * scale, 0.082 * scale, 0.16 * scale, segs=8, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, 0.94 * scale), (0.075 * scale, 0.075 * scale, 0.125 * scale), subdiv=2, mat_idx=1)
    return finalize_mesh(name, bm, [m_bamb, m_fire], collection, loc=loc)


def build_pond_lilies(name: str, collection, loc, seed=1, scale=1.0):
    """Floating emerald lily pads & pink lotus blossoms for ponds & marshes."""
    rng = random.Random(seed)
    m_pad = get_or_create_material("MAT_WM_Leaf_foliage_mid", PALETTE_HEX["foliage_mid"], "foliage")
    m_lotus = get_or_create_material("MAT_WM_Flower_Lotus", "#F8A6C8", "foliage")
    bm = bmesh.new()
    for i in range(5):
        ox = rng.uniform(-0.50, 0.50) * scale
        oy = rng.uniform(-0.50, 0.50) * scale
        r = rng.uniform(0.14, 0.24) * scale
        add_cylinder(bm, (ox, oy, 0.015), r, r, 0.025, segs=12, mat_idx=0)
        if i < 2:
            add_quad_sphere(bm, (ox, oy, 0.060), (0.072 * scale, 0.072 * scale, 0.055 * scale), subdiv=1, mat_idx=1)
    return finalize_mesh(name, bm, [m_pad, m_lotus], collection, loc=loc)
