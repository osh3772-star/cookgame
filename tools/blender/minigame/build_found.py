"""Licensed found assets converted for the minigames (run after load_mglib.py).

Source: 미니게임-에셋/기성품/minigame-found/volleyball-net/LowPolySportsPack_v1.0 —
"Low Poly Sports Pack" by reodesuxz (itch.io). Licence: use in personal and
commercial projects, modification allowed, no attribution required (credited
anyway in MANIFEST.md); reselling/redistributing the asset files as standalone
assets or packs is not allowed. Only converted in-game copies are exported.

Materials are renamed to the MG_<Role>_<RRGGBB> convention from their base
colour so the game maps them onto the shared URP material cache.
"""
import bpy, math
import mglib as L
from mathutils import Vector, Matrix

P = r"C:/Users/eric5/OneDrive/Desktop/오버쿡/미니게임-에셋/기성품/minigame-found/volleyball-net/LowPolySportsPack_v1.0/LowPolySportsPack_v1.0/GLB/"


def lin_to_srgb(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * (c ** (1 / 2.4)) - 0.055


def role_for(name):
    n = name.lower()
    if "gold" in n:
        return "Gold"
    if "metal" in n:
        return "Metal"
    if "led" in n:
        return "Glow"
    return "Plain"


def convert_materials(objs):
    for o in objs:
        for slot in o.material_slots:
            m = slot.material
            if m is None:
                continue
            col = (0.8, 0.8, 0.8)
            if m.use_nodes:
                bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
                if bsdf is not None:
                    col = tuple(bsdf.inputs["Base Color"].default_value)[:3]
            hexcol = "".join(f"{max(0, min(255, round(lin_to_srgb(c) * 255))):02X}" for c in col)
            slot.material = L.mat(role_for(m.name), hexcol)


def load(file, name, target, axis="max", rot_z=0.0, pivot="bottom"):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=P + file)
    objs = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    convert_materials(objs)
    mn, mx = L.dims(objs)
    size = mx - mn
    ref = {"x": size.x, "y": size.y, "z": size.z, "max": max(size)}[axis]
    j = L.join(objs, name, smooth_angle=35)
    j.data.transform(Matrix.Rotation(math.radians(rot_z), 4, "Z") @ Matrix.Scale(target / ref, 4))
    bpy.context.view_layer.update()
    mn, mx = L.dims([j])
    piv = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z)) if pivot == "bottom" else (mn + mx) / 2
    j.data.transform(Matrix.Translation(-piv))
    j.location = (0, 0, 0)
    return j


L.reset()
L.REPORT.clear()
L.finish("MgVolleyball", [load("volleyball.glb", "Volleyball", 0.42, pivot="center")], angle=(60, 0, 30))
L.finish("MgBleachers", [load("bleachers.glb", "Bleachers", 5.0, axis="x")], angle=(65, 0, 20))
L.finish("MgScoreboard", [load("scoreboard.glb", "Scoreboard", 3.0, axis="z")], angle=(80, 0, 10))
L.finish("MgTrophy", [load("trophy.glb", "Trophy", 0.5, axis="z")], angle=(75, 0, 30))
# Front check renders for orientation (bleachers/scoreboard should face Blender -Y = Unity +Z).
for nm in ("MgBleachers", "MgScoreboard"):
    pass
print("\n".join(L.REPORT))
