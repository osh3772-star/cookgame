"""Blender B source for the standalone DLC vessels library (cup and grill_rack)."""
import json
import math
import sys
from pathlib import Path

import bpy
from mathutils import Matrix

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from build_kitchen34 import batch_materials, shader
from build_story16 import box, disc, kit, lathe, node, rod

OUT = kit.ROOT / "build/submissions/kitchen-dlc-vessels/1"

VESSEL_COLORS = {
    "cup_body": "#88c9d4",
    "cup_band": "#38bdf8",
    "cup_rim": "#f5f4f0",
    "cup_well": "#d9f2f7",
    "rack_steel": "#b7c7c8",
    "rack_iron": "#334750",
    "rack_char": "#242c33",
    "rack_grip": "#704636",
}


def setup_materials():
    kit.colors.update(VESSEL_COLORS)
    specs = (
        ("cup_body", "#88c9d4", 0.24, 0.04),
        ("cup_band", "#38bdf8", 0.32, 0.06),
        ("cup_rim", "#f5f4f0", 0.22, 0.02),
        ("cup_well", "#d9f2f7", 0.20, 0.02),
        ("rack_steel", "#b7c7c8", 0.28, 0.82),
        ("rack_iron", "#334750", 0.48, 0.55),
        ("rack_char", "#242c33", 0.62, 0.35),
        ("rack_grip", "#704636", 0.64, 0.05),
    )
    for name, hex_color, roughness, metalness in specs:
        shader(name, hex_color, roughness, metalness)


def build_cup(root):
    """Handleless cold-beverage / smoothie drinking tumbler (distinct from mug)."""
    # Stepped weighted base and tapered outer wall with inner cavity.
    lathe(
        root,
        "cup_tumbler_body",
        (0, 0, 0),
        [
            (0.0, 0.0),
            (0.062, 0.0),
            (0.066, 0.018),
            (0.069, 0.028),
            (0.086, 0.164),
            (0.090, 0.174),
            (0.088, 0.180),
            (0.078, 0.180),
            (0.076, 0.162),
            (0.058, 0.026),
            (0.0, 0.026),
        ],
        "cup_body",
    )
    # Decorative middle grip band around the tumbler circumference (no side loop handle).
    lathe(
        root,
        "cup_grip_sleeve",
        (0, 0.068, 0),
        [
            (0.073, 0.0),
            (0.078, 0.004),
            (0.083, 0.052),
            (0.078, 0.056),
        ],
        "cup_band",
    )
    # Rolled lip ring at the top of the drinking cup.
    lathe(
        root,
        "cup_rolled_rim",
        (0, 0.164, 0),
        [
            (0.078, 0.0),
            (0.091, 0.004),
            (0.091, 0.014),
            (0.078, 0.016),
        ],
        "cup_rim",
    )
    # Subtle vertical flutes around the lower tumbler for low-poly readability.
    for i in range(8):
        angle = i * math.tau / 8
        c, s = math.cos(angle), math.sin(angle)
        rod(
            root,
            "cup_flute_rib",
            (0.067 * c, 0.026, 0.067 * s),
            (0.074 * c, 0.064, 0.074 * s),
            0.0035,
            "cup_rim",
        )
    disc(root, "cup_inner_bottom", (0, 0.028, 0), (0.114, 0.004, 0.114), "cup_well")


def build_grill_rack(root):
    """Low-poly portable barbecue / skewer grill rack with raised side handles."""
    # Four corner standoff feet resting at Y = 0.
    for sx in (-1, 1):
        for sz in (-1, 1):
            box(
                root,
                "rack_corner_foot",
                (sx * 0.165, 0.014, sz * 0.125),
                (0.028, 0.028, 0.028),
                "rack_iron",
            )
    # Perimeter rectangular frame at Y = 0.020..0.044.
    for sz in (-1, 1):
        box(
            root,
            "rack_frame_front_back",
            (0, 0.032, sz * 0.132),
            (0.368, 0.022, 0.022),
            "rack_iron",
        )
    for sx in (-1, 1):
        box(
            root,
            "rack_frame_left_right",
            (sx * 0.173, 0.032, 0),
            (0.022, 0.022, 0.286),
            "rack_iron",
        )
    # Cross support bars under the grill rods.
    for z in (-0.065, 0.065):
        rod(
            root,
            "rack_cross_brace",
            (-0.168, 0.028, z),
            (0.168, 0.028, z),
            0.006,
            "rack_char",
        )
    # Parallel brushed-steel grill grate bars along Z.
    for i in range(-5, 6):
        x = i * 0.029
        rod(
            root,
            "rack_grate_bar",
            (x, 0.038, -0.124),
            (x, 0.038, 0.124),
            0.0055,
            "rack_steel",
        )
    # Notched skewer rest rails along X so skewers sit cleanly on top.
    for sz in (-1, 1):
        box(
            root,
            "rack_skewer_rail",
            (0, 0.043, sz * 0.098),
            (0.336, 0.008, 0.010),
            "rack_steel",
        )
    # Raised insulated side carry handles.
    for sx in (-1, 1):
        for sz in (-1, 1):
            rod(
                root,
                "rack_handle_riser",
                (sx * 0.178, 0.034, sz * 0.068),
                (sx * 0.208, 0.056, sz * 0.068),
                0.007,
                "rack_iron",
            )
        rod(
            root,
            "rack_handle_grip",
            (sx * 0.208, 0.056, -0.076),
            (sx * 0.208, 0.056, 0.076),
            0.012,
            "rack_grip",
        )


def frame(pos):
    return {"position": [round(float(v), 4) for v in pos], "quaternion": [0, 0, 0, 1]}


def measure_bounds(mesh):
    xs = [v.co.x for v in mesh.vertices]
    ys = [v.co.z for v in mesh.vertices]  # Blender Z -> glTF +Y
    zs = [-v.co.y for v in mesh.vertices]  # Blender -Y -> glTF +Z
    return {
        "width": round(max(xs) - min(xs), 4),
        "height": round(max(ys) - min(ys), 4),
        "depth": round(max(zs) - min(zs), 4),
    }


def main():
    kit.scene()
    setup_materials()

    carry = "carry_socket"
    hand = "hand_r_socket"

    vessel_defs = [
        (
            "cup",
            build_cup,
            "drinking_cup",
            False,
            {carry: (0.0, 0.09, 0.08), hand: (0.078, 0.095, 0.0)},
            {"contents": (0.0, 0.11, 0.0), "rim": (0.0, 0.18, 0.0)},
        ),
        (
            "grill_rack",
            build_grill_rack,
            "grill_skewer_rack",
            False,
            {carry: (0.0, 0.045, 0.15), hand: (0.205, 0.052, 0.0)},
            {"contents": (0.0, 0.042, 0.0)},
        ),
    ]

    vessels_manifest = {}
    roots = []
    for key, builder, vessel_type, is_mug, grips, points in vessel_defs:
        root = node(key, pos=(0.0, 0.0, 0.0))
        builder(root)
        roots.append((key, root, vessel_type, is_mug, grips, points))

    bpy.context.view_layer.update()

    for key, root, vessel_type, is_mug, grips, points in roots:
        batch_materials(root)
        mesh = root.children[0].data
        floor = min(v.co.z for v in mesh.vertices)
        if abs(floor) > 1e-6:
            mesh.transform(Matrix.Translation((0.0, 0.0, -floor)))
        root.location = (0.0, 0.0, 0.0)
        dims = measure_bounds(mesh)

        entry = {
            "root": key,
            "kind": "vessel",
            "propId": key,
            "category": "vessel",
            "vesselType": vessel_type,
            "isMug": is_mug,
            "measurementBasis": "compatible_authored",
            "dimensions": dims,
            "counterHeightCompatibility": 0.8,
            "defaultSocket": carry,
            "restAnchor": frame((0.0, 0.0, 0.0)),
            "gripAnchor": frame(grips[carry]),
            "gripAnchors": {s: frame(pos) for s, pos in grips.items()},
            "points": {tag: [round(float(v), 4) for v in pos] for tag, pos in points.items()},
        }
        vessels_manifest[key] = entry

        anchor_points = dict(entry["points"])
        for socket_name, anchor in entry["gripAnchors"].items():
            anchor_points["grip_" + socket_name] = anchor["position"]
        anchor_points["restAnchor"] = entry["restAnchor"]["position"]
        for tag, pos in anchor_points.items():
            node(f"{key}_{tag}", pos=tuple(pos), parent=root)

    OUT.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(OUT / "vessels.glb"),
        export_format="GLB",
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )

    manifest = {
        "release": "kitchen-dlc-vessels-v1",
        "specVersion": "1.0.0",
        "glb": "vessels.glb",
        "measurementBasis": "COMPATIBLE_AUTHORED_VALUES",
        "measurementNote": (
            "Authored low-poly compatibility values for the 0.80u kitchen counter, drink dispenser, "
            "and barbecue grill stations. Not original game measured dimensions."
        ),
        "coordinates": "glTF +Y up, +Z front; root origin (0,0,0) at base; dimensions and anchors in metres.",
        "counterReferenceHeight": 0.8,
        "vessels": vessels_manifest,
        "equipment": vessels_manifest,
    }
    (OUT / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
