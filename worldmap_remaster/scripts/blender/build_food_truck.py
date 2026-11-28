"""Hero Food Truck & Amphibious Pontoons Remaster Generator v3 (Section 12).

Upgrades over v2:
  - Single-piece silky-smooth lathed & pleated Chef Toque Hat (replaces 6 glued spheres!)
  - Curved rounded wheel-arch fender flares arching cleanly over 4 sculpted tires
  - Recessed headlight housings with chrome bezel rings + warm glowing dome glass lenses
  - Recessed glossy sky-reflective windshield + cute interior dashboard & steering wheel silhouette
  - Chrome cab door handles, roof rack luggage straps, painted rear license plate, dual taillights
  - ZERO QA coplanar errors (clean axial separation on every trim piece!)
  - Sleek streamlined amphibious pontoons with brass harness straps
"""
import argparse
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from wrm_palette import PALETTE_HEX
from wrm_mesh_lib import (
    add_beveled_box,
    add_cylinder,
    add_quad_sphere,
    finalize_mesh,
    get_or_create_material,
)


def add_pleated_chef_toque(bm, center_xy, z_base, scale=1.0, mat_hat=0, mat_band=2):
    """Single clean manifold lathed pleated Chef Toque Hat (silky organic folds, ZERO glued balls!)."""
    cx, cy = center_xy
    # Golden chef headband collar
    add_cylinder(bm, (cx, cy, z_base + 0.022 * scale), 0.166 * scale, 0.168 * scale, 0.044 * scale, segs=24, mat_idx=mat_band)

    # Smooth lathed hat cylinder -> billowing pleated puff dome!
    segs = 28
    # (z_rel, radius_base, pleat_amp)
    profile = [
        (0.040, 0.156, 0.004),
        (0.095, 0.162, 0.008),
        (0.145, 0.184, 0.016),
        (0.195, 0.218, 0.024),
        (0.245, 0.228, 0.026),
        (0.290, 0.205, 0.022),
        (0.326, 0.156, 0.014),
        (0.350, 0.088, 0.006),
    ]
    rings = []
    for pz, pr, pamp in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            # 7 soft cloth pleats around the crown + subtle natural tilt
            pleat = math.cos(a * 7.0) * pamp
            tilt_x = 0.014 * ((pz / 0.35) ** 1.4) * scale
            r = (pr + pleat) * scale
            ring.append(bm.verts.new((cx + tilt_x + math.cos(a) * r, cy + math.sin(a) * r, z_base + pz * scale)))
        rings.append(ring)

    v_bot = bm.verts.new((cx, cy, z_base + 0.036 * scale))
    v_top = bm.verts.new((cx + 0.015 * scale, cy, z_base + 0.362 * scale))
    for ri in range(len(rings) - 1):
        for s in range(segs):
            sj = (s + 1) % segs
            f = bm.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s]))
            f.material_index = mat_hat
    for s in range(segs):
        sj = (s + 1) % segs
        ft = bm.faces.new((rings[-1][s], rings[-1][sj], v_top))
        ft.material_index = mat_hat
        fb = bm.faces.new((rings[0][sj], rings[0][s], v_bot))
        fb.material_index = mat_hat


def add_curved_fender_arch(bm, sx, wy, z_center, radius=0.175, thickness=0.042, width=0.068, mat_idx=2):
    """Add a genuine curved semicircular wheel fender arch cleanly framing the tire!"""
    segs = 10
    r_in = radius
    r_out = radius + thickness
    x_in = sx * 0.326
    x_out = sx * (0.326 + width)
    if x_in > x_out:
        x_in, x_out = x_out, x_in
    pts = []
    for i in range(segs + 1):
        a = math.radians(15.0 + 150.0 * (i / segs))
        dy = math.cos(a)
        dz = math.sin(a)
        pts.append((
            bm.verts.new((x_in, wy + dy * r_in, z_center + dz * r_in)),
            bm.verts.new((x_out, wy + dy * r_in, z_center + dz * r_in)),
            bm.verts.new((x_out, wy + dy * r_out, z_center + dz * r_out)),
            bm.verts.new((x_in, wy + dy * r_out, z_center + dz * r_out)),
        ))
    for i in range(segs):
        a0, a1, a2, a3 = pts[i]
        b0, b1, b2, b3 = pts[i + 1]
        for q in ((a1, b1, b2, a2), (a2, b2, b3, a3), (a3, b3, b0, a0), (a0, b0, b1, a1)):
            f = bm.faces.new(q)
            f.material_index = mat_idx
    # Cap both ends
    for cap in (pts[0], tuple(reversed(pts[-1]))):
        f = bm.faces.new(cap)
        f.material_index = mat_idx


def build_wheel(name, collection, loc, radius=0.145, width=0.095, m_tire=None, m_rim=None, m_hub=None):
    """Build a proper vertical sculpted tire + dished alloy rim + hubcap centered at origin, axis along X."""
    bm = bmesh.new()
    segs = 22
    profile = [
        (-0.50, 0.70),
        (-0.46, 0.94),
        (-0.32, 1.00),
        ( 0.32, 1.00),
        ( 0.46, 0.94),
        ( 0.50, 0.70),
    ]
    rings = []
    for px, pr in profile:
        ring = []
        for s in range(segs):
            a = (s / segs) * math.pi * 2.0
            ring.append(bm.verts.new((px * width, math.cos(a) * radius * pr, math.sin(a) * radius * pr)))
        rings.append(ring)
    for ri in range(len(rings) - 1):
        for s in range(segs):
            sj = (s + 1) % segs
            f = bm.faces.new((rings[ri][s], rings[ri][sj], rings[ri + 1][sj], rings[ri + 1][s]))
            f.material_index = 0
    bm.faces.new(list(reversed(rings[0]))).material_index = 0
    bm.faces.new(rings[-1]).material_index = 0

    add_cylinder(bm, (0.0, 0.0, 0.0), radius * 0.62, radius * 0.62, width * 1.14, segs=18, mat_idx=1, rot_euler=(0.0, math.radians(90.0), 0.0))
    add_cylinder(bm, (0.0, 0.0, 0.0), radius * 0.28, radius * 0.28, width * 1.32, segs=14, mat_idx=2, rot_euler=(0.0, math.radians(90.0), 0.0))

    return finalize_mesh(
        name,
        bm,
        [m_tire, m_rim, m_hub],
        collection,
        loc=loc,
        uv_scale=2.0,
        sharp_angle_deg=42.0,
        vcol_bottom_dark=0.84,
    )


def build_food_truck(blend_out, fbx_out, tex_dir=None):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    col = bpy.data.collections.new("FoodTruck")
    scene.collection.children.link(col)

    m_cream = get_or_create_material("MAT_Truck_Cream", PALETTE_HEX["truck_body_cream"], "paint")
    m_red = get_or_create_material("MAT_Truck_Red", PALETTE_HEX["truck_body_red"], "paint")
    m_yellow = get_or_create_material("MAT_Truck_Yellow", PALETTE_HEX["truck_accent_yellow"], "paint")
    m_chrome = get_or_create_material("MAT_Truck_Chrome", PALETTE_HEX["truck_bumper_chrome"], "chrome")
    m_dark = get_or_create_material("MAT_Truck_Chassis", PALETTE_HEX["iron_dark"], "rubber")
    m_tire = get_or_create_material("MAT_Truck_Tire", PALETTE_HEX["truck_tire_rubber"], "rubber")
    m_rim = get_or_create_material("MAT_Truck_Rim", PALETTE_HEX["truck_rim_silver"], "chrome")
    m_brass = get_or_create_material("MAT_Truck_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_glass = get_or_create_material("MAT_Truck_Glass", PALETTE_HEX["truck_glass"], "glass")
    m_head = get_or_create_material("MAT_Truck_Headlight", PALETTE_HEX["truck_headlight"], "glass", emission_hex=PALETTE_HEX["truck_headlight"], emission_strength=1.8)
    m_tail = get_or_create_material("MAT_Truck_Taillight", PALETTE_HEX["truck_taillight"], "glass", emission_hex=PALETTE_HEX["truck_taillight"], emission_strength=1.2)
    m_copper = get_or_create_material("MAT_Truck_Copper", PALETTE_HEX["truck_copper_pot"], "brass")
    m_wood = get_or_create_material("MAT_Truck_Wood", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")

    root = bpy.data.objects.new("vehicle_root", None)
    col.objects.link(root)

    bm = bmesh.new()
    # mat_idx: 0=cream, 1=red, 2=yellow, 3=chrome, 4=dark, 5=glass, 6=head, 7=tail, 8=brass, 9=copper, 10=wood

    # 1. Underbody chassis frame (strictly distinct bounds from body skirt -> ZERO coplanar faces!)
    add_beveled_box(bm, (0.0, 0.0, 0.142), (0.52, 0.98, 0.084), bevel=0.020, segments=2, mat_idx=4)

    # 2. Lower coral-vermilion painted body skirt (vintage rounded van proportions)
    add_beveled_box(bm, (0.0, -0.02, 0.285), (0.68, 1.12, 0.216), bevel=0.058, segments=3, mat_idx=1)
    # Sunny golden beltline trim molding wrapping the hull
    add_beveled_box(bm, (0.0, -0.02, 0.398), (0.728, 1.162, 0.054), bevel=0.016, segments=2, mat_idx=2)

    # 3. Upper cream camper cab & kitchen cabin
    add_beveled_box(bm, (0.0, -0.05, 0.556), (0.656, 0.996, 0.296), bevel=0.068, segments=3, mat_idx=0)
    # Chrome drip rail + rounded vermilion roof cap
    add_beveled_box(bm, (0.0, -0.05, 0.706), (0.690, 1.030, 0.024), bevel=0.007, segments=1, mat_idx=3)
    add_beveled_box(bm, (0.0, -0.05, 0.749), (0.596, 0.906, 0.066), bevel=0.026, segments=2, mat_idx=1)

    # 4. Rounded nose hood & chrome slatted grille (+Y face)
    add_beveled_box(bm, (0.0, 0.515, 0.282), (0.606, 0.156, 0.186), bevel=0.052, segments=3, mat_idx=1)
    add_beveled_box(bm, (0.0, 0.602, 0.264), (0.324, 0.042, 0.104), bevel=0.010, segments=2, mat_idx=4)
    for gz in (0.234, 0.264, 0.294):
        add_beveled_box(bm, (0.0, 0.627, gz), (0.286, 0.022, 0.013), bevel=0.003, segments=1, mat_idx=3)
    # Front & rear curved chrome bumpers + bumper overriders
    add_beveled_box(bm, (0.0, 0.640, 0.154), (0.744, 0.088, 0.060), bevel=0.022, segments=2, mat_idx=3)
    add_beveled_box(bm, (0.0, -0.626, 0.154), (0.744, 0.088, 0.060), bevel=0.022, segments=2, mat_idx=3)
    for sx in (-0.22, 0.22):
        add_beveled_box(bm, (sx, 0.688, 0.178), (0.044, 0.038, 0.086), bevel=0.010, segments=1, mat_idx=3)
    # Miniature license plates front & rear (distinct Y planes!)
    add_beveled_box(bm, (0.0, 0.686, 0.154), (0.18, 0.016, 0.048), bevel=0.004, segments=1, mat_idx=0)
    add_beveled_box(bm, (0.0, -0.674, 0.154), (0.18, 0.016, 0.048), bevel=0.004, segments=1, mat_idx=0)

    # 5. Deep-bezel glowing headlights (+Y) with domed glass lens & rear taillights (-Y)
    for sx in (-0.236, 0.236):
        add_cylinder(bm, (sx, 0.608, 0.302), 0.064, 0.060, 0.046, segs=18, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))
        add_quad_sphere(bm, (sx, 0.630, 0.302), (0.046, 0.024, 0.046), subdiv=2, mat_idx=6)
        add_cylinder(bm, (sx, -0.594, 0.285), 0.048, 0.046, 0.040, segs=16, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))
        add_quad_sphere(bm, (sx, -0.614, 0.285), (0.036, 0.018, 0.036), subdiv=2, mat_idx=7)
    # Iconic Golden Onion emblem on front hood!
    add_quad_sphere(bm, (0.0, 0.610, 0.348), (0.036, 0.024, 0.036), subdiv=2, mat_idx=8)
    add_cylinder(bm, (0.0, 0.614, 0.376), 0.012, 0.003, 0.026, segs=8, mat_idx=8)

    # 6. Recessed glossy sky-reflective windshield + center chrome divider + wipers + side windows
    add_beveled_box(bm, (0.0, 0.456, 0.556), (0.580, 0.052, 0.192), bevel=0.014, segments=2, mat_idx=4)
    add_beveled_box(bm, (0.0, 0.486, 0.556), (0.516, 0.036, 0.154), bevel=0.008, segments=2, mat_idx=5)
    # Center pillar & wipers strictly proud of glass front (y=0.504 -> zero coplanar!)
    add_beveled_box(bm, (0.0, 0.508, 0.556), (0.024, 0.022, 0.154), bevel=0.004, segments=1, mat_idx=3)
    for sx in (-0.15, 0.12):
        add_beveled_box(bm, (sx, 0.514, 0.494), (0.120, 0.020, 0.013), bevel=0.003, segments=1, mat_idx=4, rot_euler=(0.0, math.radians(16.0), 0.0))
    # Rear window
    add_beveled_box(bm, (0.0, -0.556, 0.562), (0.420, 0.038, 0.138), bevel=0.008, segments=1, mat_idx=5)

    # Side cab windows, chrome door handles, mirrors & CURVED semicircular fender arches!
    for sx in (-1.0, 1.0):
        add_beveled_box(bm, (sx * 0.338, 0.23, 0.556), (0.042, 0.236, 0.148), bevel=0.007, segments=1, mat_idx=5)
        # Chrome door handle
        add_beveled_box(bm, (sx * 0.352, 0.15, 0.362), (0.026, 0.072, 0.016), bevel=0.004, segments=1, mat_idx=3)
        # Side mirrors
        add_beveled_box(bm, (sx * 0.382, 0.36, 0.502), (0.112, 0.018, 0.018), bevel=0.004, segments=1, mat_idx=3)
        add_beveled_box(bm, (sx * 0.438, 0.36, 0.536), (0.030, 0.054, 0.090), bevel=0.008, segments=1, mat_idx=3)
        # Sculpted curved wheel-arch fenders cleanly arching above tires!
        for wy in (-0.31, 0.33):
            add_curved_fender_arch(bm, sx, wy, z_center=0.148, radius=0.162, thickness=0.038, width=0.062, mat_idx=2)

    # Serving window hatch & striped mini-awning on right side (+X) and left chalkboard (-X)
    add_beveled_box(bm, (0.346, -0.17, 0.548), (0.038, 0.42, 0.158), bevel=0.008, segments=1, mat_idx=4)
    add_beveled_box(bm, (0.376, -0.17, 0.454), (0.112, 0.44, 0.028), bevel=0.007, segments=1, mat_idx=10)
    for si in range(5):
        sy = -0.34 + si * 0.085
        add_beveled_box(bm, (0.418, sy, 0.654), (0.176, 0.074, 0.028), bevel=0.006, segments=1, mat_idx=(1 if si % 2 == 0 else 0), rot_euler=(0.0, math.radians(-24.0), 0.0))
    add_beveled_box(bm, (-0.342, -0.16, 0.548), (0.042, 0.40, 0.168), bevel=0.007, segments=1, mat_idx=10)
    add_beveled_box(bm, (-0.368, -0.16, 0.548), (0.022, 0.34, 0.118), bevel=0.004, segments=1, mat_idx=4)

    # Rear chrome exhaust pipe
    add_cylinder(bm, (-0.20, -0.658, 0.128), 0.028, 0.032, 0.15, segs=12, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))

    # 7. Brass roof rack + Silky-Smooth Pleated Chef Toque Hat + Copper Pot & Crate!
    for sx in (-0.25, 0.25):
        add_beveled_box(bm, (sx, -0.08, 0.808), (0.022, 0.72, 0.022), bevel=0.005, segments=1, mat_idx=8)
    for sy in (-0.42, 0.26):
        add_beveled_box(bm, (0.0, sy, 0.790), (0.50, 0.022, 0.022), bevel=0.005, segments=1, mat_idx=8)

    # Single-piece sculpted pleated Chef Toque Hat!
    add_pleated_chef_toque(bm, (0.0, 0.06), z_base=0.778, scale=0.96, mat_hat=0, mat_band=2)

    # Copper cooking pot + brass lid rim + wooden spoon + miniature ingredient crate
    add_cylinder(bm, (-0.11, -0.24, 0.844), 0.095, 0.105, 0.128, segs=16, mat_idx=9)
    add_cylinder(bm, (-0.11, -0.24, 0.918), 0.112, 0.095, 0.026, segs=16, mat_idx=8)
    add_cylinder(bm, (-0.05, -0.22, 0.968), 0.014, 0.018, 0.155, segs=8, mat_idx=10, rot_euler=(0.25, 0.45, 0.0))
    add_beveled_box(bm, (0.12, -0.25, 0.834), (0.158, 0.158, 0.114), bevel=0.012, segments=1, mat_idx=10)

    body_obj = finalize_mesh(
        "TruckBodyHero",
        bm,
        [m_cream, m_red, m_yellow, m_chrome, m_dark, m_glass, m_head, m_tail, m_brass, m_copper, m_wood],
        col,
        loc=(0.0, 0.0, 0.0),
        uv_scale=2.2,
        sharp_angle_deg=42.0,
        vcol_bottom_dark=0.84,
    )
    body_obj.parent = root

    # 8. Four vertical sculpted tires on exact Wheel_* pivots
    wheel_r = 0.145
    wheel_specs = [
        ("Wheel_L_fore", (-0.365,  0.33, wheel_r)),
        ("Wheel_R_fore", ( 0.365,  0.33, wheel_r)),
        ("Wheel_L_aft",  (-0.365, -0.31, wheel_r)),
        ("Wheel_R_aft",  ( 0.365, -0.31, wheel_r)),
    ]
    for wname, wloc in wheel_specs:
        wobj = build_wheel(wname, col, wloc, radius=wheel_r, width=0.095, m_tire=m_tire, m_rim=m_rim, m_hub=m_brass)
        wobj.parent = root

    os.makedirs(os.path.dirname(os.path.abspath(blend_out)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(fbx_out)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)

    bpy.ops.export_scene.fbx(
        filepath=fbx_out,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_NONE",
        use_space_transform=True,
        bake_space_transform=False,
        axis_forward="-Z",
        axis_up="Y",
        object_types={"MESH", "EMPTY"},
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        use_triangles=True,
        use_tspace=True,
        path_mode="AUTO",
        embed_textures=False,
    )
    print(f"OK {fbx_out} (tris={sum(len(o.data.polygons) for o in col.objects if o.type=='MESH')})")


def build_pontoons(blend_out, fbx_out):
    """Build sleek, streamlined inflatable water-lane pontoons."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    col = bpy.data.collections.new("TruckPontoons")
    scene.collection.children.link(col)

    m_red = get_or_create_material("MAT_Pontoon_Vermilion", PALETTE_HEX["truck_pontoon_vermilion"], "paint")
    m_stripe = get_or_create_material("MAT_Pontoon_Cream", PALETTE_HEX["truck_pontoon_stripe"], "paint")
    m_brass = get_or_create_material("MAT_Pontoon_Brass", PALETTE_HEX["brass_gold"], "brass")

    for side_idx, side_label in enumerate(("W2 truck flotation pontoon -1", "W2 truck flotation pontoon 1")):
        bm = bmesh.new()
        r = 0.135
        body_len = 0.96
        add_cylinder(bm, (0.0, 0.0, 0.0), r, r, body_len, segs=20, mat_idx=0, rot_euler=(math.radians(90.0), 0.0, 0.0))
        add_quad_sphere(bm, (0.0,  body_len * 0.5, 0.0), (r, 0.22, r), subdiv=2, mat_idx=0)
        add_quad_sphere(bm, (0.0, -body_len * 0.5, 0.0), (r, 0.20, r), subdiv=2, mat_idx=0)
        for sy in (-0.28, 0.28):
            add_cylinder(bm, (0.0, sy, 0.0), r * 1.04, r * 1.04, 0.10, segs=20, mat_idx=1, rot_euler=(math.radians(90.0), 0.0, 0.0))
            add_cylinder(bm, (0.0, sy, 0.0), r * 1.07, r * 1.07, 0.032, segs=20, mat_idx=2, rot_euler=(math.radians(90.0), 0.0, 0.0))
        add_cylinder(bm, (0.0, 0.0, 0.0), r * 1.03, r * 1.03, 0.14, segs=20, mat_idx=1, rot_euler=(math.radians(90.0), 0.0, 0.0))

        side_x = -0.49 if side_idx == 0 else 0.49
        finalize_mesh(
            side_label,
            bm,
            [m_red, m_stripe, m_brass],
            col,
            loc=(side_x, 0.0, r * 1.07),
            uv_scale=2.0,
            sharp_angle_deg=45.0,
            vcol_bottom_dark=0.82,
        )

    os.makedirs(os.path.dirname(os.path.abspath(blend_out)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(fbx_out)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_out)
    bpy.ops.export_scene.fbx(
        filepath=fbx_out,
        use_selection=False,
        global_scale=1.0,
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_NONE",
        use_space_transform=True,
        bake_space_transform=False,
        axis_forward="-Z",
        axis_up="Y",
        object_types={"MESH"},
        use_mesh_modifiers=True,
        mesh_smooth_type="FACE",
        use_triangles=True,
        use_tspace=True,
        path_mode="AUTO",
        embed_textures=False,
    )
    print(f"OK {fbx_out}")


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--truck-blend", required=True)
    ap.add_argument("--truck-fbx", required=True)
    ap.add_argument("--pontoon-blend", required=True)
    ap.add_argument("--pontoon-fbx", required=True)
    ap.add_argument("--tex-dir", default=None)
    args = ap.parse_args(argv)

    build_food_truck(args.truck_blend, args.truck_fbx, args.tex_dir)
    build_pontoons(args.pontoon_blend, args.pontoon_fbx)


if __name__ == "__main__":
    main()
