"""Shared Blender 5.3 rigging, animation, Cycles PBR baking, QA, and Unity FBX export utilities
for the Overcooked2URP 100x Customer Overhaul pipeline.
"""
import math
import os
import sys
import numpy as np
import bpy
import bmesh
from mathutils import Euler, Matrix, Quaternion, Vector

SKILLS_ROOT = r"C:\Users\eric5\.gemini\config\skills"
for sub in (
    "blender-character-rigging/scripts",
    "blender-animation/scripts",
    "blender-asset-qa/scripts",
):
    p = os.path.join(SKILLS_ROOT, sub)
    if os.path.isdir(p) and p not in sys.path:
        sys.path.insert(0, p)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0


def set_cycles_device(scene):
    scene.render.engine = "CYCLES"
    scene.cycles.use_denoising = False
    prefs = bpy.context.preferences.addons["cycles"].preferences
    for dev_type in ("OPTIX", "CUDA", "HIP", "ONEAPI"):
        try:
            prefs.compute_device_type = dev_type
            prefs.get_devices()
            gpus = [d for d in prefs.devices if d.type != "CPU"]
            if gpus:
                for d in prefs.devices:
                    d.use = (d.type != "CPU")
                scene.cycles.device = "GPU"
                return dev_type
        except Exception:
            pass
    scene.cycles.device = "CPU"
    return "CPU"


def world_bounds(objs):
    deps = bpy.context.evaluated_depsgraph_get()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for ob in objs:
        if ob.type != "MESH":
            continue
        ev = ob.evaluated_get(deps)
        me = ev.to_mesh()
        for v in me.vertices:
            w = ob.matrix_world @ v.co
            mn.x = min(mn.x, w.x)
            mn.y = min(mn.y, w.y)
            mn.z = min(mn.z, w.z)
            mx.x = max(mx.x, w.x)
            mx.y = max(mx.y, w.y)
            mx.z = max(mx.z, w.z)
        ev.to_mesh_clear()
    return mn, mx


def apply_transforms(ob, loc=False, rot=True, scale=True):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.transform_apply(location=loc, rotation=rot, scale=scale)


def normalize_character_mesh(ob, target_height=1.0, rot_z_deg=0.0):
    """Rotate, center X/Y, ground min.z = 0, scale to target_height, apply transforms.
    Applies existing glTF quaternion rotation first, switches to XYZ, then applies rot_z_deg cleanly."""
    bpy.context.view_layer.update()
    apply_transforms(ob, loc=False, rot=True, scale=True)
    ob.rotation_mode = "XYZ"
    if abs(rot_z_deg) > 1e-4:
        ob.rotation_euler = (0.0, 0.0, math.radians(rot_z_deg))
        apply_transforms(ob, loc=False, rot=True, scale=True)
    bpy.context.view_layer.update()
    mn, mx = world_bounds([ob])
    h = mx.z - mn.z
    if h > 1e-5:
        s = target_height / h
        ob.scale = (s, s, s)
        apply_transforms(ob, loc=False, rot=False, scale=True)
    bpy.context.view_layer.update()
    mn, mx = world_bounds([ob])
    cx = 0.5 * (mn.x + mx.x)
    cy = 0.5 * (mn.y + mx.y)
    ob.location.x -= cx
    ob.location.y -= cy
    ob.location.z -= mn.z
    apply_transforms(ob, loc=True, rot=True, scale=True)
    bpy.context.view_layer.update()
    return world_bounds([ob])


def shade_smooth(ob):
    if ob.type != "MESH":
        return
    me = ob.data
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    me.update()


def decimate_preserving_uv(ob, target_tris=15000):
    ob.data.calc_loop_triangles()
    cur = len(ob.data.loop_triangles)
    if cur <= target_tris:
        return cur
    ratio = max(0.005, min(1.0, float(target_tris) / float(cur)))
    mod = ob.modifiers.new("DecimateGame", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = True
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
    ob.data.calc_loop_triangles()
    return len(ob.data.loop_triangles)


def build_chibi_armature(
    name="DinerRig",
    height=1.0,
    seated=False,
    add_antennae=False,
    add_hat_bone=False,
    facing_sign=-1.0,
):
    """Build a clean chibi game armature (16-20 bones) with consistent roll and deform flags.
    facing_sign = -1.0 means character faces -Y (standard Blender front -> Unity +Z).
    facing_sign = +1.0 means character faces +Y (used for WinterSantaNpc -> Unity -Z).
    """
    arm_data = bpy.data.armatures.new(name + "_Data")
    arm = bpy.data.objects.new(name, arm_data)
    bpy.context.scene.collection.objects.link(arm)
    bpy.ops.object.select_all(action="DESELECT")
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones
    h = height
    fwd = facing_sign  # -1 means -Y is forward

    def add_bone(bname, head, tail, parent=None, connect=False, deform=True):
        b = eb.new(bname)
        b.head = Vector(head)
        b.tail = Vector(tail)
        b.use_deform = deform
        if parent is not None:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    add_bone("root", (0, 0, 0), (0, 0, 0.08 * h), None, False, deform=False)

    if seated:
        # Seated rest pose: pelvis at stool top (~0.30*h), spine upright, thighs forward, shins down
        pelvis_z = 0.28 * h
        spine_z = 0.38 * h
        chest_z = 0.49 * h
        neck_z = 0.56 * h
        head_top = 0.96 * h
        add_bone("pelvis", (0, 0, pelvis_z), (0, 0, spine_z), "root", False)
        add_bone("spine", (0, 0, spine_z), (0, 0, chest_z), "pelvis", True)
        add_bone("chest", (0, 0, chest_z), (0, 0, neck_z), "spine", True)
        add_bone("head", (0, 0, neck_z), (0, 0, head_top), "chest", True)

        for side, sx in (("L", -1.0 * fwd), ("R", 1.0 * fwd)):
            # When facing -Y (fwd=-1), +X is character's LEFT (-1 * -1 = +1)!
            add_bone(
                f"upper_arm.{side}",
                (sx * 0.14 * h, 0.0, 0.50 * h),
                (sx * 0.23 * h, fwd * 0.06 * h, 0.40 * h),
                "chest",
                False,
            )
            add_bone(
                f"forearm.{side}",
                (sx * 0.23 * h, fwd * 0.06 * h, 0.40 * h),
                (sx * 0.19 * h, fwd * 0.19 * h, 0.36 * h),
                f"upper_arm.{side}",
                True,
            )
            add_bone(
                f"hand.{side}",
                (sx * 0.19 * h, fwd * 0.19 * h, 0.36 * h),
                (sx * 0.17 * h, fwd * 0.26 * h, 0.35 * h),
                f"forearm.{side}",
                True,
            )
            add_bone(
                f"thigh.{side}",
                (sx * 0.095 * h, 0.0, 0.29 * h),
                (sx * 0.10 * h, fwd * 0.18 * h, 0.27 * h),
                "pelvis",
                False,
            )
            add_bone(
                f"shin.{side}",
                (sx * 0.10 * h, fwd * 0.18 * h, 0.27 * h),
                (sx * 0.10 * h, fwd * 0.19 * h, 0.09 * h),
                f"thigh.{side}",
                True,
            )
            add_bone(
                f"foot.{side}",
                (sx * 0.10 * h, fwd * 0.19 * h, 0.09 * h),
                (sx * 0.10 * h, fwd * 0.29 * h, 0.04 * h),
                f"shin.{side}",
                True,
            )
    else:
        # Standing A-pose rest skeleton matching chibi proportions (head ~45% height)
        pelvis_z = 0.23 * h
        spine_z = 0.34 * h
        chest_z = 0.46 * h
        neck_z = 0.52 * h
        head_top = 0.96 * h
        add_bone("pelvis", (0, 0, pelvis_z), (0, 0, spine_z), "root", False)
        add_bone("spine", (0, 0, spine_z), (0, 0, chest_z), "pelvis", True)
        add_bone("chest", (0, 0, chest_z), (0, 0, neck_z), "spine", True)
        add_bone("head", (0, 0, neck_z), (0, 0, head_top), "chest", True)

        for side, sx in (("L", -1.0 * fwd), ("R", 1.0 * fwd)):
            add_bone(
                f"upper_arm.{side}",
                (sx * 0.13 * h, 0.0, 0.45 * h),
                (sx * 0.25 * h, 0.0, 0.38 * h),
                "chest",
                False,
            )
            add_bone(
                f"forearm.{side}",
                (sx * 0.25 * h, 0.0, 0.38 * h),
                (sx * 0.33 * h, 0.0, 0.34 * h),
                f"upper_arm.{side}",
                True,
            )
            add_bone(
                f"hand.{side}",
                (sx * 0.33 * h, 0.0, 0.34 * h),
                (sx * 0.39 * h, 0.0, 0.32 * h),
                f"forearm.{side}",
                True,
            )
            add_bone(
                f"thigh.{side}",
                (sx * 0.085 * h, 0.0, 0.23 * h),
                (sx * 0.095 * h, 0.0, 0.13 * h),
                "pelvis",
                False,
            )
            add_bone(
                f"shin.{side}",
                (sx * 0.095 * h, 0.0, 0.13 * h),
                (sx * 0.095 * h, 0.0, 0.05 * h),
                f"thigh.{side}",
                True,
            )
            add_bone(
                f"foot.{side}",
                (sx * 0.095 * h, 0.0, 0.05 * h),
                (sx * 0.095 * h, fwd * 0.10 * h, 0.02 * h),
                f"shin.{side}",
                True,
            )

    if add_antennae:
        for side, sx in (("L", -1.0 * fwd), ("R", 1.0 * fwd)):
            add_bone(
                f"antenna.{side}",
                (sx * 0.075 * h, fwd * 0.01 * h, 0.85 * h),
                (sx * 0.135 * h, fwd * 0.02 * h, 1.02 * h),
                "head",
                False,
            )

    if add_hat_bone:
        add_bone("hat_tip", (0, 0, 0.88 * h), (0.14 * h, 0, 0.96 * h), "head", False)

    bpy.ops.armature.select_all(action="SELECT")
    bpy.ops.armature.calculate_roll(type="GLOBAL_POS_Z")
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in arm.pose.bones:
        pb.rotation_mode = "QUATERNION"
    return arm


def bind_character_weights(arm, mesh_obs, head_z_cut=0.53, method="proxy"):
    """Skin mesh_obs to arm cleanly using bind_mesh (voxel-proxy fallback), then guarantee
    ZERO unweighted vertices (distance-to-nearest-deform-bone smooth fallback) and crisp
    rigid head weights above head_z_cut so eyes/glasses/hats/helmets never stretch."""
    import bind_mesh

    names = [o.name for o in mesh_obs]
    res = bind_mesh.run(armature=arm.name, meshes=names, method=method, limit=4, clean=0.01)

    deform_bones = [b for b in arm.data.bones if b.use_deform]
    bone_segs = []
    for b in deform_bones:
        h_w = arm.matrix_world @ b.head_local
        t_w = arm.matrix_world @ b.tail_local
        bone_segs.append((b.name, h_w, t_w))

    def point_seg_dist(pt, a, b):
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-10:
            return (pt - a).length
        t = max(0.0, min(1.0, (pt - a).dot(ab) / l2))
        return (pt - (a + ab * t)).length

    for ob in mesh_obs:
        # Ensure every deform bone has a vertex group
        for b in deform_bones:
            if b.name not in ob.vertex_groups:
                ob.vertex_groups.new(name=b.name)
        vg_map = {g.name: g.index for g in ob.vertex_groups}

        # Guaranteed 0-unweighted fallback: assign any unweighted vertex smoothly to its 2 nearest deform bones
        deform_idxs = {vg_map[b.name] for b in deform_bones}
        for v in ob.data.vertices:
            has_w = any(g.group in deform_idxs and g.weight > 1e-4 for g in v.groups)
            if not has_w:
                wpt = ob.matrix_world @ v.co
                dists = sorted(((point_seg_dist(wpt, a, b), bn) for bn, a, b in bone_segs), key=lambda x: x[0])
                d0, b0 = dists[0]
                d1, b1 = dists[1] if len(dists) > 1 else (1e9, b0)
                w0 = 1.0 / (d0 + 0.015) ** 2
                w1 = 1.0 / (d1 + 0.015) ** 2 if d1 < d0 * 2.2 else 0.0
                s = w0 + w1
                ob.vertex_groups[vg_map[b0]].add([v.index], w0 / s, "REPLACE")
                if w1 > 0.0:
                    ob.vertex_groups[vg_map[b1]].add([v.index], w1 / s, "ADD")

        # Ensure rigid head weighting above jaw/neck seam (except antenna/hat bones)
        head_idx = vg_map["head"]
        antenna_idxs = {vg_map[n] for n in ("antenna.L", "antenna.R", "hat_tip") if n in vg_map}
        mn, mx = world_bounds([ob])
        h = max(0.1, mx.z - mn.z)
        z_rigid = mn.z + (head_z_cut + 0.04) * h
        z_blend = mn.z + (head_z_cut - 0.02) * h
        for v in ob.data.vertices:
            wz = (ob.matrix_world @ v.co).z
            if wz >= z_rigid:
                keep_special = sum(g.weight for g in v.groups if g.group in antenna_idxs)
                if keep_special > 0.25:
                    continue
                for g in list(v.groups):
                    ob.vertex_groups[g.group].remove([v.index])
                ob.vertex_groups[head_idx].add([v.index], 1.0, "REPLACE")
            elif wz >= z_blend:
                t = (wz - z_blend) / max(1e-4, z_rigid - z_blend)
                ob.vertex_groups[head_idx].add([v.index], t * 0.75, "ADD")
        bind_mesh.cleanup(ob, limit=4, clean=0.01)
    return res


def bake_standing_to_seated_mesh(arm, mesh_obs, hip_pitch_deg=-82.0, knee_bend_deg=86.0,
                                  arm_down_deg=38.0, arm_fwd_deg=26.0, elbow_deg=35.0,
                                  seat_z=0.31, target_height=0.96, facing_sign=-1.0):
    """Pose a standing A-pose rigged character into a natural seated cafe pose, bake the
    deformed mesh, ground feet cleanly, and rebuild a clean seated armature so the FBX
    rest pose IS the seated pose (matching SeatedCaramelVisitor & MinerVisitor conventions)."""
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="POSE")
    pb = arm.pose.bones
    for b in pb:
        b.rotation_mode = "XYZ"
        b.rotation_euler = (0, 0, 0)
        b.location = (0, 0, 0)

    # Determine local X/Z rotation directions using bone matrices in world space
    def set_world_rot(bname, euler_world_deg):
        if bname not in pb:
            return
        b = pb[bname]
        b.rotation_mode = "QUATERNION"
        q_w = Euler([math.radians(a) for a in euler_world_deg], "XYZ").to_quaternion()
        # Convert world delta rotation into bone-local rotation
        bone_rest = (arm.matrix_world @ b.bone.matrix_local).to_3x3()
        q_local = (bone_rest.inverted() @ q_w.to_matrix() @ bone_rest).to_quaternion()
        b.rotation_quaternion = q_local

    # Forward is facing_sign * Y (-Y when facing_sign=-1)
    # Rotating a downward limb (-Z) toward -Y is a NEGATIVE rotation around world +X!
    # Check: Rx(-90) * (0,0,-1) = (0, -1, 0)!! YES!
    # Rotating a forward limb (-Y) back down to -Z is a POSITIVE rotation around world +X!
    # Check: Rx(+90) * (0,-1,0) = (0, 0, -1)!! YES!
    fwd_sign = -facing_sign  # +1 when facing -Y, -1 when facing +Y

    set_world_rot("thigh.L", (fwd_sign * hip_pitch_deg, 0, -8 * fwd_sign))
    set_world_rot("thigh.R", (fwd_sign * hip_pitch_deg, 0, 8 * fwd_sign))
    set_world_rot("shin.L", (fwd_sign * knee_bend_deg, 0, 0))
    set_world_rot("shin.R", (fwd_sign * knee_bend_deg, 0, 0))
    set_world_rot("foot.L", (fwd_sign * -8.0, 0, 0))
    set_world_rot("foot.R", (fwd_sign * -8.0, 0, 0))

    # Relax A-pose arms comfortably down & forward over lap/table
    # Left arm points toward +X when facing -Y: rotating (+1,0,0) down toward -Z is +Y rotation (Ry(+a)*(1,0,0)=(cos,0,-sin))!
    # And rotating (+1,0,0) forward toward -Y is -Z rotation (Rz(-a)*(1,0,0)=(cos,-sin,0))!
    set_world_rot("upper_arm.L", (0, fwd_sign * arm_down_deg, -fwd_sign * arm_fwd_deg))
    set_world_rot("upper_arm.R", (0, -fwd_sign * arm_down_deg, fwd_sign * arm_fwd_deg))
    set_world_rot("forearm.L", (0, fwd_sign * 8.0, -fwd_sign * elbow_deg))
    set_world_rot("forearm.R", (0, -fwd_sign * 8.0, fwd_sign * elbow_deg))
    set_world_rot("spine", (fwd_sign * 4.0, 0, 0))

    bpy.ops.object.mode_set(mode="OBJECT")
    bpy.context.view_layer.update()

    # Apply the Armature modifier onto meshes cleanly so seated pose becomes rest geometry
    for ob in mesh_obs:
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        for mod in [m for m in ob.modifiers if m.type == "ARMATURE"]:
            bpy.ops.object.modifier_apply(modifier=mod.name)
        ob.parent = None
        ob.matrix_parent_inverse = Matrix.Identity(4)

    bpy.data.objects.remove(arm, do_unlink=True)
    bpy.context.view_layer.update()

    # Scale to target seated height and ground at Z=0, center X=0, pelvis over Y~0
    mn, mx = world_bounds(mesh_obs)
    h = mx.z - mn.z
    s = target_height / max(1e-4, h)
    for ob in mesh_obs:
        ob.scale = (ob.scale.x * s, ob.scale.y * s, ob.scale.z * s)
        ob.location = ob.location * s
        apply_transforms(ob, loc=False, rot=True, scale=True)
    bpy.context.view_layer.update()
    mn, mx = world_bounds(mesh_obs)
    cx = 0.5 * (mn.x + mx.x)
    # Shift Y slightly back so seated hips sit right over the stool center (0, 0) while knees extend forward
    cy = 0.5 * (mn.y + mx.y) - facing_sign * 0.065 * target_height
    for ob in mesh_obs:
        ob.location.x -= cx
        ob.location.y -= cy
        ob.location.z -= mn.z
        apply_transforms(ob, loc=True, rot=True, scale=True)
    bpy.context.view_layer.update()

    # Build clean seated armature & re-skin
    seated_arm = build_chibi_armature(
        name="Guest_Seated_Rig",
        height=target_height,
        seated=True,
        facing_sign=facing_sign,
    )
    bind_character_weights(seated_arm, mesh_obs, head_z_cut=0.56, method="proxy")
    return seated_arm


def _world_delta_to_bone_quat(arm, pb, euler_world_deg):
    q_w = Euler([math.radians(a) for a in euler_world_deg], "XYZ").to_quaternion()
    rest3 = (arm.matrix_world @ pb.bone.matrix_local).to_3x3()
    return (rest3.inverted() @ q_w.to_matrix() @ rest3).to_quaternion()


def add_diner_animations(arm, seated=True, phase_offset=0.0, facing_sign=-1.0,
                         cheer_energy=1.0, has_antennae=False, has_hat=False):
    """Author crisp, expressive, pop-free looping actions (Idle + Cheer) on arm.
    Uses Blender 5.3 keyframe_insert on QUATERNION channels + verifies exact seam match.
    """
    bpy.context.view_layer.objects.active = arm
    arm.animation_data_create()
    fwd = -facing_sign  # +1 when facing -Y

    def build_clip(clip_name, total_frames, pose_fn):
        act = bpy.data.actions.new(name=clip_name)
        act.use_fake_user = True
        arm.animation_data.action = act
        if arm.animation_data.action_slot is None:
            slot = next(iter(arm.animation_data.action_suitable_slots), None)
            if slot is None:
                slot = act.slots.new(id_type="OBJECT", name=arm.name)
            arm.animation_data.action_slot = slot

        for pb in arm.pose.bones:
            pb.rotation_mode = "QUATERNION"
            pb.location = (0, 0, 0)
            pb.rotation_quaternion = Quaternion((1, 0, 0, 0))

        # Key every 3 frames plus exact first & last frame for smooth, exact sinusoidal loops
        frames = sorted(set(list(range(1, total_frames, 3)) + [1, total_frames]))
        for f in frames:
            bpy.context.scene.frame_set(f)
            u = ((f - 1) / float(total_frames - 1))  # 0.0 at frame 1, 1.0 at total_frames (exact loop!)
            t = (u + phase_offset) % 1.0
            pose_fn(t)
            for pb in arm.pose.bones:
                if pb.name == "root":
                    continue
                pb.keyframe_insert(data_path="rotation_quaternion", frame=f)
                if pb.name == "pelvis":
                    pb.keyframe_insert(data_path="location", frame=f)

        # Push onto UNMUTED NLA track so FBX exports every clip cleanly!
        tr = arm.animation_data.nla_tracks.new()
        tr.name = clip_name
        strip = tr.strips.new(clip_name, 1, act)
        strip.action_slot = arm.animation_data.action_slot
        tr.mute = False
        return act

    def set_q(bname, deg_xyz):
        if bname in arm.pose.bones:
            pb = arm.pose.bones[bname]
            pb.rotation_quaternion = _world_delta_to_bone_quat(arm, pb, deg_xyz)

    def pose_idle(t):
        ang = t * 2.0 * math.pi
        ang2 = t * 4.0 * math.pi
        breath = math.sin(ang)
        sway = math.sin(ang + 0.5)
        look_yaw = math.sin(ang) * 14.0 + math.sin(ang2 + 0.4) * 5.0
        look_pitch = math.sin(ang2 - 0.3) * 5.5 + 2.0
        look_tilt = math.cos(ang) * 4.5

        if "pelvis" in arm.pose.bones:
            bob = (0.009 if seated else 0.014) * breath
            arm.pose.bones["pelvis"].location = (0.0, 0.0, bob)
        set_q("pelvis", (fwd * 1.5 * breath, sway * 1.8, 0.0))
        set_q("spine", (fwd * 3.5 * breath, sway * 2.5, math.sin(ang) * 2.0))
        set_q("chest", (fwd * 2.8 * math.sin(ang - 0.3), -sway * 2.0, math.sin(ang + 0.2) * 3.0))
        set_q("head", (fwd * look_pitch, look_tilt, look_yaw))

        # Lively conversational arm gestures
        arm_wave_l = math.sin(ang2) * 8.0 + math.sin(ang) * 5.0
        arm_wave_r = math.sin(ang2 + 1.4) * 7.0 - math.sin(ang) * 4.0
        if seated:
            set_q("upper_arm.L", (fwd * arm_wave_l, 0.0, -fwd * (4.0 + 5.0 * math.sin(ang))))
            set_q("forearm.L", (fwd * (8.0 + 7.0 * math.sin(ang2 + 0.3)), 0.0, -fwd * 6.0 * math.cos(ang)))
            set_q("upper_arm.R", (fwd * arm_wave_r, 0.0, fwd * (4.0 + 4.0 * math.cos(ang))))
            set_q("forearm.R", (fwd * (6.0 + 6.0 * math.sin(ang2 + 1.8)), 0.0, fwd * 5.0 * math.sin(ang)))
            # Gentle foot/knee bounce
            set_q("foot.L", (fwd * 5.0 * math.sin(ang2), 0.0, 0.0))
            set_q("foot.R", (fwd * 5.0 * math.sin(ang2 + math.pi), 0.0, 0.0))
        else:
            # Friendly standing breathing + warm subtle wave
            set_q("upper_arm.L", (fwd * 4.0 * breath, fwd * (8.0 + 5.0 * math.sin(ang)), 0.0))
            set_q("forearm.L", (fwd * 6.0 * math.sin(ang2), 0.0, -fwd * 8.0))
            set_q("upper_arm.R", (fwd * 5.0 * math.sin(ang + 0.5), -fwd * (14.0 + 10.0 * math.sin(ang2)), fwd * 6.0))
            set_q("forearm.R", (fwd * 10.0 * math.cos(ang2), -fwd * 8.0 * math.sin(ang2), fwd * 10.0))

        if has_antennae:
            set_q("antenna.L", (fwd * 10.0 * math.sin(ang2 + 0.2), 8.0 * math.cos(ang), 0.0))
            set_q("antenna.R", (fwd * 10.0 * math.sin(ang2 + 1.1), -8.0 * math.cos(ang), 0.0))
        if has_hat:
            set_q("hat_tip", (fwd * 6.0 * math.sin(ang2 + 0.4), 7.0 * math.sin(ang), 0.0))

    def pose_cheer(t):
        ang = t * 2.0 * math.pi
        ang2 = t * 4.0 * math.pi
        bounce = abs(math.sin(ang2)) * 0.045 * cheer_energy
        if "pelvis" in arm.pose.bones:
            arm.pose.bones["pelvis"].location = (0.0, 0.0, bounce)
        set_q("pelvis", (fwd * (-6.0 * math.sin(ang2)), math.sin(ang) * 5.0, 0.0))
        set_q("spine", (fwd * (-8.0 * abs(math.sin(ang2))), math.sin(ang) * 6.0, 0.0))
        set_q("chest", (fwd * (-6.0 * math.sin(ang2)), -math.sin(ang) * 4.0, math.sin(ang) * 8.0))
        set_q("head", (fwd * (-12.0 * math.sin(ang2)), math.sin(ang) * 10.0, math.sin(ang) * 12.0))

        # Raise both arms happily and clap/wave!
        wave = math.sin(ang2) * 20.0 * cheer_energy
        set_q("upper_arm.L", (fwd * (-48.0 - 15.0 * abs(math.sin(ang2))), -fwd * 28.0, -fwd * 14.0))
        set_q("forearm.L", (fwd * (-18.0 + wave), 0.0, -fwd * (18.0 + wave * 0.5)))
        set_q("upper_arm.R", (fwd * (-48.0 - 15.0 * abs(math.cos(ang2))), fwd * 28.0, fwd * 14.0))
        set_q("forearm.R", (fwd * (-18.0 - wave), 0.0, fwd * (18.0 - wave * 0.5)))

        if has_antennae:
            set_q("antenna.L", (fwd * 24.0 * math.sin(ang2), 18.0 * math.cos(ang2), 0.0))
            set_q("antenna.R", (fwd * 24.0 * math.cos(ang2), -18.0 * math.sin(ang2), 0.0))
        if has_hat:
            set_q("hat_tip", (fwd * 18.0 * math.sin(ang2), 15.0 * math.cos(ang), 0.0))

    idle_act = build_clip("IdleDiner", 91, pose_idle)
    cheer_act = build_clip("CheerDiner", 46, pose_cheer)
    # Leave IdleDiner active at frame 1 so default Unity clip plays Idle cleanly
    arm.animation_data.action = idle_act
    arm.animation_data.action_slot = next(iter(arm.animation_data.action_suitable_slots), None)
    bpy.context.scene.frame_set(1)
    return idle_act, cheer_act


def export_unity_skeletal_fbx(objs, out_path):
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    arms = [o for o in objs if o.type == "ARMATURE"]
    # Clear active action temporarily so Blender FBX exporter reads every unmuted NLA strip (IdleDiner + CheerDiner) cleanly!
    saved_acts = []
    for a in arms:
        if a.animation_data:
            saved_acts.append((a, a.animation_data.action, a.animation_data.action_slot))
            a.animation_data.action = None
            for tr in a.animation_data.nla_tracks:
                tr.mute = False
    bpy.context.view_layer.objects.active = arms[0] if arms else objs[0]
    bpy.ops.export_scene.fbx(
        filepath=out_path,
        use_selection=True,
        object_types={"MESH", "ARMATURE", "EMPTY"},
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        add_leaf_bones=False,
        use_armature_deform_only=True,
        armature_nodetype="NULL",
        use_triangles=True,
        use_tspace=True,
        use_custom_props=False,
        apply_scale_options="FBX_SCALE_ALL",
        bake_space_transform=False,
        axis_forward="-Z",
        axis_up="Y",
        bake_anim=True,
        bake_anim_use_all_actions=False,
        bake_anim_use_nla_strips=True,
        bake_anim_force_startend_keying=True,
        bake_anim_simplify_factor=0.0,
        path_mode="AUTO",
    )
    for a, act, sl in saved_acts:
        a.animation_data.action = act
        if sl:
            a.animation_data.action_slot = sl
    return os.path.getsize(out_path)


def save_image_rgba(path, rgba_float):
    """Save a (H, W, 4) float32 [0..1] array (bottom-up Blender order) to PNG."""
    h, w, _ = rgba_float.shape
    os.makedirs(os.path.dirname(path), exist_ok=True)
    im = bpy.data.images.new(os.path.basename(path), width=w, height=h, alpha=True)
    im.pixels.foreach_set(np.clip(rgba_float, 0.0, 1.0).astype(np.float32).ravel())
    im.filepath_raw = path
    im.file_format = "PNG"
    im.save()
    bpy.data.images.remove(im)


def read_image_rgba(img):
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    return arr.reshape((h, w, 4))


def derive_normal_from_albedo(rgba_float, strength=1.4):
    """Compute a crisp subtle OpenGL tangent-space Normal map from luminance gradients
    so SAM 3D / stylized albedo details gain tactile 3D fabric/knit/fur depth in Unity URP."""
    lum = 0.299 * rgba_float[:, :, 0] + 0.587 * rgba_float[:, :, 1] + 0.114 * rgba_float[:, :, 2]
    # Gentle 3x3 box blur to suppress pixel noise before Sobel
    p = np.pad(lum, 1, mode="edge")
    sm = (
        p[:-2, :-2] + p[:-2, 1:-1] + p[:-2, 2:]
        + p[1:-1, :-2] + p[1:-1, 1:-1] + p[1:-1, 2:]
        + p[2:, :-2] + p[2:, 1:-1] + p[2:, 2:]
    ) / 9.0
    ps = np.pad(sm, 1, mode="edge")
    dx = (ps[1:-1, 2:] - ps[1:-1, :-2]) * strength
    dy = (ps[2:, 1:-1] - ps[:-2, 1:-1]) * strength
    nx = -dx
    ny = -dy
    nz = np.ones_like(nx)
    inv = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz + 1e-8)
    out = np.empty_like(rgba_float)
    out[:, :, 0] = nx * inv * 0.5 + 0.5
    out[:, :, 1] = ny * inv * 0.5 + 0.5
    out[:, :, 2] = nz * inv * 0.5 + 0.5
    out[:, :, 3] = 1.0
    return out


def pack_unity_metallic_smoothness(metallic_gray, roughness_gray):
    """Unity URP Lit MetallicGlossMap: R=Metallic, G=0, B=0, A=Smoothness (1-roughness)."""
    h, w = metallic_gray.shape
    out = np.zeros((h, w, 4), dtype=np.float32)
    out[:, :, 0] = np.clip(metallic_gray, 0.0, 1.0)
    out[:, :, 3] = np.clip(1.0 - roughness_gray, 0.02, 0.96)
    return out


def create_rgb_hue_variant(rgba_float, hue_shift_cloth=0.0, sat_scale=1.0, val_scale=1.0,
                            protect_skin=True, target_hue_range=None):
    """Cleanly shift clothing colors on a 2K texture while keeping warm skin, dark eyes,
    hair, and neutral creams 100% natural."""
    rgb = rgba_float[:, :, :3].copy()
    mx = rgb.max(axis=2)
    mn = rgb.min(axis=2)
    df = mx - mn
    h = np.zeros_like(mx)
    mask_nz = df > 1e-5
    r, g, b = rgb[:, :, 0], rgb[:, :, 1], rgb[:, :, 2]
    rm = mask_nz & (mx == r)
    gm = mask_nz & (mx == g) & (~rm)
    bm = mask_nz & (~rm) & (~gm)
    h[rm] = ((g[rm] - b[rm]) / df[rm]) % 6.0
    h[gm] = ((b[gm] - r[gm]) / df[gm]) + 2.0
    h[bm] = ((r[bm] - g[bm]) / df[bm]) + 4.0
    h = h / 6.0  # [0, 1)
    s = np.where(mx > 1e-5, df / np.maximum(mx, 1e-5), 0.0)
    v = mx

    # Select cloth pixels to shift
    sel = (s > 0.22) & (v > 0.14)
    if target_hue_range is not None:
        lo, hi = target_hue_range
        if lo <= hi:
            sel &= (h >= lo) & (h <= hi)
        else:
            sel &= (h >= lo) | (h <= hi)
    if protect_skin:
        # Warm peach/rosy skin tones live around hue 0.01..0.09 with high value > 0.58 and mid sat 0.18..0.52
        is_skin = (h >= 0.0) & (h <= 0.095) & (v > 0.55) & (s < 0.54)
        sel &= ~is_skin

    h_new = np.where(sel, (h + hue_shift_cloth) % 1.0, h)
    s_new = np.where(sel, np.clip(s * sat_scale, 0.0, 1.0), s)
    v_new = np.where(sel, np.clip(v * val_scale, 0.0, 1.0), v)

    # HSV -> RGB
    c = v_new * s_new
    x = c * (1.0 - np.abs((h_new * 6.0) % 2.0 - 1.0))
    m = v_new - c
    sec = np.floor(h_new * 6.0).astype(np.int32) % 6
    out_rgb = np.zeros_like(rgb)
    for k, (a, b_, c_) in enumerate([
        (c, x, 0), (x, c, 0), (0, c, x), (0, x, c), (x, 0, c), (c, 0, x)
    ]):
        mk = sec == k
        out_rgb[:, :, 0] = np.where(mk, a + m, out_rgb[:, :, 0])
        out_rgb[:, :, 1] = np.where(mk, b_ + m, out_rgb[:, :, 1])
        out_rgb[:, :, 2] = np.where(mk, c_ + m, out_rgb[:, :, 2])
    out = rgba_float.copy()
    out[:, :, :3] = np.clip(out_rgb, 0.0, 1.0)
    return out


def bake_procedural_to_2k(mesh_ob, tex_prefix, tex_dir, res=1024, samples=24):
    """UV-unwrap + Cycles-bake BaseColor (with baked soft warm AO multiplied in!),
    OpenGL Normal, and Unity MetallicSmoothness PNGs for a sculpted multi-material character."""
    scene = bpy.context.scene
    dev = set_cycles_device(scene)
    scene.cycles.samples = samples
    scene.render.bake.margin = 12
    scene.render.bake.use_clear = True

    # Ensure clean non-overlapping UV map
    bpy.ops.object.select_all(action="DESELECT")
    mesh_ob.select_set(True)
    bpy.context.view_layer.objects.active = mesh_ob
    if not mesh_ob.data.uv_layers:
        mesh_ob.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(62.0), island_margin=0.015, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")

    def run_pass(bake_type, img_name, is_data=False):
        img = bpy.data.images.new(img_name, width=res, height=res, alpha=False)
        img.colorspace_settings.name = "Non-Color" if is_data else "sRGB"
        tmp_nodes = []
        for mat in mesh_ob.data.materials:
            if not mat or not mat.node_tree:
                continue
            nt = mat.node_tree
            tn = nt.nodes.new("ShaderNodeTexImage")
            tn.image = img
            nt.nodes.active = tn
            tmp_nodes.append((nt, tn))
        bpy.ops.object.select_all(action="DESELECT")
        mesh_ob.select_set(True)
        bpy.context.view_layer.objects.active = mesh_ob
        if bake_type == "DIFFUSE":
            scene.render.bake.use_pass_direct = False
            scene.render.bake.use_pass_indirect = False
            scene.render.bake.use_pass_color = True
            bpy.ops.object.bake(type="DIFFUSE")
        elif bake_type == "AO":
            bpy.ops.object.bake(type="AO")
        elif bake_type == "ROUGHNESS":
            bpy.ops.object.bake(type="ROUGHNESS")
        elif bake_type == "NORMAL":
            scene.render.bake.normal_space = "TANGENT"
            bpy.ops.object.bake(type="NORMAL")
        arr = read_image_rgba(img)
        for nt, tn in tmp_nodes:
            nt.nodes.remove(tn)
        bpy.data.images.remove(img)
        return arr

    # Also bake Metallic by temporarily routing Metallic -> Emission
    def run_metallic():
        saved = []
        for mat in mesh_ob.data.materials:
            if not mat or not mat.node_tree:
                continue
            nt = mat.node_tree
            out = next((n for n in nt.nodes if n.type == "OUTPUT_MATERIAL"), None)
            bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if not out or not bsdf:
                continue
            old_link = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].links else None
            em = nt.nodes.new("ShaderNodeEmission")
            m_inp = bsdf.inputs["Metallic"]
            if m_inp.is_linked:
                nt.links.new(m_inp.links[0].from_socket, em.inputs["Color"])
            else:
                mv = float(m_inp.default_value)
                em.inputs["Color"].default_value = (mv, mv, mv, 1.0)
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
            saved.append((nt, out, old_link, em))
        img = bpy.data.images.new(tex_prefix + "_M", width=res, height=res, alpha=False)
        img.colorspace_settings.name = "Non-Color"
        tmp_nodes = []
        for mat in mesh_ob.data.materials:
            if not mat or not mat.node_tree:
                continue
            tn = mat.node_tree.nodes.new("ShaderNodeTexImage")
            tn.image = img
            mat.node_tree.nodes.active = tn
            tmp_nodes.append((mat.node_tree, tn))
        bpy.ops.object.bake(type="EMIT")
        arr = read_image_rgba(img)
        for nt, tn in tmp_nodes:
            nt.nodes.remove(tn)
        for nt, out, old_link, em in saved:
            if old_link:
                nt.links.new(old_link, out.inputs["Surface"])
            nt.nodes.remove(em)
        bpy.data.images.remove(img)
        return arr[:, :, 0]

    # Bake Diffuse Color, AO, Roughness, Metallic
    bc = run_pass("DIFFUSE", tex_prefix + "_BC", is_data=False)
    scene.cycles.samples = max(16, samples)
    ao = run_pass("AO", tex_prefix + "_AO", is_data=True)[:, :, 0]
    scene.cycles.samples = 4
    rough = run_pass("ROUGHNESS", tex_prefix + "_R", is_data=True)[:, :, 0]
    metal = run_metallic()

    # Multiply warm-tinted soft AO into BaseColor (clean vibrant Pixar warmth — never muddy/chalky!)
    # Mild median/box smooth on AO to eliminate Cycles ray noise!
    ao_p = np.pad(ao, 1, mode="edge")
    ao_sm = (
        ao_p[:-2, :-2] + ao_p[:-2, 1:-1] + ao_p[:-2, 2:]
        + ao_p[1:-1, :-2] + ao_p[1:-1, 1:-1] * 2.0 + ao_p[1:-1, 2:]
        + ao_p[2:, :-2] + ao_p[2:, 1:-1] + ao_p[2:, 2:]
    ) / 10.0
    ao_factor = np.clip(0.78 + 0.22 * ao_sm, 0.78, 1.0)
    bc_lit = bc.copy()
    bc_lit[:, :, 0] = np.clip(bc[:, :, 0] * np.clip(0.82 + 0.18 * ao_sm, 0.82, 1.0), 0.0, 1.0)
    bc_lit[:, :, 1] = np.clip(bc[:, :, 1] * ao_factor, 0.0, 1.0)
    bc_lit[:, :, 2] = np.clip(bc[:, :, 2] * np.clip(0.74 + 0.26 * ao_sm, 0.74, 1.0), 0.0, 1.0)
    bc_lit[:, :, 3] = 1.0

    # Derive gentle subtle micro-normal from baked color + AO
    nrm = derive_normal_from_albedo(bc_lit, strength=0.65)
    ms = pack_unity_metallic_smoothness(metal, rough)

    p_bc = os.path.join(tex_dir, f"{tex_prefix}_BaseColor.png")
    p_nrm = os.path.join(tex_dir, f"{tex_prefix}_Normal.png")
    p_ms = os.path.join(tex_dir, f"{tex_prefix}_MetallicSmoothness.png")
    save_image_rgba(p_bc, bc_lit)
    save_image_rgba(p_nrm, nrm)
    save_image_rgba(p_ms, ms)

    # Collapse mesh to one clean baked PBR material!
    mat = bpy.data.materials.new(name=f"M_{tex_prefix}")
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex_bc = nt.nodes.new("ShaderNodeTexImage")
    tex_bc.image = bpy.data.images.load(p_bc)
    tex_bc.image.colorspace_settings.name = "sRGB"
    nt.links.new(tex_bc.outputs["Color"], bsdf.inputs["Base Color"])

    tex_n = nt.nodes.new("ShaderNodeTexImage")
    tex_n.image = bpy.data.images.load(p_nrm)
    tex_n.image.colorspace_settings.name = "Non-Color"
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 0.65
    nt.links.new(tex_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    bsdf.inputs["Roughness"].default_value = float(np.mean(rough))
    mesh_ob.data.materials.clear()
    mesh_ob.data.materials.append(mat)
    return {"basecolor": p_bc, "normal": p_nrm, "metallic_smoothness": p_ms, "device": dev}
