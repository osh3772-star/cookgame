"""Build the 2 multi-character ensemble FBX assets preserving exact Unity table/chair slot transforms:
  1. DinerTableVisitors.fbx (3 distinct hero diners at Bistro patio tables:
       - east_table_mustard:        Higgsfield Parisian Gourmet (Warm Caramel + Burgundy Beret)
       - west_table_left_pale_blue: Bistro Granny Critic (Periwinkle Cardigan + Gold Spectacles)
       - west_table_right_green:    Cozy Bistro Bear Diner (Emerald Knit Vest + Red Bowtie)
     )
  2. GondolaSeats.fbx (2 hand-crafted bentwood crimson-velvet gondola cafe chairs seating:
       - Left  (-0.744, +0.024, rot +90°): Sky Aviator Diner (Leather Flight Cap + Brass Goggles)
       - Right (+0.744, -0.048, rot -90°): Higgsfield Parisian Gourmet (Sky-Blue Cardigan + Mustard Beret variant!)
     )
"""
import math
import os
import sys
import bpy
import bmesh
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import common_rig_bake as crb

REPO_ROOT = r"C:\Users\eric5\OneDrive\Desktop\오버쿡"
DINER_OUT = os.path.join(REPO_ROOT, r"unity\Overcooked2URP\Assets\Art\Models\Diners")
TEX_OUT = os.path.join(DINER_OUT, "Textures")
WORK_DIR = os.path.join(REPO_ROOT, r"tools\blender\diners\work")


def append_master_character(blend_name, slot_name, loc, rot_z, scale=1.0, phase_offset=0.0, override_basecolor=None):
    """Append the armature + mesh from a saved master .blend, place under a named Empty at exact slot transform,
    and re-author phase-offset animations so ensemble diners move organically & independently."""
    blend_path = os.path.join(WORK_DIR, blend_name)
    before = set(bpy.data.objects)
    with bpy.data.libraries.load(blend_path, link=False) as (data_from, data_to):
        data_to.objects = [n for n in data_from.objects]
    for ob in data_to.objects:
        if ob is not None:
            bpy.context.scene.collection.objects.link(ob)

    new_obs = [o for o in bpy.data.objects if o not in before]
    arms = [o for o in new_obs if o.type == "ARMATURE"]
    meshes = [o for o in new_obs if o.type == "MESH"]
    arm = arms[0]
    arm.name = f"{slot_name}__Rig"
    for idx, m in enumerate(meshes):
        m.name = f"{slot_name}__Mesh_{idx}" if idx > 0 else f"{slot_name}__Mesh"
        if override_basecolor:
            mat = m.data.materials[0].copy()
            mat.name = f"M_{slot_name}"
            for node in mat.node_tree.nodes:
                if node.type == "TEX_IMAGE" and node.image and "normal" not in node.image.name.lower():
                    node.image = bpy.data.images.load(override_basecolor)
                    node.image.colorspace_settings.name = "sRGB"
                    break
            m.data.materials[0] = mat

    # Clear imported actions and author clean phase-offset Idle + Cheer
    if arm.animation_data:
        arm.animation_data_clear()
    crb.add_diner_animations(arm, seated=True, phase_offset=phase_offset, facing_sign=-1.0)

    slot_emp = bpy.data.objects.new(slot_name, None)
    bpy.context.scene.collection.objects.link(slot_emp)
    slot_emp.location = loc
    slot_emp.rotation_euler = (0.0, 0.0, rot_z)
    slot_emp.scale = (scale, scale, scale)
    arm.parent = slot_emp
    return [slot_emp, arm] + meshes


def build_diner_table_visitors():
    print("\n=== Building DinerTableVisitors.fbx (3-Character Pixar Bistro Patio Ensemble) ===")
    crb.clear_scene()
    all_obs = []
    # Exact slot coordinates & orientations measured from original DinerTableVisitors.fbx!
    # Scale raised gently from 0.66 -> 0.78 so characters read richly alongside 0.98m hero chefs!
    all_obs += append_master_character(
        "master_bistro_gourmet.blend",
        "east_table_mustard",
        loc=(2.088, -0.636, 0.0),
        rot_z=-2.90,
        scale=0.78,
        phase_offset=0.0,
    )
    all_obs += append_master_character(
        "master_bistro_granny.blend",
        "west_table_left_pale_blue",
        loc=(-1.884, 0.576, 0.0),
        rot_z=1.57,
        scale=0.78,
        phase_offset=0.33,
    )
    all_obs += append_master_character(
        "master_bistro_bear.blend",
        "west_table_right_green",
        loc=(-0.948, 0.540, 0.0),
        rot_z=-1.57,
        scale=0.78,
        phase_offset=0.67,
    )

    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, "ensemble_diner_table_visitors.blend"))
    out_fbx = os.path.join(DINER_OUT, "DinerTableVisitors.fbx")
    sz = crb.export_unity_skeletal_fbx(all_obs, out_fbx)
    print(f"  EXPORTED {out_fbx} ({sz:,} bytes)")


def build_bentwood_chair(prefix, loc, rot_z):
    """Craft a charming Parisian/Gondola bentwood bistro chair with turned legs,
    curved oak backrest rail, and plush crimson tufted velvet seat & back cushions."""
    m_wood = bpy.data.materials.new(f"M_{prefix}_HoneyOak")
    bsdf_w = next(n for n in m_wood.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_w.inputs["Base Color"].default_value = (0.52, 0.30, 0.14, 1.0)
    bsdf_w.inputs["Roughness"].default_value = 0.52

    m_velvet = bpy.data.materials.new(f"M_{prefix}_CrimsonVelvet")
    bsdf_v = next(n for n in m_velvet.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_v.inputs["Base Color"].default_value = (0.72, 0.14, 0.16, 1.0)
    bsdf_v.inputs["Roughness"].default_value = 0.80

    m_gold = bpy.data.materials.new(f"M_{prefix}_BrassTrim")
    bsdf_g = next(n for n in m_gold.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_g.inputs["Base Color"].default_value = (0.90, 0.70, 0.24, 1.0)
    bsdf_g.inputs["Metallic"].default_value = 0.88
    bsdf_g.inputs["Roughness"].default_value = 0.26

    root = bpy.data.objects.new(f"{prefix}_ChairRoot", None)
    bpy.context.scene.collection.objects.link(root)
    root.location = loc
    root.rotation_euler = (0.0, 0.0, rot_z)
    parts = [root]

    def add_part(name, bm, mat, p_loc=(0, 0, 0), p_rot=(0, 0, 0)):
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new(name + "_Mesh")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        o.location = p_loc
        o.rotation_euler = [math.radians(a) for a in p_rot]
        o.data.materials.append(mat)
        crb.shade_smooth(o)
        o.parent = root
        parts.append(o)
        return o

    # Chair faces -Y in local space; seat top at z=0.23m, backrest at y=+0.19m
    # 1) Rounded wooden seat apron frame
    bm_seat = bmesh.new()
    bmesh.ops.create_cone(bm_seat, cap_ends=True, cap_tris=False, segments=24, radius1=0.225, radius2=0.230, depth=0.048)
    bmesh.ops.bevel(bm_seat, geom=list(bm_seat.edges), offset=0.008, segments=2, affect="EDGES")
    add_part(f"{prefix}_SeatFrame", bm_seat, m_wood, (0.0, 0.0, 0.205))

    # 2) Plush crimson velvet seat cushion + gold piping ring!
    bm_cush = bmesh.new()
    bmesh.ops.create_uvsphere(bm_cush, u_segments=24, v_segments=14, radius=1.0)
    bmesh.ops.scale(bm_cush, vec=(0.208, 0.205, 0.042), verts=bm_cush.verts)
    add_part(f"{prefix}_SeatCushion", bm_cush, m_velvet, (0.0, 0.0, 0.232))

    # 3) 4 sturdy splayed turned wooden legs
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            bm_leg = bmesh.new()
            bmesh.ops.create_cone(bm_leg, cap_ends=True, cap_tris=False, segments=12, radius1=0.018, radius2=0.024, depth=0.215)
            add_part(f"{prefix}_Leg_{sx:+.0f}_{sy:+.0f}", bm_leg, m_wood, (sx * 0.145, sy * 0.145, 0.105), (sy * -6.0, sx * 6.0, 0))

    # 4) Curved arched bentwood backrest posts + rounded velvet back medallion!
    for sx in (-1.0, 1.0):
        bm_post = bmesh.new()
        bmesh.ops.create_cone(bm_post, cap_ends=True, cap_tris=False, segments=12, radius1=0.022, radius2=0.018, depth=0.38)
        add_part(f"{prefix}_BackPost_{sx:+.0f}", bm_post, m_wood, (sx * 0.165, 0.185, 0.39), (-8, 0, 0))

    # Curved top arch rail
    bm_arch = bmesh.new()
    bmesh.ops.create_cube(bm_arch, size=1.0)
    bmesh.ops.scale(bm_arch, vec=(0.36, 0.042, 0.052), verts=bm_arch.verts)
    bmesh.ops.bevel(bm_arch, geom=list(bm_arch.edges), offset=0.014, segments=3, affect="EDGES")
    add_part(f"{prefix}_BackArch", bm_arch, m_wood, (0.0, 0.210, 0.565), (-8, 0, 0))

    # Plush crimson backrest medallion cushion + gold rivet button
    bm_bc = bmesh.new()
    bmesh.ops.create_uvsphere(bm_bc, u_segments=20, v_segments=12, radius=1.0)
    bmesh.ops.scale(bm_bc, vec=(0.155, 0.036, 0.130), verts=bm_bc.verts)
    add_part(f"{prefix}_BackCushion", bm_bc, m_velvet, (0.0, 0.185, 0.425), (-8, 0, 0))

    bm_btn = bmesh.new()
    bmesh.ops.create_uvsphere(bm_btn, u_segments=12, v_segments=8, radius=0.016)
    add_part(f"{prefix}_TuftButton", bm_btn, m_gold, (0.0, 0.155, 0.425))

    return parts


def build_gondola_seats():
    print("\n=== Building GondolaSeats.fbx (2 Sky-Voyager Diners on Crafted Bentwood Gondola Chairs) ===")
    crb.clear_scene()
    all_obs = []
    # Exact seat transforms measured from original GondolaSeats.fbx:
    # Left at (-0.744, +0.024, 0) facing +X (rot_z = +1.57)
    # Right at (+0.744, -0.048, 0) facing -X (rot_z = -1.57)
    all_obs += build_bentwood_chair("LeftGondola", (-0.744, 0.024, 0.0), 1.57)
    all_obs += build_bentwood_chair("RightGondola", (0.744, -0.048, 0.0), -1.57)

    all_obs += append_master_character(
        "master_sky_aviator.blend",
        "Left_SkyAviator",
        loc=(-0.744, 0.024, 0.04),
        rot_z=1.57,
        scale=0.78,
        phase_offset=0.14,
    )
    all_obs += append_master_character(
        "master_bistro_gourmet.blend",
        "Right_SkyGourmetBlue",
        loc=(0.744, -0.048, 0.04),
        rot_z=-1.57,
        scale=0.78,
        phase_offset=0.58,
        override_basecolor=os.path.join(TEX_OUT, "Diner_BistroGourmet_Blue_BaseColor.png"),
    )

    bpy.context.view_layer.update()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, "ensemble_gondola_seats.blend"))
    out_fbx = os.path.join(DINER_OUT, "GondolaSeats.fbx")
    sz = crb.export_unity_skeletal_fbx(all_obs, out_fbx)
    print(f"  EXPORTED {out_fbx} ({sz:,} bytes)")


if __name__ == "__main__":
    build_diner_table_visitors()
    build_gondola_seats()
    print("\nALL_ENSEMBLES_BUILT_OK")
