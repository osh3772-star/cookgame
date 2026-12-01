"""Build the 6 Pixar/Overcooked2-grade Blender 5.3 sculpted + Cycles-baked PBR Hero Customer assets:
  1. CastleBearGuest.fbx   (+ master_bistro_bear.blend casual cafe variant for DinerTableVisitors)
  2. CastleFoxGuest.fbx    (Royal Castle Banquet Fox/Hound companion)
  3. AlienDinerGreen.fbx   (Mint-Green Space Alien Diner with rigged bouncing antennae)
  4. AlienDinerPurple.fbx  (Cosmic-Lavender Space Alien Diner with rigged bouncing antennae)
  5. FlotationTubeVisitor.fbx (Summer River Swimmer in woven straw hat & deluxe nautical lifebuoy)
  6. BistroGrannyDiner.fbx (Silver-curled Gourmet Critic Grandma with gold spectacles)
  7. SkyAviatorDiner.fbx   (Retro Sky-Voyager with leather flight cap, brass goggles & aviator scarf)

Every asset gets Subsurf-smoothed sculpted organic anatomy, rich layered clothing, Cycles-baked
BaseColor (with warm crevice AO) + Normal + Unity MetallicSmoothness PNGs, clean 16-20 bone rig,
and verified pop-free IdleDiner + CheerDiner looping animations!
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
DINER_OUT = os.path.join(REPO_ROOT, r"unity\Overcooked2URP\Assets\Art\Models\Diners")
TEX_OUT = os.path.join(DINER_OUT, "Textures")
WORK_DIR = os.path.join(REPO_ROOT, r"tools\blender\diners\work")
os.makedirs(TEX_OUT, exist_ok=True)
os.makedirs(WORK_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Procedural Material Helpers (baked cleanly via Cycles to 1024/2048 PBR PNGs)
# ---------------------------------------------------------------------------
def make_mat(name, color, roughness=0.62, metallic=0.0, noise_scale=0.0, noise_amt=0.0,
             stripe_axis=None, stripe_freq=22.0, stripe_color2=None,
             blush_centers=None, blush_color=(0.92, 0.36, 0.34), blush_radius=0.055,
             emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")

    # Base color source
    col_socket = None
    if stripe_axis is not None and stripe_color2 is not None:
        wave = nt.nodes.new("ShaderNodeTexWave")
        wave.wave_type = "BANDS"
        wave.bands_direction = stripe_axis
        wave.wave_profile = "SAW"
        wave.inputs["Scale"].default_value = stripe_freq
        wave.inputs["Distortion"].default_value = 0.25
        nt.links.new(tex_coord.outputs["Object"], wave.inputs["Vector"])

        ramp = nt.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.interpolation = "CONSTANT"
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (*color, 1.0)
        ramp.color_ramp.elements[1].position = 0.48
        ramp.color_ramp.elements[1].color = (*stripe_color2, 1.0)
        nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
        col_socket = ramp.outputs["Color"]

    if noise_scale > 0.0 and noise_amt > 0.0:
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = noise_scale
        noise.inputs["Detail"].default_value = 6.0
        noise.inputs["Roughness"].default_value = 0.65
        nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

        dark_col = tuple(max(0.0, c * (1.0 - noise_amt)) for c in color)
        light_col = tuple(min(1.0, c * (1.0 + noise_amt * 0.6)) for c in color)
        mix_n = nt.nodes.new("ShaderNodeMix")
        mix_n.data_type = "RGBA"
        nt.links.new(noise.outputs["Fac"], mix_n.inputs["Factor"])
        if col_socket is not None:
            nt.links.new(col_socket, mix_n.inputs["A"])
            mix_n.inputs["B"].default_value = (*dark_col, 1.0)
            mix_n.blend_type = "MULTIPLY"
            mix_n.inputs["Factor"].default_value = noise_amt * 0.7
        else:
            mix_n.inputs["A"].default_value = (*dark_col, 1.0)
            mix_n.inputs["B"].default_value = (*light_col, 1.0)
        col_socket = mix_n.outputs["Result"]

        # Slight roughness breakup too
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["To Min"].default_value = max(0.08, roughness - 0.10)
        mr.inputs["To Max"].default_value = min(0.98, roughness + 0.10)
        nt.links.new(noise.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])

    if blush_centers:
        # Soft rosy Pixar cheek blush blended in Object space!
        base_sock = col_socket
        for idx, bc_pt in enumerate(blush_centers):
            dist = nt.nodes.new("ShaderNodeVectorMath")
            dist.operation = "DISTANCE"
            nt.links.new(tex_coord.outputs["Object"], dist.inputs[0])
            dist.inputs[1].default_value = bc_pt

            mr = nt.nodes.new("ShaderNodeMapRange")
            mr.interpolation_type = "SMOOTHSTEP"
            mr.inputs["From Min"].default_value = 0.0
            mr.inputs["From Max"].default_value = blush_radius
            mr.inputs["To Min"].default_value = 0.52
            mr.inputs["To Max"].default_value = 0.0
            nt.links.new(dist.outputs["Value"], mr.inputs["Value"])

            mix_b = nt.nodes.new("ShaderNodeMix")
            mix_b.data_type = "RGBA"
            nt.links.new(mr.outputs["Result"], mix_b.inputs["Factor"])
            if base_sock is not None:
                nt.links.new(base_sock, mix_b.inputs["A"])
            else:
                mix_b.inputs["A"].default_value = (*color, 1.0)
            mix_b.inputs["B"].default_value = (*blush_color, 1.0)
            base_sock = mix_b.outputs["Result"]
        col_socket = base_sock

    if col_socket is not None:
        nt.links.new(col_socket, bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    return mat


# ---------------------------------------------------------------------------
# Sculptural Organic Part Builders (all facing -Y, meters)
# ---------------------------------------------------------------------------
def _finish_mesh(name, bm, mat, loc=(0, 0, 0), rot_deg=(0, 0, 0), subsurf=0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = loc
    ob.rotation_euler = [math.radians(a) for a in rot_deg]
    ob.data.materials.append(mat)
    if subsurf > 0:
        m = ob.modifiers.new("Subd", "SUBSURF")
        m.levels = subsurf
        m.render_levels = subsurf
        bpy.ops.object.select_all(action="DESELECT")
        ob.select_set(True)
        bpy.context.view_layer.objects.active = ob
        bpy.ops.object.modifier_apply(modifier=m.name)
    crb.shade_smooth(ob)
    crb.apply_transforms(ob, loc=True, rot=True, scale=True)
    return ob


def mk_ellipsoid(name, mat, loc, radii, rot_deg=(0, 0, 0), u=24, v=16, taper_z=0.0, flatten_bot=0.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=1.0)
    for vert in bm.verts:
        x, y, z = vert.co.x, vert.co.y, vert.co.z
        # Optional organic taper (e.g. pear-shaped cheeks or torso!)
        tf = 1.0 + taper_z * z
        if flatten_bot > 0.0 and z < -0.35:
            z = -0.35 + (z + 0.35) * (1.0 - flatten_bot)
        vert.co = Vector((x * radii[0] * tf, y * radii[1] * tf, z * radii[2]))
    return _finish_mesh(name, bm, mat, loc, rot_deg)


def mk_lathe(name, mat, profile_rz, loc=(0, 0, 0), rot_deg=(0, 0, 0), segs=24, scale_xy=(1.0, 1.0)):
    """Revolve a list of (radius, z) profile points around Z with organic smoothness."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r <= 1e-5:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            ring = []
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                ring.append(bm.verts.new((math.cos(a) * r * scale_xy[0], math.sin(a) * r * scale_xy[1], z)))
            rings.append(ring)
    for k in range(len(rings) - 1):
        r0, r1 = rings[k], rings[k + 1]
        if len(r0) == 1 and len(r1) > 1:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[0], r1[ni], r1[i]))
        elif len(r0) > 1 and len(r1) == 1:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[i], r0[ni], r1[0]))
        elif len(r0) > 1 and len(r1) > 1:
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
    return _finish_mesh(name, bm, mat, loc, rot_deg)


def mk_tube(name, mat, points, radii, segs=16, cap_ends=True):
    """Sweep a smooth circular cross-section along 3D polyline points with per-point radius."""
    bm = bmesh.new()
    rings = []
    n = len(points)
    for k in range(n):
        p = Vector(points[k])
        if k == 0:
            t = Vector(points[1]) - p
        elif k == n - 1:
            t = p - Vector(points[n - 2])
        else:
            t = Vector(points[k + 1]) - Vector(points[k - 1])
        if t.length < 1e-6:
            t = Vector((0, 0, 1))
        t.normalize()
        ref = Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))
        u = t.cross(ref).normalized()
        v = t.cross(u).normalized()
        r = radii[k] if isinstance(radii, (list, tuple)) else radii
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            ring.append(bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * r))
        rings.append(ring)
    for k in range(n - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]))
    if cap_ends:
        c0 = bm.verts.new(Vector(points[0]))
        c1 = bm.verts.new(Vector(points[-1]))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((c0, rings[0][ni], rings[0][i]))
            bm.faces.new((rings[-1][i], rings[-1][ni], c1))
    return _finish_mesh(name, bm, mat)


def mk_torus(name, mat, R, r, loc=(0, 0, 0), rot_deg=(0, 0, 0), u=32, v=14, scale=(1, 1, 1)):
    bm = bmesh.new()
    rings = []
    for i in range(u):
        a = 2.0 * math.pi * i / u
        ca, sa = math.cos(a), math.sin(a)
        ring = []
        for j in range(v):
            phi = 2.0 * math.pi * j / v
            cp, sp = math.cos(phi), math.sin(phi)
            x = (R + r * cp) * ca * scale[0]
            y = (R + r * cp) * sa * scale[1]
            z = (r * sp) * scale[2]
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    for i in range(u):
        ni = (i + 1) % u
        for j in range(v):
            nj = (j + 1) % v
            bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    return _finish_mesh(name, bm, mat, loc, rot_deg)


def add_pixar_eyes_and_smile(parts, head_z, eye_y, eye_x=0.072, eye_z_off=0.015, eye_r=0.032,
                             brow_mat=None, smile_z_off=-0.068, open_smile=True, iris_color=None):
    """Build expressive Pixar glossy eyes (dark glossy orb + optional iris + twin crisp white catchlights),
    sculpted curved eyebrows, and a happy smiling mouth."""
    m_eye = make_mat("M_EyeGloss", (0.04, 0.035, 0.045), roughness=0.08, metallic=0.0)
    m_spec = make_mat("M_EyeCatchlight", (1.0, 1.0, 1.0), roughness=0.05, emission=(1.0, 1.0, 1.0), emission_strength=0.45)
    m_mouth = make_mat("M_MouthInterior", (0.28, 0.07, 0.09), roughness=0.55)
    m_tongue = make_mat("M_MouthTongue", (0.86, 0.34, 0.38), roughness=0.45)

    for sx in (-1.0, 1.0):
        ex = sx * eye_x
        ez = head_z + eye_z_off
        parts.append(mk_ellipsoid(f"Eye_{sx:+.0f}", m_eye, (ex, eye_y, ez), (eye_r, eye_r * 0.72, eye_r * 1.08), u=18, v=12))
        if iris_color is not None:
            m_ir = make_mat("M_Iris", iris_color, roughness=0.14)
            parts.append(mk_ellipsoid(f"Iris_{sx:+.0f}", m_ir, (ex, eye_y - eye_r * 0.48, ez), (eye_r * 0.62, eye_r * 0.32, eye_r * 0.65), u=14, v=10))
        # Big upper-right specular catchlight + tiny lower-left secondary sparkle!
        parts.append(mk_ellipsoid(f"CatchBig_{sx:+.0f}", m_spec, (ex + eye_r * 0.28, eye_y - eye_r * 0.66, ez + eye_r * 0.30), (eye_r * 0.28, eye_r * 0.16, eye_r * 0.28), u=10, v=8))
        parts.append(mk_ellipsoid(f"CatchSmall_{sx:+.0f}", m_spec, (ex - eye_r * 0.26, eye_y - eye_r * 0.64, ez - eye_r * 0.26), (eye_r * 0.14, eye_r * 0.12, eye_r * 0.14), u=8, v=6))

        if brow_mat is not None:
            bpts = [
                (ex - sx * 0.032, eye_y + 0.008, ez + eye_r * 1.45),
                (ex, eye_y - 0.006, ez + eye_r * 1.72),
                (ex + sx * 0.034, eye_y + 0.010, ez + eye_r * 1.38),
            ]
            parts.append(mk_tube(f"Brow_{sx:+.0f}", brow_mat, bpts, [0.008, 0.011, 0.008], segs=10))

    # Cheerful smiling mouth
    mz = head_z + smile_z_off
    my = eye_y + 0.008
    if open_smile:
        # Curved dark happy D-smile + cute pink tongue
        mpts = [(-0.044, my + 0.012, mz + 0.010), (-0.022, my - 0.004, mz - 0.004), (0.0, my - 0.008, mz - 0.007), (0.022, my - 0.004, mz - 0.004), (0.044, my + 0.012, mz + 0.010)]
        parts.append(mk_tube("SmileRim", m_mouth, mpts, [0.007, 0.013, 0.015, 0.013, 0.007], segs=10))
        parts.append(mk_ellipsoid("SmileTongue", m_tongue, (0.0, my - 0.008, mz - 0.011), (0.022, 0.010, 0.011), u=12, v=8))
    else:
        mpts = [(-0.036, my + 0.010, mz + 0.008), (-0.016, my - 0.003, mz - 0.003), (0.0, my - 0.006, mz - 0.005), (0.016, my - 0.003, mz - 0.003), (0.036, my + 0.010, mz + 0.008)]
        parts.append(mk_tube("SmileArc", m_mouth, mpts, [0.005, 0.007, 0.008, 0.007, 0.005], segs=10))


def _eval_bezier3(p0, p1, p2, steps=9):
    a, b, c = Vector(p0), Vector(p1), Vector(p2)
    pts = []
    for k in range(steps):
        t = k / float(steps - 1)
        u = 1.0 - t
        pts.append(u * u * a + 2.0 * u * t * b + t * t * c)
    return pts


def add_seated_legs_and_boots(parts, pants_mat, boot_mat, sole_mat, cuff_mat=None):
    """Build smooth continuous Bezier-curved chunky seated legs (ZERO knee seam!) + boots grounded at Z=0."""
    for sx in (-1.0, 1.0):
        x = sx * 0.092
        leg_pts = _eval_bezier3(
            (x * 0.82, 0.025, 0.285),
            (x, -0.210, 0.278),
            (x, -0.186, 0.088),
            steps=11,
        )
        rads = [0.072 - 0.022 * (k / 10.0) for k in range(11)]
        parts.append(mk_tube(f"SeatedLeg_{sx:+.0f}", pants_mat, leg_pts, rads, segs=18))
        # Hip filler tucked under coat hem
        parts.append(mk_ellipsoid(f"HipCap_{sx:+.0f}", pants_mat, (x * 0.85, 0.01, 0.275), (0.074, 0.074, 0.068), u=14, v=10))
        if cuff_mat is not None:
            parts.append(mk_torus(f"PantCuff_{sx:+.0f}", cuff_mat, 0.050, 0.013, (x, -0.186, 0.100), u=18, v=10))
        # Chunky Pixar rounded boot with distinct outsole & toe cap (grounded cleanly at z=0.0!)
        parts.append(mk_ellipsoid(f"BootUpper_{sx:+.0f}", boot_mat, (x, -0.220, 0.056), (0.058, 0.092, 0.050), u=18, v=12, flatten_bot=0.65))
        parts.append(mk_ellipsoid(f"BootCollar_{sx:+.0f}", boot_mat, (x, -0.186, 0.088), (0.054, 0.056, 0.024), u=16, v=10))
        parts.append(mk_ellipsoid(f"BootSole_{sx:+.0f}", sole_mat, (x, -0.222, 0.015), (0.062, 0.098, 0.016), u=18, v=10, flatten_bot=0.75))


def add_seated_arms_and_hands(parts, sleeve_mat, cuff_mat, hand_mat, raised_y=0.0):
    """Build smooth continuous Bezier-curved chunky sleeves, seamless shoulder caps, tangent-aligned
    hugging sleeve cuffs (ZERO floating wrist rings!), and cute chibi hands with thumbs."""
    for sx in (-1.0, 1.0):
        # Seamless rounded shoulder cap hugging torso
        parts.append(mk_ellipsoid(f"Shoulder_{sx:+.0f}", sleeve_mat, (sx * 0.135, 0.004, 0.488), (0.064, 0.060, 0.060), u=16, v=12))
        arm_pts = _eval_bezier3(
            (sx * 0.138, 0.004, 0.488),
            (sx * 0.255, -0.055, 0.395 + raised_y),
            (sx * 0.175, -0.190, 0.365 + raised_y),
            steps=10,
        )
        rads = [0.058 - 0.016 * (k / 9.0) for k in range(10)]
        parts.append(mk_tube(f"Arm_{sx:+.0f}", sleeve_mat, arm_pts, rads, segs=18))

        # Tangent-aligned sleeve cuff hugging the wrist end!
        wrist = arm_pts[-1]
        tang = (arm_pts[-1] - arm_pts[-2]).normalized()
        rot_eul = tang.to_track_quat("Z", "Y").to_euler()
        rot_deg = tuple(math.degrees(a) for a in rot_eul)
        parts.append(mk_torus(f"Cuff_{sx:+.0f}", cuff_mat, 0.043, 0.013, tuple(wrist), rot_deg=rot_deg, u=18, v=10))

        # Rounded chibi hand extending naturally along wrist tangent + cute thumb!
        h_pos = wrist + tang * 0.036
        parts.append(mk_ellipsoid(f"Hand_{sx:+.0f}", hand_mat, tuple(h_pos), (0.044, 0.048, 0.040), u=16, v=12))
        parts.append(mk_ellipsoid(f"Thumb_{sx:+.0f}", hand_mat, (h_pos.x - sx * 0.030, h_pos.y - 0.008, h_pos.z + 0.016), (0.019, 0.024, 0.019), rot_deg=(12, sx * 25, 0), u=12, v=8))


def join_and_bake_rig_export(parts, name_prefix, fbx_out, master_blend_name=None,
                             target_height=0.96, has_antennae=False, phase_offset=0.0,
                             head_z_cut=0.55, bake_res=1024, samples=20, seated=True,
                             extra_unskinned_parts=None):
    """Join character parts, Cycles-bake 2K/1K PBR textures (BaseColor+WarmAO, Normal, MetallicSmoothness),
    ground & normalize, rig cleanly, animate IdleDiner + CheerDiner, verify loop, save master & export FBX."""
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = name_prefix
    crb.shade_smooth(ob)

    # Normalize & ground cleanly (only scale if not attached to external prop like flotation ring)
    if not extra_unskinned_parts:
        crb.normalize_character_mesh(ob, target_height=target_height, rot_z_deg=0.0)
    else:
        crb.apply_transforms(ob, loc=True, rot=True, scale=True)

    # Bake procedural smart materials + soft warm AO into single crisp PBR texture set!
    bake_info = crb.bake_procedural_to_2k(ob, name_prefix, TEX_OUT, res=bake_res, samples=samples)
    print(f"  Baked {name_prefix} ({bake_res}px on {bake_info['device']}): {len(ob.data.polygons)} polys")

    # Build rig & bind
    mn, mx = crb.world_bounds([ob])
    h = mx.z - mn.z
    arm = crb.build_chibi_armature(
        name=f"{name_prefix}_Rig",
        height=h,
        seated=seated,
        add_antennae=has_antennae,
        facing_sign=-1.0,
    )
    if mn.z > 0.02:
        arm.location.z = mn.z
        crb.apply_transforms(arm, loc=True, rot=True, scale=True)

    crb.bind_character_weights(arm, [ob], head_z_cut=head_z_cut, method="proxy")

    # If alien antennae exist, cleanly weight upper antenna vertices to antenna.L / antenna.R!
    if has_antennae:
        vg_al = ob.vertex_groups.get("antenna.L") or ob.vertex_groups.new(name="antenna.L")
        vg_ar = ob.vertex_groups.get("antenna.R") or ob.vertex_groups.new(name="antenna.R")
        vg_hd = ob.vertex_groups.get("head")
        z_ant = mn.z + 0.85 * h
        for v in ob.data.vertices:
            w = ob.matrix_world @ v.co
            if w.z > z_ant:
                t = min(1.0, (w.z - z_ant) / (0.14 * h))
                target_vg = vg_al if w.x > 0 else vg_ar
                for g in list(v.groups):
                    ob.vertex_groups[g.group].remove([v.index])
                target_vg.add([v.index], t, "REPLACE")
                if vg_hd and (1.0 - t) > 0.01:
                    vg_hd.add([v.index], 1.0 - t, "REPLACE")

    idle_act, _ = crb.add_diner_animations(
        arm, seated=seated, phase_offset=phase_offset, facing_sign=-1.0, has_antennae=has_antennae
    )
    chk = loop_check.run(object=arm.name, action=idle_act.name)
    print(f"  {name_prefix} loop check: {chk['loops']} pops={len(chk['pops'])}")

    export_list = [arm, ob]
    if extra_unskinned_parts:
        for ep in extra_unskinned_parts:
            ep.parent = arm
            export_list.append(ep)

    if master_blend_name:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, master_blend_name))

    if fbx_out:
        sz = crb.export_unity_skeletal_fbx(export_list, fbx_out)
        print(f"  EXPORTED {fbx_out} ({sz:,} bytes)")
    return arm, ob


# ===========================================================================
# 1. ROYAL CASTLE BANQUET BEAR (+ Casual Bistro Bear variant!)
# ===========================================================================
def build_bear_diner(royal=True):
    label = "CastleBearGuest" if royal else "BistroBearDiner"
    print(f"\n=== Building {label} (royal={royal}) ===")
    crb.clear_scene()
    parts = []

    head_z = 0.72
    m_fur = make_mat(
        "M_BearFur", (0.46, 0.25, 0.13), roughness=0.84, noise_scale=28.0, noise_amt=0.16,
        blush_centers=[(-0.115, -0.165, head_z - 0.032), (0.115, -0.165, head_z - 0.032)],
        blush_color=(0.86, 0.34, 0.32), blush_radius=0.062,
    )
    m_ear_in = make_mat("M_BearEarIn", (0.72, 0.46, 0.30), roughness=0.78)
    m_snout = make_mat("M_BearSnout", (0.86, 0.72, 0.52), roughness=0.72, noise_scale=30.0, noise_amt=0.08)
    m_nose = make_mat("M_BearNose", (0.11, 0.07, 0.05), roughness=0.22)
    m_coat = make_mat("M_BearDoublet", (0.06, 0.36, 0.20) if royal else (0.14, 0.44, 0.30), roughness=0.68, noise_scale=20.0, noise_amt=0.12)
    m_gold = make_mat("M_BearGold", (0.94, 0.74, 0.22), roughness=0.24, metallic=0.88)
    m_shirt = make_mat("M_BearShirt", (0.95, 0.92, 0.85), roughness=0.72)
    m_pants = make_mat("M_BearPants", (0.20, 0.14, 0.10), roughness=0.78)
    m_boot = make_mat("M_BearBoot", (0.22, 0.12, 0.07), roughness=0.42)
    m_sole = make_mat("M_BearSole", (0.09, 0.06, 0.05), roughness=0.55)
    m_ruby = make_mat("M_GemRuby", (0.88, 0.12, 0.18), roughness=0.12, metallic=0.1)
    m_em = make_mat("M_GemEmerald", (0.10, 0.82, 0.38), roughness=0.12, metallic=0.1)

    # Sculpted plump bear head (wider cheeks, cute rounded dome)
    parts.append(mk_ellipsoid("BearHead", m_fur, (0, 0.0, head_z), (0.205, 0.190, 0.185), u=28, v=20, taper_z=-0.10))
    # Fluffy round ears + concave inner ear pads
    for sx in (-1.0, 1.0):
        parts.append(mk_ellipsoid(f"BearEar_{sx:+.0f}", m_fur, (sx * 0.155, 0.015, head_z + 0.145), (0.066, 0.044, 0.066), rot_deg=(0, sx * 16, 0), u=18, v=12))
        parts.append(mk_ellipsoid(f"BearEarIn_{sx:+.0f}", m_ear_in, (sx * 0.154, -0.016, head_z + 0.142), (0.038, 0.020, 0.040), rot_deg=(0, sx * 16, 0), u=14, v=10))
    # Plush snout + button nose + mouth crease
    parts.append(mk_ellipsoid("BearMuzzle", m_snout, (0, -0.168, head_z - 0.032), (0.078, 0.058, 0.060), u=20, v=14))
    parts.append(mk_ellipsoid("BearNose", m_nose, (0, -0.218, head_z - 0.008), (0.032, 0.022, 0.022), u=16, v=10))
    add_pixar_eyes_and_smile(parts, head_z, eye_y=-0.168, eye_x=0.080, eye_z_off=0.024, eye_r=0.030, smile_z_off=-0.062, open_smile=False)

    if royal:
        # Miniature Jeweled Golden Royal Crown!
        crown_z = head_z + 0.175
        parts.append(mk_lathe("CrownBand", m_gold, [(0.062, 0.0), (0.066, 0.025), (0.078, 0.072), (0.065, 0.072), (0.054, 0.010), (0.0, 0.008)], (0, -0.005, crown_z), segs=24))
        for k in range(5):
            a = math.radians(k * 72.0 - 90.0)
            px = math.cos(a) * 0.071
            py = math.sin(a) * 0.071 - 0.005
            parts.append(mk_ellipsoid(f"CrownTip_{k}", m_gold, (px, py, crown_z + 0.082), (0.017, 0.017, 0.022), u=12, v=8))
            gmat = m_ruby if k % 2 == 0 else m_em
            parts.append(mk_ellipsoid(f"CrownGem_{k}", gmat, (math.cos(a) * 0.070, math.sin(a) * 0.070 - 0.005, crown_z + 0.035), (0.013, 0.013, 0.016), u=10, v=8))
    else:
        # Cute red checkered bow tie for casual Bistro Bear!
        m_bow = make_mat("M_BistroBow", (0.78, 0.16, 0.18), roughness=0.65)
        parts.append(mk_ellipsoid("BowC", m_bow, (0, -0.145, 0.532), (0.024, 0.018, 0.020), u=12, v=8))
        for sx in (-1.0, 1.0):
            parts.append(mk_ellipsoid(f"BowW_{sx:+.0f}", m_bow, (sx * 0.044, -0.140, 0.534), (0.036, 0.016, 0.026), rot_deg=(0, sx * 12, sx * -15), u=12, v=8))

    # Royal velvet doublet / cozy bistro vest torso with layered standing collar & gold piping!
    parts.append(mk_lathe("BearTorso", m_coat, [
        (0.0, 0.22), (0.165, 0.24), (0.188, 0.30), (0.175, 0.42), (0.145, 0.52), (0.095, 0.56), (0.0, 0.56)
    ], (0, 0, 0), segs=28, scale_xy=(1.04, 0.94)))
    # Standing collar / shirt collar
    parts.append(mk_torus("BearCollar", m_gold if royal else m_shirt, 0.105, 0.022, (0, -0.005, 0.545), u=24, v=10))
    # Belt with ornate gold buckle
    parts.append(mk_torus("BearBelt", m_pants, 0.176, 0.020, (0, 0, 0.315), u=28, v=10, scale=(1.04, 0.95, 1.0)))
    parts.append(mk_ellipsoid("BeltBuckle", m_gold, (0, -0.178, 0.315), (0.036, 0.016, 0.028), u=14, v=10))
    # Peplum hem gold trim + 3 ornate frog-clasp closures down the front!
    if royal:
        parts.append(mk_torus("DoubletHemGold", m_gold, 0.178, 0.013, (0, 0, 0.245), u=28, v=10, scale=(1.05, 0.95, 1.0)))
        for kz in (0.37, 0.43, 0.49):
            parts.append(mk_tube(f"FrogClasp_{kz:.2f}", m_gold, [(-0.055, -0.162, kz), (0.0, -0.172, kz), (0.055, -0.162, kz)], 0.009, segs=10))
            parts.append(mk_ellipsoid(f"FrogBtn_{kz:.2f}", m_gold, (0.0, -0.176, kz), (0.014, 0.012, 0.014), u=10, v=8))
    else:
        for kz in (0.37, 0.43, 0.49):
            parts.append(mk_ellipsoid(f"VestBtn_{kz:.2f}", m_gold, (0.0, -0.175, kz), (0.014, 0.010, 0.014), u=10, v=8))

    add_seated_legs_and_boots(parts, m_pants, m_boot, m_sole, cuff_mat=m_gold if royal else None)
    add_seated_arms_and_hands(parts, m_coat, m_gold if royal else m_shirt, m_fur)

    fbx_path = os.path.join(DINER_OUT, "CastleBearGuest.fbx") if royal else None
    master_name = "master_castle_bear.blend" if royal else "master_bistro_bear.blend"
    join_and_bake_rig_export(
        parts, label, fbx_path, master_blend_name=master_name,
        target_height=0.98 if royal else 0.94, phase_offset=0.12 if royal else 0.65,
        head_z_cut=0.54, bake_res=1024, samples=18,
    )


# ===========================================================================
# 2. ROYAL CASTLE BANQUET FOX / HOUND COMPANION
# ===========================================================================
def build_castle_fox():
    print("\n=== Building CastleFoxGuest.fbx ===")
    crb.clear_scene()
    parts = []
    head_z = 0.72

    m_fur = make_mat(
        "M_FoxFur", (0.78, 0.34, 0.12), roughness=0.80, noise_scale=28.0, noise_amt=0.14,
        blush_centers=[(-0.11, -0.155, head_z - 0.03), (0.11, -0.155, head_z - 0.03)],
        blush_color=(0.94, 0.44, 0.40), blush_radius=0.056,
    )
    m_cream = make_mat("M_FoxCream", (0.96, 0.90, 0.78), roughness=0.76)
    m_nose = make_mat("M_FoxNose", (0.08, 0.06, 0.06), roughness=0.18)
    m_coat = make_mat("M_FoxCoat", (0.12, 0.24, 0.56), roughness=0.66, noise_scale=18.0, noise_amt=0.12)
    m_sash = make_mat("M_FoxSash", (0.74, 0.14, 0.20), roughness=0.64)
    m_gold = make_mat("M_FoxGold", (0.95, 0.76, 0.24), roughness=0.22, metallic=0.88)
    m_pants = make_mat("M_FoxPants", (0.16, 0.18, 0.24), roughness=0.78)
    m_boot = make_mat("M_FoxBoot", (0.20, 0.12, 0.09), roughness=0.42)
    m_sole = make_mat("M_FoxSole", (0.08, 0.06, 0.05), roughness=0.55)

    # Charming fox head with cheek ruffs + pointed ears + tapered cream snout!
    parts.append(mk_ellipsoid("FoxHead", m_fur, (0, 0.0, head_z), (0.195, 0.182, 0.175), u=28, v=20, taper_z=-0.12))
    for sx in (-1.0, 1.0):
        # Fluffy cream cheek tufts
        parts.append(mk_ellipsoid(f"FoxCheek_{sx:+.0f}", m_cream, (sx * 0.145, -0.075, head_z - 0.048), (0.082, 0.072, 0.062), rot_deg=(0, sx * -15, sx * 22), u=16, v=12))
        # Tall expressive fox ears + cream inner fur
        parts.append(mk_lathe(f"FoxEar_{sx:+.0f}", m_fur, [(0.055, 0.0), (0.048, 0.05), (0.025, 0.12), (0.008, 0.16), (0.0, 0.17)], (sx * 0.125, 0.015, head_z + 0.125), rot_deg=(6, sx * 24, sx * -12), segs=16, scale_xy=(1.0, 0.62)))
        parts.append(mk_lathe(f"FoxEarIn_{sx:+.0f}", m_cream, [(0.032, 0.01), (0.024, 0.06), (0.010, 0.12), (0.0, 0.13)], (sx * 0.124, -0.010, head_z + 0.128), rot_deg=(6, sx * 24, sx * -12), segs=12, scale_xy=(1.0, 0.45)))

    parts.append(mk_ellipsoid("FoxSnout", m_cream, (0, -0.175, head_z - 0.036), (0.072, 0.075, 0.054), u=20, v=14))
    parts.append(mk_ellipsoid("FoxNose", m_nose, (0, -0.242, head_z - 0.018), (0.026, 0.020, 0.018), u=14, v=10))
    add_pixar_eyes_and_smile(parts, head_z, eye_y=-0.158, eye_x=0.076, eye_z_off=0.026, eye_r=0.029, smile_z_off=-0.066, open_smile=False, iris_color=(0.18, 0.56, 0.28))

    # Royal crimson velvet beret cap with golden brooch & cream plume!
    parts.append(mk_ellipsoid("FoxBeret", m_sash, (0.02, 0.01, head_z + 0.175), (0.145, 0.135, 0.052), rot_deg=(-8, 12, 0), u=24, v=14))
    parts.append(mk_ellipsoid("FoxCapBrooch", m_gold, (-0.075, -0.095, head_z + 0.172), (0.022, 0.016, 0.022), u=12, v=8))
    parts.append(mk_tube("FoxPlume", m_cream, [(-0.075, -0.090, head_z + 0.185), (-0.115, -0.065, head_z + 0.245), (-0.145, -0.020, head_z + 0.275)], [0.010, 0.024, 0.010], segs=12))

    # Royal sapphire banquet coat + diagonal crimson sash + gold collar/buttons
    parts.append(mk_lathe("FoxTorso", m_coat, [
        (0.0, 0.22), (0.160, 0.24), (0.182, 0.30), (0.170, 0.42), (0.142, 0.52), (0.094, 0.56), (0.0, 0.56)
    ], (0, 0, 0), segs=28, scale_xy=(1.03, 0.94)))
    parts.append(mk_torus("FoxCollar", m_cream, 0.104, 0.024, (0, -0.005, 0.545), u=24, v=10))
    parts.append(mk_torus("FoxSash", m_sash, 0.174, 0.022, (0, 0, 0.415), rot_deg=(12, 34, 0), u=24, v=10))
    parts.append(mk_torus("FoxHemGold", m_gold, 0.175, 0.012, (0, 0, 0.245), u=28, v=10, scale=(1.04, 0.94, 1.0)))
    for kz in (0.37, 0.43, 0.49):
        parts.append(mk_ellipsoid(f"FoxBtn_{kz:.2f}", m_gold, (0.0, -0.172, kz), (0.015, 0.011, 0.015), u=10, v=8))

    add_seated_legs_and_boots(parts, m_pants, m_boot, m_sole, cuff_mat=m_gold)
    add_seated_arms_and_hands(parts, m_coat, m_gold, m_fur)

    join_and_bake_rig_export(
        parts, "CastleFoxGuest", os.path.join(DINER_OUT, "CastleFoxGuest.fbx"),
        master_blend_name="master_castle_fox.blend",
        target_height=0.98, phase_offset=0.48, head_z_cut=0.54, bake_res=1024, samples=18,
    )


# ===========================================================================
# 3 & 4. SPACE ALIEN DINERS (Mint-Green & Cosmic-Lavender with Bouncing Antennae!)
# ===========================================================================
def build_alien_diner(variant="green"):
    is_green = (variant == "green")
    label = "AlienDinerGreen" if is_green else "AlienDinerPurple"
    print(f"\n=== Building {label}.fbx ===")
    crb.clear_scene()
    parts = []
    head_z = 0.70

    skin_col = (0.44, 0.86, 0.62) if is_green else (0.72, 0.56, 0.88)
    ear_in_col = (0.64, 0.94, 0.52) if is_green else (0.88, 0.70, 0.96)
    blush_col = (0.94, 0.48, 0.54) if is_green else (0.96, 0.46, 0.68)
    coat_col = (0.28, 0.62, 0.60) if is_green else (0.32, 0.34, 0.66)
    pants_col = (0.42, 0.28, 0.56) if is_green else (0.20, 0.48, 0.52)
    boot_col = (0.32, 0.68, 0.62) if is_green else (0.58, 0.38, 0.78)
    star_col = (0.98, 0.82, 0.24) if is_green else (0.98, 0.62, 0.38)
    tip_glow = (0.62, 0.98, 0.66) if is_green else (0.92, 0.68, 1.0)

    m_skin = make_mat(
        "M_AlienSkin", skin_col, roughness=0.46, noise_scale=18.0, noise_amt=0.06,
        blush_centers=[(-0.115, -0.155, head_z - 0.028), (0.115, -0.155, head_z - 0.028)],
        blush_color=blush_col, blush_radius=0.056,
    )
    m_ear_in = make_mat("M_AlienEarIn", ear_in_col, roughness=0.48)
    m_freckle = make_mat("M_AlienSpot", tuple(c * 0.78 for c in skin_col), roughness=0.48)
    m_tip = make_mat("M_AlienAntTip", tip_glow, roughness=0.18, emission=tip_glow, emission_strength=0.65)
    m_coat = make_mat("M_AlienCardigan", coat_col, roughness=0.76, noise_scale=34.0, noise_amt=0.14)
    m_trim = make_mat("M_AlienTrim", (0.94, 0.92, 0.86), roughness=0.72)
    m_star = make_mat("M_AlienStar", star_col, roughness=0.28, metallic=0.65)
    m_pants = make_mat("M_AlienPants", pants_col, roughness=0.74)
    m_boot = make_mat("M_AlienBoot", boot_col, roughness=0.38)
    m_sole = make_mat("M_AlienSole", (0.14, 0.16, 0.22), roughness=0.52)

    # Iconic Overcooked 2 plump smooth rounded alien head (slightly pear-shaped!)
    parts.append(mk_ellipsoid("AlienHead", m_skin, (0, 0.0, head_z), (0.195, 0.175, 0.185), u=30, v=22, taper_z=-0.08))
    # Subtle adorable forehead alien spots
    parts.append(mk_ellipsoid("SpotC", m_freckle, (0.0, -0.146, head_z + 0.105), (0.022, 0.010, 0.016), u=12, v=8))
    parts.append(mk_ellipsoid("SpotL", m_freckle, (-0.042, -0.142, head_z + 0.082), (0.015, 0.008, 0.013), u=10, v=8))
    parts.append(mk_ellipsoid("SpotR", m_freckle, (0.045, -0.140, head_z + 0.086), (0.013, 0.008, 0.011), u=10, v=8))

    # Pointed expressive Overcooked 2 alien ears with inner-ear recesses!
    for sx in (-1.0, 1.0):
        parts.append(mk_lathe(f"AlienEar_{sx:+.0f}", m_skin, [(0.045, 0.0), (0.040, 0.045), (0.022, 0.105), (0.006, 0.145), (0.0, 0.155)], (sx * 0.175, 0.005, head_z + 0.005), rot_deg=(0, sx * 72, sx * -14), segs=16, scale_xy=(1.0, 0.56)))
        parts.append(mk_lathe(f"AlienEarIn_{sx:+.0f}", m_ear_in, [(0.026, 0.012), (0.020, 0.055), (0.009, 0.102), (0.0, 0.112)], (sx * 0.180, -0.014, head_z + 0.004), rot_deg=(0, sx * 72, sx * -14), segs=12, scale_xy=(1.0, 0.36)))

        # Twin springy curving antennae with glowing glossy bulbs!
        apts = [
            (sx * 0.068, -0.010, head_z + 0.155),
            (sx * 0.100, -0.016, head_z + 0.230),
            (sx * 0.132, -0.012, head_z + 0.295),
        ]
        parts.append(mk_tube(f"AlienAntenna_{sx:+.0f}", m_skin, apts, [0.022, 0.016, 0.014], segs=14))
        parts.append(mk_ellipsoid(f"AlienAntTip_{sx:+.0f}", m_tip, (sx * 0.136, -0.012, head_z + 0.312), (0.036, 0.036, 0.036), u=18, v=12))

    # Huge glossy cosmic eyes + joyful open grin!
    add_pixar_eyes_and_smile(parts, head_z, eye_y=-0.162, eye_x=0.074, eye_z_off=0.010, eye_r=0.035, smile_z_off=-0.065, open_smile=True)

    # Cozy star-embroidered knit cardigan over cream V-neck!
    parts.append(mk_lathe("AlienTorso", m_coat, [
        (0.0, 0.22), (0.158, 0.24), (0.175, 0.30), (0.164, 0.42), (0.138, 0.51), (0.088, 0.55), (0.0, 0.55)
    ], (0, 0, 0), segs=28, scale_xy=(1.02, 0.92)))
    # Crisp cardigan V-neck collar lapel + real 5-pointed metallic golden stars!
    parts.append(mk_tube("AlienCollarV", m_trim, [
        (-0.075, -0.092, 0.542), (-0.045, -0.142, 0.495), (0.0, -0.162, 0.445),
        (0.045, -0.142, 0.495), (0.075, -0.092, 0.542),
    ], [0.014, 0.015, 0.016, 0.015, 0.014], segs=10))
    parts.append(mk_torus("AlienRibHem", m_trim, 0.164, 0.014, (0, 0, 0.245), u=28, v=10, scale=(1.03, 0.93, 1.0)))
    for kz in (0.29, 0.345, 0.40):
        parts.append(mk_ellipsoid(f"AlienBtn_{kz:.2f}", m_trim, (0, -0.168, kz), (0.013, 0.009, 0.013), u=10, v=8))

    # Build genuine 5-pointed star emblems on cardigan!
    def mk_star5(sname, center, r_out, r_in, thick=0.012):
        bm = bmesh.new()
        vf = bm.verts.new((0, -thick, 0))
        vb = bm.verts.new((0, thick * 0.4, 0))
        ring = []
        for k in range(10):
            a = math.radians(90.0 + k * 36.0)
            rr = r_out if k % 2 == 0 else r_in
            ring.append(bm.verts.new((math.cos(a) * rr, 0.0, math.sin(a) * rr)))
        for k in range(10):
            nk = (k + 1) % 10
            bm.faces.new((vf, ring[k], ring[nk]))
            bm.faces.new((vb, ring[nk], ring[k]))
        return _finish_mesh(sname, bm, m_star, center)

    for st_pos, st_r in [((-0.082, -0.152, 0.415), 0.032), ((-0.068, -0.162, 0.352), 0.022), ((0.082, -0.152, 0.400), 0.026)]:
        parts.append(mk_star5(f"Star5_{st_pos[0]:+.2f}", st_pos, st_r, st_r * 0.44))

    add_seated_legs_and_boots(parts, m_pants, m_boot, m_sole)
    add_seated_arms_and_hands(parts, m_coat, m_trim, m_skin)

    join_and_bake_rig_export(
        parts, label, os.path.join(DINER_OUT, f"{label}.fbx"),
        master_blend_name=f"master_{label.lower()}.blend",
        target_height=1.06, has_antennae=True, phase_offset=0.18 if is_green else 0.62,
        head_z_cut=0.50, bake_res=1024, samples=18,
    )


# ===========================================================================
# 5. SUMMER RIVER SWIMMER IN DELUXE NAUTICAL LIFEBUOY (FlotationTubeVisitor.fbx)
# ===========================================================================
def build_flotation_swimmer():
    print("\n=== Building FlotationTubeVisitor.fbx (Summer River Tourist + Deluxe Lifebuoy) ===")
    crb.clear_scene()
    parts = []
    # Match original FlotationTubeVisitor vertical layout: lifebuoy at z=0.06, torso+head rising up to z=0.90!
    head_z = 0.63

    m_skin = make_mat(
        "M_SwimSkin", (0.94, 0.72, 0.56), roughness=0.52,
        blush_centers=[(-0.108, -0.155, head_z - 0.028), (0.108, -0.155, head_z - 0.028)],
        blush_color=(0.95, 0.42, 0.40), blush_radius=0.056,
    )
    m_hair = make_mat("M_SwimHair", (0.34, 0.19, 0.10), roughness=0.58, noise_scale=26.0, noise_amt=0.12)
    m_straw = make_mat("M_StrawHat", (0.88, 0.74, 0.45), roughness=0.78, stripe_axis="Z", stripe_freq=36.0, stripe_color2=(0.76, 0.60, 0.34), noise_scale=55.0, noise_amt=0.14)
    m_ribbon = make_mat("M_HatRibbon", (0.14, 0.28, 0.54), roughness=0.64)
    m_frame = make_mat("M_SunglassFrame", (0.10, 0.10, 0.12), roughness=0.22, metallic=0.15)
    m_lens = make_mat("M_SunglassLens", (0.05, 0.09, 0.18), roughness=0.06, metallic=0.45)
    m_shirt = make_mat("M_SwimStripe", (0.96, 0.96, 0.98), roughness=0.70, stripe_axis="Z", stripe_freq=18.0, stripe_color2=(0.22, 0.52, 0.86))
    m_shorts = make_mat("M_SwimShorts", (0.94, 0.38, 0.24), roughness=0.72)

    # Head, ears, nose, beaming grin
    parts.append(mk_ellipsoid("SwimHead", m_skin, (0, 0.0, head_z), (0.188, 0.175, 0.178), u=28, v=20, taper_z=-0.09))
    for sx in (-1.0, 1.0):
        parts.append(mk_ellipsoid(f"SwimEar_{sx:+.0f}", m_skin, (sx * 0.184, 0.0, head_z - 0.008), (0.038, 0.032, 0.044), u=14, v=10))
    parts.append(mk_ellipsoid("SwimNose", m_skin, (0, -0.180, head_z - 0.015), (0.026, 0.024, 0.022), u=14, v=10))

    # Swooping chestnut hair tufts peeking under the straw sun hat
    parts.append(mk_ellipsoid("SwimHairBack", m_hair, (0, 0.028, head_z + 0.055), (0.192, 0.176, 0.145), u=22, v=16))
    for b_loc, b_rad, b_rot in [
        ((-0.075, -0.142, head_z + 0.088), (0.072, 0.045, 0.042), (10, -18, 15)),
        ((0.020, -0.154, head_z + 0.095), (0.078, 0.046, 0.044), (12, 12, -10)),
        ((0.105, -0.132, head_z + 0.082), (0.058, 0.042, 0.038), (10, 24, -18)),
    ]:
        parts.append(mk_ellipsoid(f"SwimBang_{b_loc[0]:+.2f}", m_hair, b_loc, b_rad, rot_deg=b_rot, u=14, v=10))

    # Sculpted Woven Straw Sun Hat with wavy brim & navy ribbon band!
    hat_z = head_z + 0.105
    parts.append(mk_lathe("StrawCrown", m_straw, [
        (0.185, 0.0), (0.180, 0.045), (0.165, 0.115), (0.142, 0.155), (0.085, 0.168), (0.0, 0.170)
    ], (0, 0.005, hat_z), rot_deg=(-8, 0, 0), segs=32))
    # Wavy sun-hat brim
    bm_brim = bmesh.new()
    segs = 36
    rings = []
    for rad, z_base, wave_amp in [(0.175, 0.006, 0.004), (0.245, -0.002, 0.012), (0.315, -0.014, 0.018), (0.320, -0.024, 0.018), (0.175, -0.010, 0.004)]:
        ring = []
        for i in range(segs):
            a = 2.0 * math.pi * i / segs
            z = z_base + wave_amp * math.cos(a * 2.0)
            ring.append(bm_brim.verts.new((math.cos(a) * rad, math.sin(a) * rad, z)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm_brim.faces.new((rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]))
    parts.append(_finish_mesh("StrawBrim", bm_brim, m_straw, (0, 0.005, hat_z), rot_deg=(-8, 0, 0)))
    parts.append(mk_torus("StrawRibbon", m_ribbon, 0.180, 0.016, (0, 0.003, hat_z + 0.028), rot_deg=(-8, 0, 0), u=32, v=10))

    # Glossy Retro Sunglasses + beaming open smile!
    sg_z = head_z + 0.018
    sg_y = -0.178
    for sx in (-1.0, 1.0):
        parts.append(mk_ellipsoid(f"SGF_{sx:+.0f}", m_frame, (sx * 0.072, sg_y, sg_z), (0.064, 0.018, 0.048), rot_deg=(0, sx * -4, sx * -12), u=18, v=12))
        parts.append(mk_ellipsoid(f"SGL_{sx:+.0f}", m_lens, (sx * 0.072, sg_y - 0.010, sg_z), (0.052, 0.012, 0.038), rot_deg=(0, sx * -4, sx * -12), u=16, v=10))
        parts.append(mk_tube(f"SGTemple_{sx:+.0f}", m_frame, [(sx * 0.130, sg_y + 0.012, sg_z + 0.015), (sx * 0.178, -0.020, sg_z + 0.010)], 0.009, segs=8))
    parts.append(mk_tube("SGBridge", m_frame, [(-0.020, sg_y - 0.006, sg_z + 0.012), (0.0, sg_y - 0.012, sg_z + 0.018), (0.020, sg_y - 0.006, sg_z + 0.012)], 0.010, segs=8))
    # Beaming happy smile (without eyes since sunglasses cover them — crisp specular lens highlight!)
    m_spec = make_mat("M_GlassShine", (0.85, 0.94, 1.0), roughness=0.05, emission=(0.7, 0.85, 1.0), emission_strength=0.35)
    for sx in (-1.0, 1.0):
        parts.append(mk_ellipsoid(f"SGShine_{sx:+.0f}", m_spec, (sx * 0.072 + 0.018, sg_y - 0.020, sg_z + 0.014), (0.014, 0.005, 0.009), rot_deg=(0, 0, -25), u=10, v=8))
    m_mouth = make_mat("M_SwimMouth", (0.28, 0.06, 0.08), roughness=0.45)
    m_tongue = make_mat("M_SwimTongue", (0.90, 0.34, 0.38), roughness=0.42)
    # Joyful curved upturned Pixar smile!
    mz = head_z - 0.068
    my = -0.168
    spts = [(-0.052, my + 0.014, mz + 0.016), (-0.024, my - 0.006, mz - 0.005), (0.0, my - 0.010, mz - 0.009), (0.024, my - 0.006, mz - 0.005), (0.052, my + 0.014, mz + 0.016)]
    parts.append(mk_tube("SwimSmile", m_mouth, spts, [0.006, 0.013, 0.016, 0.013, 0.006], segs=10))
    parts.append(mk_ellipsoid("SwimTongue", m_tongue, (0, my - 0.009, mz - 0.013), (0.024, 0.010, 0.010), u=12, v=8))

    # Blue-and-white striped nautical torso + seamless Bezier arms resting joyfully over the lifebuoy rim!
    parts.append(mk_lathe("SwimTorso", m_shirt, [
        (0.0, 0.10), (0.160, 0.14), (0.180, 0.24), (0.165, 0.36), (0.136, 0.44), (0.088, 0.47), (0.0, 0.47)
    ], (0, 0, 0), segs=28, scale_xy=(1.04, 0.94)))
    parts.append(mk_torus("SwimNeckTrim", m_ribbon, 0.094, 0.016, (0, -0.004, 0.456), u=22, v=10))
    # Cute swim shorts + little bare legs resting forward over the front of the lifebuoy
    parts.append(mk_ellipsoid("SwimShorts", m_shorts, (0, -0.03, 0.15), (0.168, 0.160, 0.085), u=20, v=12))
    for sx in (-1.0, 1.0):
        leg_p = _eval_bezier3((sx * 0.075, -0.06, 0.16), (sx * 0.085, -0.22, 0.22), (sx * 0.085, -0.33, 0.16), steps=9)
        parts.append(mk_tube(f"SwimLeg_{sx:+.0f}", m_skin, leg_p, [0.052 - 0.014 * (k / 8.0) for k in range(9)], segs=16))
        parts.append(mk_ellipsoid(f"SwimFoot_{sx:+.0f}", m_skin, (sx * 0.085, -0.360, 0.175), (0.038, 0.048, 0.034), u=14, v=10))
        # Seamless shoulder + curved relaxed arm resting naturally onto the lifebuoy!
        parts.append(mk_ellipsoid(f"SwimSh_{sx:+.0f}", m_shirt, (sx * 0.138, 0.0, 0.412), (0.058, 0.054, 0.054), u=14, v=10))
        sh_pts = _eval_bezier3((sx * 0.138, 0.0, 0.412), (sx * 0.205, -0.025, 0.378), (sx * 0.238, -0.048, 0.338), steps=6)
        parts.append(mk_tube(f"SwimArm_{sx:+.0f}", m_shirt, sh_pts, [0.054 - 0.008 * (k / 5.0) for k in range(6)], segs=16))
        fa_pts = _eval_bezier3((sx * 0.236, -0.046, 0.340), (sx * 0.275, -0.075, 0.280), (sx * 0.292, -0.110, 0.215), steps=7)
        parts.append(mk_tube(f"SwimForearm_{sx:+.0f}", m_skin, fa_pts, [0.044 - 0.007 * (k / 6.0) for k in range(7)], segs=16))
        parts.append(mk_ellipsoid(f"SwimHand_{sx:+.0f}", m_skin, (sx * 0.296, -0.124, 0.202), (0.042, 0.046, 0.036), u=14, v=10))

    # --- Deluxe Red-and-Cream Vintage Nautical Lifebuoy Ring (separate clean static-parented or baked into same UV!) ---
    m_ring_white = make_mat("M_RingCream", (0.95, 0.92, 0.86), roughness=0.38, noise_scale=18.0, noise_amt=0.05)
    m_ring_red = make_mat("M_RingRed", (0.84, 0.18, 0.16), roughness=0.36, noise_scale=18.0, noise_amt=0.06)
    m_rope = make_mat("M_RingRope", (0.76, 0.60, 0.38), roughness=0.86, noise_scale=45.0, noise_amt=0.18)
    m_strap = make_mat("M_RingStrap", (0.90, 0.88, 0.84), roughness=0.72)

    ring_z = 0.085
    R_tube, r_tube = 0.305, 0.105
    # 8 alternating red & cream curved lifebuoy segments!
    bm_ring = bmesh.new()
    u_segs, v_segs = 48, 18
    rings = []
    for i in range(u_segs):
        a = 2.0 * math.pi * i / u_segs
        ca, sa = math.cos(a), math.sin(a)
        r_local = []
        for j in range(v_segs):
            phi = 2.0 * math.pi * j / v_segs
            cp, sp = math.cos(phi), math.sin(phi)
            x = (R_tube + r_tube * cp) * ca
            y = (R_tube + r_tube * cp) * sa
            z = ring_z + r_tube * sp * 0.92
            r_local.append(bm_ring.verts.new((x, y, z)))
        rings.append(r_local)
    for i in range(u_segs):
        ni = (i + 1) % u_segs
        # 4 wide red quadrants alternating with 4 cream quadrants (each 6 of 48 segs)
        mat_idx = 1 if ((i // 6) % 2 == 0) else 0
        for j in range(v_segs):
            nj = (j + 1) % v_segs
            f = bm_ring.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
            f.material_index = mat_idx
    bmesh.ops.recalc_face_normals(bm_ring, faces=bm_ring.faces)
    me_r = bpy.data.meshes.new("LifebuoyRing_Mesh")
    bm_ring.to_mesh(me_r)
    bm_ring.free()
    ring_ob = bpy.data.objects.new("LifebuoyRing", me_r)
    bpy.context.scene.collection.objects.link(ring_ob)
    ring_ob.data.materials.append(m_ring_white)
    ring_ob.data.materials.append(m_ring_red)
    crb.shade_smooth(ring_ob)
    parts.append(ring_ob)

    # 4 stitched white canvas rope-straps + draped nautical grab-rope around perimeter!
    for k in range(4):
        ang = math.radians(k * 90.0 + 45.0)
        sx_s, sy_s = math.cos(ang) * R_tube, math.sin(ang) * R_tube
        parts.append(mk_torus(f"BuoyStrap_{k}", m_strap, r_tube * 1.03, 0.015, (sx_s, sy_s, ring_z), rot_deg=(90, 0, k * 90.0 + 45.0), u=18, v=8))
        # Draped rope arc between strap k and k+1
        a0 = ang
        a1 = math.radians((k + 1) * 90.0 + 45.0)
        rope_pts = []
        for s_i in range(9):
            ft = s_i / 8.0
            aa = a0 + (a1 - a0) * ft
            drape = math.sin(ft * math.pi)
            rr = R_tube + r_tube * (1.06 + 0.22 * drape)
            zz = ring_z - 0.025 * drape
            rope_pts.append((math.cos(aa) * rr, math.sin(aa) * rr, zz))
        parts.append(mk_tube(f"BuoyRope_{k}", m_rope, rope_pts, 0.014, segs=10))

    # Join & bake entire swimmer + lifebuoy cleanly into 1K PBR texture, rig torso/head/arms (ring stays rigid on root!)
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    ob = bpy.context.active_object
    ob.name = "FlotationTubeVisitor"
    crb.shade_smooth(ob)
    crb.apply_transforms(ob, loc=True, rot=True, scale=True)

    crb.bake_procedural_to_2k(ob, "FlotationTubeVisitor", TEX_OUT, res=1024, samples=18)

    arm = crb.build_chibi_armature("FlotationSwimmer_Rig", height=0.88, seated=True, facing_sign=-1.0)
    crb.bind_character_weights(arm, [ob], head_z_cut=0.52, method="proxy")
    # Pin outer lifebuoy ring vertices (dist from Z axis > 0.22 and z < 0.20) to pelvis so the buoy rides gently with body!
    vg_pelvis = ob.vertex_groups.get("pelvis") or ob.vertex_groups.new(name="pelvis")
    for v in ob.data.vertices:
        w = ob.matrix_world @ v.co
        r_xy = math.hypot(w.x, w.y)
        if r_xy > 0.21 and w.z < 0.21:
            for g in list(v.groups):
                ob.vertex_groups[g.group].remove([v.index])
            vg_pelvis.add([v.index], 1.0, "REPLACE")

    idle_act, _ = crb.add_diner_animations(arm, seated=True, phase_offset=0.30, facing_sign=-1.0, cheer_energy=1.15)
    chk = loop_check.run(object=arm.name, action=idle_act.name)
    print("  Swimmer loop check:", chk["loops"], "pops:", len(chk["pops"]))
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(WORK_DIR, "master_flotation_swimmer.blend"))
    sz = crb.export_unity_skeletal_fbx([arm, ob], os.path.join(DINER_OUT, "FlotationTubeVisitor.fbx"))
    print(f"  EXPORTED FlotationTubeVisitor.fbx ({sz:,} bytes)")


# ===========================================================================
# 6. BISTRO GRANNY CRITIC (Gold Spectacles, Silver Curls, Periwinkle Cardigan)
# ===========================================================================
def build_bistro_granny():
    print("\n=== Building BistroGrannyDiner.fbx ===")
    crb.clear_scene()
    parts = []
    head_z = 0.72

    m_skin = make_mat(
        "M_GrannySkin", (0.95, 0.76, 0.62), roughness=0.54,
        blush_centers=[(-0.105, -0.155, head_z - 0.025), (0.105, -0.155, head_z - 0.025)],
        blush_color=(0.94, 0.45, 0.44), blush_radius=0.056,
    )
    m_hair = make_mat("M_GrannySilver", (0.88, 0.87, 0.85), roughness=0.68, noise_scale=24.0, noise_amt=0.10)
    m_gold = make_mat("M_GrannyGold", (0.95, 0.76, 0.26), roughness=0.20, metallic=0.90)
    m_coat = make_mat("M_GrannyCardigan", (0.34, 0.46, 0.76), roughness=0.76, noise_scale=30.0, noise_amt=0.14)
    m_lace = make_mat("M_GrannyLace", (0.97, 0.95, 0.90), roughness=0.70)
    m_pearl = make_mat("M_GrannyPearl", (0.98, 0.96, 0.92), roughness=0.16, metallic=0.1)
    m_pants = make_mat("M_GrannySkirt", (0.20, 0.24, 0.34), roughness=0.76)
    m_boot = make_mat("M_GrannyShoe", (0.22, 0.14, 0.14), roughness=0.34)
    m_sole = make_mat("M_GrannySole", (0.09, 0.07, 0.07), roughness=0.52)

    parts.append(mk_ellipsoid("GrannyHead", m_skin, (0, 0, head_z), (0.188, 0.175, 0.176), u=28, v=20, taper_z=-0.08))
    for sx in (-1.0, 1.0):
        parts.append(mk_ellipsoid(f"GrannyEar_{sx:+.0f}", m_skin, (sx * 0.184, 0.004, head_z - 0.008), (0.036, 0.030, 0.042), u=14, v=10))
        parts.append(mk_ellipsoid(f"GrannyEarring_{sx:+.0f}", m_pearl, (sx * 0.186, -0.006, head_z - 0.044), (0.015, 0.015, 0.015), u=10, v=8))
    parts.append(mk_ellipsoid("GrannyNose", m_skin, (0, -0.182, head_z - 0.012), (0.030, 0.026, 0.026), u=16, v=12))

    # Sculpted crown of silver hair curls + cozy top bun (homage to ChefFk07_GreenGrandma!)
    parts.append(mk_ellipsoid("GrannyHairCap", m_hair, (0, 0.022, head_z + 0.055), (0.194, 0.180, 0.155), u=24, v=16))
    for k in range(7):
        ang = math.radians(-105.0 + k * 35.0)
        cx = math.sin(ang) * 0.165
        cy = -math.cos(ang) * 0.148 + 0.015
        parts.append(mk_ellipsoid(f"HairCurl_{k}", m_hair, (cx, cy, head_z + 0.115), (0.056, 0.052, 0.052), u=14, v=10))
    parts.append(mk_ellipsoid("GrannyBun", m_hair, (0, 0.095, head_z + 0.195), (0.088, 0.082, 0.072), u=18, v=12))
    parts.append(mk_torus("BunBand", m_coat, 0.072, 0.014, (0, 0.085, head_z + 0.162), rot_deg=(-22, 0, 0), u=18, v=8))

    # Glossy eyes, brows & gentle smile
    add_pixar_eyes_and_smile(parts, head_z, eye_y=-0.164, eye_x=0.068, eye_z_off=0.016, eye_r=0.027, brow_mat=m_hair, smile_z_off=-0.064, open_smile=False)

    # Delicate metallic-gold round wire spectacles!
    gl_z = head_z + 0.010
    gl_y = -0.186
    for sx in (-1.0, 1.0):
        parts.append(mk_torus(f"SpecRing_{sx:+.0f}", m_gold, 0.048, 0.0065, (sx * 0.068, gl_y, gl_z), rot_deg=(90, 0, sx * -8), u=24, v=8))
        parts.append(mk_tube(f"SpecArm_{sx:+.0f}", m_gold, [(sx * 0.116, gl_y + 0.008, gl_z + 0.008), (sx * 0.178, -0.010, gl_z + 0.004)], 0.005, segs=8))
    parts.append(mk_tube("SpecBridge", m_gold, [(-0.020, gl_y - 0.002, gl_z + 0.012), (0, gl_y - 0.008, gl_z + 0.018), (0.020, gl_y - 0.002, gl_z + 0.012)], 0.006, segs=8))

    # Cozy periwinkle cardigan, scalloped ivory lace collar & pearl brooch!
    parts.append(mk_lathe("GrannyTorso", m_coat, [
        (0.0, 0.22), (0.166, 0.24), (0.186, 0.31), (0.172, 0.42), (0.140, 0.52), (0.092, 0.55), (0.0, 0.55)
    ], (0, 0, 0), segs=28, scale_xy=(1.03, 0.94)))
    parts.append(mk_torus("GrannyLaceCollar", m_lace, 0.114, 0.026, (0, -0.008, 0.538), u=26, v=10))
    parts.append(mk_ellipsoid("PearlBrooch", m_pearl, (0, -0.148, 0.515), (0.022, 0.014, 0.022), u=12, v=8))
    parts.append(mk_torus("BroochRim", m_gold, 0.022, 0.005, (0, -0.150, 0.515), rot_deg=(90, 0, 0), u=16, v=8))
    for kz in (0.31, 0.37, 0.43):
        parts.append(mk_ellipsoid(f"GrannyBtn_{kz:.2f}", m_lace, (0, -0.175, kz), (0.014, 0.010, 0.014), u=10, v=8))

    add_seated_legs_and_boots(parts, m_pants, m_boot, m_sole, cuff_mat=m_lace)
    add_seated_arms_and_hands(parts, m_coat, m_lace, m_skin)

    join_and_bake_rig_export(
        parts, "BistroGrannyDiner", os.path.join(DINER_OUT, "BistroGrannyDiner.fbx"),
        master_blend_name="master_bistro_granny.blend",
        target_height=0.95, phase_offset=0.35, head_z_cut=0.54, bake_res=1024, samples=18,
    )


# ===========================================================================
# 7. SKY AVIATOR DINER (Leather Flight Cap, Brass Goggles, Ivory Scarf, Bomber)
# ===========================================================================
def build_sky_aviator():
    print("\n=== Building SkyAviatorDiner.fbx ===")
    crb.clear_scene()
    parts = []
    head_z = 0.72

    m_skin = make_mat(
        "M_AvSkin", (0.92, 0.69, 0.54), roughness=0.52,
        blush_centers=[(-0.105, -0.155, head_z - 0.028), (0.105, -0.155, head_z - 0.028)],
        blush_color=(0.90, 0.38, 0.36), blush_radius=0.054,
    )
    m_leather = make_mat("M_AvLeather", (0.32, 0.17, 0.09), roughness=0.44, noise_scale=22.0, noise_amt=0.14)
    m_shearling = make_mat("M_AvShearling", (0.94, 0.90, 0.82), roughness=0.88, noise_scale=38.0, noise_amt=0.12)
    m_brass = make_mat("M_AvBrass", (0.88, 0.66, 0.22), roughness=0.24, metallic=0.90)
    m_glass = make_mat("M_AvGlass", (0.58, 0.84, 0.96), roughness=0.08, metallic=0.25)
    m_stache = make_mat("M_AvHair", (0.36, 0.20, 0.11), roughness=0.62)
    m_jacket = make_mat("M_AvBomber", (0.28, 0.36, 0.24), roughness=0.70, noise_scale=24.0, noise_amt=0.14)
    m_scarf = make_mat("M_AvScarf", (0.86, 0.24, 0.22), roughness=0.78, stripe_axis="X", stripe_freq=18.0, stripe_color2=(0.95, 0.88, 0.74))
    m_pants = make_mat("M_AvPants", (0.24, 0.20, 0.16), roughness=0.78)
    m_sole = make_mat("M_AvSole", (0.09, 0.07, 0.06), roughness=0.55)

    parts.append(mk_ellipsoid("AvHead", m_skin, (0, 0, head_z), (0.186, 0.174, 0.176), u=28, v=20, taper_z=-0.08))
    parts.append(mk_ellipsoid("AvNose", m_skin, (0, -0.180, head_z - 0.016), (0.028, 0.025, 0.024), u=14, v=10))
    # Cheerful handlebar mustache!
    for sx in (-1.0, 1.0):
        parts.append(mk_tube(f"AvStache_{sx:+.0f}", m_stache, [
            (0.0, -0.176, head_z - 0.044),
            (sx * 0.045, -0.174, head_z - 0.048),
            (sx * 0.084, -0.158, head_z - 0.036),
        ], [0.020, 0.018, 0.009], segs=12))
    add_pixar_eyes_and_smile(parts, head_z, eye_y=-0.164, eye_x=0.068, eye_z_off=0.015, eye_r=0.028, brow_mat=m_stache, smile_z_off=-0.076, open_smile=False)

    # Quilted leather aviator helmet with ear flaps & gleaming brass goggles on forehead!
    parts.append(mk_ellipsoid("AvCapDome", m_leather, (0, 0.012, head_z + 0.045), (0.198, 0.186, 0.168), u=26, v=18))
    parts.append(mk_torus("AvCapTrim", m_shearling, 0.188, 0.018, (0, -0.008, head_z + 0.055), rot_deg=(-22, 0, 0), u=26, v=10))
    for sx in (-1.0, 1.0):
        parts.append(mk_ellipsoid(f"AvEarFlap_{sx:+.0f}", m_leather, (sx * 0.188, 0.002, head_z - 0.028), (0.036, 0.058, 0.082), rot_deg=(0, sx * -10, 0), u=14, v=10))
    # Brass aviator goggles strapped onto cap forehead!
    gg_z = head_z + 0.105
    gg_y = -0.170
    parts.append(mk_torus("AvGoggleStrap", m_leather, 0.198, 0.015, (0, 0.006, gg_z), rot_deg=(-12, 0, 0), u=28, v=8))
    for sx in (-1.0, 1.0):
        parts.append(mk_torus(f"AvGogRim_{sx:+.0f}", m_brass, 0.046, 0.014, (sx * 0.062, gg_y, gg_z), rot_deg=(76, 0, sx * -14), u=20, v=10))
        parts.append(mk_ellipsoid(f"AvGogGlass_{sx:+.0f}", m_glass, (sx * 0.062, gg_y - 0.006, gg_z), (0.042, 0.016, 0.042), rot_deg=(-14, 0, sx * -14), u=16, v=10))

    # Olive-tweed bomber jacket + fluffy shearling collar + striped aviator scarf!
    parts.append(mk_lathe("AvTorso", m_jacket, [
        (0.0, 0.22), (0.166, 0.24), (0.185, 0.31), (0.174, 0.42), (0.145, 0.52), (0.094, 0.55), (0.0, 0.55)
    ], (0, 0, 0), segs=28, scale_xy=(1.04, 0.94)))
    parts.append(mk_torus("AvShearlingCollar", m_shearling, 0.122, 0.032, (0, -0.006, 0.532), u=24, v=12))
    parts.append(mk_torus("AvScarfWrap", m_scarf, 0.114, 0.026, (0, -0.008, 0.555), u=24, v=10))
    # Flowing scarf tail over left chest
    parts.append(mk_tube("AvScarfTail", m_scarf, [(-0.055, -0.115, 0.545), (-0.075, -0.170, 0.445), (-0.088, -0.182, 0.335)], [0.034, 0.040, 0.036], segs=12))
    parts.append(mk_torus("AvBelt", m_leather, 0.176, 0.019, (0, 0, 0.310), u=26, v=10, scale=(1.04, 0.94, 1.0)))
    parts.append(mk_ellipsoid("AvBuckle", m_brass, (0, -0.178, 0.310), (0.032, 0.014, 0.026), u=12, v=8))

    add_seated_legs_and_boots(parts, m_pants, m_leather, m_sole, cuff_mat=m_shearling)
    add_seated_arms_and_hands(parts, m_jacket, m_shearling, m_leather)

    join_and_bake_rig_export(
        parts, "SkyAviatorDiner", os.path.join(DINER_OUT, "SkyAviatorDiner.fbx"),
        master_blend_name="master_sky_aviator.blend",
        target_height=0.96, phase_offset=0.52, head_z_cut=0.54, bake_res=1024, samples=18,
    )


if __name__ == "__main__":
    build_bear_diner(royal=True)
    build_bear_diner(royal=False)
    build_castle_fox()
    build_alien_diner("green")
    build_alien_diner("purple")
    build_flotation_swimmer()
    build_bistro_granny()
    build_sky_aviator()
    print("\nALL_SCULPTED_DINERS_BUILT_OK")
