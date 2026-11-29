"""
Blender 5.3 headless script — Cycle 2 Visual Polish Upgrades:
  1. WinterWorldMapIsland.fbx: Organic, softly rounded multi-tiered snowy island
     with icy glacier cliff skirts, frosty shoreline ledge, and sculpted snow
     terraces matching the painterly curved islands of WorldMapConnected.fbx.
  2. WinterSnowBunker.fbx (upgraded): Wide 3.5m festive timber-and-snow arched
     storage bay with dark recessed interior so xmas-06 reserve stations tuck
     cleanly inside without poking out.
"""
import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

OUT_DIR = r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Art\Models\Winter"
os.makedirs(OUT_DIR, exist_ok=True)


def hex_to_linear(h):
    h = h.lstrip("#")
    r, g, b = (int(h[i:i+2], 16) / 255.0 for i in (0, 2, 4))
    def s2l(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (s2l(r), s2l(g), s2l(b), 1.0)


def make_mat(name, color_hex, roughness=0.55, metallic=0.0, emission_hex=None, emission_str=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(color_hex)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission_hex and emission_str > 0.0:
        bsdf.inputs["Emission Color"].default_value = hex_to_linear(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_str
    return mat


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_uvs(bm):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for l in f.loops:
            co = l.vert.co
            if az >= ax and az >= ay:
                u, v = co.x * 0.08, co.y * 0.08
            elif ax >= ay:
                u, v = co.y * 0.08, co.z * 0.08
            else:
                u, v = co.x * 0.08, co.z * 0.08
            l[uv_layer].uv = (u + 0.5, v + 0.5)


def export_fbx(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.fbx(
        filepath=path,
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
    print(f"[CYCLE2 BLENDER] Exported {filename}")


def build_rounded_island_layer(name, rx, ry, height, z_base, mat, segs=40, bevel_top=0.45, wobble_amp=0.45, seed=0.0):
    """Creates an organic rounded superellipse plateau slab with soft beveled top edge."""
    bm = bmesh.new()
    # Bottom ring, mid-cliff ring, top-bevel ring, top-inner ring, center cap
    rings = [
        (z_base, 1.04, 0.0),
        (z_base + height * 0.72, 1.00, 0.0),
        (z_base + height, 0.94, bevel_top),
        (z_base + height + 0.06, 0.72, 0.0),
    ]
    ring_verts = []
    for z_val, r_mul, _ in rings:
        verts = []
        for i in range(segs):
            a = (i / segs) * math.tau
            ca, sa = math.cos(a), math.sin(a)
            # Superellipse exponent 0.62 gives charming rounded-pill island coastline (never harsh box!)
            sx = math.copysign(abs(ca) ** 0.62, ca)
            sy = math.copysign(abs(sa) ** 0.62, sa)
            wobble = 1.0 + wobble_amp * 0.04 * math.sin(a * 3.0 + seed) + wobble_amp * 0.025 * math.cos(a * 5.0 - seed)
            x = sx * rx * r_mul * wobble
            y = sy * ry * r_mul * wobble
            verts.append(bm.verts.new((x, y, z_val)))
        ring_verts.append(verts)

    for r in range(len(ring_verts) - 1):
        v0, v1 = ring_verts[r], ring_verts[r + 1]
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))

    # Cap top & bottom
    top_center = bm.verts.new((0.0, 0.0, z_base + height + 0.08))
    bot_center = bm.verts.new((0.0, 0.0, z_base))
    top_r = ring_verts[-1]
    bot_r = ring_verts[0]
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((top_r[i], top_r[ni], top_center))
        bm.faces.new((bot_r[ni], bot_r[i], bot_center))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    add_uvs(bm)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def build_winter_worldmap_island():
    """
    Organic snow-covered winter island for WorldMapScene:
    Span: X in [-13.6, +13.6] (~27.2m), Y in [-5.8, +5.8] (~11.6m)
    Matches the rounded pastel-painted terrain aesthetic of WorldMapConnected.fbx.
    """
    reset_scene()
    m_foam = make_mat("M_WM_IceShoreFoam", "#9ADDFB", roughness=0.45)
    m_cliff = make_mat("M_WM_GlacierCliff", "#507FB0", roughness=0.62)
    m_snow_s = make_mat("M_WM_WinterSnowSoft", "#C4DBF0", roughness=0.68)  # Calibrated soft blue-white (zero blowout!)
    m_snow_n = make_mat("M_WM_WinterRidgeSnow", "#CFE3F5", roughness=0.65)
    m_wood = make_mat("M_WM_WinterPierWood", "#7A4C2C", roughness=0.68)

    # 1. Soft glowing arctic ice-foam shallow shelf at sea level
    build_rounded_island_layer("IslandShoreFoam", 14.3, 6.2, 0.14, -0.14, m_foam, segs=48, wobble_amp=0.65, seed=0.4)
    # 2. Sculpted glacial blue-slate coastal cliff skirt (ends cleanly below snow cap so crisp snow blankets the entire island top!)
    build_rounded_island_layer("IslandGlacierCliff", 13.7, 5.75, 0.44, -0.10, m_cliff, segs=48, wobble_amp=0.55, seed=0.4)
    # 3. Main gently domed snow plateau (Market + Wonderland base, top ~0.56m cleanly crowning the glacier cliff)
    build_rounded_island_layer("IslandSnowPlateau", 13.3, 5.42, 0.24, 0.30, m_snow_s, segs=48, wobble_amp=0.45, seed=0.4)
    # 4. Raised northern Winter Wonderland alpine snow terrace
    ridge = build_rounded_island_layer("IslandWonderlandTerrace", 11.4, 2.75, 0.20, 0.48, m_snow_n, segs=40, wobble_amp=0.35, seed=1.2)
    ridge.location = (0.0, 2.15, 0.0)

    # 5. Decorative snow mounds on outer NW / NE flanks
    for name, loc, sc in (
        ("SnowMound_NW", (-11.6, 3.6, 0.50), (2.4, 1.8, 0.65)),
        ("SnowMound_NE", (11.6, 3.5, 0.50), (2.5, 1.8, 0.65)),
        ("SnowMound_W", (-12.5, -1.2, 0.38), (1.7, 2.1, 0.48)),
        ("SnowMound_E", (12.4, -1.1, 0.38), (1.7, 2.1, 0.48)),
    ):
        bm = bmesh.new()
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1.0)
        bmesh.ops.scale(bm, vec=Vector(sc), verts=bm.verts[:])
        add_uvs(bm)
        mesh = bpy.data.meshes.new(name)
        bm.to_mesh(mesh)
        bm.free()
        mesh.materials.append(m_snow_n)
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        mesh.update()
        o = bpy.data.objects.new(name, mesh)
        o.location = loc
        bpy.context.scene.collection.objects.link(o)

    # 6. Cozy rustic wooden landing pier on the southwest beach-entry shore (x=-9.8, y=-5.6)
    bm = bmesh.new()
    for i in range(6):
        m_mat = Matrix.Translation((-9.8, -5.0 - i * 0.44, 0.16))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m_mat @ Matrix.Diagonal((2.6, 0.36, 0.12, 1.0)))
    for sx in (-1.15, 1.15):
        for sy in (-5.2, -6.9):
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.12, radius2=0.12, depth=0.72,
                                  matrix=Matrix.Translation((-9.8 + sx, sy, 0.15)))
    add_uvs(bm)
    pmesh = bpy.data.meshes.new("WinterEntryPier")
    bm.to_mesh(pmesh)
    bm.free()
    pmesh.materials.append(m_wood)
    pobj = bpy.data.objects.new("WinterEntryPier", pmesh)
    bpy.context.scene.collection.objects.link(pobj)

    export_fbx("WinterWorldMapIsland.fbx")


def build_wide_snow_bunker():
    """
    Upgraded wide festive timber-and-snow shelter bay for xmas-06 (glacier-01)
    so all 3 swappable reserve stations slide neatly inside its dark arched tunnel!
    Front mouth opens toward -Y in Blender (which faces -Z / South in Unity at yaw=180 or +Z at yaw=0).
    Wait: Blender -Y exports to +Z in Unity when axis_forward='-Z'! So putting the open bay on +Y makes
    the open bay face -Z (directly toward the camera!) at yaw=0! Let's verify:
      axis_forward='-Z', axis_up='Y':
        Blender +X -> Unity -X? No: Blender (-Y forward -> Unity -Z? Let's check what happened on MarketStall!)
    In Cycle 1, MarketStall had front at Blender -Y, and at Unity yaw=0 its front faced +Z (AWAY from camera!).
    So putting the open bay on Blender +Y means at Unity yaw=0 it faces -Z (TOWARD camera)!
    Let's put the dark arched mouth on Blender +Y!
    """
    reset_scene()
    m_wood = make_mat("M_Winter_TimberWarm", "#7A4524", roughness=0.62)
    m_dark = make_mat("M_Winter_BunkerInterior", "#1C2434", roughness=0.88)
    m_snow = make_mat("M_Winter_SnowBright", "#DDECF8", roughness=0.52)
    m_gold = make_mat("M_Winter_BrassGold", "#E8B430", roughness=0.30, metallic=0.55)
    m_red = make_mat("M_Winter_HolidayRed", "#D92230", roughness=0.45)

    def add_box(bm, dims, pos, mat_idx):
        res = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(pos) @ Matrix.Diagonal((*dims, 1.0)))
        verts = res["verts"]
        for f in set(f for v in verts for f in v.link_faces):
            f.material_index = mat_idx

    bm = bmesh.new()
    # Wide 3.6m shelter bay enclosing 3 stations (width 3.6m, depth 1.9m, height 1.75m)
    # Left & right thick log walls
    add_box(bm, (0.34, 1.90, 1.55), (-1.72, 0.0, 0.775), 0)
    add_box(bm, (0.34, 1.90, 1.55), (1.72, 0.0, 0.775), 0)
    # Solid rear wall (on Blender -Y -> faces North away from kitchen)
    add_box(bm, (3.78, 0.28, 1.60), (0.0, -0.82, 0.80), 0)
    # Recessed dark shadow interior curtain so parked stations vanish cleanly inside
    add_box(bm, (3.12, 0.14, 1.38), (0.0, 0.22, 0.69), 1)
    # Front lintel beam + festive red trim strip (on Blender +Y -> faces South into kitchen!)
    add_box(bm, (3.84, 0.36, 0.28), (0.0, 0.82, 1.44), 0)
    add_box(bm, (3.30, 0.12, 0.12), (0.0, 0.98, 1.44), 4)
    # Brass corner brackets on lintel
    add_box(bm, (0.22, 0.40, 0.22), (-1.72, 0.82, 1.44), 3)
    add_box(bm, (0.22, 0.40, 0.22), (1.72, 0.82, 1.44), 3)
    # Thick sculpted snowy roof cap overhanging all sides
    add_box(bm, (4.10, 2.28, 0.24), (0.0, 0.02, 1.68), 2)
    add_box(bm, (3.85, 2.02, 0.24), (0.0, 0.02, 1.88), 2)
    add_box(bm, (3.40, 1.55, 0.16), (0.0, 0.02, 2.04), 2)

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    add_uvs(bm)
    mesh = bpy.data.meshes.new("WinterSnowBunker")
    bm.to_mesh(mesh)
    bm.free()
    for m in (m_wood, m_dark, m_snow, m_gold, m_red):
        mesh.materials.append(m)
    mesh.update()
    obj = bpy.data.objects.new("WinterSnowBunker", mesh)
    bpy.context.scene.collection.objects.link(obj)
    export_fbx("WinterSnowBunker.fbx")


if __name__ == "__main__":
    build_winter_worldmap_island()
    build_wide_snow_bunker()
