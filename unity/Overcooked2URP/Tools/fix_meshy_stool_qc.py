"""
QC & Unity FBX Converter for Muse's Meshy 6 Lite Stool (`seating-stool_meshy6lite.glb`).
Fixes the two Muse QC items (2026-11-24 21:02):
  1. Scales vertical axis by ~0.52 so height:diameter drops from 1.036 to 0.542 (diameter ~0.48m, height ~0.26m).
  2. Preserves the original Meshy PBR material on the lower wood frame (`StoolWoodFrame`) and extracts
     BaseColor/Normal textures for deterministic URP binding in Unity, while splitting upper cushion
     faces (z >= 72% height) into a separate `StoolCushion` material slot for per-seat color tinting.
  3. Decimates high-poly count (146k tris) down to <= 6,000 tris for game-ready runtime budgets while
     preserving UV coordinates.

Usage:
  blender --background --python Tools/fix_meshy_stool_qc.py -- <input_stool.glb> [output_stool.fbx]
"""
import os
import sys
import bpy
from mathutils import Vector


def save_image_if_packed(img, out_path):
    if img is None:
        return
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    img.filepath_raw = out_path
    img.file_format = "PNG"
    try:
        img.save_render(out_path)
    except Exception:
        try:
            img.save()
        except Exception:
            pass


def main() -> None:
    argv = sys.argv
    extra = argv[argv.index("--") + 1:] if "--" in argv else []
    if not extra:
        print("Usage: blender --background --python fix_meshy_stool_qc.py -- <input.glb> [output.fbx]")
        sys.exit(1)

    in_path = os.path.abspath(extra[0])
    out_path = os.path.abspath(extra[1]) if len(extra) > 1 else os.path.splitext(in_path)[0] + "_QC.fbx"
    tex_dir = os.path.abspath(os.path.join(os.path.dirname(out_path), "..", "..", "Textures", "Diners"))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_path)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        raise RuntimeError("No mesh objects found in input GLB")

    bpy.ops.object.select_all(action="DESELECT")
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    if len(meshes) > 1:
        bpy.ops.object.join()
    obj = bpy.context.active_object
    obj.name = "BistroStool"
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    # Normalize to ~0.48m diameter + 0.542 height ratio (height ~0.26m)
    coords = [obj.matrix_world @ v.co for v in obj.data.vertices]
    min_v = Vector((min(c.x for c in coords), min(c.y for c in coords), min(c.z for c in coords)))
    max_v = Vector((max(c.x for c in coords), max(c.y for c in coords), max(c.z for c in coords)))
    dx = max(1e-4, max_v.x - min_v.x)
    dy = max(1e-4, max_v.y - min_v.y)
    dz = max(1e-4, max_v.z - min_v.z)
    diam = max(dx, dy)
    target_diam = 0.48
    target_height = target_diam * 0.542
    xy_scale = target_diam / diam
    z_scale = target_height / dz

    cx = (min_v.x + max_v.x) * 0.5
    cy = (min_v.y + max_v.y) * 0.5
    for v in obj.data.vertices:
        v.co.x = (v.co.x - cx) * xy_scale
        v.co.y = (v.co.y - cy) * xy_scale
        v.co.z = (v.co.z - min_v.z) * z_scale
    obj.data.update()

    # Decimate heavy Meshy mesh (146,970 tris -> ~5,800 tris) preserving UVs
    obj.data.calc_loop_triangles()
    tri_count = len(obj.data.loop_triangles)
    if tri_count > 6500:
        dec = obj.modifiers.new(name="GameReadyDecimate", type="DECIMATE")
        dec.ratio = 5800.0 / float(tri_count)
        bpy.ops.object.modifier_apply(modifier=dec.name)

    obj.data.calc_loop_triangles()
    dec_tris = len(obj.data.loop_triangles)

    # Rename primary PBR material to StoolWoodFrame & extract packed maps for URP reliability
    if len(obj.data.materials) == 0:
        frame_mat = bpy.data.materials.new(name="StoolWoodFrame")
        obj.data.materials.append(frame_mat)
    else:
        frame_mat = obj.data.materials[0]
        frame_mat.name = "StoolWoodFrame"

    if frame_mat.use_nodes:
        bsdf = frame_mat.node_tree.nodes.get("Principled BSDF")
        for l in list(frame_mat.node_tree.links):
            if l.from_node.type == "TEX_IMAGE" and getattr(l.from_node, "image", None):
                img = l.from_node.image
                if bsdf and l.to_node == bsdf and l.to_socket.name == "Base Color":
                    save_image_if_packed(img, os.path.join(tex_dir, "StoolFrame_BaseMap.png"))
                elif l.to_node.type == "NORMAL_MAP":
                    save_image_if_packed(img, os.path.join(tex_dir, "StoolFrame_Normal.png"))

    # Add dedicated StoolCushion slot for upper cushion polygons (z >= 72% height)
    cushion_mat = bpy.data.materials.new(name="StoolCushion")
    cushion_mat.use_nodes = True
    bsdf_c = cushion_mat.node_tree.nodes.get("Principled BSDF")
    if bsdf_c:
        bsdf_c.inputs["Base Color"].default_value = (0.76, 0.21, 0.19, 1.0)
        bsdf_c.inputs["Roughness"].default_value = 0.65
    cushion_slot = len(obj.data.materials)
    obj.data.materials.append(cushion_mat)

    cut_z = target_height * 0.72
    cushion_polys = 0
    for poly in obj.data.polygons:
        if (obj.matrix_world @ poly.center).z >= cut_z:
            poly.material_index = cushion_slot
            cushion_polys += 1

    for img in bpy.data.images:
        if img.source in ("FILE", "GENERATED") and img.packed_file is None:
            try:
                img.pack()
            except Exception:
                pass

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        object_types={"MESH"},
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        path_mode="COPY",
        embed_textures=True,
    )
    uv_count = len(obj.data.uv_layers)
    print(f"[DONE] QC Stool FBX saved: {out_path} ({os.path.getsize(out_path)} bytes) | tris={dec_tris} | uvs={uv_count} | cushionPolys={cushion_polys}")


if __name__ == "__main__":
    main()
