"""Inspect source .blend and .fbx files for Phase A audit."""
import argparse
import json
import os
import sys
import bpy
from mathutils import Vector


def world_bounds(obj):
    if obj.type != "MESH" or not obj.data or len(obj.data.vertices) == 0:
        return None
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [v.x for v in corners]
    ys = [v.y for v in corners]
    zs = [v.z for v in corners]
    return {
        "min": [round(min(xs), 4), round(min(ys), 4), round(min(zs), 4)],
        "max": [round(max(xs), 4), round(max(ys), 4), round(max(zs), 4)],
        "size": [round(max(xs) - min(xs), 4), round(max(ys) - min(ys), 4), round(max(zs) - min(zs), 4)],
    }


def summarize_scene(label):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    total_verts = 0
    total_tris = 0
    meshes = []
    prefix_counts = {}
    materials = []
    collections = {}

    for col in bpy.data.collections:
        collections[col.name] = {
            "objects": len(col.objects),
            "all_objects": len(col.all_objects),
            "hide_viewport": col.hide_viewport,
            "hide_render": col.hide_render,
        }

    for mat in bpy.data.materials:
        base_col = None
        has_img = False
        node_types = []
        if mat.node_tree:
            node_types = sorted({n.type for n in mat.node_tree.nodes})
            for n in mat.node_tree.nodes:
                if n.type == "TEX_IMAGE":
                    has_img = True
                if n.type == "BSDF_PRINCIPLED":
                    bc = n.inputs.get("Base Color")
                    if bc:
                        base_col = [round(float(c), 4) for c in bc.default_value[:4]]
        materials.append({
            "name": mat.name,
            "users": mat.users,
            "base_color": base_col,
            "has_image": has_img,
            "node_types": node_types,
        })

    g_min = [1e9, 1e9, 1e9]
    g_max = [-1e9, -1e9, -1e9]
    named_targets = []
    prefixes_3_1 = (
        "Far coral house ",
        "Blue foreground kiosk ",
        "Forest hut ",
        "Forest pennant ",
    )

    for obj in bpy.data.objects:
        parts = obj.name.split(" ")
        pref = " ".join(parts[:2]) if len(parts) >= 2 else obj.name.split("_")[0]
        prefix_counts[pref] = prefix_counts.get(pref, 0) + 1

        if obj.type == "MESH" and obj.data:
            me = obj.data
            nv = len(me.vertices)
            me.calc_loop_triangles()
            nt = len(me.loop_triangles)
            total_verts += nv
            total_tris += nt
            b = world_bounds(obj)
            if b:
                for i in range(3):
                    g_min[i] = min(g_min[i], b["min"][i])
                    g_max[i] = max(g_max[i], b["max"][i])
            entry = {
                "name": obj.name,
                "parent": obj.parent.name if obj.parent else None,
                "collections": [c.name for c in obj.users_collection],
                "verts": nv,
                "tris": nt,
                "mats": [m.name if m else None for m in me.materials],
                "uv_layers": [u.name for u in me.uv_layers],
                "color_attrs": [a.name for a in me.color_attributes],
                "modifiers": [m.type for m in obj.modifiers],
                "loc": [round(float(v), 4) for v in obj.location],
                "rot_deg": [round(float(v) * 57.2957795, 2) for v in obj.rotation_euler],
                "scale": [round(float(v), 4) for v in obj.scale],
                "bounds": b,
            }
            meshes.append(entry)
            if any(obj.name.startswith(p) for p in prefixes_3_1):
                named_targets.append(entry)

    top_prefixes = sorted(prefix_counts.items(), key=lambda kv: -kv[1])[:40]
    top_tris = sorted(meshes, key=lambda m: -m["tris"])[:30]

    return {
        "label": label,
        "blender_version": list(bpy.app.version),
        "object_count": len(bpy.data.objects),
        "mesh_count": len(meshes),
        "total_verts": total_verts,
        "total_tris": total_tris,
        "global_bounds": {
            "min": [round(v, 4) for v in g_min] if meshes else None,
            "max": [round(v, 4) for v in g_max] if meshes else None,
        },
        "collections": collections,
        "material_count": len(materials),
        "materials": materials,
        "top_prefixes": top_prefixes,
        "top_meshes_by_tris": top_tris,
        "section_3_1_targets": named_targets,
        "all_object_names": sorted([o.name for o in bpy.data.objects]),
    }


def main():
    argv = sys.argv
    if "--" in argv:
        argv = argv[argv.index("--") + 1:]
    else:
        argv = []
    parser = argparse.ArgumentParser()
    parser.add_argument("--blend", action="append", default=[])
    parser.add_argument("--fbx", action="append", default=[])
    parser.add_argument("--out", required=True)
    args = parser.parse_args(argv)

    results = {}
    for path in args.blend:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.wm.open_mainfile(filepath=path)
        results[os.path.basename(path)] = summarize_scene(path)

    for path in args.fbx:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=path)
        results[os.path.basename(path)] = summarize_scene(path)

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(results, f, ensure_ascii=False, indent=2)
    print(f"OK {args.out}")


if __name__ == "__main__":
    main()
