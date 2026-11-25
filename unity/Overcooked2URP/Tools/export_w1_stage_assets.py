"""
Exports World 1 Stage GLB props (read-only from public/assets/astra/) into Unity-ready FBXs:
  1. public/assets/astra/story12-waterside-lantern-v01.glb -> Assets/Art/Models/Architecture/Story12WatersideLantern.fbx
  2. public/assets/astra/story15-gondola-v1.glb -> Assets/Art/Models/Architecture/Story15Gondola.fbx

Also prints bone names of ChefAnimated.fbx vs ChefFk01_Glasses.fbx for animator compatibility verification.
Usage:
  blender --background --python Tools/export_w1_stage_assets.py
"""
import os
import bpy


REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
ARCH_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Assets", "Art", "Models", "Architecture")


def ensure_material_colors(mat):
    if not mat:
        return
    if not mat.use_nodes:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if not bsdf:
        return
    # Slight saturation/brightness safety check
    n = mat.name.lower()
    if "warm_frosted" in n:
        bsdf.inputs["Base Color"].default_value = (1.0, 0.84, 0.50, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.25


def export_lantern():
    in_path = os.path.join(REPO_ROOT, "public", "assets", "astra", "story12-waterside-lantern-v01.glb")
    out_path = os.path.join(ARCH_DIR, "Story12WatersideLantern.fbx")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_path)
    bpy.context.view_layer.update()

    # Remove lights/cameras if any
    for obj in list(bpy.data.objects):
        if obj.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(obj, do_unlink=True)
    for mat in bpy.data.materials:
        ensure_material_colors(mat)

    os.makedirs(ARCH_DIR, exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        object_types={"EMPTY", "MESH"},
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        path_mode="COPY",
        embed_textures=True,
    )
    print(f"[DONE] Story12WatersideLantern -> {out_path} ({os.path.getsize(out_path)} bytes)")


def export_gondola():
    in_path = os.path.join(REPO_ROOT, "public", "assets", "astra", "story15-gondola-v1.glb")
    out_path = os.path.join(ARCH_DIR, "Story15Gondola.fbx")
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_path)
    bpy.context.view_layer.update()

    for obj in list(bpy.data.objects):
        if obj.type in ("CAMERA", "LIGHT"):
            bpy.data.objects.remove(obj, do_unlink=True)

    # Note: In Blender after glTF import, check bounds of S15_MainDeck, S15_ServingDeck, S15_PrepBench
    for root_name in ("S15_MainDeck", "S15_ServingDeck", "S15_PrepBench"):
        root = bpy.data.objects.get(root_name)
        if root:
            # Verify root exists & report child count
            kids = [o for o in bpy.data.objects if o.parent == root or o.name.startswith(root_name)]
            print(f"[Gondola] {root_name}: parent={root.parent and root.parent.name}, parts={len(kids)}, rot={tuple(round(a,3) for a in root.rotation_euler)}")

    os.makedirs(ARCH_DIR, exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        object_types={"EMPTY", "MESH"},
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        path_mode="COPY",
        embed_textures=True,
    )
    print(f"[DONE] Story15Gondola -> {out_path} ({os.path.getsize(out_path)} bytes)")


def check_bones():
    bones = {}
    for label, rel in (
        ("ChefAnimated", r"unity\Overcooked2URP\Assets\Art\Models\Chefs\ChefAnimated.fbx"),
        ("ChefFk01", r"unity\Overcooked2URP\Assets\Art\Models\Chefs\ChefFk01_Glasses.fbx"),
    ):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.fbx(filepath=os.path.join(REPO_ROOT, rel))
        arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
        bones[label] = [b.name for b in arms[0].data.bones] if arms else []
    print("[Bones] ChefAnimated:", bones["ChefAnimated"][:12], "count=", len(bones["ChefAnimated"]))
    print("[Bones] ChefFk01:", bones["ChefFk01"][:12], "count=", len(bones["ChefFk01"]))


if __name__ == "__main__":
    export_lantern()
    export_gondola()
    check_bones()
