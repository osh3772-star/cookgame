"""Parameterized Stylized Miniature Diorama 3D Asset Library (Blender 5.3 bmesh).

Generates clean, manifold, UV-mapped, vertex-colored, beveled, custom-normal modular architecture,
organic multi-tier vegetation, landmarks, rocks, clouds, and story props for the Overcooked 2
World Map Remaster. All geometry is deterministic for a given seed and follows 1 unit = 1 meter.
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

    # Optional image texture hookup for Blender preview & manifest traceability
    if tex_dir and tex_prefix:
        bc_path = os.path.join(tex_dir, f"{tex_prefix}_BaseColor.png")
        n_path = os.path.join(tex_dir, f"{tex_prefix}_Normal.png")
        if os.path.exists(bc_path):
            img_bc = bpy.data.images.get(os.path.basename(bc_path)) or bpy.data.images.load(bc_path)
            img_bc.colorspace_settings.name = "sRGB"
            tex_bc = nt.nodes.new("ShaderNodeTexImage")
            tex_bc.image = img_bc
            # Multiply texture by palette tint so Blender preview matches Unity tint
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
# Low-level BMesh Geometry Helpers (Bevels, UVs, Vertex Colors, Bent Normals)
# ---------------------------------------------------------------------------
def assign_box_uvs(bm, scale=0.65):
    """World/local-space box projection UVs (consistent texel density, zero stretched faces)."""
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


def assign_ao_vertex_colors(bm, z_min=0.0, z_max=1.0, bottom_dark=0.72, top_bright=1.06, base_rgb=(1.0, 1.0, 1.0)):
    """Bake subtle miniature contact-occlusion gradient into vertex color attribute 'Color'."""
    col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
    span = max(z_max - z_min, 1e-4)
    for f in bm.faces:
        # Slightly brighten upward-facing surfaces for diorama sunlight warmth
        up_lift = 0.94 + 0.09 * max(0.0, f.normal.z)
        for loop in f.loops:
            t = max(0.0, min(1.0, (loop.vert.co.z - z_min) / span))
            g = bottom_dark + (top_bright - bottom_dark) * (t ** 0.7)
            r = min(1.0, base_rgb[0] * g * up_lift)
            gr = min(1.0, base_rgb[1] * g * up_lift)
            b = min(1.0, base_rgb[2] * g * up_lift)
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
    vcol_bottom_dark=0.74,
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
        assign_ao_vertex_colors(bm, zmin, zmax, bottom_dark=vcol_bottom_dark, base_rgb=vcol_tint)

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()

    if isinstance(mat, (list, tuple)):
        # Strip unused material slots and compact polygon material_index so QA sees zero unused slots!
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
        # Custom spherical outward normals for soft painted foliage / clouds!
        center = Vector(bent_normal_center)
        loop_normals = []
        for poly in me.polygons:
            for li in poly.loop_indices:
                vi = me.loops[li].vertex_index
                vco = me.vertices[vi].co
                d = vco - center
                d.z += 0.22 * max(0.2, d.length)  # gentle upward sky bias
                if d.length < 1e-5:
                    d = Vector((0.0, 0.0, 1.0))
                else:
                    d.normalize()
                loop_normals.append(d)
        me.normals_split_custom_set(loop_normals)
    elif smooth and sharp_angle_deg is not None:
        # Mark sharp edges cleanly for crisp stylized architectural bevels
        rad = math.radians(sharp_angle_deg)
        # Compute sharp edges using bmesh temporarily or angle check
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
    """Add a clean chamfered/beveled box with zero overlapping faces."""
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
    for f in tmp.faces:
        f.material_index = mat_idx

    # Copy into target bmesh
    vert_map = [bm.verts.new(v.co) for v in tmp.verts]
    for f in tmp.faces:
        nf = bm.faces.new([vert_map[v.index] for v in f.verts])
        nf.material_index = mat_idx
    tmp.free()


def add_cylinder(bm, center, radius_bottom, radius_top, height, segs=12, mat_idx=0, rot_euler=(0.0, 0.0, 0.0)):
    """Add a clean capped tapered cylinder centered vertically at `center`."""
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


def add_pitched_gable_roof(bm, center_xy, z_eave, width, depth, ridge_h, overhang=0.09, thickness=0.055, mat_idx=0):
    """Build a thick sculpted gabled roof (two pitched slabs + solid gable end triangles + ridge cap)."""
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    cx, cy = center_xy

    # Two pitched roof slopes (extruded slightly upward by thickness so underside is solid!)
    def add_slope(side):
        # side = -1 (front/-Y) or +1 (back/+Y)
        y_eave = cy + side * hd
        y_ridge = cy
        z0 = z_eave
        z1 = z_eave + ridge_h
        # Outward normal for thickness
        dy = side * hd
        dz = -ridge_h
        # Normal perpendicular to slope pointing UP-OUT
        n = Vector((0.0, side * ridge_h, hd)).normalized()
        off = n * thickness

        p0 = Vector((cx - hw, y_eave, z0))
        p1 = Vector((cx + hw, y_eave, z0))
        p2 = Vector((cx + hw, y_ridge, z1))
        p3 = Vector((cx - hw, y_ridge, z1))
        q0, q1, q2, q3 = p0 + off, p1 + off, p2 + off, p3 + off

        vs = [bm.verts.new(p) for p in (p0, p1, p2, p3, q0, q1, q2, q3)]
        quads = [
            (0, 3, 2, 1),  # bottom
            (4, 5, 6, 7),  # top
            (0, 1, 5, 4),  # eave front
            (2, 3, 7, 6),  # ridge edge
            (0, 4, 7, 3),  # left gable overhang
            (1, 2, 6, 5),  # right gable overhang
        ]
        for q in quads:
            f = bm.faces.new([vs[i] for i in q])
            f.material_index = mat_idx

    add_slope(-1.0)
    add_slope(1.0)


def add_gable_wall_triangles(bm, center_xy, z_eave, width, depth, ridge_h, mat_idx=0):
    """Solid triangular gable wall infill on -X and +X ends under the pitched roof."""
    cx, cy = center_xy
    hw = width * 0.5
    hd = depth * 0.5
    # Extrude inward slightly from each end so it's a clean closed prism
    for sx in (-1.0, 1.0):
        x_out = cx + sx * hw
        x_in = cx + sx * (hw - 0.06)
        p0 = Vector((x_out, cy - hd, z_eave))
        p1 = Vector((x_out, cy + hd, z_eave))
        p2 = Vector((x_out, cy, z_eave + ridge_h - 0.01))
        q0 = Vector((x_in, cy - hd, z_eave))
        q1 = Vector((x_in, cy + hd, z_eave))
        q2 = Vector((x_in, cy, z_eave + ridge_h - 0.01))
        vs = [bm.verts.new(p) for p in (p0, p1, p2, q0, q1, q2)]
        for tri in ((0, 1, 2), (3, 5, 4)):
            f = bm.faces.new([vs[i] for i in tri])
            f.material_index = mat_idx
        for quad in ((0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)):
            f = bm.faces.new([vs[i] for i in quad])
            f.material_index = mat_idx


def add_hip_roof(bm, center_xy, z_eave, width, depth, ridge_h, overhang=0.09, ridge_ratio=0.52, mat_idx=0):
    """Build a sculpted hipped roof (pyramid/frustum with cozy toy-diorama ridge beam)."""
    cx, cy = center_xy
    hw = width * 0.5 + overhang
    hd = depth * 0.5 + overhang
    rw = hw * ridge_ratio
    rd = hd * 0.14
    z0 = z_eave - 0.02
    z1 = z_eave + ridge_h
    pts = [
        (cx - hw, cy - hd, z0),
        (cx + hw, cy - hd, z0),
        (cx + hw, cy + hd, z0),
        (cx - hw, cy + hd, z0),
        (cx - rw, cy - rd, z1),
        (cx + rw, cy - rd, z1),
        (cx + rw, cy + rd, z1),
        (cx - rw, cy + rd, z1),
    ]
    vs = [bm.verts.new(Vector(p)) for p in pts]
    for q in ((0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
        f = bm.faces.new([vs[i] for i in q])
        f.material_index = mat_idx


def add_quad_sphere(bm, center, radii, subdiv=2, mat_idx=0, noise_amp=0.0, seed=1):
    """Add an all-quad subdivided cube-sphere (no pinched poles!) with optional organic sculpting."""
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.subdivide_edges(tmp, edges=tmp.edges[:], cuts=subdiv, use_grid_fill=True)
    rng = random.Random(seed)
    rx, ry, rz = radii
    cx, cy, cz = center
    # Deterministic harmonic bumps so silhouette is organic and chunky, never blobby uniform sphere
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


# ---------------------------------------------------------------------------
# 1. Modular Parameterized Architecture Kit (Section 8)
# ---------------------------------------------------------------------------
def build_stylized_building(
    name_prefix: str,
    collection,
    loc,
    rot_z: float,
    width: float = 1.05,
    depth: float = 0.90,
    wall_h: float = 0.56,
    roof_h: float = 0.34,
    wall_key: str = "wall_cream",
    roof_key: str = "roof_terracotta",
    trim_key: str = "timber_oak",
    awning_key: str = "awning_red",
    roof_style: str = "gable",  # gable | hip | pagoda | flat_cafe | dome
    has_awning: bool = True,
    has_chimney: bool = True,
    has_shutters: bool = True,
    has_flowers: bool = True,
    has_timber_frame: bool = True,
    base_embed: float = 0.0,
    tex_dir: str = None,
):
    """Build a rich multi-part miniature storybook building.

    All created objects start with `name_prefix` (preserving Section 3.1 prefix contracts!).
    Pivot is at bottom-center `(0, 0, 0)` in local space (foundation rests at `z = -base_embed`).
    """
    m_wall = get_or_create_material(f"MAT_WM_Wall_{wall_key}", PALETTE_HEX[wall_key], "plaster", tex_dir, "T_WM_Plaster")
    m_roof = get_or_create_material(f"MAT_WM_Roof_{roof_key}", PALETTE_HEX[roof_key], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_trim = get_or_create_material(f"MAT_WM_Timber_{trim_key}", PALETTE_HEX[trim_key], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_frame = get_or_create_material("MAT_WM_Window_Frame", PALETTE_HEX["window_frame"], "plaster", tex_dir, "T_WM_Plaster")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.45)
    m_awning_a = get_or_create_material(f"MAT_WM_Awning_{awning_key}", PALETTE_HEX[awning_key], "fabric")
    m_awning_b = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_shutter = get_or_create_material(f"MAT_WM_Shutter_{roof_key}", PALETTE_HEX[roof_key], "timber", tex_dir, "T_WM_WoodPlank")
    m_leaf = get_or_create_material("MAT_WM_FlowerBox_Leaf", PALETTE_HEX["foliage_mid"], "foliage", tex_dir, "T_WM_Foliage")
    m_flower = get_or_create_material("MAT_WM_FlowerBox_Bloom", PALETTE_HEX["blossom_pink"], "foliage")
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")

    objs = []
    plinth_h = 0.08 + base_embed

    # --- Part 1: Stone Foundation + Main Wall + Timber Framing ---
    bm_body = bmesh.new()
    # Multi-material indices: 0=wall, 1=stone, 2=trim
    # Stone plinth slightly wider than wall for miniature diorama seating
    add_beveled_box(bm_body, (0.0, 0.0, -base_embed + plinth_h * 0.5), (width + 0.08, depth + 0.08, plinth_h), bevel=0.018, segments=2, mat_idx=1)
    # Main stucco wall body (inset 12mm into plinth bottom so zero coplanar faces!)
    body_z0 = 0.068
    add_beveled_box(bm_body, (0.0, 0.0, body_z0 + wall_h * 0.5), (width, depth, wall_h), bevel=0.022, segments=2, mat_idx=0)
    # Gable triangle infill if gabled (cleanly nested inside wall sides & below roof slope)
    if roof_style == "gable":
        add_gable_wall_triangles(bm_body, (0.0, 0.0), body_z0 + wall_h - 0.025, width - 0.04, depth - 0.04, roof_h - 0.02, mat_idx=0)
    # Half-timber corner posts + cornice fascia band (cleanly proud by 14mm)
    if has_timber_frame:
        post_w = 0.056
        for sx in (-1.0, 1.0):
            for sy in (-1.0, 1.0):
                add_beveled_box(
                    bm_body,
                    (sx * (width * 0.5 + 0.008), sy * (depth * 0.5 + 0.008), body_z0 + wall_h * 0.5),
                    (post_w, post_w, wall_h - 0.04),
                    bevel=0.01,
                    segments=1,
                    mat_idx=2,
                )
        # Horizontal eave timber beam (strictly proud of wall & below roof)
        add_beveled_box(bm_body, (0.0, 0.0, body_z0 + wall_h - 0.012), (width + 0.065, depth + 0.065, 0.052), bevel=0.012, segments=1, mat_idx=2)
    # Stone doorstep in front (-Y face, cleanly separated from plinth face)
    add_beveled_box(bm_body, (0.0, -depth * 0.5 - 0.085, 0.034), (0.28, 0.14, 0.056), bevel=0.012, segments=1, mat_idx=1)

    objs.append(
        finalize_mesh(
            f"{name_prefix}house",
            bm_body,
            [m_wall, m_stone, m_trim],
            collection,
            loc=loc,
            rot_z=rot_z,
            uv_scale=1.2,
            vcol_bottom_dark=0.72,
        )
    )

    # --- Part 2: Sculpted Roof + Ridge Cap + Chimney ---
    bm_roof = bmesh.new()
    # mat_idx: 0=roof, 1=trim, 2=stone, 3=brass
    z_eave = body_z0 + wall_h - 0.02
    if roof_style == "gable":
        add_pitched_gable_roof(bm_roof, (0.0, 0.0), z_eave, width, depth, roof_h, overhang=0.10, thickness=0.055, mat_idx=0)
        # Sculpted wooden ridge cap beam
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h + 0.05), (width + 0.24, 0.08, 0.065), bevel=0.018, segments=2, mat_idx=1)
        # Eave rafter tails sticking out along front & back
        n_rafters = max(3, int(width / 0.24))
        for ri in range(n_rafters):
            rx = -width * 0.44 + (width * 0.88) * (ri / max(1, n_rafters - 1))
            for sy in (-1.0, 1.0):
                add_beveled_box(bm_roof, (rx, sy * (depth * 0.5 + 0.05), z_eave - 0.01), (0.036, 0.12, 0.038), bevel=0.006, segments=1, mat_idx=1)
    elif roof_style == "hip":
        add_hip_roof(bm_roof, (0.0, 0.0), z_eave, width, depth, roof_h, overhang=0.10, ridge_ratio=0.50, mat_idx=0)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h + 0.025), (width * 0.54, 0.075, 0.055), bevel=0.016, segments=2, mat_idx=1)
    elif roof_style == "pagoda":
        # Two-tier flared Asian pavilion roof (World 4 sushi town!)
        add_hip_roof(bm_roof, (0.0, 0.0), z_eave, width, depth, roof_h * 0.65, overhang=0.14, ridge_ratio=0.65, mat_idx=0)
        add_hip_roof(bm_roof, (0.0, 0.0), z_eave + roof_h * 0.52, width * 0.72, depth * 0.72, roof_h * 0.65, overhang=0.10, ridge_ratio=0.45, mat_idx=0)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + roof_h * 1.18), (width * 0.44, 0.06, 0.055), bevel=0.012, segments=1, mat_idx=3)
    elif roof_style == "flat_cafe":
        # Cozy Parisian/seaside kiosk parapet roof with decorative cornice & skylight cap
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.045), (width + 0.14, depth + 0.14, 0.09), bevel=0.02, segments=2, mat_idx=1)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.10), (width + 0.02, depth + 0.02, 0.055), bevel=0.015, segments=2, mat_idx=0)
        # Raised lantern skylight dome on kiosk roof
        add_hip_roof(bm_roof, (0.0, 0.0), z_eave + 0.12, width * 0.56, depth * 0.54, roof_h * 0.55, overhang=0.04, ridge_ratio=0.45, mat_idx=0)
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.12 + roof_h * 0.55), (width * 0.30, 0.06, 0.045), bevel=0.012, segments=1, mat_idx=3)
    elif roof_style == "dome":
        # Onion/observatory dome cap
        add_beveled_box(bm_roof, (0.0, 0.0, z_eave + 0.03), (width + 0.08, depth + 0.08, 0.06), bevel=0.015, segments=2, mat_idx=2)
        add_quad_sphere(bm_roof, (0.0, 0.0, z_eave + 0.06), (width * 0.46, depth * 0.46, roof_h * 1.05), subdiv=2, mat_idx=0)
        add_cylinder(bm_roof, (0.0, 0.0, z_eave + roof_h * 1.18), 0.035, 0.008, 0.16, segs=8, mat_idx=3)

    if has_chimney and roof_style in ("gable", "hip"):
        ch_x = width * 0.28
        ch_y = depth * 0.14
        ch_z0 = z_eave + roof_h * 0.35
        ch_h = roof_h * 0.92 + 0.12
        add_beveled_box(bm_roof, (ch_x, ch_y, ch_z0 + ch_h * 0.5), (0.14, 0.14, ch_h), bevel=0.015, segments=1, mat_idx=2)
        add_beveled_box(bm_roof, (ch_x, ch_y, ch_z0 + ch_h + 0.02), (0.18, 0.18, 0.04), bevel=0.01, segments=1, mat_idx=2)
        add_cylinder(bm_roof, (ch_x, ch_y, ch_z0 + ch_h + 0.075), 0.045, 0.036, 0.08, segs=10, mat_idx=0)

    objs.append(
        finalize_mesh(
            f"{name_prefix}roof",
            bm_roof,
            [m_roof, m_trim, m_stone, m_brass],
            collection,
            loc=loc,
            rot_z=rot_z,
            uv_scale=1.6,
            vcol_bottom_dark=0.80,
        )
    )

    # --- Part 3: Doors, Windows, Shutters, Striped Awning & Flower Boxes ---
    bm_det = bmesh.new()
    # mat_idx: 0=frame, 1=glass, 2=trim, 3=shutter, 4=awning_a, 5=awning_b, 6=leaf, 7=flower, 8=brass
    front_y = -depth * 0.5
    # Wooden arched/framed front door (back faces penetrate 10mm into wall, front faces step cleanly proud!)
    door_w, door_h = min(0.22, width * 0.24), min(0.32, wall_h * 0.58)
    add_beveled_box(bm_det, (0.0, front_y - 0.010, body_z0 + door_h * 0.5 + 0.01), (door_w + 0.055, 0.048, door_h + 0.035), bevel=0.008, segments=1, mat_idx=0)
    add_beveled_box(bm_det, (0.0, front_y - 0.028, body_z0 + door_h * 0.5 + 0.01), (door_w, 0.032, door_h), bevel=0.005, segments=1, mat_idx=2)
    # Brass doorknob (embedded into door)
    add_quad_sphere(bm_det, (door_w * 0.30, front_y - 0.046, body_z0 + door_h * 0.48 + 0.01), (0.018, 0.018, 0.018), subdiv=1, mat_idx=8)

    # Front windows flanking door
    win_w = min(0.18, width * 0.18)
    win_h = min(0.18, wall_h * 0.34)
    win_z = body_z0 + wall_h * 0.54
    for sx in (-1.0, 1.0):
        wx = sx * (width * 0.30)
        add_beveled_box(bm_det, (wx, front_y - 0.008, win_z), (win_w + 0.048, 0.046, win_h + 0.048), bevel=0.007, segments=1, mat_idx=0)
        add_beveled_box(bm_det, (wx, front_y - 0.026, win_z), (win_w, 0.028, win_h), bevel=0.004, segments=1, mat_idx=1)
        # Window cross muntins (embedded into glass, staggered in Y)
        add_beveled_box(bm_det, (wx, front_y - 0.038, win_z), (win_w + 0.01, 0.022, 0.016), bevel=0.002, segments=1, mat_idx=0)
        add_beveled_box(bm_det, (wx, front_y - 0.046, win_z), (0.016, 0.022, win_h + 0.01), bevel=0.002, segments=1, mat_idx=0)
        if has_shutters:
            for side in (-1.0, 1.0):
                add_beveled_box(
                    bm_det,
                    (wx + side * (win_w * 0.5 + 0.056), front_y - 0.014, win_z),
                    (0.046, 0.044, win_h + 0.02),
                    bevel=0.005,
                    segments=1,
                    mat_idx=3,
                )
        if has_flowers:
            # Tiny window sill box + lush leaf mounds + pink blooms (embedded into wall)
            fb_z = win_z - win_h * 0.5 - 0.045
            add_beveled_box(bm_det, (wx, front_y - 0.042, fb_z), (win_w + 0.05, 0.105, 0.048), bevel=0.008, segments=1, mat_idx=2)
            for fx in (-0.055, 0.0, 0.055):
                add_quad_sphere(bm_det, (wx + fx, front_y - 0.056, fb_z + 0.036), (0.040, 0.036, 0.032), subdiv=1, mat_idx=6)
                add_quad_sphere(bm_det, (wx + fx * 0.9, front_y - 0.068, fb_z + 0.050), (0.022, 0.022, 0.020), subdiv=1, mat_idx=7)

    # Side windows on +X / -X faces (embedded into side walls)
    for sx in (-1.0, 1.0):
        add_beveled_box(bm_det, (sx * (width * 0.5 + 0.008), 0.0, win_z), (0.046, win_w + 0.048, win_h + 0.048), bevel=0.007, segments=1, mat_idx=0)
        add_beveled_box(bm_det, (sx * (width * 0.5 + 0.026), 0.0, win_z), (0.028, win_w, win_h), bevel=0.004, segments=1, mat_idx=1)

    # Striped fabric awning over front facade
    if has_awning:
        n_stripes = 7
        awn_w = width * 0.86
        stripe_w = awn_w / n_stripes
        awn_z = body_z0 + wall_h * 0.78
        for si in range(n_stripes):
            sx_pos = -awn_w * 0.5 + (si + 0.5) * stripe_w
            mi = 4 if (si % 2 == 0) else 5
            add_beveled_box(
                bm_det,
                (sx_pos, front_y - 0.10, awn_z),
                (stripe_w * 0.96, 0.22, 0.045),
                bevel=0.009,
                segments=1,
                mat_idx=mi,
                rot_euler=(math.radians(24.0), 0.0, 0.0),
            )

    objs.append(
        finalize_mesh(
            f"{name_prefix}details",
            bm_det,
            [m_frame, m_glass, m_trim, m_shutter, m_awning_a, m_awning_b, m_leaf, m_flower, m_brass],
            collection,
            loc=loc,
            rot_z=rot_z,
            uv_scale=1.8,
            vcol_bottom_dark=0.84,
        )
    )
    return objs


# ---------------------------------------------------------------------------
# 2. Organic Multi-Tier Vegetation & Rocks (Section 9)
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
    """Organic branching broadleaf tree with root flare, curved boughs & bent-normal sculpted puffs."""
    rng = random.Random(seed)
    m_bark = get_or_create_material("MAT_WM_Tree_Bark", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_leaf = get_or_create_material(f"MAT_WM_Leaf_{foliage_key}", PALETTE_HEX[foliage_key], "foliage", tex_dir, "T_WM_Foliage")
    m_leaf_hi = get_or_create_material(f"MAT_WM_Leaf_{foliage_hi_key}", PALETTE_HEX[foliage_hi_key], "foliage", tex_dir, "T_WM_Foliage")

    trunk_h = (0.48 + rng.uniform(-0.06, 0.12)) * scale
    r_base = 0.095 * scale
    r_top = 0.048 * scale

    bm_trunk = bmesh.new()
    # Slight S-curve trunk in 3 stacked segments + root flare
    lean_x = rng.uniform(-0.04, 0.04) * scale
    lean_y = rng.uniform(-0.04, 0.04) * scale
    add_cylinder(bm_trunk, (0.0, 0.0, 0.02 * scale), r_base * 1.45, r_base, 0.14 * scale, segs=8, mat_idx=0)
    add_cylinder(bm_trunk, (lean_x * 0.4, lean_y * 0.4, trunk_h * 0.45), r_base, r_top * 1.15, trunk_h * 0.72, segs=8, mat_idx=0, rot_euler=(lean_y * 0.35, -lean_x * 0.35, 0.0))
    # Two diverging primary limbs into the canopy
    for bi in range(2):
        ang = rng.uniform(0.0, 6.28) + bi * math.pi
        tilt = 0.42
        bx = lean_x * 0.6 + math.cos(ang) * 0.11 * scale
        by = lean_y * 0.6 + math.sin(ang) * 0.11 * scale
        add_cylinder(
            bm_trunk,
            (bx, by, trunk_h * 0.85),
            r_top * 0.85,
            r_top * 0.45,
            0.26 * scale,
            segs=7,
            mat_idx=0,
            rot_euler=(math.sin(ang) * tilt, -math.cos(ang) * tilt, 0.0),
        )

    trunk_obj = finalize_mesh(f"{name}_Trunk", bm_trunk, m_bark, collection, loc=loc, rot_z=rng.uniform(0, 6.28), uv_scale=2.0, vcol_bottom_dark=0.68)

    # Asymmetric sculpted canopy crown with radial bent normals!
    bm_crown = bmesh.new()
    crown_cz = trunk_h + 0.30 * scale
    # Core lush crown + 5 asymmetric surrounding puffs (sunlit upper puffs use lighter material!)
    add_quad_sphere(bm_crown, (lean_x, lean_y, crown_cz), (0.34 * scale, 0.32 * scale, 0.28 * scale), subdiv=2, mat_idx=0, noise_amp=0.10, seed=seed + 11)
    n_puffs = 5
    for pi in range(n_puffs):
        ang = (pi / n_puffs) * math.pi * 2.0 + rng.uniform(-0.35, 0.35)
        dist = rng.uniform(0.18, 0.27) * scale
        pz = crown_cz + rng.uniform(-0.10, 0.16) * scale
        pr = rng.uniform(0.20, 0.27) * scale
        mi = 1 if pz > crown_cz + 0.02 * scale else 0
        add_quad_sphere(
            bm_crown,
            (lean_x + math.cos(ang) * dist, lean_y + math.sin(ang) * dist, pz),
            (pr, pr * rng.uniform(0.9, 1.1), pr * rng.uniform(0.78, 0.96)),
            subdiv=2,
            mat_idx=mi,
            noise_amp=0.09,
            seed=seed + 31 + pi,
        )
    # Top sunlit crown puff
    add_quad_sphere(bm_crown, (lean_x * 1.1, lean_y * 1.1, crown_cz + 0.20 * scale), (0.24 * scale, 0.23 * scale, 0.19 * scale), subdiv=2, mat_idx=1, noise_amp=0.08, seed=seed + 99)

    crown_obj = finalize_mesh(
        f"{name}_Canopy",
        bm_crown,
        [m_leaf, m_leaf_hi],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        uv_scale=1.5,
        bent_normal_center=(lean_x, lean_y, crown_cz - 0.12 * scale),
        vcol_bottom_dark=0.68,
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
    """Layered alpine spruce/pine tree with scalloped drooping bough tiers & bent normals."""
    rng = random.Random(seed)
    m_bark = get_or_create_material("MAT_WM_Pine_Bark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_pine = get_or_create_material(f"MAT_WM_Pine_{pine_key}", PALETTE_HEX[pine_key], "foliage", tex_dir, "T_WM_Foliage")
    m_tip = get_or_create_material(f"MAT_WM_Pine_{tip_key}", PALETTE_HEX[tip_key], "foliage", tex_dir, "T_WM_Foliage")

    bm = bmesh.new()
    # Trunk
    add_cylinder(bm, (0.0, 0.0, 0.22 * scale), 0.09 * scale, 0.04 * scale, 0.52 * scale, segs=8, mat_idx=0)

    # 4 layered scalloped bough skirts (plush 14-lobe organic tiers with soft upward-biased bent normals!)
    tiers = [
        (0.24, 0.45, 0.35, 1),
        (0.48, 0.37, 0.31, 1),
        (0.71, 0.28, 0.27, 2),
        (0.92, 0.18, 0.25, 2),
    ]
    for ti, (z0, rad, h, mi) in enumerate(tiers):
        segs = 14
        z_bot = z0 * scale
        z_top = (z0 + h) * scale
        twist = ti * 0.32 + rng.uniform(-0.12, 0.12)
        ring_bot = []
        ring_mid = []
        for si in range(segs):
            a = (si / segs) * math.pi * 2.0 + twist
            scallop = 1.0 + (0.14 if si % 2 == 0 else -0.08) + rng.uniform(-0.03, 0.03)
            rb = rad * scale * scallop
            droop = -0.035 * scale if si % 2 == 0 else 0.02 * scale
            ring_bot.append(bm.verts.new((math.cos(a) * rb, math.sin(a) * rb, z_bot + droop)))
            ring_mid.append(bm.verts.new((math.cos(a) * rb * 0.64, math.sin(a) * rb * 0.64, z_bot + h * 0.50 * scale)))
        v_apex = bm.verts.new((rng.uniform(-0.015, 0.015) * scale, rng.uniform(-0.015, 0.015) * scale, z_top))
        v_under = bm.verts.new((0.0, 0.0, z_bot + 0.04 * scale))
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
        [m_bark, m_pine, m_tip],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        uv_scale=1.6,
        bent_normal_center=(0.0, 0.0, 0.35 * scale),
        vcol_bottom_dark=0.76,
    )


def build_palm_tree(name: str, collection, loc, scale: float = 1.0, seed: int = 1, tex_dir: str = None):
    """Curved tropical coconut palm for the Beach Archipelago."""
    rng = random.Random(seed)
    m_trunk = get_or_create_material("MAT_WM_Palm_Trunk", PALETTE_HEX["beach_palm_trunk"], "timber", tex_dir, "T_WM_WoodPlank")
    m_frond = get_or_create_material("MAT_WM_Palm_Frond", PALETTE_HEX["beach_palm_frond"], "foliage", tex_dir, "T_WM_Foliage")
    m_coco = get_or_create_material("MAT_WM_Coconut", PALETTE_HEX["timber_dark"], "soil")

    bm = bmesh.new()
    # Curved segmented trunk (5 rings arching gently outward)
    lean = rng.uniform(0.28, 0.48) * scale
    h_tot = rng.uniform(1.15, 1.45) * scale
    prev_p = Vector((0.0, 0.0, -0.05 * scale))
    for i in range(6):
        t0 = i / 6.0
        t1 = (i + 1) / 6.0
        p0 = Vector((lean * (t0 ** 1.6), 0.0, h_tot * t0 - 0.05 * scale))
        p1 = Vector((lean * (t1 ** 1.6), 0.0, h_tot * t1))
        mid = (p0 + p1) * 0.5
        seg_v = p1 - p0
        ang_y = math.atan2(seg_v.x, max(seg_v.z, 1e-4))
        r0 = (0.095 - 0.040 * t0) * scale
        r1 = (0.095 - 0.040 * t1) * scale
        add_cylinder(bm, mid, r0 * 1.08, r1 * 0.94, seg_v.length * 1.06, segs=8, mat_idx=0, rot_euler=(0.0, ang_y, 0.0))
        prev_p = p1

    top = prev_p
    # 3 coconuts under the crown
    for ci in range(3):
        ca = ci * 2.1 + rng.uniform(-0.2, 0.2)
        add_quad_sphere(bm, (top.x + math.cos(ca) * 0.09 * scale, top.y + math.sin(ca) * 0.09 * scale, top.z - 0.05 * scale), (0.06 * scale, 0.06 * scale, 0.065 * scale), subdiv=1, mat_idx=2)

    # 7 arching thick stylized palm fronds
    n_fronds = 7
    for fi in range(n_fronds):
        fa = (fi / n_fronds) * math.pi * 2.0 + rng.uniform(-0.18, 0.18)
        flen = rng.uniform(0.72, 0.92) * scale
        dir_xy = Vector((math.cos(fa), math.sin(fa), 0.0))
        perp = Vector((-math.sin(fa), math.cos(fa), 0.0))
        # Build 4-segment arching diamond frond ribbon with thickness
        rings = []
        steps = 5
        for si in range(steps):
            u = si / (steps - 1)
            reach = flen * u
            arc_z = (0.24 * math.sin(u * math.pi * 0.85) - 0.26 * (u ** 2.1)) * scale
            w = (0.16 * math.sin(u * math.pi) + 0.025) * scale
            c = top + dir_xy * reach + Vector((0.0, 0.0, arc_z))
            v_l = bm.verts.new(c - perp * w - Vector((0.0, 0.0, 0.025 * scale)))
            v_c = bm.verts.new(c + Vector((0.0, 0.0, 0.02 * scale)))
            v_r = bm.verts.new(c + perp * w - Vector((0.0, 0.0, 0.025 * scale)))
            rings.append((v_l, v_c, v_r))
        for si in range(steps - 1):
            a0, a1, a2 = rings[si]
            b0, b1, b2 = rings[si + 1]
            for quad in ((a0, a1, b1, b0), (a1, a2, b2, b1)):
                f = bm.faces.new(quad)
                f.material_index = 1

    return finalize_mesh(
        name,
        bm,
        [m_trunk, m_frond, m_coco],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        uv_scale=1.5,
        bent_normal_center=(top.x, top.y, top.z - 0.25 * scale),
        vcol_bottom_dark=0.72,
    )


def build_bush_or_flower_cluster(name: str, collection, loc, scale=1.0, seed=1, foliage_key="foliage_mid", with_flowers=True, flower_hex="#F0A6BD", tex_dir=None):
    """Silky-smooth sculpted multi-lobe shrub cluster with vibrant miniature blossoms & bent normals."""
    rng = random.Random(seed)
    m_leaf = get_or_create_material(f"MAT_WM_Bush_{foliage_key}", PALETTE_HEX[foliage_key], "foliage", tex_dir, "T_WM_Foliage")
    m_leaf_hi = get_or_create_material("MAT_WM_Bush_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")
    m_fl = get_or_create_material(f"MAT_WM_Flower_{flower_hex.lstrip('#')}", flower_hex, "foliage")
    bm = bmesh.new()
    n_lobes = rng.randint(4, 5)
    for i in range(n_lobes):
        a = (i / n_lobes) * 6.28 + rng.uniform(-0.28, 0.28)
        d = rng.uniform(0.07, 0.16) * scale if i > 0 else 0.0
        r = rng.uniform(0.14, 0.22) * scale
        add_quad_sphere(bm, (math.cos(a) * d, math.sin(a) * d, r * 0.62), (r, r * rng.uniform(0.88, 1.12), r * 0.80), subdiv=2, mat_idx=(1 if i == 0 else 0), noise_amp=0.08, seed=seed + i)
        if with_flowers:
            fx = math.cos(a) * (d + r * 0.48)
            fy = math.sin(a) * (d + r * 0.48)
            fz = r * 1.12
            add_quad_sphere(bm, (fx, fy, fz), (0.048 * scale, 0.048 * scale, 0.036 * scale), subdiv=1, mat_idx=2)
    return finalize_mesh(
        name,
        bm,
        [m_leaf, m_leaf_hi, m_fl],
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        bent_normal_center=(0.0, 0.0, 0.05 * scale),
        vcol_bottom_dark=0.74,
    )


def build_stylized_rock(name: str, collection, loc, scale=(0.4, 0.32, 0.25), seed=1, rock_key="rock_warm", mossy=True, tex_dir=None):
    """Rounded sculpted boulder cluster with flat grounded base & optional mossy cap."""
    rng = random.Random(seed)
    m_rock = get_or_create_material(f"MAT_WM_Rock_{rock_key}", PALETTE_HEX[rock_key], "rock", tex_dir, "T_WM_CliffRock")
    m_moss = get_or_create_material("MAT_WM_Rock_Moss", PALETTE_HEX["rock_moss"], "grass", tex_dir, "T_WM_Grass")
    bm = bmesh.new()
    sx, sy, sz = scale
    add_quad_sphere(bm, (0.0, 0.0, sz * 0.38), (sx * 0.55, sy * 0.55, sz * 0.52), subdiv=2, mat_idx=0, noise_amp=0.14, seed=seed)
    # Companion smaller boulder tucked beside
    ang = rng.uniform(0.0, 6.28)
    add_quad_sphere(bm, (math.cos(ang) * sx * 0.38, math.sin(ang) * sy * 0.38, sz * 0.24), (sx * 0.30, sy * 0.28, sz * 0.30), subdiv=1, mat_idx=0, noise_amp=0.12, seed=seed + 7)
    if mossy:
        for f in bm.faces:
            if f.normal.z > 0.72 and f.calc_center_median().z > sz * 0.52:
                f.material_index = 1
    return finalize_mesh(name, bm, [m_rock, m_moss], collection, loc=loc, rot_z=rng.uniform(0, 6.28), uv_scale=1.4, sharp_angle_deg=44.0, vcol_bottom_dark=0.68)


def build_sculpted_cloud(name: str, collection, loc, scale=(1.2, 0.9, 0.5), seed=1):
    """Soft chunky diorama cloud cluster with bent normals & creamy sunlit volume."""
    rng = random.Random(seed)
    m_cloud = get_or_create_material("MAT_WM_Cloud_Fluffy", PALETTE_HEX["cloud_top"], "cloud")
    bm = bmesh.new()
    sx, sy, sz = scale
    add_quad_sphere(bm, (0.0, 0.0, 0.0), (sx * 0.52, sy * 0.48, sz * 0.48), subdiv=2, mat_idx=0, noise_amp=0.06, seed=seed)
    for i in range(4):
        a = (i / 4.0) * 6.28 + rng.uniform(-0.35, 0.35)
        add_quad_sphere(
            bm,
            (math.cos(a) * sx * 0.34, math.sin(a) * sy * 0.30, rng.uniform(-0.08, 0.14) * sz),
            (sx * rng.uniform(0.28, 0.38), sy * rng.uniform(0.28, 0.38), sz * rng.uniform(0.32, 0.44)),
            subdiv=2,
            mat_idx=0,
            noise_amp=0.05,
            seed=seed + i + 3,
        )
    return finalize_mesh(
        name,
        bm,
        m_cloud,
        collection,
        loc=loc,
        rot_z=rng.uniform(0, 6.28),
        bent_normal_center=(0.0, 0.0, -sz * 0.2),
        vcol_bottom_dark=0.84,
    )


# ---------------------------------------------------------------------------
# 3. Hero Theme Landmarks (Section 10)
# ---------------------------------------------------------------------------
def build_windmill_landmark(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """Grassland Hero Landmark: tapered stone/plaster windmill + separate spinning sails object!"""
    m_wall = get_or_create_material("MAT_WM_Wall_wall_cream", PALETTE_HEX["wall_cream"], "plaster", tex_dir, "T_WM_Plaster")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_roof = get_or_create_material("MAT_WM_Roof_roof_terracotta", PALETTE_HEX["roof_terracotta"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_sail = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_glass = get_or_create_material("MAT_WM_Window_Warm", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=0.45)

    bm = bmesh.new()
    # Stone base plinth + tapered stucco tower + wooden collar gallery + conical shingle cap
    add_cylinder(bm, (0.0, 0.0, 0.20 * scale), 0.72 * scale, 0.64 * scale, 0.48 * scale, segs=12, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.92 * scale), 0.62 * scale, 0.44 * scale, 1.05 * scale, segs=12, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 1.44 * scale), 0.54 * scale, 0.54 * scale, 0.07 * scale, segs=12, mat_idx=3)
    add_cylinder(bm, (0.0, 0.0, 1.74 * scale), 0.56 * scale, 0.05 * scale, 0.58 * scale, segs=12, mat_idx=2)
    # Front doorway + upper glowing window
    add_beveled_box(bm, (0.0, -0.60 * scale, 0.24 * scale), (0.24 * scale, 0.14 * scale, 0.34 * scale), bevel=0.015, segments=1, mat_idx=3)
    add_beveled_box(bm, (0.0, -0.49 * scale, 0.92 * scale), (0.20 * scale, 0.10 * scale, 0.22 * scale), bevel=0.012, segments=1, mat_idx=4)
    # Hub housing jutting forward
    add_cylinder(bm, (0.0, -0.48 * scale, 1.32 * scale), 0.10 * scale, 0.08 * scale, 0.26 * scale, segs=10, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))

    tower_obj = finalize_mesh(f"{name}_Tower", bm, [m_wall, m_stone, m_roof, m_wood, m_glass], collection, loc=loc, rot_z=rot_z, uv_scale=1.2)

    # Separate spinning sails object centered at hub pivot for WorldMapAmbientAnimator!
    bm_s = bmesh.new()
    add_cylinder(bm_s, (0.0, 0.0, 0.0), 0.11 * scale, 0.09 * scale, 0.14 * scale, segs=10, mat_idx=0, rot_euler=(math.radians(90.0), 0.0, 0.0))
    for i in range(4):
        ang = i * math.pi * 0.5 + math.pi * 0.25
        # Radial timber spar + cloth lattice sail
        rot = (0.0, ang, 0.0)
        sx = math.sin(ang)
        sz = math.cos(ang)
        add_beveled_box(bm_s, (sx * 0.58 * scale, 0.0, sz * 0.58 * scale), (0.055 * scale, 0.045 * scale, 1.15 * scale), bevel=0.008, segments=1, mat_idx=0, rot_euler=(0.0, ang, 0.0))
        # Offset sail cloth to one side of the spar
        px = math.cos(ang) * 0.14 * scale
        pz = -math.sin(ang) * 0.14 * scale
        add_beveled_box(bm_s, (sx * 0.68 * scale + px, -0.02 * scale, sz * 0.68 * scale + pz), (0.24 * scale, 0.022 * scale, 0.82 * scale), bevel=0.005, segments=1, mat_idx=1, rot_euler=(0.0, ang, 0.0))

    hub_offset = Euler((0.0, 0.0, rot_z), "XYZ").to_matrix() @ Vector((0.0, -0.60 * scale, 1.32 * scale))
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
    """Beach Archipelago Hero Landmark: red-and-white banded lighthouse + rotating beacon beam!"""
    m_white = get_or_create_material("MAT_WM_LH_White", PALETTE_HEX["beach_lighthouse_white"], "plaster", tex_dir, "T_WM_Plaster")
    m_red = get_or_create_material("MAT_WM_LH_Red", PALETTE_HEX["beach_lighthouse_red"], "plaster", tex_dir, "T_WM_Plaster")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_iron = get_or_create_material("MAT_WM_Iron", PALETTE_HEX["iron_dark"], "chrome")
    m_glow = get_or_create_material("MAT_WM_LH_Glow", PALETTE_HEX["window_warm_glow"], "glass", emission_hex=PALETTE_HEX["window_warm_glow"], emission_strength=2.2)

    bm = bmesh.new()
    # Rocky cliff base plinth
    add_cylinder(bm, (0.0, 0.0, 0.14 * scale), 1.05 * scale, 0.85 * scale, 0.44 * scale, segs=12, mat_idx=2)
    # 5 alternating white/red tapered tower bands
    z_cur = 0.34 * scale
    r_cur = 0.64 * scale
    for bi in range(5):
        bh = 0.42 * scale
        r_nxt = r_cur - 0.062 * scale
        add_cylinder(bm, (0.0, 0.0, z_cur + bh * 0.5), r_cur, r_nxt, bh + 0.01, segs=14, mat_idx=(bi % 2))
        z_cur += bh
        r_cur = r_nxt
    # Gallery balcony & iron rim
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.04 * scale), r_cur * 1.38, r_cur * 1.42, 0.10 * scale, segs=14, mat_idx=3)
    # Glowing glass lantern drum
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.28 * scale), r_cur * 0.92, r_cur * 0.92, 0.40 * scale, segs=12, mat_idx=4)
    # Red domed cap + spire
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.64 * scale), r_cur * 1.15, 0.06 * scale, 0.36 * scale, segs=12, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, z_cur + 0.88 * scale), 0.04 * scale, 0.01 * scale, 0.22 * scale, segs=8, mat_idx=3)

    tower = finalize_mesh(f"{name}_Tower", bm, [m_white, m_red, m_stone, m_iron, m_glow], collection, loc=loc, uv_scale=1.1)

    # Rotating beacon lamp arm (animated in Unity!)
    bm_b = bmesh.new()
    add_cylinder(bm_b, (0.0, -0.55 * scale, 0.0), 0.12 * scale, 0.38 * scale, 0.85 * scale, segs=10, mat_idx=0, rot_euler=(math.radians(90.0), 0.0, 0.0))
    beacon = finalize_mesh(
        f"WM_Anim_LighthouseBeacon_{name}",
        bm_b,
        m_glow,
        collection,
        loc=Vector(loc) + Vector((0.0, 0.0, z_cur + 0.28 * scale)),
    )
    return [tower, beacon]


def build_moored_boat(name: str, collection, loc, rot_z=0.0, scale=1.0, hull_key="beach_boat_teal", tex_dir=None):
    """Charming stylized miniature wooden sailboat for Beach Archipelago & World 3 River."""
    m_hull = get_or_create_material(f"MAT_WM_Boat_{hull_key}", PALETTE_HEX[hull_key], "paint")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_sail = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")

    bm = bmesh.new()
    # Sculpted curved hull
    add_quad_sphere(bm, (0.0, 0.0, 0.08 * scale), (0.34 * scale, 0.72 * scale, 0.18 * scale), subdiv=2, mat_idx=0)
    # Trim top half cleanly by flattening top deck vertices
    for v in bm.verts:
        if v.co.z > 0.13 * scale:
            v.co.z = 0.13 * scale
    # Wooden bench + mast + billowing sail
    add_beveled_box(bm, (0.0, 0.0, 0.15 * scale), (0.48 * scale, 0.16 * scale, 0.04 * scale), bevel=0.008, segments=1, mat_idx=1)
    add_cylinder(bm, (0.0, 0.05 * scale, 0.58 * scale), 0.03 * scale, 0.02 * scale, 0.88 * scale, segs=8, mat_idx=1)
    add_beveled_box(bm, (0.0, -0.14 * scale, 0.62 * scale), (0.04 * scale, 0.46 * scale, 0.54 * scale), bevel=0.01, segments=1, mat_idx=2, rot_euler=(0.0, 0.0, math.radians(10.0)))
    return finalize_mesh(f"WM_Anim_Boat_{name}", bm, [m_hull, m_wood, m_sail], collection, loc=loc, rot_z=rot_z, uv_scale=1.5)


def build_crystal_cluster(name: str, collection, loc, scale=1.0, seed=1, crystal_key="crystal_cyan"):
    """Glowing faceted crystal cluster (World 2 Mines & World 5 Arcane Highlands)."""
    rng = random.Random(seed)
    m_crys = get_or_create_material(
        f"MAT_WM_Crystal_{crystal_key}",
        PALETTE_HEX[crystal_key],
        "crystal",
        emission_hex=PALETTE_HEX[crystal_key],
        emission_strength=1.4,
    )
    bm = bmesh.new()
    for i in range(4):
        h = rng.uniform(0.32, 0.68) * scale if i > 0 else 0.76 * scale
        r = rng.uniform(0.08, 0.14) * scale
        ang = i * 1.65 + rng.uniform(-0.3, 0.3)
        tilt = 0.08 if i == 0 else rng.uniform(0.22, 0.45)
        ox = math.cos(ang) * 0.10 * scale if i > 0 else 0.0
        oy = math.sin(ang) * 0.10 * scale if i > 0 else 0.0
        add_cylinder(bm, (ox, oy, h * 0.44), r, r * 0.12, h, segs=6, mat_idx=0, rot_euler=(math.sin(ang) * tilt, -math.cos(ang) * tilt, ang))
    return finalize_mesh(name, bm, m_crys, collection, loc=loc, rot_z=rng.uniform(0, 6.28), smooth=False)


def build_beach_parasol(name: str, collection, loc, scale=1.0, stripe_key="awning_red"):
    """Colorful striped beach parasol + wooden lounge chair prop."""
    m_a = get_or_create_material(f"MAT_WM_Awning_{stripe_key}", PALETTE_HEX[stripe_key], "fabric")
    m_b = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_w = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber")
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.34 * scale), 0.024 * scale, 0.022 * scale, 0.70 * scale, segs=8, mat_idx=2)
    # 8-segment umbrella dome with alternating stripe materials
    segs = 8
    top = bm.verts.new((0.0, 0.0, 0.72 * scale))
    ring = [bm.verts.new((math.cos(i * 6.28318 / segs) * 0.42 * scale, math.sin(i * 6.28318 / segs) * 0.42 * scale, 0.56 * scale)) for i in range(segs)]
    under = bm.verts.new((0.0, 0.0, 0.64 * scale))
    for i in range(segs):
        j = (i + 1) % segs
        f1 = bm.faces.new((ring[i], ring[j], top))
        f2 = bm.faces.new((ring[j], ring[i], under))
        f1.material_index = i % 2
        f2.material_index = i % 2
    return finalize_mesh(name, bm, [m_a, m_b, m_w], collection, loc=loc, rot_z=0.3)


# ---------------------------------------------------------------------------
# 4. Quality Leap v2 — Handcrafted Diorama Hero Props & Bridges
# ---------------------------------------------------------------------------
def build_arched_timber_bridge(name: str, collection, start_xyz, end_xyz, width=1.45, arch_h=0.22, tex_dir=None):
    """Grand curved wooden timber bridge with solid planks, arched beams, side rails & glowing bridge lanterns!"""
    m_plank = get_or_create_material("MAT_WM_Bridge_Wood", PALETTE_HEX["road_plank"], "timber", tex_dir, "T_WM_WoodPlank")
    m_post = get_or_create_material("MAT_WM_Timber_timber_dark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.65)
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
        add_beveled_box(bm, (0.0, py, pz), (width, (length / n_planks) * 0.90, 0.08), bevel=0.010, segments=1, mat_idx=0, rot_euler=(slope_x, 0.0, 0.0))

    n_posts = max(4, int(length / 0.72) + 1)
    for sx in (-width * 0.46, width * 0.46):
        prev_top = None
        for pi in range(n_posts):
            u = pi / (n_posts - 1)
            py = u * length
            pz = dz * u + math.sin(u * math.pi) * arch_h
            is_end = (pi == 0 or pi == n_posts - 1)
            ph = 0.56 if is_end else 0.42
            add_beveled_box(bm, (sx, py, pz + ph * 0.42), (0.09, 0.09, ph), bevel=0.012, segments=1, mat_idx=1)
            if is_end:
                add_beveled_box(bm, (sx, py, pz - 0.18), (0.24, 0.26, 0.48), bevel=0.025, segments=1, mat_idx=2)
                add_quad_sphere(bm, (sx, py, pz + ph * 0.92 + 0.06), (0.075, 0.075, 0.090), subdiv=1, mat_idx=3)
                add_cylinder(bm, (sx, py, pz + ph * 0.92 + 0.15), 0.095, 0.018, 0.07, segs=8, mat_idx=4)
            cur_top = Vector((sx, py, pz + 0.36))
            if prev_top is not None:
                mid = (prev_top + cur_top) * 0.5
                seg = cur_top - prev_top
                seg_ang = math.atan2(seg.z, max(seg.y, 1e-4))
                add_beveled_box(bm, mid, (0.065, seg.length + 0.04, 0.065), bevel=0.008, segments=1, mat_idx=1, rot_euler=(seg_ang, 0.0, 0.0))
                add_beveled_box(bm, mid - Vector((0.0, 0.0, 0.16)), (0.05, seg.length + 0.04, 0.05), bevel=0.006, segments=1, mat_idx=1, rot_euler=(seg_ang, 0.0, 0.0))
            prev_top = cur_top

    return finalize_mesh(name, bm, [m_plank, m_post, m_stone, m_glow, m_brass], collection, loc=p0, rot_z=rot_z, uv_scale=1.4)


def build_market_stall(name: str, collection, loc, rot_z=0.0, scale=1.0, stripe_key="awning_red", tex_dir=None):
    """Charming Overcooked culinary market stall with striped fabric canopy & fruit/veggie crates."""
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_dark = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_a = get_or_create_material(f"MAT_WM_Awning_{stripe_key}", PALETTE_HEX[stripe_key], "fabric")
    m_b = get_or_create_material("MAT_WM_Awning_Cream", PALETTE_HEX["awning_cream"], "fabric")
    m_fr1 = get_or_create_material("MAT_WM_Produce_Tomato", "#E5483A", "paint")
    m_fr2 = get_or_create_material("MAT_WM_Produce_Citrus", "#F6B73C", "paint")
    m_fr3 = get_or_create_material("MAT_WM_Produce_Lettuce", "#6BC253", "foliage")

    bm = bmesh.new()
    add_beveled_box(bm, (0.0, 0.0, 0.16 * scale), (0.90 * scale, 0.46 * scale, 0.32 * scale), bevel=0.02 * scale, segments=2, mat_idx=0)
    add_beveled_box(bm, (0.0, 0.0, 0.34 * scale), (0.98 * scale, 0.54 * scale, 0.05 * scale), bevel=0.01 * scale, segments=1, mat_idx=1)
    for sx in (-0.42, 0.42):
        for sy in (-0.20, 0.20):
            add_beveled_box(bm, (sx * scale, sy * scale, 0.50 * scale), (0.055 * scale, 0.055 * scale, 0.68 * scale), bevel=0.008 * scale, segments=1, mat_idx=1)
    for si in range(5):
        px = (-0.40 + si * 0.20) * scale
        add_beveled_box(bm, (px, -0.02 * scale, 0.86 * scale), (0.19 * scale, 0.68 * scale, 0.045 * scale), bevel=0.008 * scale, segments=1, mat_idx=(2 if si % 2 == 0 else 3), rot_euler=(math.radians(16.0), 0.0, 0.0))
    for cx, mi in ((-0.26, 4), (0.0, 5), (0.26, 6)):
        add_beveled_box(bm, (cx * scale, 0.0, 0.40 * scale), (0.22 * scale, 0.28 * scale, 0.08 * scale), bevel=0.01 * scale, segments=1, mat_idx=0)
        for ox, oy in ((-0.05, -0.05), (0.05, -0.04), (0.0, 0.05)):
            add_quad_sphere(bm, ((cx + ox) * scale, oy * scale, 0.46 * scale), (0.052 * scale, 0.052 * scale, 0.048 * scale), subdiv=1, mat_idx=mi)
    return finalize_mesh(name, bm, [m_wood, m_dark, m_a, m_b, m_fr1, m_fr2, m_fr3], collection, loc=loc, rot_z=rot_z, uv_scale=1.8)


def build_village_well(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Storybook stone wishing well with pitched terracotta roof & turquoise water basin."""
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_roof = get_or_create_material("MAT_WM_Roof_roof_terracotta", PALETTE_HEX["roof_terracotta"], "roof_tile", tex_dir, "T_WM_RoofTiles")
    m_water = get_or_create_material("MAT_WM_Water_Pond", PALETTE_HEX["water_shallow"], "water")

    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.16 * scale), 0.34 * scale, 0.32 * scale, 0.34 * scale, segs=12, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.34 * scale), 0.37 * scale, 0.37 * scale, 0.06 * scale, segs=12, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.33 * scale), 0.25 * scale, 0.25 * scale, 0.04 * scale, segs=12, mat_idx=3)
    for sx in (-0.28, 0.28):
        add_beveled_box(bm, (sx * scale, 0.0, 0.56 * scale), (0.06 * scale, 0.06 * scale, 0.46 * scale), bevel=0.008 * scale, segments=1, mat_idx=1)
    add_pitched_gable_roof(bm, (0.0, 0.0), 0.76 * scale, 0.68 * scale, 0.56 * scale, 0.26 * scale, overhang=0.06 * scale, thickness=0.04 * scale, mat_idx=2)
    return finalize_mesh(name, bm, [m_stone, m_wood, m_roof, m_water], collection, loc=loc, uv_scale=1.8)


def build_stone_toro_lantern(name: str, collection, loc, scale=1.0, tex_dir=None):
    """Traditional Japanese stone garden lantern (tōrō) with warm glowing paper hearth (World 4)."""
    m_stone = get_or_create_material("MAT_WM_Mossy_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_MossyStone")
    m_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.8)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.06 * scale), 0.20 * scale, 0.16 * scale, 0.12 * scale, segs=6, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.28 * scale), 0.09 * scale, 0.08 * scale, 0.34 * scale, segs=6, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.46 * scale), 0.18 * scale, 0.16 * scale, 0.07 * scale, segs=6, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.57 * scale), 0.11 * scale, 0.11 * scale, 0.16 * scale, segs=6, mat_idx=1)
    add_cylinder(bm, (0.0, 0.0, 0.70 * scale), 0.24 * scale, 0.05 * scale, 0.14 * scale, segs=6, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, 0.78 * scale), (0.045 * scale, 0.045 * scale, 0.055 * scale), subdiv=1, mat_idx=0)
    return finalize_mesh(name, bm, [m_stone, m_glow], collection, loc=loc, uv_scale=2.0)


def build_astrolabe_arch(name: str, collection, loc, rot_z=0.0, scale=1.0, tex_dir=None):
    """World 6 Cosmic Starlight Brass Astrolabe Pillar & Glowing Star Orb."""
    m_stone = get_or_create_material("MAT_WM_Cosmos_Stone", PALETTE_HEX["cosmos_ground"], "rock", tex_dir, "T_WM_StarStone")
    m_gold = get_or_create_material("MAT_WM_Cosmos_Gold", PALETTE_HEX["cosmos_gold"], "brass")
    m_glow = get_or_create_material("MAT_WM_Cosmos_Glow", PALETTE_HEX["cosmos_glow"], "glass", emission_hex=PALETTE_HEX["cosmos_glow"], emission_strength=1.9)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.10 * scale), 0.30 * scale, 0.24 * scale, 0.22 * scale, segs=8, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.56 * scale), 0.13 * scale, 0.11 * scale, 0.74 * scale, segs=8, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.96 * scale), 0.20 * scale, 0.18 * scale, 0.08 * scale, segs=8, mat_idx=1)
    for ri in range(8):
        a = (ri / 8.0) * math.pi * 2.0
        add_beveled_box(bm, (math.cos(a) * 0.26 * scale, 0.0, (1.28 + math.sin(a) * 0.26) * scale), (0.20 * scale, 0.03 * scale, 0.03 * scale), bevel=0.005 * scale, segments=1, mat_idx=1, rot_euler=(0.0, -a + 1.57, 0.0))
    add_quad_sphere(bm, (0.0, 0.0, 1.28 * scale), (0.12 * scale, 0.12 * scale, 0.12 * scale), subdiv=2, mat_idx=2)
    return finalize_mesh(name, bm, [m_stone, m_gold, m_glow], collection, loc=loc, rot_z=rot_z, uv_scale=1.6)


def build_tiki_torch(name: str, collection, loc, scale=1.0):
    """Tropical bamboo tiki torch with warm glowing flame crown (Beach Archipelago)."""
    m_bamb = get_or_create_material("MAT_WM_Palm_Trunk", PALETTE_HEX["beach_palm_trunk"], "timber")
    m_fire = get_or_create_material("MAT_WM_Lantern_Glow", "#FFB84D", "glass", emission_hex="#FFA834", emission_strength=2.1)
    bm = bmesh.new()
    add_cylinder(bm, (0.0, 0.0, 0.34 * scale), 0.036 * scale, 0.030 * scale, 0.72 * scale, segs=8, mat_idx=0)
    add_cylinder(bm, (0.0, 0.0, 0.72 * scale), 0.040 * scale, 0.075 * scale, 0.14 * scale, segs=8, mat_idx=0)
    add_quad_sphere(bm, (0.0, 0.0, 0.84 * scale), (0.068 * scale, 0.068 * scale, 0.11 * scale), subdiv=2, mat_idx=1)
    return finalize_mesh(name, bm, [m_bamb, m_fire], collection, loc=loc)


def build_pond_lilies(name: str, collection, loc, seed=1, scale=1.0):
    """Floating emerald lily pads & pink lotus blossoms for ponds & marshes."""
    rng = random.Random(seed)
    m_pad = get_or_create_material("MAT_WM_Leaf_foliage_mid", PALETTE_HEX["foliage_mid"], "foliage")
    m_lotus = get_or_create_material("MAT_WM_Flower_Lotus", "#F7A6C4", "foliage")
    bm = bmesh.new()
    for i in range(4):
        ox = rng.uniform(-0.45, 0.45) * scale
        oy = rng.uniform(-0.45, 0.45) * scale
        r = rng.uniform(0.14, 0.22) * scale
        add_cylinder(bm, (ox, oy, 0.015), r, r, 0.025, segs=10, mat_idx=0)
        if i < 2:
            add_quad_sphere(bm, (ox, oy, 0.055), (0.065 * scale, 0.065 * scale, 0.050 * scale), subdiv=1, mat_idx=1)
    return finalize_mesh(name, bm, [m_pad, m_lotus], collection, loc=loc)
