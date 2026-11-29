"""
Blender 5.3 procedural Winter / Christmas 3D Asset Kit & 2D HUD Icon Renderer
for Overcooked! 2 URP Winter Expansion (xmas-01..05 Market, xmas-06/08/10 Wonderland).

Builds 23 clean, UV-unwrapped, QA-verified low-poly stylized FBX assets under:
  unity/Overcooked2URP/Assets/Art/Models/Winter/
And renders 9 transparent 256x256 2D HUD icons directly from the 3D food models into:
  unity/Overcooked2URP/Assets/Resources/Sprites/
Plus a multi-asset Blender visual QA sheet:
  unity/Overcooked2URP/Screenshots/winter_blender_kit_qa.png

Usage:
  blender --background --factory-startup --python-exit-code 1 --python unity/Overcooked2URP/Tools/build_winter_assets.py
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Assets", "Art", "Models", "Winter")
SPRITE_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Assets", "Resources", "Sprites")
QA_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Screenshots")

os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(SPRITE_DIR, exist_ok=True)
os.makedirs(QA_DIR, exist_ok=True)


def hex_to_linear(hex_str):
    h = hex_str.lstrip("#")
    r, g, b = int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0
    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b), 1.0)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def get_or_create_mat(name, hex_color, roughness=0.52, metallic=0.0, emission_hex=None, emission_strength=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    # Blender 5.x materials already have node trees; lookup by type (locale-safe)
    nt = mat.node_tree
    bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if bsdf is None:
        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if alpha < 0.999 and "Alpha" in bsdf.inputs:
        bsdf.inputs["Alpha"].default_value = alpha
    if emission_hex and emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def assign_mat_to_faces(bm, faces, mat_idx):
    for f in faces:
        f.material_index = mat_idx


class MeshBuilder:
    """Clean bmesh-based multi-material stylized low-poly builder."""
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.materials = []
        self._mat_map = {}

    def mat_index(self, name, hex_color, roughness=0.52, metallic=0.0, emission_hex=None, emission_strength=0.0, alpha=1.0):
        if name not in self._mat_map:
            m = get_or_create_mat(name, hex_color, roughness, metallic, emission_hex, emission_strength, alpha)
            self._mat_map[name] = len(self.materials)
            self.materials.append(m)
        return self._mat_map[name]

    def _transform_new(self, geom, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat_idx=0):
        verts = [g for g in geom if isinstance(g, bmesh.types.BMVert)]
        faces = [g for g in geom if isinstance(g, bmesh.types.BMFace)]
        if not faces:
            faces = list({f for v in verts for f in v.link_faces})
        mat_s = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        mat_r = Euler(rot, "XYZ").to_matrix().to_4x4()
        mat_t = Matrix.Translation(Vector(pos))
        xform = mat_t @ mat_r @ mat_s
        bmesh.ops.transform(self.bm, matrix=xform, verts=verts)
        assign_mat_to_faces(self.bm, faces, mat_idx)
        return verts, faces

    def box(self, size, pos=(0, 0, 0), rot=(0, 0, 0), mat_idx=0, bevel=0.0):
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret["verts"]
        faces = list({f for v in verts for f in v.link_faces})
        # scale before bevel so bevel width is uniform in meters
        bmesh.ops.scale(self.bm, vec=Vector(size), verts=verts)
        if bevel > 0.0:
            edges = list({e for f in faces for e in f.edges})
            b_ret = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
            verts = list({v for v in verts if v.is_valid} | {v for v in b_ret["verts"] if v.is_valid})
            faces = list({f for v in verts for f in v.link_faces})
        mat_r = Euler(rot, "XYZ").to_matrix().to_4x4()
        mat_t = Matrix.Translation(Vector(pos))
        bmesh.ops.transform(self.bm, matrix=mat_t @ mat_r, verts=verts)
        assign_mat_to_faces(self.bm, faces, mat_idx)
        return verts, faces

    def cylinder(self, radius1, radius2, depth, segments=12, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat_idx=0, cap=True):
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=cap,
            cap_tris=False,
            segments=segments,
            radius1=radius1,
            radius2=radius2,
            depth=depth,
        )
        return self._transform_new(ret["verts"], pos=pos, rot=rot, scale=scale, mat_idx=mat_idx)

    def sphere(self, radius, u_seg=12, v_seg=8, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat_idx=0):
        ret = bmesh.ops.create_uvsphere(self.bm, u_segments=u_seg, v_segments=v_seg, radius=radius)
        return self._transform_new(ret["verts"], pos=pos, rot=rot, scale=scale, mat_idx=mat_idx)

    def icosphere(self, radius, subdivisions=2, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat_idx=0):
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=subdivisions, radius=radius)
        return self._transform_new(ret["verts"], pos=pos, rot=rot, scale=scale, mat_idx=mat_idx)

    def torus_ring(self, major_r, minor_r, maj_seg=18, min_seg=8, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat_idx=0, arc_rad=math.tau, cap_ends=False):
        """Creates a smooth torus or curved tube arc along XY plane."""
        rings = []
        steps = maj_seg if abs(arc_rad - math.tau) < 1e-4 else maj_seg + 1
        for i in range(steps):
            t = (i / maj_seg) * arc_rad
            cx, cy = math.cos(t) * major_r, math.sin(t) * major_r
            rad_dir = Vector((math.cos(t), math.sin(t), 0.0))
            ring = []
            for j in range(min_seg):
                a = (j / min_seg) * math.tau
                vpos = Vector((cx, cy, 0.0)) + rad_dir * (math.cos(a) * minor_r) + Vector((0, 0, math.sin(a) * minor_r))
                ring.append(self.bm.verts.new(vpos))
            rings.append(ring)
        new_faces = []
        n_rings = len(rings)
        closed = abs(arc_rad - math.tau) < 1e-4
        seg_count = n_rings if closed else n_rings - 1
        for i in range(seg_count):
            r0 = rings[i]
            r1 = rings[(i + 1) % n_rings]
            for j in range(min_seg):
                jn = (j + 1) % min_seg
                new_faces.append(self.bm.faces.new((r0[j], r1[j], r1[jn], r0[jn])))
        if not closed and cap_ends:
            new_faces.append(self.bm.faces.new(list(reversed(rings[0]))))
            new_faces.append(self.bm.faces.new(rings[-1]))
        all_verts = [v for r in rings for v in r]
        return self._transform_new(all_verts + new_faces, pos=pos, rot=rot, scale=scale, mat_idx=mat_idx)

    def loft_curve(self, points, radii, seg=12, mat_idx=0, cap_start=True, cap_end=True):
        """Lofts a smooth tube/cone along a 3D spine of points and radii."""
        rings = []
        pts = [Vector(p) for p in points]
        prev_up = Vector((0, 0, 1))
        for idx, p in enumerate(pts):
            if idx == 0:
                tangent = (pts[1] - pts[0]).normalized()
            elif idx == len(pts) - 1:
                tangent = (pts[-1] - pts[-2]).normalized()
            else:
                tangent = (pts[idx + 1] - pts[idx - 1]).normalized()
            ref = Vector((1, 0, 0)) if abs(tangent.dot(Vector((0, 1, 0)))) > 0.92 else Vector((0, 1, 0))
            side = tangent.cross(ref).normalized()
            up = side.cross(tangent).normalized()
            r = max(0.004, radii[idx])
            ring = []
            for j in range(seg):
                a = (j / seg) * math.tau
                vp = p + side * (math.cos(a) * r) + up * (math.sin(a) * r)
                ring.append(self.bm.verts.new(vp))
            rings.append(ring)
        new_faces = []
        for i in range(len(rings) - 1):
            r0, r1 = rings[i], rings[i + 1]
            for j in range(seg):
                jn = (j + 1) % seg
                new_faces.append(self.bm.faces.new((r0[j], r1[j], r1[jn], r0[jn])))
        if cap_start:
            new_faces.append(self.bm.faces.new(list(reversed(rings[0]))))
        if cap_end:
            new_faces.append(self.bm.faces.new(rings[-1]))
        assign_mat_to_faces(self.bm, new_faces, mat_idx)
        return [v for r in rings for v in r], new_faces

    def star_prism(self, outer_r, inner_r, depth, points_n=5, pos=(0, 0, 0), rot=(0, 0, 0), mat_idx=0):
        """Creates a crisp 3D 5-point star extruded prism."""
        front_c = self.bm.verts.new(Vector((0, -depth * 0.5, 0)))
        back_c = self.bm.verts.new(Vector((0, depth * 0.5, 0)))
        rim_f, rim_b = [], []
        n2 = points_n * 2
        for i in range(n2):
            a = math.pi * 0.5 + (i / n2) * math.tau
            r = outer_r if i % 2 == 0 else inner_r
            x, z = math.cos(a) * r, math.sin(a) * r
            rim_f.append(self.bm.verts.new(Vector((x, -depth * 0.35, z))))
            rim_b.append(self.bm.verts.new(Vector((x, depth * 0.35, z))))
        faces = []
        for i in range(n2):
            ni = (i + 1) % n2
            faces.append(self.bm.faces.new((front_c, rim_f[i], rim_f[ni])))
            faces.append(self.bm.faces.new((back_c, rim_b[ni], rim_b[i])))
            faces.append(self.bm.faces.new((rim_f[i], rim_b[i], rim_b[ni], rim_f[ni])))
        verts = [front_c, back_c] + rim_f + rim_b
        return self._transform_new(verts + faces, pos=pos, rot=rot, mat_idx=mat_idx)

    def build_object(self, ground_z0=True, center_xy=False, smooth=True, parent=None, loc=(0, 0, 0)):
        # Clean geometry & recalc outward normals
        bmesh.ops.dissolve_degenerate(self.bm, dist=1e-4, edges=self.bm.edges[:])
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces[:])
        # Optional ground & XY centering
        if ground_z0 or center_xy:
            xs = [v.co.x for v in self.bm.verts]
            ys = [v.co.y for v in self.bm.verts]
            zs = [v.co.z for v in self.bm.verts]
            if xs:
                dx = -0.5 * (min(xs) + max(xs)) if center_xy else 0.0
                dy = -0.5 * (min(ys) + max(ys)) if center_xy else 0.0
                dz = -min(zs) if ground_z0 else 0.0
                bmesh.ops.translate(self.bm, vec=Vector((dx, dy, dz)), verts=self.bm.verts[:])

        # Box-project UVs cleanly in bmesh so Unity always receives valid non-zero UV0
        uv_layer = self.bm.loops.layers.uv.verify()
        for f in self.bm.faces:
            n = f.normal
            ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
            for l in f.loops:
                co = l.vert.co
                if az >= ax and az >= ay:
                    u, v = co.x, co.y
                elif ax >= ay:
                    u, v = co.y, co.z
                else:
                    u, v = co.x, co.z
                l[uv_layer].uv = (u * 0.5 + 0.5, v * 0.5 + 0.5)

        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()

        for m in self.materials:
            mesh.materials.append(m)

        # Smooth shading for curved stylized feel (with sharp angles preserved via split/flat if requested)
        if smooth:
            mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        else:
            mesh.polygons.foreach_set("use_smooth", [False] * len(mesh.polygons))
        mesh.update()

        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        obj.location = Vector(loc)
        if parent is not None:
            obj.parent = parent
        return obj


def qa_and_export(fbx_name, expected_ground=True):
    """Runs geometry QA checks on all scene meshes and exports Unity-ready FBX."""
    bpy.context.view_layer.update()
    total_tris = 0
    objs = [o for o in bpy.data.objects if o.type == "MESH"]
    assert objs, f"No meshes in scene for {fbx_name}"
    min_z = 1e9
    max_dims = Vector((0, 0, 0))
    for o in objs:
        m = o.data
        assert len(m.uv_layers) > 0, f"{fbx_name}/{o.name} missing UV map"
        assert len(m.materials) > 0, f"{fbx_name}/{o.name} missing material"
        bm = bmesh.new()
        bm.from_mesh(m)
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        total_tris += len(bm.faces)
        # Check degenerate / inverted
        non_manifold = sum(1 for e in bm.edges if len(e.link_faces) > 2)
        if non_manifold > 0:
            print(f"  [QA WARN] {fbx_name}/{o.name}: {non_manifold} non-manifold edges")
        bm.free()
        for corner in o.bound_box:
            wc = o.matrix_world @ Vector(corner)
            min_z = min(min_z, wc.z)
        max_dims.x = max(max_dims.x, o.dimensions.x)
        max_dims.y = max(max_dims.y, o.dimensions.y)
        max_dims.z = max(max_dims.z, o.dimensions.z)

    out_path = os.path.join(OUT_DIR, fbx_name)
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_ALL",
        bake_space_transform=True,
        axis_forward="-Z",
        axis_up="Y",
        object_types={"EMPTY", "MESH"},
        use_mesh_modifiers=True,
        use_triangles=True,
        mesh_smooth_type="FACE",
        path_mode="COPY",
        embed_textures=False,
    )
    size = os.path.getsize(out_path)
    assert size > 256, f"Exported FBX too small: {out_path}"
    print(f"[OK] {fbx_name:28s} | tris={total_tris:5d} | objs={len(objs):2d} | dims=({max_dims.x:.2f},{max_dims.y:.2f},{max_dims.z:.2f}) | minZ={min_z:+.3f} | {size:,} B")
    return total_tris


# ---------------------------------------------------------------------------
# 1. SANTA HAT (Priority #1, §7-2)
# ---------------------------------------------------------------------------
def build_santa_hat():
    reset_scene()
    mb = MeshBuilder("WinterSantaHat")
    m_red = mb.mat_index("M_Winter_SantaRed", "#D91E2A", roughness=0.58)
    m_fur = mb.mat_index("M_Winter_SantaFur", "#F6F9FC", roughness=0.72)

    # Fluffy scalloped fur brim (slightly oval to hug chef head cleanly)
    mb.torus_ring(0.225, 0.056, maj_seg=20, min_seg=10, pos=(0, 0, 0.052), scale=(1.0, 1.05, 0.92), mat_idx=m_fur)
    # Subtle snow puffs around brim
    for i in range(10):
        a = (i / 10.0) * math.tau
        mb.sphere(0.058, 8, 6, pos=(math.cos(a) * 0.228, math.sin(a) * 0.238, 0.052), scale=(1.0, 1.0, 0.85), mat_idx=m_fur)

    # Iconic curved drooping crimson cone
    pts = [
        (0.0, 0.0, 0.065),
        (0.01, 0.01, 0.165),
        (0.055, 0.03, 0.275),
        (0.135, 0.055, 0.345),
        (0.225, 0.065, 0.315),
        (0.275, 0.065, 0.225),
    ]
    rads = [0.215, 0.172, 0.122, 0.075, 0.042, 0.018]
    mb.loft_curve(pts, rads, seg=14, mat_idx=m_red, cap_start=True, cap_end=True)

    # Plump white pom-pom at drooping tip
    mb.icosphere(0.064, subdivisions=2, pos=(0.285, 0.065, 0.205), mat_idx=m_fur)

    mb.build_object(ground_z0=True, center_xy=False, smooth=True)
    qa_and_export("WinterSantaHat.fbx")


# ---------------------------------------------------------------------------
# 2. CRYSTALLINE ICE BLOCK (Decision ②)
# ---------------------------------------------------------------------------
def build_ice_block():
    reset_scene()
    mb = MeshBuilder("WinterIceBlock")
    m_ice = mb.mat_index("M_Winter_IceTranslucent", "#74C8FF", roughness=0.08, metallic=0.05, alpha=0.64)
    mb.box((0.96, 0.96, 0.96), pos=(0, 0, 0.48), mat_idx=m_ice, bevel=0.08)
    mb.build_object(ground_z0=True, center_xy=True, smooth=False)
    qa_and_export("WinterIceBlock.fbx")


# ---------------------------------------------------------------------------
# 3. ICICLE CLUSTER (§7-3)
# ---------------------------------------------------------------------------
def build_icicle_cluster():
    reset_scene()
    mb = MeshBuilder("WinterIcicleCluster")
    m_ice = mb.mat_index("M_Winter_IcicleGlass", "#B5E6FF", roughness=0.06, metallic=0.05, alpha=0.72)
    # Flat top frost ridge (z = 0 at top, hanging downward to z = -1.0m)
    mb.box((0.88, 0.14, 0.07), pos=(0, 0, -0.035), mat_idx=m_ice, bevel=0.015)
    spikes = [
        (-0.34, 0.0, 0.065, 0.48),
        (-0.17, 0.01, 0.082, 0.82),
        (0.02, -0.01, 0.095, 1.00),
        (0.20, 0.01, 0.072, 0.66),
        (0.36, 0.0, 0.055, 0.42),
    ]
    for sx, sy, sr, sl in spikes:
        mb.cylinder(0.008, sr, sl, segments=6, pos=(sx, sy, -sl * 0.5), mat_idx=m_ice)
    # Keep top at z=0 so it mounts flush under eaves/cliffs!
    mb.build_object(ground_z0=False, center_xy=True, smooth=False)
    qa_and_export("WinterIcicleCluster.fbx", expected_ground=False)


# ---------------------------------------------------------------------------
# 4. CHRISTMAS MARKET STALL (§1 Decision ④, §3)
# ---------------------------------------------------------------------------
def build_market_stall():
    reset_scene()
    mb = MeshBuilder("WinterMarketStall")
    m_wood = mb.mat_index("M_Winter_TimberWarm", "#8C4A27", roughness=0.62)
    m_wood_dk = mb.mat_index("M_Winter_TimberDark", "#592D17", roughness=0.68)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#EAF3FF", roughness=0.55)
    m_roof = mb.mat_index("M_Winter_RoofBlue", "#3E6FB8", roughness=0.45)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#D92632", roughness=0.48)
    m_cream = mb.mat_index("M_Winter_CreamAwning", "#FFF1D6", roughness=0.52)
    m_glow = mb.mat_index("M_Winter_WarmGlow", "#FFD36B", roughness=0.2, emission_hex="#FFB838", emission_strength=2.2)
    m_gold = mb.mat_index("M_Winter_Gold", "#F5B82E", roughness=0.28, metallic=0.65)
    m_pine = mb.mat_index("M_Winter_PineGreen", "#1F6445", roughness=0.6)
    m_ice = mb.mat_index("M_Winter_IcicleGlass", "#C2EBFF", roughness=0.1, alpha=0.75)

    # Base counter body + warm lit interior backwall
    mb.box((2.70, 1.50, 0.88), pos=(0, 0, 0.44), mat_idx=m_wood, bevel=0.03)
    mb.box((2.82, 1.66, 0.10), pos=(0, -0.04, 0.90), mat_idx=m_wood_dk, bevel=0.02)
    mb.box((2.64, 0.16, 1.85), pos=(0, 0.68, 1.38), mat_idx=m_wood_dk, bevel=0.02)
    # Warm glowing shop interior light panel
    mb.box((2.20, 0.08, 0.72), pos=(0, 0.56, 1.48), mat_idx=m_glow)
    # 4 corner timber posts
    for px in (-1.26, 1.26):
        for py in (-0.66, 0.66):
            mb.box((0.15, 0.15, 2.02), pos=(px, py, 1.01), mat_idx=m_wood_dk, bevel=0.015)

    # Festive scalloped red & cream striped awning under front eave
    for i in range(9):
        ax = -1.16 + i * 0.29
        mb.box((0.28, 0.18, 0.20), pos=(ax, -0.84, 1.88), mat_idx=m_red if i % 2 == 0 else m_cream, bevel=0.02)

    # Pitched roof + thick snow blanket
    pitch = math.radians(24)
    mb.box((3.08, 1.24, 0.12), pos=(0, -0.44, 2.24), rot=(pitch, 0, 0), mat_idx=m_roof, bevel=0.02)
    mb.box((3.08, 1.24, 0.12), pos=(0, 0.44, 2.24), rot=(-pitch, 0, 0), mat_idx=m_roof, bevel=0.02)
    # Thick fluffy snow blanket on roof
    mb.box((3.16, 1.28, 0.19), pos=(0, -0.46, 2.38), rot=(pitch, 0, 0), mat_idx=m_snow, bevel=0.06)
    mb.box((3.16, 1.28, 0.19), pos=(0, 0.46, 2.38), rot=(-pitch, 0, 0), mat_idx=m_snow, bevel=0.06)
    # Glowing dormer lantern bar on front roof slope (iconic in holly-01!)
    mb.box((1.05, 0.22, 0.22), pos=(0, -0.45, 2.50), rot=(pitch, 0, 0), mat_idx=m_glow, bevel=0.02)

    # Display goodies on stall ledge (gingerbread cookies / pretzels)
    for gx in (-0.85, -0.30, 0.25, 0.80):
        mb.cylinder(0.13, 0.13, 0.05, 10, pos=(gx, -0.52, 0.99), rot=(math.radians(72), 0, 0), mat_idx=m_gold)
    # Mini wreath on front counter
    mb.torus_ring(0.20, 0.055, 14, 7, pos=(0, -0.78, 0.50), rot=(math.pi * 0.5, 0, 0), mat_idx=m_pine)
    mb.sphere(0.065, 8, 6, pos=(0, -0.82, 0.68), mat_idx=m_red)
    # Hanging icicles along front eave
    for ix in (-1.2, -0.6, 0.0, 0.6, 1.2):
        mb.cylinder(0.008, 0.04, 0.24, 6, pos=(ix, -0.92, 1.84), mat_idx=m_ice)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterMarketStall.fbx")


# ---------------------------------------------------------------------------
# 5. SMALL WINTER CABIN / TICKET BOOTH (§4 xmas-06, xmas-10)
# ---------------------------------------------------------------------------
def build_cabin_small():
    reset_scene()
    mb = MeshBuilder("WinterCabinSmall")
    m_wood = mb.mat_index("M_Winter_TimberWarm", "#8A4C2A", roughness=0.64)
    m_wood_dk = mb.mat_index("M_Winter_TimberDark", "#542C18", roughness=0.68)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#EAF3FF", roughness=0.55)
    m_brick = mb.mat_index("M_Winter_Brick", "#A24234", roughness=0.7)
    m_glow = mb.mat_index("M_Winter_WarmGlow", "#FFD470", roughness=0.2, emission_hex="#FFBA3E", emission_strength=2.2)
    m_pine = mb.mat_index("M_Winter_PineGreen", "#1F6445", roughness=0.6)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#D92632", roughness=0.48)

    mb.box((2.10, 1.70, 1.65), pos=(0, 0, 0.825), mat_idx=m_wood, bevel=0.04)
    # Corner logs
    for cx in (-1.04, 1.04):
        for cy in (-0.84, 0.84):
            mb.cylinder(0.11, 0.11, 1.70, 8, pos=(cx, cy, 0.85), mat_idx=m_wood_dk)
    # Glowing paned front window
    mb.box((0.92, 0.10, 0.68), pos=(0, -0.84, 0.98), mat_idx=m_glow, bevel=0.015)
    mb.box((1.02, 0.14, 0.08), pos=(0, -0.88, 0.62), mat_idx=m_wood_dk, bevel=0.015)
    mb.box((0.06, 0.12, 0.68), pos=(0, -0.87, 0.98), mat_idx=m_wood_dk)
    mb.box((0.92, 0.12, 0.06), pos=(0, -0.87, 0.98), mat_idx=m_wood_dk)

    # Steep snowy alpine gable roof
    pitch = math.radians(34)
    mb.box((2.46, 1.38, 0.14), pos=(0, -0.48, 2.02), rot=(pitch, 0, 0), mat_idx=m_wood_dk, bevel=0.02)
    mb.box((2.46, 1.38, 0.14), pos=(0, 0.48, 2.02), rot=(-pitch, 0, 0), mat_idx=m_wood_dk, bevel=0.02)
    mb.box((2.54, 1.44, 0.22), pos=(0, -0.50, 2.18), rot=(pitch, 0, 0), mat_idx=m_snow, bevel=0.07)
    mb.box((2.54, 1.44, 0.22), pos=(0, 0.50, 2.18), rot=(-pitch, 0, 0), mat_idx=m_snow, bevel=0.07)
    # Brick chimney + snow cap
    mb.box((0.40, 0.40, 0.85), pos=(0.68, 0.35, 2.38), mat_idx=m_brick, bevel=0.02)
    mb.box((0.48, 0.48, 0.14), pos=(0.68, 0.35, 2.84), mat_idx=m_snow, bevel=0.04)
    # Wreath above window
    mb.torus_ring(0.18, 0.05, 14, 6, pos=(0, -0.88, 1.54), rot=(math.pi * 0.5, 0, 0), mat_idx=m_pine)
    mb.sphere(0.055, 8, 6, pos=(0, -0.92, 1.70), mat_idx=m_red)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterCabinSmall.fbx")


# ---------------------------------------------------------------------------
# 6. SNOW-LADEN PINE TREE (§2-3)
# ---------------------------------------------------------------------------
def build_pine_tree_snow():
    reset_scene()
    mb = MeshBuilder("WinterPineTreeSnow")
    m_trunk = mb.mat_index("M_Winter_Bark", "#633820", roughness=0.78)
    m_pine = mb.mat_index("M_Winter_PineDeep", "#1C5A44", roughness=0.62)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#EAF3FF", roughness=0.52)

    mb.cylinder(0.20, 0.14, 0.72, 8, pos=(0, 0, 0.36), mat_idx=m_trunk)
    tiers = [
        (0.95, 0.84, 0.20, 0.78),
        (1.48, 0.68, 0.14, 0.72),
        (1.96, 0.50, 0.08, 0.65),
        (2.38, 0.32, 0.02, 0.56),
    ]
    for tz, r1, r2, h in tiers:
        mb.cylinder(r1, r2, h, 9, pos=(0, 0, tz), mat_idx=m_pine)
        # Thick sculpted snow mantle sitting slightly higher on each pine bough
        mb.cylinder(r1 * 0.96, r2 * 0.90, h * 0.52, 9, pos=(0, 0, tz + h * 0.26), mat_idx=m_snow)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterPineTreeSnow.fbx")


# ---------------------------------------------------------------------------
# 7. HERO DECORATED CHRISTMAS TREE (§2-3, §3, §4)
# ---------------------------------------------------------------------------
def build_decorated_tree():
    reset_scene()
    mb = MeshBuilder("WinterDecoratedTree")
    m_trunk = mb.mat_index("M_Winter_Bark", "#5E351E", roughness=0.78)
    m_pine = mb.mat_index("M_Winter_PineRich", "#1B6B46", roughness=0.58)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#ECF4FF", roughness=0.50)
    m_red = mb.mat_index("M_Winter_OrnRed", "#F02838", roughness=0.22, metallic=0.2, emission_hex="#FF2E42", emission_strength=1.1)
    m_gold = mb.mat_index("M_Winter_OrnGold", "#FFD03B", roughness=0.18, metallic=0.6, emission_hex="#FFC826", emission_strength=1.4)
    m_cyan = mb.mat_index("M_Winter_OrnCyan", "#3CE3FF", roughness=0.20, metallic=0.2, emission_hex="#33D9FF", emission_strength=1.2)
    m_pink = mb.mat_index("M_Winter_OrnPink", "#FF4CD2", roughness=0.20, metallic=0.2, emission_hex="#FF47CC", emission_strength=1.1)
    m_bow = mb.mat_index("M_Winter_RibbonRed", "#E0222E", roughness=0.40)

    mb.cylinder(0.24, 0.18, 0.72, 10, pos=(0, 0, 0.36), mat_idx=m_trunk)
    tiers = [
        (0.95, 1.15, 0.34, 0.92),
        (1.56, 0.92, 0.25, 0.85),
        (2.12, 0.70, 0.18, 0.78),
        (2.62, 0.48, 0.10, 0.68),
        (3.04, 0.28, 0.02, 0.56),
    ]
    orn_mats = [m_red, m_gold, m_cyan, m_pink]
    for ti, (tz, r1, r2, h) in enumerate(tiers):
        mb.cylinder(r1, r2, h, 10, pos=(0, 0, tz), mat_idx=m_pine)
        mb.cylinder(r1 * 0.92, r2 * 0.85, h * 0.38, 10, pos=(0, 0, tz + h * 0.32), mat_idx=m_snow)
        # Golden tinsel garland ring
        mb.torus_ring((r1 + r2) * 0.52, 0.032, 16, 6, pos=(0, 0, tz - h * 0.12), mat_idx=m_gold)
        # Multi-colored glowing bulbs around each tier
        n_bulbs = max(4, 8 - ti)
        for bi in range(n_bulbs):
            a = (bi / n_bulbs) * math.tau + ti * 0.5
            br = r1 * 0.86
            mb.sphere(0.075, 8, 6, pos=(math.cos(a) * br, math.sin(a) * br, tz - h * 0.22), mat_idx=orn_mats[(bi + ti) % 4])

    # Giant red bow near front-upper tier (iconic in holly-03 & glacier-01!)
    mb.sphere(0.11, 8, 6, pos=(0, -0.56, 2.38), mat_idx=m_bow)
    mb.sphere(0.16, 8, 6, pos=(-0.22, -0.56, 2.40), scale=(1.2, 0.55, 0.85), mat_idx=m_bow)
    mb.sphere(0.16, 8, 6, pos=(0.22, -0.56, 2.40), scale=(1.2, 0.55, 0.85), mat_idx=m_bow)

    # Golden 5-point star topper
    mb.star_prism(0.32, 0.14, 0.12, 5, pos=(0, 0, 3.52), mat_idx=m_gold)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterDecoratedTree.fbx")


# ---------------------------------------------------------------------------
# 8. SNOWMAN WITH TOP HAT & SCARF (§2-3)
# ---------------------------------------------------------------------------
def build_snowman():
    reset_scene()
    mb = MeshBuilder("WinterSnowman")
    m_snow = mb.mat_index("M_Winter_SnowBright", "#F0F6FF", roughness=0.52)
    m_hat = mb.mat_index("M_Winter_Charcoal", "#242830", roughness=0.55)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#DC2430", roughness=0.46)
    m_carrot = mb.mat_index("M_Winter_Carrot", "#F2741F", roughness=0.45)
    m_wood = mb.mat_index("M_Winter_Bark", "#5A331C", roughness=0.75)

    mb.sphere(0.42, 14, 10, pos=(0, 0, 0.36), scale=(1.0, 1.0, 0.88), mat_idx=m_snow)
    mb.sphere(0.31, 14, 10, pos=(0, 0, 0.84), scale=(1.0, 1.0, 0.90), mat_idx=m_snow)
    mb.sphere(0.22, 12, 10, pos=(0, 0, 1.24), mat_idx=m_snow)
    # Scarf around neck
    mb.torus_ring(0.22, 0.052, 14, 6, pos=(0, 0, 1.04), mat_idx=m_red)
    mb.box((0.09, 0.04, 0.30), pos=(0.14, -0.22, 0.88), rot=(0.18, 0.12, 0.2), mat_idx=m_red, bevel=0.01)
    # Carrot nose (facing -Y front)
    mb.cylinder(0.042, 0.008, 0.22, 8, pos=(0, -0.30, 1.24), rot=(math.pi * 0.5, 0, 0), mat_idx=m_carrot)
    # Coal eyes & buttons
    for ex in (-0.08, 0.08):
        mb.sphere(0.028, 6, 5, pos=(ex, -0.20, 1.30), mat_idx=m_hat)
    for bz in (0.72, 0.86, 0.97):
        mb.sphere(0.028, 6, 5, pos=(0, -0.295, bz), mat_idx=m_hat)
    # Top hat
    mb.cylinder(0.25, 0.25, 0.04, 14, pos=(0, 0, 1.44), mat_idx=m_hat)
    mb.cylinder(0.16, 0.18, 0.28, 14, pos=(0, 0, 1.59), mat_idx=m_hat)
    mb.cylinder(0.172, 0.172, 0.06, 14, pos=(0, 0, 1.49), mat_idx=m_red)
    # Stick arms
    for side in (-1, 1):
        mb.cylinder(0.022, 0.015, 0.48, 6, pos=(side * 0.44, 0, 0.94), rot=(0, side * 1.12, 0), mat_idx=m_wood)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterSnowman.fbx")


# ---------------------------------------------------------------------------
# 9. GIFT BOX SET (3 variants in one FBX)
# ---------------------------------------------------------------------------
def build_gift_box_set():
    reset_scene()
    specs = [
        ("GiftBox_RedCube", (0.52, 0.52, 0.48), "#D92632", "#F7C531", (-0.8, 0, 0), False),
        ("GiftBox_GreenTall", (0.44, 0.44, 0.64), "#238A4C", "#E02634", (0.0, 0, 0), False),
        ("GiftBox_BlueRound", (0.50, 0.50, 0.44), "#2B74D9", "#FFD23F", (0.8, 0, 0), True),
    ]
    for name, (sx, sy, sz), box_hex, rib_hex, loc, is_round in specs:
        mb = MeshBuilder(name)
        m_box = mb.mat_index(f"M_Winter_{name}_Wrap", box_hex, roughness=0.40)
        m_rib = mb.mat_index(f"M_Winter_{name}_Rib", rib_hex, roughness=0.25, metallic=0.35)
        if is_round:
            mb.cylinder(sx * 0.5, sx * 0.5, sz * 0.84, 14, pos=(0, 0, sz * 0.42), mat_idx=m_box)
            mb.cylinder(sx * 0.54, sx * 0.54, sz * 0.22, 14, pos=(0, 0, sz * 0.89), mat_idx=m_box)
        else:
            mb.box((sx, sy, sz * 0.84), pos=(0, 0, sz * 0.42), mat_idx=m_box, bevel=0.025)
            mb.box((sx + 0.05, sy + 0.05, sz * 0.22), pos=(0, 0, sz * 0.89), mat_idx=m_box, bevel=0.02)
        # Crossed ribbons
        mb.box((sx + 0.07, 0.08, sz + 0.03), pos=(0, 0, sz * 0.51), mat_idx=m_rib, bevel=0.01)
        mb.box((0.08, sy + 0.07, sz + 0.03), pos=(0, 0, sz * 0.51), mat_idx=m_rib, bevel=0.01)
        # Bow loops on top
        mb.sphere(0.06, 8, 6, pos=(0, 0, sz + 0.05), mat_idx=m_rib)
        for bx, by in ((-0.10, 0), (0.10, 0), (0, -0.10), (0, 0.10)):
            mb.sphere(0.075, 8, 6, pos=(bx, by, sz + 0.07), scale=(1.2 if bx else 0.7, 1.2 if by else 0.7, 0.65), mat_idx=m_rib)
        mb.build_object(ground_z0=True, center_xy=True, smooth=True, loc=loc)
    qa_and_export("WinterGiftBoxSet.fbx")


# ---------------------------------------------------------------------------
# 10. SANTA TOY SACK (§7-4: height ~1.05m, dia <= 1.0m, <= 2k tris)
# ---------------------------------------------------------------------------
def build_santa_toy_sack():
    reset_scene()
    mb = MeshBuilder("WinterSantaToySack")
    m_sack = mb.mat_index("M_Winter_SackRed", "#B8222C", roughness=0.72)
    m_cord = mb.mat_index("M_Winter_GoldCord", "#E8B938", roughness=0.42)
    m_g1 = mb.mat_index("M_Winter_ToyGreen", "#279954", roughness=0.38)
    m_g2 = mb.mat_index("M_Winter_ToyBlue", "#2E78DB", roughness=0.38)
    m_g3 = mb.mat_index("M_Winter_ToyGold", "#F5BE32", roughness=0.32)
    m_wht = mb.mat_index("M_Winter_SnowBright", "#F6F9FC", roughness=0.45)

    # Bulging soft sack body via loft
    pts = [(0, 0, 0.02), (0, 0, 0.24), (0, 0, 0.50), (0, 0, 0.68), (0, 0, 0.79)]
    rads = [0.36, 0.45, 0.40, 0.25, 0.31]
    mb.loft_curve(pts, rads, seg=14, mat_idx=m_sack, cap_start=True, cap_end=True)
    # Golden cinch rope around neck
    mb.torus_ring(0.255, 0.036, 16, 6, pos=(0, 0, 0.67), mat_idx=m_cord)
    # Peeking gifts + candy cane sticking out top
    mb.box((0.26, 0.24, 0.28), pos=(-0.10, -0.04, 0.88), rot=(0.15, -0.22, 0.3), mat_idx=m_g1, bevel=0.02)
    mb.box((0.22, 0.22, 0.26), pos=(0.12, 0.05, 0.90), rot=(-0.18, 0.25, -0.4), mat_idx=m_g2, bevel=0.02)
    mb.box((0.18, 0.18, 0.20), pos=(0.02, -0.14, 0.84), rot=(0.30, 0.10, 0.15), mat_idx=m_g3, bevel=0.015)
    mb.cylinder(0.035, 0.035, 0.34, 8, pos=(-0.16, 0.10, 0.96), rot=(0.2, -0.35, 0), mat_idx=m_wht)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterSantaToySack.fbx")


# ---------------------------------------------------------------------------
# 11. STORYBOOK SANTA NPC (§7-6: 1.75m tall, static background NPC)
# ---------------------------------------------------------------------------
def build_santa_npc():
    reset_scene()
    mb = MeshBuilder("WinterSantaNpc")
    m_red = mb.mat_index("M_Winter_SantaRed", "#D6202C", roughness=0.55)
    m_fur = mb.mat_index("M_Winter_SantaFur", "#F6F9FC", roughness=0.70)
    m_skin = mb.mat_index("M_Winter_Skin", "#F7C4A4", roughness=0.55)
    m_blk = mb.mat_index("M_Winter_LeatherDark", "#1F2229", roughness=0.45)
    m_gold = mb.mat_index("M_Winter_Gold", "#F5BD33", roughness=0.25, metallic=0.70)

    # Boots
    for sx in (-0.17, 0.17):
        mb.cylinder(0.11, 0.10, 0.34, 10, pos=(sx, 0.0, 0.17), mat_idx=m_blk)
        mb.sphere(0.11, 8, 6, pos=(sx, -0.07, 0.09), scale=(0.95, 1.25, 0.72), mat_idx=m_blk)
    # Plump crimson coat + white fur hem
    mb.cylinder(0.42, 0.31, 0.78, 14, pos=(0, 0, 0.74), mat_idx=m_red)
    mb.torus_ring(0.41, 0.06, 16, 6, pos=(0, 0, 0.36), mat_idx=m_fur)
    mb.box((0.12, 0.06, 0.72), pos=(0, -0.36, 0.74), mat_idx=m_fur, bevel=0.015)
    # Black belt + gold buckle
    mb.cylinder(0.385, 0.385, 0.12, 14, pos=(0, 0, 0.68), mat_idx=m_blk)
    mb.box((0.17, 0.07, 0.15), pos=(0, -0.39, 0.68), mat_idx=m_gold, bevel=0.015)
    # Arms (right arm raised waving warmly!)
    mb.cylinder(0.10, 0.09, 0.44, 10, pos=(-0.44, -0.02, 0.90), rot=(0.15, 0.42, 0), mat_idx=m_red)
    mb.sphere(0.085, 8, 6, pos=(-0.54, -0.05, 0.70), mat_idx=m_blk)
    mb.cylinder(0.10, 0.09, 0.44, 10, pos=(0.45, -0.06, 1.18), rot=(-0.25, -0.78, 0), mat_idx=m_red)
    mb.sphere(0.09, 8, 6, pos=(0.62, -0.14, 1.34), mat_idx=m_blk)
    # Head + rosy cheeks + fluffy beard + mustache
    mb.sphere(0.24, 12, 10, pos=(0, 0, 1.34), mat_idx=m_skin)
    mb.sphere(0.045, 8, 6, pos=(0, -0.23, 1.34), mat_idx=m_red)
    # Beard cluster
    mb.sphere(0.22, 10, 8, pos=(0, -0.14, 1.17), scale=(1.1, 0.75, 1.15), mat_idx=m_fur)
    mb.sphere(0.11, 8, 6, pos=(-0.10, -0.23, 1.27), scale=(1.2, 0.65, 0.65), mat_idx=m_fur)
    mb.sphere(0.11, 8, 6, pos=(0.10, -0.23, 1.27), scale=(1.2, 0.65, 0.65), mat_idx=m_fur)
    # Eyes
    for ex in (-0.08, 0.08):
        mb.sphere(0.026, 6, 5, pos=(ex, -0.21, 1.40), mat_idx=m_blk)
    # Santa hat on head (top reaches ~1.76m)
    mb.torus_ring(0.23, 0.055, 16, 8, pos=(0, 0, 1.50), mat_idx=m_fur)
    mb.loft_curve([(0, 0, 1.52), (0.04, 0.02, 1.66), (0.14, 0.05, 1.74), (0.24, 0.06, 1.62)], [0.21, 0.14, 0.07, 0.02], seg=12, mat_idx=m_red)
    mb.sphere(0.06, 8, 6, pos=(0.26, 0.06, 1.60), mat_idx=m_fur)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterSantaNpc.fbx")


# ---------------------------------------------------------------------------
# 12. REINDEER (xmas-10 finale background)
# ---------------------------------------------------------------------------
def build_reindeer():
    reset_scene()
    mb = MeshBuilder("WinterReindeer")
    m_coat = mb.mat_index("M_Winter_DeerBrown", "#8E5734", roughness=0.62)
    m_belly = mb.mat_index("M_Winter_DeerCream", "#E8CFA8", roughness=0.65)
    m_antler = mb.mat_index("M_Winter_Antler", "#C9A574", roughness=0.58)
    m_hoof = mb.mat_index("M_Winter_Charcoal", "#2A2422", roughness=0.55)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#E6222E", roughness=0.30, emission_hex="#FF2B38", emission_strength=0.6)
    m_gold = mb.mat_index("M_Winter_Gold", "#F7C434", roughness=0.22, metallic=0.75)

    # Torso + chest ruff
    mb.sphere(0.34, 12, 10, pos=(0, 0.05, 0.78), scale=(0.82, 1.48, 0.86), mat_idx=m_coat)
    mb.sphere(0.24, 10, 8, pos=(0, -0.34, 0.80), scale=(0.95, 0.8, 1.0), mat_idx=m_belly)
    # 4 Legs + hooves
    for lx in (-0.18, 0.18):
        for ly in (-0.30, 0.34):
            mb.cylinder(0.055, 0.07, 0.62, 8, pos=(lx, ly, 0.34), mat_idx=m_coat)
            mb.cylinder(0.06, 0.055, 0.10, 8, pos=(lx, ly, 0.05), mat_idx=m_hoof)
    # Neck + head + snout + glowing red Rudolph nose!
    mb.cylinder(0.14, 0.11, 0.44, 10, pos=(0, -0.38, 1.06), rot=(0.35, 0, 0), mat_idx=m_coat)
    mb.sphere(0.17, 10, 8, pos=(0, -0.52, 1.28), scale=(0.95, 1.25, 0.92), mat_idx=m_coat)
    mb.sphere(0.055, 8, 6, pos=(0, -0.73, 1.27), mat_idx=m_red)
    for ex in (-0.10, 0.10):
        mb.sphere(0.025, 6, 5, pos=(ex, -0.60, 1.35), mat_idx=m_hoof)
    # Red collar + gold jingle bell
    mb.torus_ring(0.15, 0.038, 14, 6, pos=(0, -0.36, 0.96), rot=(0.35, 0, 0), mat_idx=m_red)
    mb.sphere(0.06, 8, 6, pos=(0, -0.51, 0.89), mat_idx=m_gold)
    # Branching antlers
    for sx in (-1, 1):
        mb.cylinder(0.025, 0.018, 0.42, 6, pos=(sx * 0.14, -0.44, 1.54), rot=(-0.2, sx * 0.42, 0), mat_idx=m_antler)
        mb.cylinder(0.018, 0.012, 0.22, 6, pos=(sx * 0.22, -0.48, 1.62), rot=(0.45, sx * 0.2, 0), mat_idx=m_antler)
        mb.cylinder(0.016, 0.010, 0.18, 6, pos=(sx * 0.28, -0.40, 1.68), rot=(-0.3, sx * 0.8, 0), mat_idx=m_antler)
    # Cute tail
    mb.sphere(0.08, 8, 6, pos=(0, 0.54, 0.88), scale=(0.8, 1.2, 0.9), mat_idx=m_belly)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterReindeer.fbx")


# ---------------------------------------------------------------------------
# 13. CANDY CANES (Red & Green pair)
# ---------------------------------------------------------------------------
def build_candy_cane():
    reset_scene()
    for name, stripe_hex, loc_x in (("CandyCane_Red", "#E6222E", -0.35), ("CandyCane_Green", "#22A854", 0.35)):
        mb = MeshBuilder(name)
        m_w = mb.mat_index("M_Winter_CandyWhite", "#FAFCFF", roughness=0.22)
        m_c = mb.mat_index(f"M_Winter_{name}_Stripe", stripe_hex, roughness=0.22)
        # Alternating striped straight shaft
        for i in range(8):
            mb.cylinder(0.075, 0.075, 0.135, 10, pos=(0, 0, 0.068 + i * 0.132), mat_idx=m_c if i % 2 == 0 else m_w)
        # Hook arc on top
        hook_pts = []
        for i in range(9):
            a = (i / 8.0) * math.pi
            hook_pts.append((0.18 - math.cos(a) * 0.18, 0, 1.08 + math.sin(a) * 0.20))
        for i in range(len(hook_pts) - 1):
            mb.loft_curve([hook_pts[i], hook_pts[i + 1]], [0.075, 0.075], seg=10, mat_idx=m_c if i % 2 == 0 else m_w)
        mb.build_object(ground_z0=True, center_xy=True, smooth=True, loc=(loc_x, 0, 0))
    qa_and_export("WinterCandyCane.fbx")


# ---------------------------------------------------------------------------
# 14. WINTER STREET LAMP WITH GLOWING LANTERN & BOW
# ---------------------------------------------------------------------------
def build_street_lamp():
    reset_scene()
    mb = MeshBuilder("WinterStreetLamp")
    m_iron = mb.mat_index("M_Winter_WroughtIron", "#2C3340", roughness=0.42, metallic=0.65)
    m_glow = mb.mat_index("M_Winter_LampGlow", "#FFE082", roughness=0.15, emission_hex="#FFC145", emission_strength=3.0)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#ECF4FF", roughness=0.52)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#DF2432", roughness=0.45)

    mb.cylinder(0.24, 0.14, 0.28, 8, pos=(0, 0, 0.14), mat_idx=m_iron)
    mb.cylinder(0.06, 0.048, 1.68, 8, pos=(0, 0, 1.05), mat_idx=m_iron)
    # Lantern housing
    mb.cylinder(0.12, 0.20, 0.34, 6, pos=(0, 0, 2.04), mat_idx=m_glow)
    mb.cylinder(0.24, 0.04, 0.20, 6, pos=(0, 0, 2.30), mat_idx=m_iron)
    mb.cylinder(0.25, 0.06, 0.12, 6, pos=(0, 0, 2.36), mat_idx=m_snow)
    # Festive bow tied on post
    mb.sphere(0.08, 8, 6, pos=(0, -0.08, 1.56), mat_idx=m_red)
    mb.sphere(0.11, 8, 6, pos=(-0.14, -0.09, 1.57), scale=(1.2, 0.5, 0.75), mat_idx=m_red)
    mb.sphere(0.11, 8, 6, pos=(0.14, -0.09, 1.57), scale=(1.2, 0.5, 0.75), mat_idx=m_red)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterStreetLamp.fbx")


# ---------------------------------------------------------------------------
# 15. WREATH & STOCKINGS (§7-5 fireplace wall-decor substitute)
# ---------------------------------------------------------------------------
def build_wreath_and_sock():
    reset_scene()
    # Wreath
    mb = MeshBuilder("Wreath_Decorated")
    m_pine = mb.mat_index("M_Winter_PineRich", "#1E6B47", roughness=0.58)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#E02430", roughness=0.40)
    m_gold = mb.mat_index("M_Winter_Gold", "#F5BE32", roughness=0.25, metallic=0.6)
    mb.torus_ring(0.32, 0.10, 18, 8, pos=(0, 0, 0.42), rot=(math.pi * 0.5, 0, 0), mat_idx=m_pine)
    for i in range(8):
        a = (i / 8.0) * math.tau
        mb.sphere(0.04, 6, 5, pos=(math.cos(a) * 0.32, -0.09, 0.42 + math.sin(a) * 0.32), mat_idx=m_red if i % 2 == 0 else m_gold)
    mb.sphere(0.08, 8, 6, pos=(0, -0.10, 0.72), mat_idx=m_red)
    mb.sphere(0.12, 8, 6, pos=(-0.14, -0.10, 0.74), scale=(1.2, 0.5, 0.75), mat_idx=m_red)
    mb.sphere(0.12, 8, 6, pos=(0.14, -0.10, 0.74), scale=(1.2, 0.5, 0.75), mat_idx=m_red)
    mb.build_object(ground_z0=True, center_xy=True, smooth=True, loc=(-0.7, 0, 0))

    # Red & Green Stockings
    for sname, scol, lx in (("Sock_Red", "#DC222E", 0.2), ("Sock_Green", "#228E4C", 0.75)):
        ms = MeshBuilder(sname)
        mc = ms.mat_index(f"M_Winter_{sname}", scol, roughness=0.62)
        mf = ms.mat_index("M_Winter_SantaFur", "#F6F9FC", roughness=0.70)
        ms.cylinder(0.10, 0.11, 0.36, 10, pos=(0, 0, 0.28), mat_idx=mc)
        ms.sphere(0.11, 10, 8, pos=(0.08, 0, 0.10), scale=(1.45, 0.95, 0.85), mat_idx=mc)
        ms.cylinder(0.125, 0.125, 0.11, 10, pos=(0, 0, 0.48), mat_idx=mf)
        ms.build_object(ground_z0=True, center_xy=True, smooth=True, loc=(lx, 0, 0))
    qa_and_export("WinterWreathAndSock.fbx")


# ---------------------------------------------------------------------------
# 16. HOLIDAY TOY TRAIN (xmas-01 stall display & xmas-10 perimeter loop!)
# ---------------------------------------------------------------------------
def build_toy_train():
    reset_scene()
    mb = MeshBuilder("WinterToyTrain")
    m_red = mb.mat_index("M_Winter_HolidayRed", "#DC2430", roughness=0.35)
    m_grn = mb.mat_index("M_Winter_TrainGreen", "#1D7F4A", roughness=0.38)
    m_gld = mb.mat_index("M_Winter_Gold", "#F5BF34", roughness=0.25, metallic=0.65)
    m_blk = mb.mat_index("M_Winter_Charcoal", "#242830", roughness=0.45)
    m_blu = mb.mat_index("M_Winter_ToyBlue", "#2E78DB", roughness=0.35)

    # Locomotive
    mb.box((0.52, 1.05, 0.20), pos=(0, 0, 0.18), mat_idx=m_blk, bevel=0.02)
    mb.cylinder(0.22, 0.22, 0.62, 12, pos=(0, -0.18, 0.44), rot=(math.pi * 0.5, 0, 0), mat_idx=m_red)
    mb.box((0.50, 0.40, 0.52), pos=(0, 0.30, 0.52), mat_idx=m_grn, bevel=0.02)
    mb.box((0.56, 0.48, 0.08), pos=(0, 0.30, 0.80), mat_idx=m_red, bevel=0.02)
    mb.cylinder(0.06, 0.09, 0.28, 10, pos=(0, -0.34, 0.72), mat_idx=m_gld)
    for wx in (-0.28, 0.28):
        for wy in (-0.30, 0.05, 0.34):
            mb.cylinder(0.12, 0.12, 0.06, 10, pos=(wx, wy, 0.12), rot=(0, math.pi * 0.5, 0), mat_idx=m_gld)
    # Gift wagon behind locomotive
    mb.box((0.46, 0.74, 0.16), pos=(0, 1.08, 0.18), mat_idx=m_grn, bevel=0.02)
    mb.box((0.30, 0.30, 0.28), pos=(0, 0.94, 0.38), mat_idx=m_blu, bevel=0.02)
    mb.box((0.24, 0.24, 0.24), pos=(0, 1.24, 0.36), mat_idx=m_gld, bevel=0.02)
    for wx in (-0.25, 0.25):
        for wy in (0.86, 1.28):
            mb.cylinder(0.11, 0.11, 0.05, 10, pos=(wx, wy, 0.11), rot=(0, math.pi * 0.5, 0), mat_idx=m_blk)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterToyTrain.fbx")


# ---------------------------------------------------------------------------
# 17. SNOW BUNKER BARRIER WITH RED RIBBON (iconic in xmas-06 glacier-01!)
# ---------------------------------------------------------------------------
def build_snow_bunker():
    reset_scene()
    mb = MeshBuilder("WinterSnowBunker")
    m_hay = mb.mat_index("M_Winter_HayWarm", "#D48832", roughness=0.72)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#ECF4FF", roughness=0.52)
    m_red = mb.mat_index("M_Winter_HolidayRed", "#E02430", roughness=0.40)

    mb.box((1.12, 0.80, 0.72), pos=(0, 0, 0.36), mat_idx=m_hay, bevel=0.08)
    mb.box((1.16, 0.84, 0.24), pos=(0, 0, 0.74), mat_idx=m_snow, bevel=0.09)
    # Big crimson holiday bow on front
    mb.sphere(0.09, 8, 6, pos=(0, -0.43, 0.44), mat_idx=m_red)
    mb.sphere(0.15, 8, 6, pos=(-0.18, -0.44, 0.46), scale=(1.2, 0.45, 0.78), mat_idx=m_red)
    mb.sphere(0.15, 8, 6, pos=(0.18, -0.44, 0.46), scale=(1.2, 0.45, 0.78), mat_idx=m_red)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterSnowBunker.fbx")


# ---------------------------------------------------------------------------
# 18. WINTER CHEF CANNON (xmas-10 glacier-05 — §1 Decision ③)
# ---------------------------------------------------------------------------
def build_cannon():
    reset_scene()
    mb = MeshBuilder("WinterCannon")
    m_blu = mb.mat_index("M_Winter_CannonBlue", "#2E6FD9", roughness=0.34, metallic=0.25)
    m_red = mb.mat_index("M_Winter_CannonRed", "#E02634", roughness=0.36, metallic=0.15)
    m_gld = mb.mat_index("M_Winter_BrassGold", "#F0B832", roughness=0.25, metallic=0.75)
    m_wood = mb.mat_index("M_Winter_TimberWarm", "#7F4423", roughness=0.65)
    m_blk = mb.mat_index("M_Winter_Charcoal", "#1D2028", roughness=0.55)

    # Sturdy timber carriage & wheels
    mb.box((0.76, 1.05, 0.28), pos=(0, 0, 0.26), mat_idx=m_wood, bevel=0.03)
    for wx in (-0.42, 0.42):
        for wy in (-0.28, 0.28):
            mb.cylinder(0.22, 0.22, 0.08, 12, pos=(wx, wy, 0.22), rot=(0, math.pi * 0.5, 0), mat_idx=m_wood)
            mb.cylinder(0.08, 0.08, 0.10, 8, pos=(wx, wy, 0.22), rot=(0, math.pi * 0.5, 0), mat_idx=m_gld)

    # Tilted festive striped barrel aiming -Y (Unity +Z) and up at 32 deg
    tilt = math.radians(58)  # cylinder axis is Z, rotate +58 deg around X -> points -Y and +Z!
    mb.cylinder(0.30, 0.34, 0.36, 14, pos=(0, 0.14, 0.62), rot=(tilt, 0, 0), mat_idx=m_blu)
    mb.cylinder(0.34, 0.32, 0.34, 14, pos=(0, -0.14, 0.80), rot=(tilt, 0, 0), mat_idx=m_red)
    mb.cylinder(0.32, 0.29, 0.34, 14, pos=(0, -0.42, 0.98), rot=(tilt, 0, 0), mat_idx=m_blu)
    # Flared brass muzzle lip & dark bore
    mb.torus_ring(0.30, 0.06, 16, 8, pos=(0, -0.58, 1.08), rot=(tilt, 0, 0), mat_idx=m_gld)
    mb.cylinder(0.24, 0.24, 0.06, 14, pos=(0, -0.56, 1.06), rot=(tilt, 0, 0), mat_idx=m_blk)
    # Rear breech dome + fuse knob
    mb.sphere(0.29, 12, 8, pos=(0, 0.30, 0.52), mat_idx=m_red)
    mb.sphere(0.09, 8, 6, pos=(0, 0.54, 0.36), mat_idx=m_gld)

    mb.build_object(ground_z0=True, center_xy=False, smooth=True)
    qa_and_export("WinterCannon.fbx")


# ---------------------------------------------------------------------------
# 19. WINTER RETURN PORTAL ARCH (xmas-10 glacier-05)
# ---------------------------------------------------------------------------
def build_portal_arch():
    reset_scene()
    mb = MeshBuilder("WinterPortalArch")
    m_wood = mb.mat_index("M_Winter_TimberWarm", "#7A4222", roughness=0.62)
    m_snow = mb.mat_index("M_Winter_SnowBright", "#ECF4FF", roughness=0.50)
    m_gold = mb.mat_index("M_Winter_BrassGold", "#EBB634", roughness=0.28, metallic=0.65)
    m_port = mb.mat_index("M_Winter_PortalCyan", "#3CEEFF", roughness=0.12, emission_hex="#24E3FF", emission_strength=2.8, alpha=0.88)

    # Timber frame posts + snowy lintel
    mb.box((0.24, 0.32, 1.85), pos=(-0.62, 0, 0.925), mat_idx=m_wood, bevel=0.03)
    mb.box((0.24, 0.32, 1.85), pos=(0.62, 0, 0.925), mat_idx=m_wood, bevel=0.03)
    mb.box((1.58, 0.42, 0.28), pos=(0, 0, 1.94), mat_idx=m_wood, bevel=0.03)
    mb.box((1.66, 0.46, 0.16), pos=(0, 0, 2.12), mat_idx=m_snow, bevel=0.05)
    # Glowing oval portal mirror rim + swirling cyan core
    mb.torus_ring(0.54, 0.075, 18, 8, pos=(0, 0, 0.98), rot=(math.pi * 0.5, 0, 0), scale=(0.88, 1.0, 1.28), mat_idx=m_gold)
    mb.cylinder(0.46, 0.46, 0.06, 16, pos=(0, 0, 0.98), rot=(math.pi * 0.5, 0, 0), scale=(0.88, 1.28, 1.0), mat_idx=m_port)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterPortalArch.fbx")


# ---------------------------------------------------------------------------
# 20. INGREDIENT BACKPACK (xmas-08 glacier-03)
# ---------------------------------------------------------------------------
def build_backpack():
    reset_scene()
    mb = MeshBuilder("WinterBackpack")
    m_pack = mb.mat_index("M_Winter_CanvasTan", "#B58746", roughness=0.68)
    m_flap = mb.mat_index("M_Winter_LeatherBrown", "#7C4E28", roughness=0.58)
    m_gld = mb.mat_index("M_Winter_BrassGold", "#F0BD38", roughness=0.26, metallic=0.70)

    # Main canvas pack body
    mb.box((0.46, 0.28, 0.52), pos=(0, 0, 0.26), mat_idx=m_pack, bevel=0.06)
    # Top leather lid flap
    mb.box((0.48, 0.30, 0.14), pos=(0, -0.01, 0.48), mat_idx=m_flap, bevel=0.04)
    # Twin side pockets + front pocket
    mb.box((0.10, 0.18, 0.24), pos=(-0.26, 0, 0.20), mat_idx=m_flap, bevel=0.025)
    mb.box((0.10, 0.18, 0.24), pos=(0.26, 0, 0.20), mat_idx=m_flap, bevel=0.025)
    mb.box((0.28, 0.10, 0.20), pos=(0, -0.16, 0.20), mat_idx=m_flap, bevel=0.025)
    # Leather straps & brass buckles
    for sx in (-0.11, 0.11):
        mb.box((0.055, 0.04, 0.32), pos=(sx, -0.15, 0.36), mat_idx=m_flap)
        mb.box((0.075, 0.05, 0.07), pos=(sx, -0.16, 0.32), mat_idx=m_gld, bevel=0.01)

    mb.build_object(ground_z0=True, center_xy=True, smooth=True)
    qa_and_export("WinterBackpack.fbx")


# ---------------------------------------------------------------------------
# 21. PUSH BUTTON PEDESTAL (xmas-06 & xmas-10, with animated ButtonCap child!)
# ---------------------------------------------------------------------------
def build_button_pedestal():
    reset_scene()
    mb = MeshBuilder("ButtonBase")
    m_wood = mb.mat_index("M_Winter_TimberWarm", "#8A4C2A", roughness=0.60)
    m_trim = mb.mat_index("M_Winter_SnowBright", "#EAF3FF", roughness=0.52)
    m_met = mb.mat_index("M_Winter_Steel", "#68788C", roughness=0.30, metallic=0.65)
    mb.box((0.78, 0.78, 0.74), pos=(0, 0, 0.37), mat_idx=m_wood, bevel=0.03)
    mb.box((0.84, 0.84, 0.08), pos=(0, 0, 0.76), mat_idx=m_trim, bevel=0.025)
    mb.cylinder(0.28, 0.26, 0.08, 16, pos=(0, 0, 0.84), mat_idx=m_met)
    base_obj = mb.build_object(ground_z0=True, center_xy=True, smooth=True)

    mc = MeshBuilder("ButtonCap")
    m_red = mc.mat_index("M_Winter_BtnRed", "#F02A38", roughness=0.22, emission_hex="#FF2E3D", emission_strength=0.6)
    m_gold = mc.mat_index("M_Winter_Gold", "#FFD23F", roughness=0.22, metallic=0.5)
    mc.cylinder(0.22, 0.20, 0.14, 16, pos=(0, 0, 0.07), mat_idx=m_red)
    mc.star_prism(0.11, 0.05, 0.03, 5, pos=(0, 0, 0.15), rot=(math.pi * 0.5, 0, 0), mat_idx=m_gold)
    mc.build_object(ground_z0=True, center_xy=True, smooth=True, parent=base_obj, loc=(0, 0, 0.85))
    qa_and_export("WinterButtonPedestal.fbx")


# ---------------------------------------------------------------------------
# 22. HOLIDAY CERAMIC MUG (§7-7: 0.22m tall, clear handle!)
# ---------------------------------------------------------------------------
def build_winter_mug():
    reset_scene()
    mb = MeshBuilder("WinterMug")
    m_cer = mb.mat_index("M_Winter_MugCream", "#FAF6EE", roughness=0.22)
    m_grn = mb.mat_index("M_Winter_MugBand", "#288E56", roughness=0.26)
    m_in = mb.mat_index("M_Winter_MugInside", "#E0D8CC", roughness=0.30)

    # Outer cylindrical body slightly tapered + bottom rim
    mb.cylinder(0.082, 0.095, 0.21, 16, pos=(0, 0, 0.105), mat_idx=m_cer)
    # Festive holiday green band around belly
    mb.cylinder(0.092, 0.094, 0.048, 16, pos=(0, 0, 0.105), mat_idx=m_grn)
    # Inner recessed top face
    mb.cylinder(0.080, 0.080, 0.02, 14, pos=(0, 0, 0.202), mat_idx=m_in)
    # Iconic C-shaped vertical mug handle attached on +X side!
    mb.torus_ring(0.056, 0.017, maj_seg=12, min_seg=7, pos=(0.088, 0, 0.110), rot=(0, -math.pi * 0.5, -math.pi * 0.5), mat_idx=m_cer, arc_rad=math.pi, cap_ends=True)

    mb.build_object(ground_z0=True, center_xy=False, smooth=True)
    qa_and_export("WinterMug.fbx")


# ---------------------------------------------------------------------------
# 23. WINTER FOOD PACK (§7-7: all winter ingredients & desserts as named submeshes!)
# ---------------------------------------------------------------------------
def build_winter_food_pack_objects():
    """Creates all winter food submesh objects in the current scene (used for BOTH FBX export and 2D icon rendering!)."""
    objs = {}

    # 1) Milk carton (whole)
    mb = MeshBuilder("milk_whole_surface")
    m_w = mb.mat_index("M_Food_MilkWhite", "#F8FAFF", roughness=0.35)
    m_b = mb.mat_index("M_Food_MilkBlue", "#3B9AE8", roughness=0.32)
    mb.box((0.15, 0.15, 0.21), pos=(0, 0, 0.105), mat_idx=m_w, bevel=0.012)
    mb.box((0.156, 0.156, 0.08), pos=(0, 0, 0.08), mat_idx=m_b, bevel=0.008)
    # Gable roof top
    mb.cylinder(0.105, 0.025, 0.08, 4, pos=(0, 0, 0.24), rot=(0, 0, math.pi * 0.25), mat_idx=m_b)
    mb.box((0.14, 0.026, 0.042), pos=(0, 0, 0.275), mat_idx=m_w, bevel=0.006)
    objs["milk"] = mb.build_object(ground_z0=True, center_xy=True, smooth=True)

    # 2) Whipped cream canister (whole) & piped swirl dollop (prepared)
    mb = MeshBuilder("whipped_cream_whole_surface")
    m_can = mb.mat_index("M_Food_CreamCan", "#6AC8F5", roughness=0.25, metallic=0.25)
    m_wht = mb.mat_index("M_Food_CreamWhite", "#FFFDF7", roughness=0.35)
    m_red = mb.mat_index("M_Food_BerryRed", "#E02636", roughness=0.30)
    mb.cylinder(0.072, 0.072, 0.20, 14, pos=(0, 0, 0.10), mat_idx=m_can)
    mb.cylinder(0.075, 0.075, 0.05, 14, pos=(0, 0, 0.11), mat_idx=m_wht)
    mb.cylinder(0.068, 0.025, 0.07, 12, pos=(0, 0, 0.23), mat_idx=m_wht)
    mb.cylinder(0.020, 0.012, 0.06, 8, pos=(0, 0, 0.285), mat_idx=m_red)
    objs["whipped_cream_whole"] = mb.build_object(ground_z0=True, center_xy=True, smooth=True)

    mb = MeshBuilder("whipped_cream_prepared_surface")
    m_wht = mb.mat_index("M_Food_CreamWhite", "#FFFDF7", roughness=0.32)
    m_red = mb.mat_index("M_Food_BerryRed", "#E02636", roughness=0.28)
    mb.sphere(0.115, 12, 8, pos=(0, 0, 0.045), scale=(1.05, 1.05, 0.52), mat_idx=m_wht)
    mb.sphere(0.088, 12, 8, pos=(0, 0, 0.105), scale=(1.0, 1.0, 0.62), mat_idx=m_wht)
    mb.sphere(0.058, 10, 8, pos=(0, 0, 0.160), scale=(0.95, 0.95, 0.78), mat_idx=m_wht)
    mb.cylinder(0.04, 0.008, 0.065, 8, pos=(0.012, 0, 0.210), rot=(0, 0.25, 0), mat_idx=m_wht)
    mb.sphere(0.028, 8, 6, pos=(-0.03, -0.04, 0.16), mat_idx=m_red)
    objs["whipped_cream"] = mb.build_object(ground_z0=True, center_xy=True, smooth=True)

    # 3) Marshmallow (whole & prepared — cute pastel white & pink cylinders!)
    for suffix in ("whole", "prepared"):
        mb = MeshBuilder(f"marshmallow_{suffix}_surface")
        m_mw = mb.mat_index("M_Food_MallowWhite", "#FFF7FA", roughness=0.45)
        m_mp = mb.mat_index("M_Food_MallowPink", "#FFAED2", roughness=0.45)
        positions = [(-0.065, -0.04, 0.055, 0.18, m_mw), (0.068, -0.03, 0.055, -0.22, m_mp), (0.0, 0.062, 0.055, 0.10, m_mw), (0.0, -0.01, 0.125, 0.35, m_mp)]
        for mx, my, mz, tilt, midx in positions:
            mb.cylinder(0.052, 0.052, 0.095, 12, pos=(mx, my, mz), rot=(tilt, tilt * 0.7, 0), mat_idx=midx)
        o = mb.build_object(ground_z0=True, center_xy=True, smooth=True)
        if suffix == "prepared":
            objs["marshmallow"] = o

    # 4) Dried fruit (whole cluster & chopped medley)
    for suffix, is_chop in (("whole", False), ("prepared", True)):
        mb = MeshBuilder(f"dried_fruit_{suffix}_surface")
        m_plum = mb.mat_index("M_Food_RaisinPlum", "#5B234A", roughness=0.45)
        m_cran = mb.mat_index("M_Food_Cranberry", "#C4223B", roughness=0.38)
        m_apri = mb.mat_index("M_Food_Apricot", "#E88824", roughness=0.42)
        m_bowl = mb.mat_index("M_Food_CrateWood", "#9B6238", roughness=0.65)
        if not is_chop:
            mb.cylinder(0.11, 0.13, 0.06, 12, pos=(0, 0, 0.03), mat_idx=m_bowl)
            berries = [(-0.045, -0.02, 0.075, m_plum), (0.045, -0.025, 0.08, m_cran), (0.0, 0.045, 0.078, m_apri), (-0.01, -0.01, 0.115, m_cran), (0.035, 0.03, 0.105, m_plum)]
            for bx, by, bz, midx in berries:
                mb.sphere(0.048, 8, 6, pos=(bx, by, bz), scale=(1.1, 0.9, 0.85), mat_idx=midx)
        else:
            bits = [(-0.07, -0.04, 0.026, m_plum), (0.06, -0.05, 0.026, m_cran), (-0.05, 0.05, 0.026, m_apri),
                    (0.05, 0.05, 0.026, m_plum), (0.0, 0.0, 0.034, m_cran), (-0.02, -0.06, 0.024, m_apri), (0.02, 0.02, 0.054, m_apri)]
            for bx, by, bz, midx in bits:
                mb.box((0.052, 0.048, 0.040), pos=(bx, by, bz), rot=(0.2, 0.3, bx * 6), mat_idx=midx, bevel=0.012)
        o = mb.build_object(ground_z0=True, center_xy=True, smooth=True)
        if not is_chop:
            objs["dried_fruit"] = o

    # 5) Orange (whole sphere with green leaf & chopped juicy citrus slices!)
    mb = MeshBuilder("orange_whole_surface")
    m_org = mb.mat_index("M_Food_OrangePeel", "#FA8218", roughness=0.40)
    m_leaf = mb.mat_index("M_Food_CitrusLeaf", "#2E9A48", roughness=0.48)
    m_stem = mb.mat_index("M_Food_Stem", "#5B3A1E", roughness=0.70)
    mb.sphere(0.115, 14, 10, pos=(0, 0, 0.112), scale=(1.04, 1.04, 0.96), mat_idx=m_org)
    mb.cylinder(0.012, 0.010, 0.035, 6, pos=(0, 0, 0.228), mat_idx=m_stem)
    mb.sphere(0.055, 8, 6, pos=(0.048, 0, 0.232), rot=(0, -0.35, 0.2), scale=(1.4, 0.65, 0.22), mat_idx=m_leaf)
    objs["orange"] = mb.build_object(ground_z0=True, center_xy=True, smooth=True)

    mb = MeshBuilder("orange_prepared_surface")
    m_org = mb.mat_index("M_Food_OrangePeel", "#FA8218", roughness=0.40)
    m_pulp = mb.mat_index("M_Food_OrangePulp", "#FFAC38", roughness=0.28)
    m_pith = mb.mat_index("M_Food_CreamWhite", "#FFF5E0", roughness=0.45)
    for ox, oy, oz, rotz in ((-0.055, -0.03, 0.020, 0.2), (0.055, -0.02, 0.028, -0.4), (0.0, 0.048, 0.042, 0.5)):
        mb.cylinder(0.088, 0.088, 0.024, 12, pos=(ox, oy, oz), rot=(0.15, -0.1, rotz), mat_idx=m_org)
        mb.cylinder(0.078, 0.078, 0.026, 12, pos=(ox, oy, oz), rot=(0.15, -0.1, rotz), mat_idx=m_pith)
        mb.cylinder(0.068, 0.068, 0.028, 12, pos=(ox, oy, oz), rot=(0.15, -0.1, rotz), mat_idx=m_pulp)
    mb.build_object(ground_z0=True, center_xy=True, smooth=True)

    # 6) Christmas Cookies (cooked & burnt — 3 golden iced cookies fitting inside plate!)
    for suffix, burnt in (("cooked", False), ("ruined", True)):
        mb = MeshBuilder(f"xmas_cookie_{suffix}_surface")
        m_dough = mb.mat_index(f"M_Food_Cookie_{suffix}", "#2D2320" if burnt else "#D69348", roughness=0.58)
        m_ice = mb.mat_index(f"M_Food_CookieIce_{suffix}", "#3F3532" if burnt else "#FFF8EC", roughness=0.32)
        m_holly = mb.mat_index("M_Food_CitrusLeaf", "#2E9A48", roughness=0.45)
        m_berry = mb.mat_index("M_Food_BerryRed", "#E02430", roughness=0.30)
        coords = [(-0.075, -0.045, 0.018), (0.075, -0.040, 0.018), (0.0, 0.068, 0.024)]
        for cx, cy, cz in coords:
            mb.cylinder(0.078, 0.076, 0.028, 12, pos=(cx, cy, cz), mat_idx=m_dough)
            mb.cylinder(0.060, 0.058, 0.012, 12, pos=(cx, cy, cz + 0.016), mat_idx=m_ice)
        if not burnt:
            mb.sphere(0.026, 6, 5, pos=(-0.02, 0.01, 0.048), scale=(1.3, 0.7, 0.4), mat_idx=m_holly)
            mb.sphere(0.026, 6, 5, pos=(0.02, 0.01, 0.048), scale=(1.3, 0.7, 0.4), mat_idx=m_holly)
            mb.sphere(0.022, 6, 5, pos=(0.0, -0.005, 0.056), mat_idx=m_berry)
        o = mb.build_object(ground_z0=True, center_xy=True, smooth=True)
        if not burnt:
            objs["xmas_cookie"] = o

    # 7) Christmas Pudding (cooked & burnt — iconic domed pudding + cream glaze + holly berries!)
    for suffix, burnt in (("cooked", False), ("ruined", True)):
        mb = MeshBuilder(f"xmas_pudding_{suffix}_surface")
        m_pud = mb.mat_index(f"M_Food_Pudding_{suffix}", "#251C19" if burnt else "#5C2E1B", roughness=0.55)
        m_glz = mb.mat_index(f"M_Food_PudGlaze_{suffix}", "#3A312E" if burnt else "#FFF7E6", roughness=0.25)
        m_leaf = mb.mat_index("M_Food_CitrusLeaf", "#248C46", roughness=0.45)
        m_berry = mb.mat_index("M_Food_BerryRed", "#E82430", roughness=0.26)
        mb.sphere(0.145, 14, 10, pos=(0, 0, 0.085), scale=(1.0, 1.0, 0.88), mat_idx=m_pud)
        # Cream glaze cap + festive drips
        mb.sphere(0.120, 14, 8, pos=(0, 0, 0.148), scale=(1.0, 1.0, 0.56), mat_idx=m_glz)
        for i in range(6):
            a = (i / 6.0) * math.tau
            mb.sphere(0.036, 8, 6, pos=(math.cos(a) * 0.112, math.sin(a) * 0.112, 0.125), scale=(0.8, 0.8, 1.45), mat_idx=m_glz)
        if not burnt:
            # Holly leaves & 3 crimson berries on crown
            mb.sphere(0.044, 8, 6, pos=(-0.036, 0, 0.215), rot=(0, -0.3, 0.4), scale=(1.4, 0.65, 0.28), mat_idx=m_leaf)
            mb.sphere(0.044, 8, 6, pos=(0.036, 0, 0.215), rot=(0, 0.3, -0.4), scale=(1.4, 0.65, 0.28), mat_idx=m_leaf)
            for bx, by in ((0, -0.018), (-0.020, 0.016), (0.020, 0.016)):
                mb.sphere(0.024, 8, 6, pos=(bx, by, 0.228), mat_idx=m_berry)
        o = mb.build_object(ground_z0=True, center_xy=True, smooth=True)
        if not burnt:
            objs["xmas_pudding"] = o

    # 8) Hot Chocolate mug icon hero (for 2D sprite & pot/cup representation)
    mb = MeshBuilder("hot_chocolate_cooked_surface")
    m_cer = mb.mat_index("M_Winter_MugCream", "#FAF6EE", roughness=0.22)
    m_grn = mb.mat_index("M_Winter_MugBand", "#288E56", roughness=0.26)
    m_choc = mb.mat_index("M_Food_HotChocoLiquid", "#5C301A", roughness=0.16)
    m_crm = mb.mat_index("M_Food_CreamWhite", "#FFFDF7", roughness=0.32)
    mb.cylinder(0.082, 0.095, 0.20, 14, pos=(0, 0, 0.10), mat_idx=m_cer)
    mb.cylinder(0.092, 0.094, 0.045, 14, pos=(0, 0, 0.10), mat_idx=m_grn)
    mb.torus_ring(0.056, 0.017, 10, 6, pos=(0.088, 0, 0.105), rot=(0, -math.pi * 0.5, -math.pi * 0.5), mat_idx=m_cer, arc_rad=math.pi, cap_ends=True)
    mb.cylinder(0.084, 0.084, 0.018, 14, pos=(0, 0, 0.194), mat_idx=m_choc)
    mb.sphere(0.064, 10, 8, pos=(0, 0, 0.214), scale=(1.0, 1.0, 0.55), mat_idx=m_crm)
    mb.sphere(0.044, 10, 8, pos=(0, 0, 0.242), scale=(1.0, 1.0, 0.72), mat_idx=m_crm)
    mb.cylinder(0.025, 0.005, 0.04, 8, pos=(0.006, 0, 0.272), rot=(0, 0.2, 0), mat_idx=m_crm)
    objs["hot_chocolate"] = mb.build_object(ground_z0=True, center_xy=False, smooth=True)

    # 9) Plain Mug icon object (for mug.png)
    mb = MeshBuilder("mug_icon_temp")
    m_cer = mb.mat_index("M_Winter_MugCream", "#FAF6EE", roughness=0.22)
    m_grn = mb.mat_index("M_Winter_MugBand", "#288E56", roughness=0.26)
    m_choc = mb.mat_index("M_Food_HotChocoLiquid", "#5C301A", roughness=0.16)
    mb.cylinder(0.082, 0.095, 0.20, 14, pos=(0, 0, 0.10), mat_idx=m_cer)
    mb.cylinder(0.092, 0.094, 0.045, 14, pos=(0, 0, 0.10), mat_idx=m_grn)
    mb.torus_ring(0.056, 0.017, 10, 6, pos=(0.088, 0, 0.105), rot=(0, -math.pi * 0.5, -math.pi * 0.5), mat_idx=m_cer, arc_rad=math.pi, cap_ends=True)
    mb.cylinder(0.082, 0.082, 0.016, 14, pos=(0, 0, 0.192), mat_idx=m_choc)
    objs["mug"] = mb.build_object(ground_z0=True, center_xy=False, smooth=True)

    return objs


def export_winter_food_pack_and_render_icons():
    reset_scene()
    objs = build_winter_food_pack_objects()

    # Render crisp 256x256 transparent 2D HUD icons for each winter food item BEFORE removing temp icon
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 256
    scene.render.resolution_y = 256
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    try:
        scene.view_settings.view_transform = "Standard"
    except Exception:
        pass

    # Setup 3-point bright crisp icon lighting
    cam_data = bpy.data.cameras.new("IconCam")
    cam_data.type = "ORTHO"
    cam_obj = bpy.data.objects.new("IconCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    def add_light(name, energy, loc, rot_deg, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        lo.rotation_euler = tuple(math.radians(a) for a in rot_deg)
        return lo

    lights = [
        add_light("KeySun", 3.2, (2, -3, 4), (48, 0, 28), (1.0, 0.97, 0.92)),
        add_light("FillSun", 1.5, (-3, -2, 2), (62, 0, -45), (0.85, 0.93, 1.0)),
        add_light("RimSun", 1.8, (0, 3, 3), (-55, 0, 0), (1.0, 0.95, 0.85)),
    ]

    all_meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    icon_targets = ["milk", "whipped_cream", "marshmallow", "dried_fruit", "orange", "xmas_cookie", "xmas_pudding", "hot_chocolate", "mug"]
    for key in icon_targets:
        target = objs[key]
        for o in all_meshes:
            o.hide_render = (o != target)
        # Frame orthographic camera tightly on target
        bpy.context.view_layer.update()
        corners = [target.matrix_world @ Vector(c) for c in target.bound_box]
        bmin = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
        bmax = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
        center = (bmin + bmax) * 0.5
        size = bmax - bmin
        span = max(size.x, size.y, size.z, 0.14)
        cam_dir = Vector((0.36, -0.82, 0.55)).normalized()
        cam_obj.location = center + cam_dir * 2.5
        cam_obj.rotation_euler = (center - cam_obj.location).to_track_quat("-Z", "Y").to_euler()
        cam_data.ortho_scale = span * 1.38
        out_png = os.path.join(SPRITE_DIR, f"{key}.png")
        scene.render.filepath = out_png
        bpy.ops.render.render(write_still=True)
        print(f"[ICON OK] {key}.png ({os.path.getsize(out_png):,} B)")

    # Unhide all food meshes, strip camera/lights/temp icon, and export clean WinterFoodPack.fbx
    for o in all_meshes:
        o.hide_render = False
    bpy.data.objects.remove(objs["mug"], do_unlink=True)
    bpy.data.objects.remove(cam_obj, do_unlink=True)
    for lo in lights:
        bpy.data.objects.remove(lo, do_unlink=True)
    qa_and_export("WinterFoodPack.fbx")


# ---------------------------------------------------------------------------
# VISUAL QA CONTACT SHEET OF ALL 23 WINTER MODELS IN BLENDER
# ---------------------------------------------------------------------------
def render_qa_sheet():
    reset_scene()
    fbx_files = sorted(f for f in os.listdir(OUT_DIR) if f.endswith(".fbx"))
    cols = 6
    spacing = 3.2
    for idx, fname in enumerate(fbx_files):
        before = set(bpy.data.objects)
        bpy.ops.import_scene.fbx(filepath=os.path.join(OUT_DIR, fname))
        added = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
        if not added:
            continue
        # Normalize each preview asset into a ~2.0m cell
        corners = [o.matrix_world @ Vector(c) for o in added for c in o.bound_box]
        bmin = Vector((min(c.x for c in corners), min(c.y for c in corners), min(c.z for c in corners)))
        bmax = Vector((max(c.x for c in corners), max(c.y for c in corners), max(c.z for c in corners)))
        size = bmax - bmin
        span = max(size.x, size.y, size.z, 0.01)
        scale = 2.0 / span
        center = (bmin + bmax) * 0.5
        r, c = divmod(idx, cols)
        tx = (c - (cols - 1) * 0.5) * spacing
        ty = -r * spacing
        root = bpy.data.objects.new(f"Cell_{fname}", None)
        bpy.context.scene.collection.objects.link(root)
        root.location = (tx, ty, 0)
        for o in added:
            if o.parent is None:
                o.location = (o.location - Vector((center.x, center.y, bmin.z))) * scale
                o.scale *= scale
                o.parent = root

    # Snow ground plane
    mb = MeshBuilder("QAFloor")
    m_bg = mb.mat_index("M_QABg", "#2A3F6E", roughness=0.7)
    mb.box((30, 26, 0.1), pos=(0, -4.5, -0.06), mat_idx=m_bg)
    mb.build_object(ground_z0=False, center_xy=False, smooth=False)

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = 1600
    scene.render.resolution_y = 1000
    scene.render.image_settings.file_format = "PNG"
    try:
        scene.view_settings.view_transform = "Standard"
    except Exception:
        pass

    cam_data = bpy.data.cameras.new("QACam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 21.5
    cam_obj = bpy.data.objects.new("QACam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    target = Vector((0, -4.5, 0.8))
    cam_obj.location = target + Vector((0, -14, 12.5))
    cam_obj.rotation_euler = (target - cam_obj.location).to_track_quat("-Z", "Y").to_euler()

    for name, e, rot, col in (
        ("Key", 3.0, (48, 0, 25), (1.0, 0.96, 0.90)),
        ("Fill", 1.4, (55, 0, -45), (0.80, 0.90, 1.0)),
    ):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = e
        ld.color = col
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.rotation_euler = tuple(math.radians(a) for a in rot)

    qa_png = os.path.join(QA_DIR, "winter_blender_kit_qa.png")
    scene.render.filepath = qa_png
    bpy.ops.render.render(write_still=True)
    print(f"[QA SHEET OK] {qa_png} ({os.path.getsize(qa_png):,} B)")


def main():
    print("=== Building Winter 3D Asset Kit (Blender 5.3) ===")
    build_santa_hat()
    build_ice_block()
    build_icicle_cluster()
    build_market_stall()
    build_cabin_small()
    build_pine_tree_snow()
    build_decorated_tree()
    build_snowman()
    build_gift_box_set()
    build_santa_toy_sack()
    build_santa_npc()
    build_reindeer()
    build_candy_cane()
    build_street_lamp()
    build_wreath_and_sock()
    build_toy_train()
    build_snow_bunker()
    build_cannon()
    build_portal_arch()
    build_backpack()
    build_button_pedestal()
    build_winter_mug()
    export_winter_food_pack_and_render_icons()
    render_qa_sheet()
    print("=== All 23 Winter FBX assets + 9 HUD icons + QA sheet completed! ===")


if __name__ == "__main__":
    main()
