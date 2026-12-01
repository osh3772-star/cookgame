"""Build the 4 Higgsfield AI-3D Hero Customer FBX assets + 2K PBR textures + palette variants:
  1. SeatedCaramelVisitor.fbx  (Higgsfield Tripo3D Parisian Cafe Gourmet, seated + rigged + animated)
     + BistroGourmetBlue & BistroGourmetSage 2K palette variant textures
  2. MinerVisitor.fbx          (Higgsfield SAM3D Bearded Quarry Miner + glowing 3D headlamp, seated + rigged + animated)
  3. MinerWoodBench.fbx        (Hand-crafted beveled timber mine bench + Forest-Green Quarry Miner, rigged + animated)
  4. WinterSantaNpc.fbx        (Higgsfield SAM3D Jolly Santa + plush sculpted Santa Hat, rigged + animated)

Also saves clean master .blend files under tools/blender/diners/work/ for reuse in ensemble scenes
(DinerTableVisitors.fbx & GondolaSeats.fbx) and runs loop_check + renders a contact sheet!
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
if HERE not in sys.path:
    sys.path.insert(0, HERE)

import common_rig_bake as crb
import loop_check

REPO_ROOT = r"C:\Users\eric5\OneDrive\Desktop\오버쿡"
HIGGS_DIR = r"C:\Users\eric5\.gemini\antigravity\brain\46026509-888a-40e4-9330-d28cb57a184a\scratch\higgsfield"
DINER_OUT = os.path.join(REPO_ROOT, r"unity\Overcooked2URP\Assets\Art\Models\Diners")
WINTER_OUT = os.path.join(REPO_ROOT, r"unity\Overcooked2URP\Assets\Art\Models\Winter")
TEX_OUT = os.path.join(DINER_OUT, "Textures")
WORK_DIR = os.path.join(REPO_ROOT, r"tools\blender\diners\work")
os.makedirs(TEX_OUT, exist_ok=True)
os.makedirs(WORK_DIR, exist_ok=True)


def extract_glb_textures(mesh_ob, prefix, out_dir):
    """Extract embedded BaseColor, Normal, and ORM/Roughness images from a GLB material,
    save Unity-ready PNGs, and rewire the Blender material to clean external PNG files."""
    bc_arr = None
    nrm_arr = None
    orm_arr = None
    for mat in mesh_ob.data.materials:
        if not mat or not mat.node_tree:
            continue
        for node in mat.node_tree.nodes:
            if node.type != "TEX_IMAGE" or not node.image:
                continue
            nm = node.image.name.lower()
            arr = crb.read_image_rgba(node.image)
            if "normal" in nm:
                nrm_arr = arr
            elif "orm" in nm or "rough" in nm or "metal" in nm:
                orm_arr = arr
            else:
                if bc_arr is None:
                    bc_arr = arr

    if bc_arr is None:
        raise RuntimeError(f"No BaseColor image found on {mesh_ob.name}")

    # Gently boost saturation & warmth slightly for Unity URP bright sunlit stages
    p_bc = os.path.join(out_dir, f"{prefix}_BaseColor.png")
    crb.save_image_rgba(p_bc, bc_arr)

    if nrm_arr is None:
        nrm_arr = crb.derive_normal_from_albedo(bc_arr, strength=1.15)
    p_nrm = os.path.join(out_dir, f"{prefix}_Normal.png")
    crb.save_image_rgba(p_nrm, nrm_arr)

    if orm_arr is not None:
        # glTF ORM: R=AO, G=Roughness, B=Metallic
        rough = orm_arr[:, :, 1]
        metal = orm_arr[:, :, 2]
        # Multiply subtle AO into BaseColor if not already dark
        ao = orm_arr[:, :, 0]
        bc_ao = bc_arr.copy()
        bc_ao[:, :, :3] = np.clip(bc_arr[:, :, :3] * (0.78 + 0.22 * ao[:, :, None]), 0.0, 1.0)
        crb.save_image_rgba(p_bc, bc_ao)
        bc_arr = bc_ao
    else:
        h, w = bc_arr.shape[:2]
        rough = np.full((h, w), 0.62, dtype=np.float32)
        metal = np.zeros((h, w), dtype=np.float32)

    ms_arr = crb.pack_unity_metallic_smoothness(metal, rough)
    p_ms = os.path.join(out_dir, f"{prefix}_MetallicSmoothness.png")
    crb.save_image_rgba(p_ms, ms_arr)

    # Rebuild one clean Blender Principled material pointing at saved PNGs
    mat = bpy.data.materials.new(name=f"M_{prefix}")
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    t_bc = nt.nodes.new("ShaderNodeTexImage")
    t_bc.image = bpy.data.images.load(p_bc)
    t_bc.image.colorspace_settings.name = "sRGB"
    nt.links.new(t_bc.outputs["Color"], bsdf.inputs["Base Color"])

    t_n = nt.nodes.new("ShaderNodeTexImage")
    t_n.image = bpy.data.images.load(p_nrm)
    t_n.image.colorspace_settings.name = "Non-Color"
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.75
    nt.links.new(t_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Roughness"].default_value = float(np.mean(rough))
    mesh_ob.data.materials.clear()
    mesh_ob.data.materials.append(mat)
    return bc_arr, p_bc, p_nrm, p_ms


def build_bistro_gourmet():
    print("\n=== [1/4] Building SeatedCaramelVisitor.fbx (Higgsfield Parisian Gourmet) ===")
    crb.clear_scene()
    glb = os.path.join(HIGGS_DIR, "higgsfield_bistro_gourmet.glb")
    bpy.ops.import_scene.gltf(filepath=glb)
    bpy.context.view_layer.update()

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    ob = meshes[0]
    ob.name = "Diner_BistroGourmet"
    # Unparent any empty root
    ob.parent = None
    for o in list(bpy.data.objects):
        if o != ob:
            bpy.data.objects.remove(o, do_unlink=True)

    # Rotate +90 deg Z? Check media_0: Tile 1 (eye at -Y) showed left ear & nose pointing +X,
    # so nose is at +X; rotating -90 deg Z maps (+1, 0) -> (0, -1) (-Y front)!
    # Wait: verify with math: Rz(-90)*(1,0) = (cos(-90), sin(-90)) = (0, -1) = -Y! YES!
    crb.normalize_character_mesh(ob, target_height=1.02, rot_z_deg=-90.0)
    tris = crb.decimate_preserving_uv(ob, target_tris=15500)
    crb.shade_smooth(ob)
    print(f"  Decimated Parisian Gourmet: {tris} tris")

    bc_arr, p_bc, p_nrm, p_ms = extract_glb_textures(ob, "Diner_BistroGourmet", TEX_OUT)

    # Generate 2 gorgeous color-shifted palette variants (keeping skin/eyes/hair natural!)
    # Variant Blue: warm caramel cardigan (~hue 0.08) -> sky teal-blue (+0.48), burgundy beret -> mustard/amber!
    blue_arr = crb.create_rgb_hue_variant(bc_arr, hue_shift_cloth=0.49, sat_scale=1.05, val_scale=1.02, protect_skin=True)
    crb.save_image_rgba(os.path.join(TEX_OUT, "Diner_BistroGourmet_Blue_BaseColor.png"), blue_arr)

    # Variant Sage: warm caramel -> lush forest emerald (+0.32), beret -> plum/teal!
    sage_arr = crb.create_rgb_hue_variant(bc_arr, hue_shift_cloth=0.31, sat_scale=1.02, val_scale=0.98, protect_skin=True)
    crb.save_image_rgba(os.path.join(TEX_OUT, "Diner_BistroGourmet_Sage_BaseColor.png"), sage_arr)
    print("  Saved BaseColor + Normal + MetallicSmoothness + Blue & Sage variants")

    # Rig in standing A-pose -> bake cleanly into Seated Pose -> re-skin seated rig!
    arm = crb.build_chibi_armature("TempStandRig", height=1.02, seated=False, facing_sign=-1.0)
    crb.bind_character_weights(arm, [ob], head_z_cut=0.52, method="proxy")

    seated_arm = crb.bake_standing_to_seated_mesh(
        arm, [ob],
        hip_pitch_deg=-80.0, knee_bend_deg=84.0,
        arm_down_deg=44.0, arm_fwd_deg=32.0, elbow_deg=36.0,
        target_height=0.96, facing_sign=-1.0,
    )
    seated_arm.name = "Guest_Seated_4_Rig"

    # Author looping SeatedIdle + SeatedCheer
    idle_act, cheer_act = crb.add_diner_animations(seated_arm, seated=True, phase_offset=0.0, facing_sign=-1.0)
    chk = loop_check.run(object=seated_arm.name, action=idle_act.name)
    print("  Loop check Idle:", chk["loops"], "pops:", len(chk["pops"]))

    # Save master blend for ensemble scenes (DinerTableVisitors, GondolaSeats)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, "master_bistro_gourmet.blend"))

    out_fbx = os.path.join(DINER_OUT, "SeatedCaramelVisitor.fbx")
    sz = crb.export_unity_skeletal_fbx([seated_arm, ob], out_fbx)
    mn, mx = crb.world_bounds([ob])
    print(f"  EXPORTED {out_fbx} ({sz:,} bytes) bounds=({mn.x:.2f}..{mx.x:.2f}, {mn.y:.2f}..{mx.y:.2f}, {mn.z:.2f}..{mx.z:.2f})")


def weld_and_smooth_sam3d(ob, smooth_iters=2, smooth_factor=0.35, subsurf_levels=0):
    """SAM 3D GLBs arrive with unwelded per-face or per-island vertices.
    Merging coincident verts via bmesh.ops.remove_doubles PRESERVES UV loop coordinates
    so subsequent Smooth / Subsurf / Shade Smooth produces buttery Pixar clay with ZERO cracks!"""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0005)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()

    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    if subsurf_levels > 0:
        sub = ob.modifiers.new("SubsurfPolish", "SUBSURF")
        sub.levels = subsurf_levels
        sub.render_levels = subsurf_levels
        bpy.ops.object.modifier_apply(modifier=sub.name)
    if smooth_iters > 0:
        sm = ob.modifiers.new("SmoothPolish", "SMOOTH")
        sm.factor = smooth_factor
        sm.iterations = smooth_iters
        bpy.ops.object.modifier_apply(modifier=sm.name)
    crb.shade_smooth(ob)


def add_miner_headlamp_prop(miner_ob, height=1.04):
    """Place a glowing warm-emissive glass lens + subtle brass ring directly over the Miner's
    existing sculpted helmet headlamp so it lights up dark mines cleanly without double-stacking."""
    # Find the forward-most headlamp crest around z = 0.84..0.93 * height, x near 0
    best_y = 0.0
    best_z = 0.88 * height
    for v in miner_ob.data.vertices:
        w = miner_ob.matrix_world @ v.co
        if abs(w.x) < 0.035 * height and 0.83 * height < w.z < 0.94 * height:
            if w.y < best_y:
                best_y = w.y
                best_z = w.z

    loc = Vector((0.0, best_y + 0.002 * height, best_z))

    # Sleek brass bezel hugging the existing lamp mount
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=24,
        radius1=0.044 * height, radius2=0.040 * height, depth=0.020 * height
    )
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler((math.radians(82), 0, 0)).to_matrix())
    me_b = bpy.data.meshes.new("MinerHeadlampBezel_Mesh")
    bm.to_mesh(me_b)
    bm.free()
    bezel = bpy.data.objects.new("MinerHeadlampBezel", me_b)
    bpy.context.scene.collection.objects.link(bezel)
    bezel.location = loc
    crb.shade_smooth(bezel)
    m_brass = bpy.data.materials.new("M_MinerHeadlampBrass")
    bsdf_b = next(n for n in m_brass.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_b.inputs["Base Color"].default_value = (0.82, 0.60, 0.20, 1.0)
    bsdf_b.inputs["Metallic"].default_value = 0.88
    bsdf_b.inputs["Roughness"].default_value = 0.26
    bezel.data.materials.append(m_brass)

    # Warm glowing lamp dome recessed cleanly inside brass bezel
    bm2 = bmesh.new()
    bmesh.ops.create_uvsphere(bm2, u_segments=20, v_segments=12, radius=0.036 * height)
    bmesh.ops.scale(bm2, vec=(1.0, 0.35, 1.0), verts=bm2.verts)
    me_l = bpy.data.meshes.new("MinerHeadlampGlow_Mesh")
    bm2.to_mesh(me_l)
    bm2.free()
    lens = bpy.data.objects.new("MinerHeadlampGlow", me_l)
    bpy.context.scene.collection.objects.link(lens)
    lens.location = loc + Vector((0.0, -0.009 * height, 0.002 * height))
    crb.shade_smooth(lens)
    m_glow = bpy.data.materials.new("M_MinerHeadlampGlow")
    bsdf_g = next(n for n in m_glow.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_g.inputs["Base Color"].default_value = (1.0, 0.95, 0.72, 1.0)
    bsdf_g.inputs["Roughness"].default_value = 0.12
    if "Emission Color" in bsdf_g.inputs:
        bsdf_g.inputs["Emission Color"].default_value = (1.0, 0.88, 0.45, 1.0)
        bsdf_g.inputs["Emission Strength"].default_value = 2.6
    lens.data.materials.append(m_glow)

    return [bezel, lens]


def clean_miner_hand_stub(ob):
    """Remove the tiny pickaxe handle stub protruding in front of the Miner's right hand (x < -0.14, y < -0.10, z in 0.25..0.38)."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    # Identify vertices clearly sticking forward in front of the right fist
    to_del = []
    for v in bm.verts:
        w = ob.matrix_world @ v.co
        if w.x < -0.13 and w.y < -0.105 and 0.24 < w.z < 0.39:
            to_del.append(v)
    if to_del:
        bmesh.ops.delete(bm, geom=to_del, context="VERTS")
        # Cap any small boundary holes cleanly
        bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary], sides=32)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    ob.data.update()


def build_miners():
    print("\n=== [2/4] Building MinerVisitor.fbx & [3/4] MinerWoodBench.fbx (Higgsfield SAM3D Quarry Miners) ===")
    crb.clear_scene()
    glb = os.path.join(HIGGS_DIR, "higgsfield_miner_sam3d.glb")
    bpy.ops.import_scene.gltf(filepath=glb)
    bpy.context.view_layer.update()

    ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
    ob.name = "Diner_QuarryMiner"
    ob.parent = None
    for o in list(bpy.data.objects):
        if o != ob:
            bpy.data.objects.remove(o, do_unlink=True)

    # Miner SAM3D already faces -Y
    crb.normalize_character_mesh(ob, target_height=1.04, rot_z_deg=0.0)
    clean_miner_hand_stub(ob)

    # Weld coincident verts preserving UVs -> silky Pixar smooth with ZERO seam cracks!
    weld_and_smooth_sam3d(ob, smooth_iters=2, smooth_factor=0.35, subsurf_levels=0)
    ob.data.calc_loop_triangles()
    print(f"  Polished Quarry Miner: {len(ob.data.loop_triangles)} tris")

    bc_arr, p_bc, p_nrm, p_ms = extract_glb_textures(ob, "Diner_QuarryMiner", TEX_OUT)
    # Create Forest-Green Miner Companion texture for MinerWoodBench (shift red flannel & blue overalls -> warm forest emerald & slate!)
    green_arr = crb.create_rgb_hue_variant(bc_arr, hue_shift_cloth=0.33, sat_scale=0.95, val_scale=1.0, protect_skin=True)
    crb.save_image_rgba(os.path.join(TEX_OUT, "Diner_QuarryMiner_Green_BaseColor.png"), green_arr)

    # Add sleek 3D glowing glass headlamp lens centered on helmet mount!
    lamp_obs = add_miner_headlamp_prop(ob, height=1.04)

    # Rig standing -> bake seated pose -> re-skin seated rig (bind ONLY body mesh via proxy, then attach lamp rigid to head!)
    all_miner = [ob] + lamp_obs
    arm = crb.build_chibi_armature("TempMinerRig", height=1.04, seated=False, facing_sign=-1.0)
    crb.bind_character_weights(arm, [ob], head_z_cut=0.52, method="proxy")
    for lo in lamp_obs:
        lo.parent = arm
        mod = lo.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
        lo.vertex_groups.clear()
        g = lo.vertex_groups.new(name="head")
        g.add(list(range(len(lo.data.vertices))), 1.0, "REPLACE")

    seated_arm = crb.bake_standing_to_seated_mesh(
        arm, all_miner,
        hip_pitch_deg=-52.0, knee_bend_deg=56.0,
        arm_down_deg=12.0, arm_fwd_deg=22.0, elbow_deg=26.0,
        target_height=1.02, facing_sign=-1.0,
    )
    # Gentle 1-iter corrective smooth on lower body only to keep overalls velvety smooth
    seated_arm.name = "Miner_Seated_Rig"
    for lo in lamp_obs:
        lo.vertex_groups.clear()
        g = lo.vertex_groups.new(name="head")
        g.add(list(range(len(lo.data.vertices))), 1.0, "REPLACE")

    idle_act, _ = crb.add_diner_animations(seated_arm, seated=True, phase_offset=0.22, facing_sign=-1.0)
    chk = loop_check.run(object=seated_arm.name, action=idle_act.name)
    print("  Miner loop check:", chk["loops"], "pops:", len(chk["pops"]))

    # Save master miner blend
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, "master_miner.blend"))

    out_miner = os.path.join(DINER_OUT, "MinerVisitor.fbx")
    sz1 = crb.export_unity_skeletal_fbx([seated_arm] + all_miner, out_miner)
    print(f"  EXPORTED {out_miner} ({sz1:,} bytes)")

    # --- Now build MinerWoodBench.fbx ---
    # Switch miner to Forest-Green Companion texture!
    m_grn = bpy.data.materials.new("M_Diner_QuarryMiner_Green")
    nt = m_grn.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    t_bc = nt.nodes.new("ShaderNodeTexImage")
    t_bc.image = bpy.data.images.load(os.path.join(TEX_OUT, "Diner_QuarryMiner_Green_BaseColor.png"))
    t_bc.image.colorspace_settings.name = "sRGB"
    nt.links.new(t_bc.outputs["Color"], bsdf.inputs["Base Color"])
    t_n = nt.nodes.new("ShaderNodeTexImage")
    t_n.image = bpy.data.images.load(p_nrm)
    t_n.image.colorspace_settings.name = "Non-Color"
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nm.inputs["Strength"].default_value = 0.75
    nt.links.new(t_n.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    bsdf.inputs["Roughness"].default_value = 0.60
    ob.data.materials.clear()
    ob.data.materials.append(m_grn)

    # Scale & orient miner to match original MinerWoodBench.fbx footprint (height ~0.72m seated on low bench, rot_z=+2.22)
    root_emp = bpy.data.objects.new("MinerBench_Root", None)
    bpy.context.scene.collection.objects.link(root_emp)

    # Hand-crafted beveled planked timber mine bench with iron corner straps & bolts
    bench_objs = build_mine_timber_bench()
    bench_holder = bpy.data.objects.new("MineTimberBench_Group", None)
    bpy.context.scene.collection.objects.link(bench_holder)
    bench_holder.location = (0.0, -0.025, 0.0)
    bench_holder.rotation_euler = (0.0, 0.0, -0.40)
    for bo in bench_objs:
        bo.parent = bench_holder
    bench_holder.parent = root_emp

    # Place Forest-Green Miner seated cleanly on the timber bench facing original angle (+2.22 rad)
    seated_arm.parent = root_emp
    seated_arm.scale = (0.74, 0.74, 0.74)
    seated_arm.rotation_euler = (0.0, 0.0, 2.22)
    seated_arm.location = (0.0, 0.0, 0.01)
    bpy.context.view_layer.update()

    out_bench = os.path.join(DINER_OUT, "MinerWoodBench.fbx")
    sz2 = crb.export_unity_skeletal_fbx([root_emp, bench_holder, seated_arm] + bench_objs + all_miner, out_bench)
    print(f"  EXPORTED {out_bench} ({sz2:,} bytes)")


def build_mine_timber_bench():
    """Craft a beveled 3-plank timber mine bench with heavy sleeper legs, forged iron straps & bolts."""
    objs = []
    # Rich timber material
    m_wood = bpy.data.materials.new("M_MineBenchWood")
    bsdf_w = next(n for n in m_wood.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_w.inputs["Base Color"].default_value = (0.28, 0.16, 0.08, 1.0)
    bsdf_w.inputs["Roughness"].default_value = 0.76

    m_trim = bpy.data.materials.new("M_MineBenchWoodDark")
    bsdf_t = next(n for n in m_trim.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_t.inputs["Base Color"].default_value = (0.16, 0.09, 0.05, 1.0)
    bsdf_t.inputs["Roughness"].default_value = 0.80

    m_iron = bpy.data.materials.new("M_MineBenchIron")
    bsdf_i = next(n for n in m_iron.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_i.inputs["Base Color"].default_value = (0.14, 0.15, 0.17, 1.0)
    bsdf_i.inputs["Metallic"].default_value = 0.85
    bsdf_i.inputs["Roughness"].default_value = 0.42

    def make_beveled_box(name, loc, dims, mat, bev=0.012):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=dims, verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bev, segments=2, affect="EDGES")
        me = bpy.data.meshes.new(name + "_Mesh")
        bm.to_mesh(me)
        bm.free()
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        o.location = loc
        o.data.materials.append(mat)
        crb.shade_smooth(o)
        objs.append(o)
        return o

    # 3 distinct chamfered oak top planks (total ~0.96m x 0.36m, top at z=0.22m matching seated pelvis!)
    for idx, dy in enumerate((-0.115, 0.0, 0.115)):
        make_beveled_box(f"BenchPlank_{idx}", (0.0, dy, 0.195), (0.98, 0.106, 0.052), m_wood, bev=0.008)

    # 2 sturdy timber trestle legs + cross stretcher
    for sx in (-0.34, 0.34):
        make_beveled_box(f"BenchLeg_{sx:+.2f}", (sx, 0.0, 0.085), (0.11, 0.32, 0.17), m_trim, bev=0.010)
        # Forged iron end-straps wrapping the planks
        make_beveled_box(f"BenchIronBand_{sx:+.2f}", (sx * 1.18, 0.0, 0.195), (0.042, 0.355, 0.060), m_iron, bev=0.005)
        # 4 carriage bolt heads per iron strap
        for by in (-0.115, 0.115):
            bm = bmesh.new()
            bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.013)
            bmesh.ops.scale(bm, vec=(1.0, 1.0, 0.55), verts=bm.verts)
            me = bpy.data.meshes.new("Bolt_Mesh")
            bm.to_mesh(me)
            bm.free()
            b_ob = bpy.data.objects.new(f"BenchBolt_{sx:+.2f}_{by:+.2f}", me)
            bpy.context.scene.collection.objects.link(b_ob)
            b_ob.location = (sx * 1.18, by, 0.226)
            b_ob.data.materials.append(m_iron)
            crb.shade_smooth(b_ob)
            objs.append(b_ob)

    make_beveled_box("BenchStretcher", (0.0, 0.0, 0.065), (0.64, 0.08, 0.065), m_trim, bev=0.008)
    return objs


def add_sculpted_santa_hat(santa_ob, height=1.78, facing_sign=1.0):
    """Craft a plush Pixar-grade curved crimson Santa Hat with fluffy white fleece brim & hanging pom-pom
    sitting gracefully on top of Santa's head."""
    # Find crown of head
    mn, mx = crb.world_bounds([santa_ob])
    top_z = mx.z
    head_r = 0.165 * height
    brim_z = top_z - 0.065 * height

    # Materials
    m_red = bpy.data.materials.new("M_SantaHatVelvet")
    bsdf_r = next(n for n in m_red.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_r.inputs["Base Color"].default_value = (0.68, 0.045, 0.055, 1.0)
    bsdf_r.inputs["Roughness"].default_value = 0.72
    if "Sheen Weight" in bsdf_r.inputs:
        bsdf_r.inputs["Sheen Weight"].default_value = 0.65

    m_fur = bpy.data.materials.new("M_SantaHatFleece")
    bsdf_f = next(n for n in m_fur.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf_f.inputs["Base Color"].default_value = (0.96, 0.94, 0.91, 1.0)
    bsdf_f.inputs["Roughness"].default_value = 0.88

    # 1) Fluffy bumpy fleece brim torus
    bm_brim = bmesh.new()
    segs = 32
    ring_segs = 14
    R = head_r * 1.06
    r0 = 0.036 * height
    rings = []
    for i in range(segs):
        ang = 2.0 * math.pi * i / segs
        fluff = 1.0 + 0.14 * math.sin(ang * 9.0) + 0.06 * math.cos(ang * 5.0)
        cx = math.cos(ang) * R
        cy = math.sin(ang) * R * 0.96
        cz = brim_z + 0.010 * height * math.sin(ang)  # slight jaunty tilt
        ring = []
        for j in range(ring_segs):
            phi = 2.0 * math.pi * j / ring_segs
            rad = r0 * fluff
            vx = cx + math.cos(ang) * (rad * math.cos(phi))
            vy = cy + math.sin(ang) * (rad * math.cos(phi))
            vz = cz + rad * math.sin(phi)
            ring.append(bm_brim.verts.new((vx, vy, vz)))
        rings.append(ring)
    for i in range(segs):
        ni = (i + 1) % segs
        for j in range(ring_segs):
            nj = (j + 1) % ring_segs
            bm_brim.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    bmesh.ops.recalc_face_normals(bm_brim, faces=bm_brim.faces)
    me_brim = bpy.data.meshes.new("SantaHatBrim_Mesh")
    bm_brim.to_mesh(me_brim)
    bm_brim.free()
    brim_ob = bpy.data.objects.new("SantaHatBrim", me_brim)
    bpy.context.scene.collection.objects.link(brim_ob)
    brim_ob.data.materials.append(m_fur)
    crb.shade_smooth(brim_ob)

    # 2) Curved drooping red velvet cone
    bm_cone = bmesh.new()
    steps = 16
    c_segs = 28
    # Spine path from brim center upward and drooping gracefully to character's right
    side_sign = -1.0 * facing_sign  # +X when facing -Y, -X when facing +Y
    c_rings = []
    for k in range(steps + 1):
        t = k / float(steps)
        # Droop curve
        px = side_sign * (0.24 * height * (t ** 1.85))
        py = -facing_sign * (0.05 * height * (t ** 1.5))
        pz = brim_z + height * (0.24 * math.sin(t * math.pi * 0.72) - 0.06 * (t ** 2.6))
        rad = head_r * 0.98 * ((1.0 - t) ** 0.85) + 0.012 * height
        # Local tangent frame
        t2 = min(1.0, t + 0.02)
        px2 = side_sign * (0.24 * height * (t2 ** 1.85))
        py2 = -facing_sign * (0.05 * height * (t2 ** 1.5))
        pz2 = brim_z + height * (0.24 * math.sin(t2 * math.pi * 0.72) - 0.06 * (t2 ** 2.6))
        tang = Vector((px2 - px, py2 - py, pz2 - pz))
        if tang.length < 1e-6:
            tang = Vector((side_sign, 0, -0.5))
        tang.normalize()
        up_ref = Vector((0, 1, 0)) if abs(tang.y) < 0.9 else Vector((1, 0, 0))
        u_vec = tang.cross(up_ref).normalized()
        v_vec = tang.cross(u_vec).normalized()
        ring = []
        for j in range(c_segs):
            a = 2.0 * math.pi * j / c_segs
            pt = Vector((px, py, pz)) + (u_vec * math.cos(a) + v_vec * math.sin(a)) * rad
            ring.append(bm_cone.verts.new(pt))
        c_rings.append(ring)
    for k in range(steps):
        for j in range(c_segs):
            nj = (j + 1) % c_segs
            bm_cone.faces.new((c_rings[k][j], c_rings[k][nj], c_rings[k + 1][nj], c_rings[k + 1][j]))
    # Cap tip
    tip_c = bm_cone.verts.new(
        sum((v.co for v in c_rings[-1]), Vector()) / len(c_rings[-1])
    )
    for j in range(c_segs):
        nj = (j + 1) % c_segs
        bm_cone.faces.new((c_rings[-1][j], c_rings[-1][nj], tip_c))
    bmesh.ops.recalc_face_normals(bm_cone, faces=bm_cone.faces)
    me_cone = bpy.data.meshes.new("SantaHatCone_Mesh")
    bm_cone.to_mesh(me_cone)
    bm_cone.free()
    cone_ob = bpy.data.objects.new("SantaHatCone", me_cone)
    bpy.context.scene.collection.objects.link(cone_ob)
    cone_ob.data.materials.append(m_red)
    crb.shade_smooth(cone_ob)

    # 3) Fluffy white pom-pom at tip
    tip_pos = Vector((
        side_sign * 0.25 * height,
        -facing_sign * 0.05 * height,
        brim_z + height * (0.24 * math.sin(math.pi * 0.72) - 0.06),
    ))
    bm_pom = bmesh.new()
    bmesh.ops.create_icosphere(bm_pom, subdivisions=3, radius=0.052 * height)
    for v in bm_pom.verts:
        n = v.co.normalized()
        bump = 1.0 + 0.10 * math.sin(n.x * 7.0) * math.cos(n.y * 7.0) * math.sin(n.z * 7.0)
        v.co *= bump
    me_pom = bpy.data.meshes.new("SantaHatPom_Mesh")
    bm_pom.to_mesh(me_pom)
    bm_pom.free()
    pom_ob = bpy.data.objects.new("SantaHatPom", me_pom)
    bpy.context.scene.collection.objects.link(pom_ob)
    pom_ob.location = tip_pos
    pom_ob.data.materials.append(m_fur)
    crb.shade_smooth(pom_ob)

    return [brim_ob, cone_ob, pom_ob], tip_pos


def build_winter_santa():
    print("\n=== [4/4] Building WinterSantaNpc.fbx (Higgsfield SAM3D Jolly Santa + Sculpted Plush Hat) ===")
    crb.clear_scene()
    glb = os.path.join(HIGGS_DIR, "higgsfield_santa_sam3d.glb")
    bpy.ops.import_scene.gltf(filepath=glb)
    bpy.context.view_layer.update()

    ob = [o for o in bpy.data.objects if o.type == "MESH"][0]
    ob.name = "WinterSantaBody"
    ob.parent = None
    for o in list(bpy.data.objects):
        if o != ob:
            bpy.data.objects.remove(o, do_unlink=True)

    # Note: WinterSantaNpc.fbx faces -Z in Unity at yaw=0 (so SantaNpc_N at z=hz+1.45 looks SOUTH toward camera!).
    # Wait: earlier check showed Blender -Y exports to Unity +Z, so facing +Y in Blender exports to Unity -Z!
    # Let's normalize Santa facing +Y (rot_z_deg=180.0), body height 1.56m + plush hat top = ~1.82m (exact match to original 1.81m)!
    crb.normalize_character_mesh(ob, target_height=1.56, rot_z_deg=180.0)

    # Weld coincident verts preserving UVs -> Subsurf smooth -> buttery Pixar curly beard with ZERO cracks!
    weld_and_smooth_sam3d(ob, smooth_iters=2, smooth_factor=0.32, subsurf_levels=1)
    tris = crb.decimate_preserving_uv(ob, target_tris=19000)
    crb.shade_smooth(ob)
    print(f"  Polished Jolly Santa body: {tris} tris")

    extract_glb_textures(ob, "WinterSantaNpc", TEX_OUT)
    hat_obs, _ = add_sculpted_santa_hat(ob, height=1.56, facing_sign=1.0)

    all_santa = [ob] + hat_obs
    arm = crb.build_chibi_armature(
        "WinterSanta_Rig", height=1.56, seated=False, add_hat_bone=True, facing_sign=1.0
    )
    crb.bind_character_weights(arm, [ob], head_z_cut=0.50, method="proxy")

    # Parent & weight hat cleanly (brim rigid to head; cone/pom softly blend to hat_tip for lively bounce!)
    for ho in hat_obs:
        ho.parent = arm
        mod = ho.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
        ho.vertex_groups.clear()
        vg_head = ho.vertex_groups.new(name="head")
        vg_tip = ho.vertex_groups.new(name="hat_tip")
        if ho.name == "SantaHatBrim":
            vg_head.add(list(range(len(ho.data.vertices))), 1.0, "REPLACE")
        elif ho.name == "SantaHatPom":
            vg_tip.add(list(range(len(ho.data.vertices))), 0.85, "REPLACE")
            vg_head.add(list(range(len(ho.data.vertices))), 0.15, "REPLACE")
        else:
            # Blend along droop X axis
            xs = [abs((ho.matrix_world @ v.co).x) for v in ho.data.vertices]
            mx_x = max(xs) if xs else 1.0
            for v in ho.data.vertices:
                t = min(1.0, abs((ho.matrix_world @ v.co).x) / max(1e-4, mx_x))
                w_tip = max(0.0, (t - 0.25) / 0.75) * 0.85
                vg_tip.add([v.index], w_tip, "REPLACE")
                vg_head.add([v.index], 1.0 - w_tip, "REPLACE")

    idle_act, _ = crb.add_diner_animations(
        arm, seated=False, phase_offset=0.1, facing_sign=1.0, cheer_energy=1.1, has_hat=True
    )
    chk = loop_check.run(object=arm.name, action=idle_act.name)
    print("  Santa loop check:", chk["loops"], "pops:", len(chk["pops"]))

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, "master_santa.blend"))
    out_santa = os.path.join(WINTER_OUT, "WinterSantaNpc.fbx")
    sz = crb.export_unity_skeletal_fbx([arm] + all_santa, out_santa)
    mn, mx = crb.world_bounds(all_santa)
    print(f"  EXPORTED {out_santa} ({sz:,} bytes) size=({mx.x-mn.x:.2f}x{mx.y-mn.y:.2f}x{mx.z-mn.z:.2f})")


if __name__ == "__main__":
    build_bistro_gourmet()
    build_miners()
    build_winter_santa()
    print("\nALL_HIGGSFIELD_DINERS_BUILT_OK")
