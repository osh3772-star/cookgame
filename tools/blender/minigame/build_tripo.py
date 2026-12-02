"""Normalise the Higgsfield (Tripo text-to-3D) results and export them for Unity.

Expects the GLBs imported as objects named TRIPO_<Name>_* (see inspect step) or
imports them from hf_status.json. Each model is rotated to face Blender -Y,
scaled to its in-game size, given a pivot, its 2048 texture downscaled to 1024
and saved next to the FBX as <Asset>_Color.png.
"""
import bpy, json, math, os
import mglib as L
from mathutils import Vector

STATUS = r"C:/Users/eric5/AppData/Local/Temp/claude/a15d7e575d5e8fd3/ef4b8cbb-64e1-4060-9f2f-0d4491440744/scratchpad/blender/hf_status.json"

# name -> (asset, z-rotation deg, target size on axis, axis, pivot mode)
SPEC = {
    "GoldenFish": ("MgGoldenFish", 180, 0.62, "y", "center"),
    "Seagull": ("MgSeagull", 180, 0.95, "x", "center"),
    "Cauldron": ("MgCauldron", 0, 1.75, "x", "bottom"),
    "MineCart": ("MgMineCart", 90, 1.35, "y", "bottom"),
    "ProduceCrate": ("MgProduceCrate", 0, 0.56, "max", "center"),
}


def ensure_imported(name, path):
    objs = [o for o in bpy.data.objects if o.name.startswith("TRIPO_" + name) and o.type == "MESH"]
    if objs:
        return objs
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for o in new:
        o.name = "TRIPO_" + name + "_" + o.name
    return [o for o in new if o.type == "MESH"]


status = json.load(open(STATUS, encoding="utf-8"))
L.REPORT.clear()
for name, (asset, rot, target, axis, pivot_mode) in SPEC.items():
    objs = ensure_imported(name, status[name]["path"])
    # drop empties/parents so world transforms are baked by join
    for o in objs:
        o.rotation_mode = "XYZ"
    mn, mx = L.dims(objs)
    size = mx - mn
    ref = {"x": size.x, "y": size.y, "z": size.z, "max": max(size)}
    if rot in (90, 270) and axis in ("x", "y"):
        ref_len = size.y if axis == "x" else size.x
    else:
        ref_len = ref[axis]
    s = target / ref_len
    joined = L.join(objs, asset, pivot=(0, 0, 0), smooth_angle=None)
    me = joined.data
    from mathutils import Matrix
    me.transform(Matrix.Rotation(math.radians(rot), 4, "Z") @ Matrix.Scale(s, 4))
    me.update()
    bpy.context.view_layer.update()
    mn, mx = L.dims([joined])
    if pivot_mode == "bottom":
        piv = Vector(((mn.x + mx.x) / 2, (mn.y + mx.y) / 2, mn.z))
    else:
        piv = (mn + mx) / 2
    me.transform(Matrix.Translation(-piv))
    me.update()
    joined.location = (0, 0, 0)
    # texture: downscale, save next to the FBX, relink from disk
    for slot in joined.material_slots:
        m = slot.material
        if m is None or not m.use_nodes:
            continue
        m.name = "MGTex_" + asset[2:]
        for node in m.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image is not None:
                img = node.image
                if max(img.size) > 1024:
                    img.scale(1024, 1024)
                path = os.path.join(L.UNITY_OUT, asset + "_Color.png")
                os.makedirs(L.UNITY_OUT, exist_ok=True)
                img.filepath_raw = path
                img.file_format = "PNG"
                img.save()
                fresh = bpy.data.images.load(path, check_existing=False)
                fresh.name = asset + "_Color"
                node.image = fresh
    L.finish(asset, [joined], angle=(62, 0, 38))

print("\n".join(L.REPORT))
