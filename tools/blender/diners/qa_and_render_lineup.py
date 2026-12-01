"""Run automated Blender QA checks and render high-res AFTER lineup + close-up portrait sheets
of every upgraded customer asset in Overcooked2URP.
"""
import math
import os
import sys
import bpy
import mathutils

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)
import common_rig_bake as crb

REPO_ROOT = r"C:\Users\eric5\OneDrive\Desktop\오버쿡"
MODELS_DIR = os.path.join(REPO_ROOT, r"unity\Overcooked2URP\Assets\Art\Models")
OUT_DIR = r"C:\Users\eric5\.gemini\antigravity\brain\46026509-888a-40e4-9330-d28cb57a184a\scratch\after_qa"
os.makedirs(OUT_DIR, exist_ok=True)


def setup_studio(res_x=1920, res_y=1080):
    crb.clear_scene()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = "AgX"

    world = bpy.data.worlds.new("Studio")
    scene.world = world
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.19, 0.21, 0.26, 1.0)
    bg.inputs["Strength"].default_value = 1.25

    def add_light(name, ltype, loc, rot_deg, energy, size=4.0, color=(1, 1, 1)):
        ld = bpy.data.lights.new(name, type=ltype)
        ld.energy = energy
        ld.color = color
        if hasattr(ld, "size"):
            ld.size = size
        ob = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = [math.radians(a) for a in rot_deg]
        return ob

    add_light("KeySun", "SUN", (0, 0, 10), (42, 8, 28), 3.1, color=(1.0, 0.97, 0.92))
    add_light("FillArea", "AREA", (-6, -8, 4.5), (65, 0, -32), 260, 6.0, color=(0.86, 0.92, 1.0))
    add_light("RimArea", "AREA", (5, 7, 5.5), (122, 0, 150), 220, 5.0, color=(1.0, 0.94, 0.85))

    bpy.ops.mesh.primitive_plane_add(size=35, location=(0, 1, -0.005))
    gp = bpy.context.active_object
    gm = bpy.data.materials.new("Ground")
    bsdf = next(n for n in gm.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (0.24, 0.26, 0.30, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.78
    gp.data.materials.append(gm)
    return scene


def import_placed(rel_path, pos, scale=1.0, rot_z_deg=0.0):
    fp = os.path.join(MODELS_DIR, rel_path)
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=fp)
    new_objs = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new_objs if o.parent is None]
    grp = bpy.data.objects.new("GRP_" + os.path.splitext(os.path.basename(rel_path))[0], None)
    bpy.context.scene.collection.objects.link(grp)
    grp.location = pos
    grp.scale = (scale, scale, scale)
    grp.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
    for r in roots:
        r.parent = grp
    return new_objs


def render_shot(scene, cam_loc, target, lens, out_png):
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    cam = bpy.data.objects.new("Cam", cd)
    scene.collection.objects.link(cam)
    cam.location = cam_loc
    direction = mathutils.Vector(target) - cam.location
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam
    scene.render.filepath = out_png
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)


def run_qa_audit():
    print("\n=== FULL QA AUDIT OF ALL EXPORTED CUSTOMER FBX ASSETS ===")
    assets = [
        "Diners/SeatedCaramelVisitor.fbx",
        "Diners/MinerVisitor.fbx",
        "Diners/MinerWoodBench.fbx",
        "Diners/FlotationTubeVisitor.fbx",
        "Diners/DinerTableVisitors.fbx",
        "Diners/GondolaSeats.fbx",
        "Diners/CastleBearGuest.fbx",
        "Diners/CastleFoxGuest.fbx",
        "Diners/AlienDinerGreen.fbx",
        "Diners/AlienDinerPurple.fbx",
        "Diners/BistroGrannyDiner.fbx",
        "Diners/SkyAviatorDiner.fbx",
        "Winter/WinterSantaNpc.fbx",
    ]
    for rel in assets:
        fp = os.path.join(MODELS_DIR, rel)
        if not os.path.exists(fp):
            print(f"MISSING: {rel}")
            continue
        crb.clear_scene()
        bpy.ops.import_scene.fbx(filepath=fp)
        bpy.context.view_layer.update()
        meshes = [o for o in bpy.data.objects if o.type == "MESH"]
        arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
        tris = 0
        unweighted = 0
        for m in meshes:
            m.data.calc_loop_triangles()
            tris += len(m.data.loop_triangles)
            if any(mod.type == "ARMATURE" for mod in m.modifiers):
                unweighted += sum(1 for v in m.data.vertices if not any(g.weight > 1e-4 for g in v.groups))
        mn, mx = crb.world_bounds(meshes)
        sz = mx - mn
        acts = [a.name for a in bpy.data.actions]
        print(
            f"  OK {os.path.basename(rel):28s} size={os.path.getsize(fp)//1024:4d}KB "
            f"tris={tris:6d} arms={len(arms)}({[len(a.data.bones) for a in arms]}) "
            f"acts={len(acts)} unweighted={unweighted} "
            f"bounds=({sz.x:.2f}x{sz.y:.2f}x{sz.z:.2f}) z=[{mn.z:+.2f},{mx.z:+.2f}]"
        )


def render_after_sheets():
    # 1) Full 13-asset AFTER lineup (matching the BEFORE camera layout + new hero cast!)
    scene = setup_studio(1920, 1000)
    front_row = [
        ("Diners/SeatedCaramelVisitor.fbx", (-4.8, 0.0, 0.0), 1.0, 0.0),
        ("Diners/MinerVisitor.fbx", (-3.5, 0.0, 0.0), 1.0, 0.0),
        ("Diners/CastleBearGuest.fbx", (-2.2, 0.0, 0.0), 1.0, 0.0),
        ("Diners/CastleFoxGuest.fbx", (-0.9, 0.0, 0.0), 1.0, 0.0),
        ("Diners/AlienDinerGreen.fbx", (0.4, 0.0, 0.0), 1.0, 0.0),
        ("Diners/AlienDinerPurple.fbx", (1.7, 0.0, 0.0), 1.0, 0.0),
        ("Diners/BistroGrannyDiner.fbx", (3.0, 0.0, 0.0), 1.0, 0.0),
        ("Diners/SkyAviatorDiner.fbx", (4.3, 0.0, 0.0), 1.0, 0.0),
        ("Winter/WinterSantaNpc.fbx", (5.7, 0.0, 0.0), 0.72, 180.0),
    ]
    back_row = [
        ("Diners/FlotationTubeVisitor.fbx", (-4.5, 2.2, 0.0), 1.0, 0.0),
        ("Diners/MinerWoodBench.fbx", (-2.6, 2.2, 0.0), 1.0, -125.0),
        ("Diners/GondolaSeats.fbx", (0.0, 2.2, 0.0), 1.0, 0.0),
        ("Diners/DinerTableVisitors.fbx", (3.8, 2.5, 0.0), 0.85, 0.0),
    ]
    for rel, pos, sc, rz in front_row + back_row:
        import_placed(rel, pos, sc, rz)
    render_shot(scene, (0.3, -10.2, 3.6), (0.3, 0.8, 0.55), 42, os.path.join(OUT_DIR, "after_full_lineup.png"))

    # 2) Close-up Hero Portrait Sheet A (Higgsfield Gourmet, Miner, River Swimmer, Santa)
    scene = setup_studio(1920, 720)
    for rel, pos, sc, rz in [
        ("Diners/SeatedCaramelVisitor.fbx", (-2.1, 0.0, 0.0), 1.0, 12.0),
        ("Diners/MinerVisitor.fbx", (-0.7, 0.0, 0.0), 1.0, 8.0),
        ("Diners/FlotationTubeVisitor.fbx", (0.7, 0.0, 0.0), 1.0, -8.0),
        ("Winter/WinterSantaNpc.fbx", (2.1, 0.0, 0.0), 0.62, 168.0),
    ]:
        import_placed(rel, pos, sc, rz)
    render_shot(scene, (0.0, -6.4, 1.45), (0.0, 0.0, 0.54), 46, os.path.join(OUT_DIR, "after_closeup_A.png"))

    # 3) Close-up Hero Portrait Sheet B (Castle Bear, Castle Fox, Mint Alien, Lavender Alien, Granny, Aviator)
    scene = setup_studio(1920, 680)
    for rel, pos, sc, rz in [
        ("Diners/CastleBearGuest.fbx", (-3.0, 0.0, 0.0), 1.0, 12.0),
        ("Diners/CastleFoxGuest.fbx", (-1.8, 0.0, 0.0), 1.0, 8.0),
        ("Diners/AlienDinerGreen.fbx", (-0.6, 0.0, 0.0), 1.0, 5.0),
        ("Diners/AlienDinerPurple.fbx", (0.6, 0.0, 0.0), 1.0, -5.0),
        ("Diners/BistroGrannyDiner.fbx", (1.8, 0.0, 0.0), 1.0, -8.0),
        ("Diners/SkyAviatorDiner.fbx", (3.0, 0.0, 0.0), 1.0, -12.0),
    ]:
        import_placed(rel, pos, sc, rz)
    render_shot(scene, (0.0, -8.2, 1.55), (0.0, 0.0, 0.54), 45, os.path.join(OUT_DIR, "after_closeup_B.png"))
    print("AFTER_QA_SHEETS_RENDERED")


if __name__ == "__main__":
    run_qa_audit()
    render_after_sheets()
