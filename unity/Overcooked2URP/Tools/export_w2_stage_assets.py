"""
Exports World 2 stage/prop GLBs (12) and diner GLBs (5) from read-only public/assets/
into Unity-ready FBXs under unity/Overcooked2URP/Assets/Art/Models/:
  - Strips CAMERA, LIGHT, and PREVIEW_* objects for architecture props
  - Strips CAMERA, LIGHT, PREVIEW_*, and helper Icosphere objects for diner models
  - Verifies expected contract root objects exist before exporting

Usage:
  blender --background --python unity/Overcooked2URP/Tools/export_w2_stage_assets.py
"""
import os
import bpy

REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
ARCH_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Assets", "Art", "Models", "Architecture")
DINERS_DIR = os.path.join(REPO_ROOT, "unity", "Overcooked2URP", "Assets", "Art", "Models", "Diners")

ARCH_JOBS = [
    ("public/assets/astra/story21-river-rafts-v1.glb", "Story21RiverRafts.fbx", ["S21_PrepRaft", "S21_CookRaft"]),
    ("public/assets/astra/s21-river-bank-layered-v01.glb", "Story21RiverBank.fbx", ["S21_RiverBankLayered_Module"]),
    ("public/assets/astra/story22-sky-gondolas-v1.glb", "Story22SkyGondolas.fbx", ["S22_ServeDeck", "S22_PrepDeck", "S22_CookDeck"]),
    ("public/assets/astra/s22-roof-steam-vent-v01.glb", "Story22RoofVent.fbx", ["S22_RoofVent_Visual"]),
    ("public/assets/sets/map-tools-v0.1/story23-shuttle-basket.glb", "Story23ShuttleBasket.fbx", ["S23_ShuttleBasket_Skin"]),
    ("public/assets/astra/s23-dining-checkered-v01.glb", "Story23DiningCheckered.fbx", ["S23_DiningCheckered_Module"]),
    ("public/assets/astra/story24-mine-shell-v1.glb", "Story24MineShell.fbx", ["S24_MineEnvironment"]),
    ("public/assets/astra/oc2-mine-timber-northwall-v1.glb", "MineTimberNorthWall.fbx", ["MineBackCliff", "MineHeaderBeam"]),
    ("public/assets/astra/s25-crystal-cluster-blue-v01.glb", "Story25CrystalBlue.fbx", ["S25_CrystalCluster_Blue"]),
    ("public/assets/astra/s25-crystal-cluster-green-v01.glb", "Story25CrystalGreen.fbx", ["S25_CrystalCluster_Green"]),
    ("public/assets/astra/story26-mine-floor-v02.glb", "Story26MineFloor.fbx", ["S26_MineFloorVisual_Only"]),
    ("public/assets/astra/s26-turntable-rail-trim-v01.glb", "Story26TurntableTrim.fbx", ["S26_TurntableTrim"]),
]

DINER_JOBS = [
    ("public/assets/diners/flotation-tube-visitor-v01.glb", "FlotationTubeVisitor.fbx"),
    ("public/assets/diners/miner-visitor-v01.glb", "MinerVisitor.fbx"),
    ("public/assets/diners/miner-wood-bench-v01.glb", "MinerWoodBench.fbx"),
    ("public/assets/diners/seated-caramel-v14.glb", "SeatedCaramelVisitor.fbx"),
    ("public/assets/diners/gondola-seats-v01.glb", "GondolaSeats.fbx"),
]


def strip_objects(strip_icospheres=False):
    for obj in list(bpy.data.objects):
        if obj.type in ("CAMERA", "LIGHT") or obj.name.startswith("PREVIEW_"):
            bpy.data.objects.remove(obj, do_unlink=True)
            continue
        if strip_icospheres and obj.name.startswith("Icosphere"):
            bpy.data.objects.remove(obj, do_unlink=True)


def export_arch_job(rel_in, out_name, expected_nodes):
    in_path = os.path.join(REPO_ROOT, rel_in)
    out_path = os.path.join(ARCH_DIR, out_name)
    if not os.path.isfile(in_path):
        raise FileNotFoundError(f"Missing source GLB: {in_path}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_path)
    bpy.context.view_layer.update()
    strip_objects(strip_icospheres=False)

    missing = [n for n in expected_nodes if bpy.data.objects.get(n) is None]
    if missing:
        raise RuntimeError(f"{rel_in} missing expected nodes: {missing}")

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
    print(f"[ARCH OK] {out_name} <- {rel_in} ({os.path.getsize(out_path)} bytes) | nodes={expected_nodes}")


# Diner GLBs cut out of a staged scene keep that scene's placement on their wrapper empties
# (miner-visitor-v01: root yaw -43.6 deg + 0.66 scale on "<prefix>__Guest_Seated_4"). In Unity that left the
# miner small, sitting on the floor and turned diagonally, hidden behind 2-4 rocks / 4-6 tables. Reset those
# wrapper transforms so the model matches SeatedCaramelVisitor's Guest_Seated_4 convention (scale 1, facing front).
DINER_NORMALIZE_ROOT = {"MinerVisitor.fbx"}


def normalize_wrapper_empties():
    for obj in bpy.data.objects:
        if obj.type != "EMPTY":
            continue
        obj.location = (0.0, 0.0, 0.0)
        obj.rotation_mode = "QUATERNION"
        obj.rotation_quaternion = (1.0, 0.0, 0.0, 0.0)
        obj.scale = (1.0, 1.0, 1.0)
    bpy.context.view_layer.update()


def export_diner_job(rel_in, out_name):
    in_path = os.path.join(REPO_ROOT, rel_in)
    out_path = os.path.join(DINERS_DIR, out_name)
    if not os.path.isfile(in_path):
        raise FileNotFoundError(f"Missing diner GLB: {in_path}")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=in_path)
    bpy.context.view_layer.update()
    strip_objects(strip_icospheres=True)
    if out_name in DINER_NORMALIZE_ROOT:
        normalize_wrapper_empties()
    # Drop QA preview actions (e.g. "QA_head_turn_not_source_motion"); diners are posed statically.
    for obj in bpy.data.objects:
        if obj.animation_data:
            obj.animation_data_clear()

    mesh_count = sum(1 for o in bpy.data.objects if o.type == "MESH")
    if mesh_count == 0:
        raise RuntimeError(f"{rel_in} had 0 meshes after stripping!")

    os.makedirs(DINERS_DIR, exist_ok=True)
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        object_types={"ARMATURE", "EMPTY", "MESH"},
        add_leaf_bones=False,
        bake_anim=False,
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        path_mode="COPY",
        embed_textures=True,
    )
    print(f"[DINER OK] {out_name} <- {rel_in} ({os.path.getsize(out_path)} bytes) | meshes={mesh_count}")


if __name__ == "__main__":
    # Optional: blender ... --python export_w2_stage_assets.py -- MinerVisitor.fbx  (export only the named outputs)
    import sys
    only = set(sys.argv[sys.argv.index("--") + 1:]) if "--" in sys.argv else set()
    if only:
        for rel_in, out_name, nodes in ARCH_JOBS:
            if out_name in only:
                export_arch_job(rel_in, out_name, nodes)
        for rel_in, out_name in DINER_JOBS:
            if out_name in only:
                export_diner_job(rel_in, out_name)
        print(f"[ONLY DONE] {sorted(only)}")
        raise SystemExit(0)
    for rel_in, out_name, nodes in ARCH_JOBS:
        export_arch_job(rel_in, out_name, nodes)
    for rel_in, out_name in DINER_JOBS:
        export_diner_job(rel_in, out_name)
    print(f"[ALL DONE] Exported {len(ARCH_JOBS)} arch + {len(DINER_JOBS)} diner FBXs.")
