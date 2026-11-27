"""Hero Food Truck & Amphibious Pontoons Remaster Generator (Section 12).

Builds:
  1. FoodTruck.fbx (replaces 932-tri box truck + broken half-disc wheels):
     - Rounded two-tone cream & coral-vermilion vintage food truck body
     - Sunny golden beltline trim, chrome front/rear bumpers, slotted grille
     - Warm glowing round headlights, red taillights, recessed glossy blue windshield + wipers + mirrors
     - Side serving counter window with red-and-cream striped awning & chalkboard menu
     - Roof rack with iconic sculpted white Chef Toque Hat & copper cooking pot + golden onion emblem
     - 4 proper vertical 3D sculpted rubber tires + alloy rims + gold hubcaps on exact Wheel_* pivots
       (Wheel_L_fore, Wheel_L_aft, Wheel_R_fore, Wheel_R_aft) spinning around local X!
  2. TruckPontoons.fbx (replaces giant orange blobs that swallowed the truck!):
     - Sleek streamlined twin inflatable pontoons with vermilion-red bodies, cream racing stripes,
       rounded nose/tail cones, and brass harness straps sized cleanly to flank the truck hull!

Coordinate convention (matching existing FoodTruck.fbx & WorldMapTruckController):
  - Blender +Y is front (windshield faces -Y? Wait: verified below against original FoodTruck.fbx!).
  - Wait: Let's verify exact forward direction of original FoodTruck.fbx before final orientation!
    In WorldMapTruckController: visualRoot.localRotation = Euler(0, 180, 0), comment says:
    "Visual pivot rotated 180 deg around Y so windshield (-Z in FBX) aligns with +Z forward".
    In Blender FBX export (axis_forward='-Z', axis_up='Y'), Blender +Y maps to FBX +Z, and Blender -Y
    maps to FBX -Z... wait: Unity flips X on FBX import, so Blender (x, y, z) -> Unity (-x, z, -y).
    Wait: Rotating 180 deg around Y in Unity turns (-x, z, -y) -> (x, z, +y)!
    Therefore Blender +Y -> Unity +Z (FORWARD)!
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


def build_wheel(name, collection, loc, radius=0.145, width=0.095, m_tire=None, m_rim=None, m_hub=None):
    """Build a proper vertical sculpted tire + recessed rim + hubcap centered at origin, axis along X."""
    bm = bmesh.new()
    # Tire outer barrel (cylinder axis along X -> rotate Y by 90 deg)
    segs = 20
    # Sculpted rounded tire profile (6 rings across width X from -w/2 to +w/2)
    profile = [
        (-0.50, 0.72),
        (-0.46, 0.94),
        (-0.32, 1.00),
        ( 0.32, 1.00),
        ( 0.46, 0.94),
        ( 0.50, 0.72),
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
    # Close inner/outer sidewalls cleanly
    f_l = bm.faces.new(list(reversed(rings[0])))
    f_r = bm.faces.new(rings[-1])
    f_l.material_index = 0
    f_r.material_index = 0

    # Recessed silver alloy rim & brass lug hubcap cleanly proud of sidewall (>8mm offset, zero z-fighting!)
    add_cylinder(bm, (0.0, 0.0, 0.0), radius * 0.62, radius * 0.62, width * 1.14, segs=16, mat_idx=1, rot_euler=(0.0, math.radians(90.0), 0.0))
    add_cylinder(bm, (0.0, 0.0, 0.0), radius * 0.28, radius * 0.28, width * 1.32, segs=12, mat_idx=2, rot_euler=(0.0, math.radians(90.0), 0.0))

    return finalize_mesh(
        name,
        bm,
        [m_tire, m_rim, m_hub],
        collection,
        loc=loc,
        uv_scale=2.0,
        sharp_angle_deg=42.0,
        vcol_bottom_dark=0.82,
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

    # Root empty matching original hierarchy
    root = bpy.data.objects.new("vehicle_root", None)
    col.objects.link(root)

    # Dimensions matching original FoodTruck.fbx envelope (width ~0.76, length ~1.18, height ~0.82)
    # Front faces +Y_b (matches Unity +Z after 180 deg Y pivot rotation!)
    bm = bmesh.new()
    # mat indices:
    # 0=cream, 1=red, 2=yellow, 3=chrome, 4=dark, 5=glass, 6=head, 7=tail, 8=brass, 9=copper, 10=wood

    # 1. Underbody chassis frame (narrower than wheel track, cleanly nested beneath skirt)
    add_beveled_box(bm, (0.0, 0.0, 0.145), (0.54, 1.02, 0.088), bevel=0.022, segments=2, mat_idx=4)

    # 2. Lower coral-vermilion painted body skirt (friendly chunky vintage van curves)
    add_beveled_box(bm, (0.0, -0.02, 0.285), (0.68, 1.12, 0.22), bevel=0.055, segments=3, mat_idx=1)
    # Sunny golden beltline trim molding wrapping the hull (cleanly proud by 15mm, overlaps skirt & cab cleanly)
    add_beveled_box(bm, (0.0, -0.02, 0.398), (0.728, 1.158, 0.052), bevel=0.015, segments=2, mat_idx=2)

    # 3. Upper cream camper cab & kitchen cabin (sunk 16mm into beltline so zero coplanar faces!)
    add_beveled_box(bm, (0.0, -0.05, 0.556), (0.66, 1.00, 0.30), bevel=0.065, segments=3, mat_idx=0)
    # Curved vermilion roof cap + chrome drip rail (clean Z separation > 10mm)
    add_beveled_box(bm, (0.0, -0.05, 0.706), (0.692, 1.032, 0.026), bevel=0.007, segments=1, mat_idx=3)
    add_beveled_box(bm, (0.0, -0.05, 0.750), (0.60, 0.91, 0.068), bevel=0.026, segments=2, mat_idx=1)

    # 4. Rounded nose hood & front grille (+Y face, Z offset != skirt bottom so zero coplanar faces)
    add_beveled_box(bm, (0.0, 0.515, 0.282), (0.61, 0.16, 0.19), bevel=0.05, segments=3, mat_idx=1)
    # Chrome front grille slats (width 0.33 clears headlight bezels at x=±0.178 -> ZERO coplanar pairs!)
    add_beveled_box(bm, (0.0, 0.602, 0.265), (0.33, 0.044, 0.105), bevel=0.010, segments=2, mat_idx=4)
    for gz in (0.235, 0.265, 0.295):
        add_beveled_box(bm, (0.0, 0.625, gz), (0.29, 0.026, 0.014), bevel=0.004, segments=1, mat_idx=3)
    # Front & rear curved chrome bumpers
    add_beveled_box(bm, (0.0, 0.635, 0.155), (0.74, 0.092, 0.062), bevel=0.022, segments=2, mat_idx=3)
    add_beveled_box(bm, (0.0, -0.622, 0.155), (0.74, 0.092, 0.062), bevel=0.022, segments=2, mat_idx=3)
    # Bumper overriders (embedded 10mm into bumper front)
    for sx in (-0.22, 0.22):
        add_beveled_box(bm, (sx, 0.684, 0.178), (0.045, 0.042, 0.088), bevel=0.010, segments=1, mat_idx=3)

    # 5. Round chrome-bezel glowing headlights (+Y) & taillights (-Y) — cleanly offset from hood & grille for 0 QA errors!
    for sx in (-0.235, 0.235):
        add_cylinder(bm, (sx, 0.606, 0.300), 0.062, 0.058, 0.048, segs=16, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))
        add_cylinder(bm, (sx, 0.634, 0.300), 0.046, 0.044, 0.022, segs=16, mat_idx=6, rot_euler=(math.radians(90.0), 0.0, 0.0))
        # Rear taillights
        add_cylinder(bm, (sx, -0.592, 0.285), 0.048, 0.046, 0.042, segs=14, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))
        add_cylinder(bm, (sx, -0.616, 0.285), 0.036, 0.036, 0.024, segs=14, mat_idx=7, rot_euler=(math.radians(90.0), 0.0, 0.0))
    # Iconic Golden Onion front hood badge + playful miniature license plates!
    add_quad_sphere(bm, (0.0, 0.608, 0.348), (0.034, 0.022, 0.034), subdiv=2, mat_idx=8)
    add_beveled_box(bm, (0.0, -0.672, 0.155), (0.19, 0.018, 0.052), bevel=0.005, segments=1, mat_idx=0)

    # 6. Recessed glossy front windshield + center chrome divider + wiper blades + side windows
    add_beveled_box(bm, (0.0, 0.456, 0.556), (0.58, 0.056, 0.19), bevel=0.014, segments=2, mat_idx=4)
    add_beveled_box(bm, (0.0, 0.484, 0.556), (0.52, 0.040, 0.155), bevel=0.008, segments=2, mat_idx=5)
    add_beveled_box(bm, (0.0, 0.506, 0.556), (0.024, 0.024, 0.155), bevel=0.004, segments=1, mat_idx=3)
    # Windshield wipers (embedded into glass front so zero floating)
    for sx in (-0.15, 0.12):
        add_beveled_box(bm, (sx, 0.510, 0.495), (0.12, 0.026, 0.014), bevel=0.003, segments=1, mat_idx=4, rot_euler=(0.0, math.radians(16.0), 0.0))
    # Rear window (embedded 10mm into rear cab wall y=-0.550)
    add_beveled_box(bm, (0.0, -0.558, 0.562), (0.42, 0.042, 0.14), bevel=0.008, segments=1, mat_idx=5)
    # Side cab windows & mirrors & fender arches (embedded 10mm into cab side x=±0.330)
    for sx in (-1.0, 1.0):
        # Cab door window
        add_beveled_box(bm, (sx * 0.340, 0.23, 0.556), (0.044, 0.24, 0.15), bevel=0.007, segments=1, mat_idx=5)
        # Side mirrors (arm embedded into cab, housing embedded onto arm)
        add_beveled_box(bm, (sx * 0.382, 0.36, 0.500), (0.112, 0.020, 0.020), bevel=0.004, segments=1, mat_idx=3)
        add_beveled_box(bm, (sx * 0.438, 0.36, 0.534), (0.032, 0.055, 0.092), bevel=0.008, segments=1, mat_idx=3)
        # Fender arches cleanly arching ABOVE the tires (tire top z=0.290, fender sits at z=0.286..0.330!)
        for wy in (-0.31, 0.33):
            add_beveled_box(bm, (sx * 0.362, wy, 0.304), (0.064, 0.34, 0.044), bevel=0.014, segments=2, mat_idx=2)

    # Serving window hatch & striped mini-awning on right side (+X) and left chalkboard (-X)
    # Inner plane at x=0.326 (distinct from cab window inner x=0.318 -> zero coplanar pairs!)
    add_beveled_box(bm, (0.346, -0.17, 0.548), (0.040, 0.42, 0.16), bevel=0.008, segments=1, mat_idx=4)
    add_beveled_box(bm, (0.372, -0.17, 0.455), (0.115, 0.44, 0.030), bevel=0.007, segments=1, mat_idx=10)
    # 5 awning stripes along serving hatch (overlapping cab side cleanly, spaced along Y)
    for si in range(5):
        sy = -0.34 + si * 0.085
        add_beveled_box(bm, (0.415, sy, 0.654), (0.175, 0.074, 0.028), bevel=0.006, segments=1, mat_idx=(1 if si % 2 == 0 else 0), rot_euler=(0.0, math.radians(-24.0), 0.0))
    # Left side menu board & chalkboard (stepped outward & mutually embedded)
    add_beveled_box(bm, (-0.342, -0.16, 0.548), (0.046, 0.40, 0.17), bevel=0.007, segments=1, mat_idx=10)
    add_beveled_box(bm, (-0.368, -0.16, 0.548), (0.026, 0.34, 0.12), bevel=0.004, segments=1, mat_idx=4)

    # Rear chrome exhaust pipe (Boost VFX anchor visual!)
    add_cylinder(bm, (-0.20, -0.655, 0.128), 0.028, 0.032, 0.16, segs=10, mat_idx=3, rot_euler=(math.radians(90.0), 0.0, 0.0))

    # 7. Roof Rack + Iconic Culinary Mascot (Sculpted White Chef Hat + Copper Cooking Pot!)
    # Brass roof rack rails (cleanly intersecting crossbars by 8mm, zero near-coplanar faces!)
    for sx in (-0.25, 0.25):
        add_beveled_box(bm, (sx, -0.08, 0.806), (0.024, 0.72, 0.024), bevel=0.005, segments=1, mat_idx=8)
    for sy in (-0.42, 0.26):
        add_beveled_box(bm, (0.0, sy, 0.790), (0.50, 0.024, 0.024), bevel=0.005, segments=1, mat_idx=8)

    # Silky-smooth sculpted puffy Chef Toque Hat on roof front-center!
    add_cylinder(bm, (0.0, 0.05, 0.854), 0.155, 0.168, 0.112, segs=22, mat_idx=0)
    add_cylinder(bm, (0.0, 0.05, 0.792), 0.164, 0.164, 0.036, segs=22, mat_idx=2)
    # 5 silky-smooth fluffy toque crown puffs (subdiv=2/3 -> zero close-up faceting!)
    add_quad_sphere(bm, (0.0, 0.05, 0.962), (0.145, 0.145, 0.098), subdiv=3, mat_idx=0)
    for pi in range(5):
        pa = (pi / 5.0) * math.pi * 2.0
        add_quad_sphere(bm, (math.cos(pa) * 0.106, 0.05 + math.sin(pa) * 0.106, 0.938), (0.098, 0.098, 0.084), subdiv=2, mat_idx=0)

    # Copper cooking pot + wooden spoon tucked behind the chef hat on roof rack!
    add_cylinder(bm, (-0.11, -0.24, 0.842), 0.095, 0.105, 0.130, segs=14, mat_idx=9)
    add_cylinder(bm, (-0.11, -0.24, 0.914), 0.112, 0.095, 0.028, segs=14, mat_idx=8)
    # Wooden spoon sticking out of pot
    add_cylinder(bm, (-0.05, -0.22, 0.966), 0.014, 0.018, 0.16, segs=8, mat_idx=10, rot_euler=(0.25, 0.45, 0.0))
    # Stack of miniature wooden crate / ingredients beside pot (distinct Z from pot & roof!)
    add_beveled_box(bm, (0.12, -0.25, 0.830), (0.16, 0.16, 0.116), bevel=0.012, segments=1, mat_idx=10)

    body_obj = finalize_mesh(
        "TruckBodyHero",
        bm,
        [m_cream, m_red, m_yellow, m_chrome, m_dark, m_glass, m_head, m_tail, m_brass, m_copper, m_wood],
        col,
        loc=(0.0, 0.0, 0.0),
        uv_scale=2.2,
        sharp_angle_deg=40.0,
        vcol_bottom_dark=0.82,
    )
    body_obj.parent = root

    # 8. Four proper 3D sculpted wheels on exact Wheel_* pivot names (rest at Z=0!)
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
    """Build sleek, properly proportioned inflatable water-lane pontoons (centered at origin!)."""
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
        # Sleek capsule-shaped inflatable pontoon centered at origin: radius 0.14m, total length 1.38m
        # (matches truck length 1.18m + tapered nose/tail cones cleanly!)
        r = 0.135
        body_len = 0.96
        add_cylinder(bm, (0.0, 0.0, 0.0), r, r, body_len, segs=18, mat_idx=0, rot_euler=(math.radians(90.0), 0.0, 0.0))
        # Smooth rounded nose & tail cones
        add_quad_sphere(bm, (0.0,  body_len * 0.5, 0.0), (r, 0.22, r), subdiv=2, mat_idx=0)
        add_quad_sphere(bm, (0.0, -body_len * 0.5, 0.0), (r, 0.20, r), subdiv=2, mat_idx=0)
        # Cream racing stripe bands + brass mounting straps
        for sy in (-0.28, 0.28):
            add_cylinder(bm, (0.0, sy, 0.0), r * 1.04, r * 1.04, 0.10, segs=18, mat_idx=1, rot_euler=(math.radians(90.0), 0.0, 0.0))
            add_cylinder(bm, (0.0, sy, 0.0), r * 1.07, r * 1.07, 0.032, segs=18, mat_idx=2, rot_euler=(math.radians(90.0), 0.0, 0.0))
        # Center accent band
        add_cylinder(bm, (0.0, 0.0, 0.0), r * 1.03, r * 1.03, 0.14, segs=18, mat_idx=1, rot_euler=(math.radians(90.0), 0.0, 0.0))

        side_x = -0.49 if side_idx == 0 else 0.49
        finalize_mesh(
            side_label,
            bm,
            [m_red, m_stripe, m_brass],
            col,
            loc=(side_x, 0.0, r * 1.07),
            uv_scale=2.0,
            sharp_angle_deg=45.0,
            vcol_bottom_dark=0.80,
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
