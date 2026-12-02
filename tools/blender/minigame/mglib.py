"""Minigame prop library for Blender 5.x (run inside Blender, e.g. via MCP execute_code).

Every prop is authored in metres, facing Blender -Y (Unity +Z), and exported as
FBX into Assets/Resources/MinigameArt. Flat-colour materials are named
"MG_<Role>_<RRGGBB>" (sRGB hex); the game parses the name at runtime, so the
exact colour survives the FBX round trip and roles can be re-tinted:

  Plain  matte paint            Gloss  glazed / lacquered
  Metal  metallic               Gold   metallic gold, faint glow
  Glow   emissive               Glass  translucent
  Slot   re-tinted to the player's slot colour at runtime
  Tint   re-tinted per entity (dish, tile, token colour) at runtime
  Shade  re-tinted to a darkened entity colour at runtime

Textured meshes (Higgsfield / Tripo results) keep their own material and
textures, which are copied next to the FBX.
"""
import bpy, bmesh, math, os, random
from mathutils import Vector, Matrix, Euler, noise

UNITY_OUT = r"C:/Users/eric5/OneDrive/Desktop/오버쿡/unity/Overcooked2URP/Assets/Resources/MinigameArt"
SRC_OUT = r"C:/Users/eric5/OneDrive/Desktop/오버쿡/미니게임-에셋/자체제작-v3"
PREVIEW_OUT = SRC_OUT + "/previews"

ROLE_PBR = {
    "Plain": (0.62, 0.0, 0.0, 1.0),
    "Gloss": (0.25, 0.0, 0.0, 1.0),
    "Metal": (0.32, 0.85, 0.0, 1.0),
    "Gold": (0.22, 0.95, 0.25, 1.0),
    "Glow": (0.4, 0.0, 2.0, 1.0),
    "Glass": (0.08, 0.0, 0.0, 0.45),
    "Slot": (0.45, 0.0, 0.0, 1.0),
    "Tint": (0.45, 0.0, 0.0, 1.0),
    "Shade": (0.6, 0.0, 0.0, 1.0),
}


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(srgb_to_lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4))


def mat(role, hexcol):
    name = f"MG_{role}_{hexcol.upper().lstrip('#')}"
    m = bpy.data.materials.get(name)
    if m is not None:
        return m
    rough, metal, emit, alpha = ROLE_PBR[role]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    r, g, b = hex_rgb(hexcol)
    bsdf.inputs["Base Color"].default_value = (r, g, b, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if emit > 0:
        bsdf.inputs["Emission Color"].default_value = (r, g, b, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
    m.diffuse_color = (r, g, b, alpha)
    return m


# ---------------------------------------------------------------- scene


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.curves, bpy.data.cameras, bpy.data.lights):
        for d in list(coll):
            if d.users == 0:
                coll.remove(d)


def _link(obj):
    bpy.context.scene.collection.objects.link(obj)
    return obj


def from_bm(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = _link(bpy.data.objects.new(name, me))
    if material is not None:
        me.materials.append(material)
    obj.location = loc
    obj.rotation_euler = Euler([math.radians(a) for a in rot])
    obj.scale = scale
    return obj


def _bevel(bm, width, segments=2, only_vertical=False):
    if width <= 0:
        return
    edges = bm.edges[:]
    if only_vertical:
        edges = [e for e in edges if abs((e.verts[0].co - e.verts[1].co).normalized().z) > 0.9]
    bmesh.ops.bevel(bm, geom=edges + list({v for e in edges for v in e.verts}), offset=width,
                    offset_type="OFFSET", segments=segments, profile=0.5, affect="EDGES", clamp_overlap=True)


def box(name, size, material, loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.02, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    _bevel(bm, min(bevel, min(size) * 0.45), seg)
    return from_bm(name, bm, material, loc, rot)


def cyl(name, r, h, material, loc=(0, 0, 0), rot=(0, 0, 0), n=24, bevel=0.0, r2=None, seg=2):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=n, radius1=r,
                          radius2=r if r2 is None else r2, depth=h)
    if bevel > 0:
        rim = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) < 1e-6
               and abs(abs(e.verts[0].co.z) - h / 2) < 1e-6]
        bmesh.ops.bevel(bm, geom=rim + list({v for e in rim for v in e.verts}), offset=min(bevel, h * 0.45),
                        offset_type="OFFSET", segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    return from_bm(name, bm, material, loc, rot)


def sphere(name, r, material, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), u=24, v=14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=r)
    return from_bm(name, bm, material, loc, rot, scale)


def ico(name, r, material, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), sub=2):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    return from_bm(name, bm, material, loc, rot, scale)


def cone(name, r, h, material, loc=(0, 0, 0), rot=(0, 0, 0), n=16, r2=0.0, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=True, segments=n, radius1=r, radius2=r2, depth=h)
    return from_bm(name, bm, material, loc, rot, scale)


def torus(name, R, r, material, loc=(0, 0, 0), rot=(0, 0, 0), n=32, m=12, arc=2 * math.pi, scale=(1, 1, 1)):
    bm = bmesh.new()
    closed = abs(arc - 2 * math.pi) < 1e-4
    rings = []
    count = n if closed else n + 1
    for i in range(count):
        a = arc * i / n
        c = Vector((math.cos(a) * R, math.sin(a) * R, 0))
        out = Vector((math.cos(a), math.sin(a), 0))
        ring = []
        for j in range(m):
            b = 2 * math.pi * j / m
            ring.append(bm.verts.new(c + out * (math.cos(b) * r) + Vector((0, 0, math.sin(b) * r))))
        rings.append(ring)
    for i in range(count if closed else count - 1):
        a, b2 = rings[i], rings[(i + 1) % count]
        for j in range(m):
            bm.faces.new((a[j], a[(j + 1) % m], b2[(j + 1) % m], b2[j]))
    if not closed:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return from_bm(name, bm, material, loc, rot, scale)


def lathe(name, profile, material, loc=(0, 0, 0), rot=(0, 0, 0), n=32, cap_top=False, cap_bottom=False, scale=(1, 1, 1)):
    """profile: list of (radius, z) from bottom to top."""
    bm = bmesh.new()
    rings = []
    for (r, z) in profile:
        ring = []
        for i in range(n):
            a = 2 * math.pi * i / n
            ring.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap_bottom:
        bm.faces.new(rings[0][::-1])
    if cap_top:
        bm.faces.new(rings[-1])
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return from_bm(name, bm, material, loc, rot, scale)


def tube(name, points, r, material, m=10, cap=True):
    """Round tube through world points (sharp-ish corners are fine for handles/ropes)."""
    bm = bmesh.new()
    pts = [Vector(p) for p in points]
    rings = []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1)) if abs(t.z) < 0.9 else Vector((1, 0, 0))
        x = t.cross(up).normalized()
        y = t.cross(x).normalized()
        rings.append([bm.verts.new(p + (x * math.cos(2 * math.pi * j / m) + y * math.sin(2 * math.pi * j / m)) * r) for j in range(m)])
    for k in range(len(rings) - 1):
        a, b = rings[k], rings[k + 1]
        for j in range(m):
            bm.faces.new((a[j], a[(j + 1) % m], b[(j + 1) % m], b[j]))
    if cap:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return from_bm(name, bm, material)


def displace(obj, amount, scale=1.0, seed=0, axis_scale=(1, 1, 1)):
    off = Vector((seed * 7.31, seed * 3.17, seed * 5.53))
    for v in obj.data.vertices:
        n = v.normal.copy()
        d = noise.noise(Vector((v.co.x * scale, v.co.y * scale, v.co.z * scale)) + off)
        v.co += Vector((n.x * axis_scale[0], n.y * axis_scale[1], n.z * axis_scale[2])) * d * amount
    obj.data.update()
    return obj


def subdivide(obj, levels=1):
    mod = obj.modifiers.new("Sub", "SUBSURF")
    mod.levels = levels
    mod.render_levels = levels
    return obj


# ---------------------------------------------------------------- assembly


def join(objs, name, pivot=(0, 0, 0), smooth_angle=40.0):
    """Bakes modifiers + transforms of objs into one mesh object whose origin is pivot."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    mats = []
    bm = bmesh.new()
    for o in objs:
        eo = o.evaluated_get(dg)
        me = eo.to_mesh()
        me.transform(o.matrix_world)
        remap = []
        for slot in o.material_slots:
            m = slot.material
            if m not in mats:
                mats.append(m)
            remap.append(mats.index(m))
        start = len(bm.faces)
        bm.from_mesh(me)
        bm.faces.ensure_lookup_table()
        for i in range(start, len(bm.faces)):
            f = bm.faces[i]
            f.material_index = remap[f.material_index] if remap and f.material_index < len(remap) else (remap[0] if remap else 0)
        eo.to_mesh_clear()
    bmesh.ops.translate(bm, vec=-Vector(pivot), verts=bm.verts)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    me.shade_smooth()
    if smooth_angle is not None:
        try:
            me.set_sharp_from_angle(angle=math.radians(smooth_angle))
        except Exception:
            pass
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    obj = _link(bpy.data.objects.new(name, me))
    obj.location = pivot
    return obj


def tri_count(objs):
    t = 0
    for o in objs:
        for p in o.data.polygons:
            t += len(p.vertices) - 2
    return t


def dims(objs):
    bpy.context.view_layer.update()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        for c in o.bound_box:
            w = o.matrix_world @ Vector(c)
            mn = Vector((min(mn.x, w.x), min(mn.y, w.y), min(mn.z, w.z)))
            mx = Vector((max(mx.x, w.x), max(mx.y, w.y), max(mx.z, w.z)))
    return mn, mx


def export(name, objs):
    os.makedirs(UNITY_OUT, exist_ok=True)
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    path = os.path.join(UNITY_OUT, name + ".fbx")
    bpy.ops.export_scene.fbx(
        filepath=path, use_selection=True, object_types={"MESH"},
        apply_unit_scale=True, apply_scale_options="FBX_SCALE_ALL", bake_space_transform=True,
        axis_forward="-Z", axis_up="Y", use_mesh_modifiers=True, mesh_smooth_type="OFF",
        add_leaf_bones=False, bake_anim=False, path_mode="RELATIVE", embed_textures=False,
        use_custom_props=False)
    return path


def preview(name, objs, angle=(62, 0, 38), size=420):
    os.makedirs(PREVIEW_OUT, exist_ok=True)
    scene = bpy.context.scene
    mn, mx = dims(objs)
    center = (mn + mx) / 2
    radius = max((mx - mn).length / 2, 0.05)
    cam_data = bpy.data.cameras.new("PrevCam")
    cam_data.lens = 50
    cam = _link(bpy.data.objects.new("PrevCam", cam_data))
    rot = Euler([math.radians(a) for a in angle])
    cam.rotation_euler = rot
    fwd = rot.to_matrix() @ Vector((0, 0, -1))
    cam.location = center - fwd * radius * 3.1
    sun_data = bpy.data.lights.new("PrevSun", "SUN")
    sun_data.energy = 3.2
    sun = _link(bpy.data.objects.new("PrevSun", sun_data))
    sun.rotation_euler = Euler((math.radians(40), math.radians(10), math.radians(-30)))
    fill_data = bpy.data.lights.new("PrevFill", "SUN")
    fill_data.energy = 1.0
    fill = _link(bpy.data.objects.new("PrevFill", fill_data))
    fill.rotation_euler = Euler((math.radians(70), 0, math.radians(150)))
    scene.camera = cam
    for eng in ("BLENDER_EEVEE", "BLENDER_EEVEE_NEXT"):
        try:
            scene.render.engine = eng
            break
        except Exception:
            continue
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.film_transparent = False
    if scene.world is None:
        scene.world = bpy.data.worlds.new("PrevWorld")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.32, 0.36, 0.42, 1)
        bg.inputs[1].default_value = 0.9
    try:
        scene.view_settings.view_transform = "Standard"
    except Exception:
        pass
    hidden = []
    for o in scene.objects:
        if o.type == "MESH" and o not in objs:
            hidden.append((o, o.hide_render))
            o.hide_render = True
    path = os.path.join(PREVIEW_OUT, name + ".png")
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    for o, h in hidden:
        o.hide_render = h
    for o in (cam, sun, fill):
        d = o.data
        bpy.data.objects.remove(o, do_unlink=True)
        if d.users == 0:
            if isinstance(d, bpy.types.Camera):
                bpy.data.cameras.remove(d)
            else:
                bpy.data.lights.remove(d)
    return path


REPORT = []


def finish(name, objs, angle=(62, 0, 38), keep=False):
    """Export + preview + report line; removes the objects unless keep."""
    mn, mx = dims(objs)
    export(name, objs)
    preview(name, objs, angle)
    line = f"{name}: tris={tri_count(objs)} size=({mx.x - mn.x:.2f}, {mx.y - mn.y:.2f}, {mx.z - mn.z:.2f}) parts={[o.name for o in objs]}"
    REPORT.append(line)
    if not keep:
        for o in objs:
            me = o.data
            bpy.data.objects.remove(o, do_unlink=True)
            if me.users == 0:
                bpy.data.meshes.remove(me)
    return line
