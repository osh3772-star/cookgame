"""Build the shared ingredient crate FBX using Blender 5.3.

Run with: blender --background --python Tools/export_shared_ingredient_crate.py
"""
from pathlib import Path

import bpy

OUTPUT = (
    Path(__file__).resolve().parents[1]
    / "Assets" / "Art" / "Models" / "KitchenSet" / "SharedIngredientCrate.fbx"
)


def material(name, color):
    result = bpy.data.materials.new(name)
    result.diffuse_color = (*color, 1.0)
    return result


def box(name, center, size, surface, bevel):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=center)
    part = bpy.context.object
    part.name = name
    part.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    part.data.materials.append(surface)
    rounded = part.modifiers.new("Rounded edges", "BEVEL")
    rounded.width = bevel
    rounded.segments = 2
    rounded.harden_normals = True
    bpy.ops.object.modifier_apply(modifier=rounded.name)
    return part


def export():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    case = material("CrateCase", (0.18, 0.44, 0.40))
    wood = material("CrateWood", (0.60, 0.37, 0.19))
    brass = material("CrateHardware", (0.79, 0.57, 0.24))

    base = box("Skid", (0, 0, 0.05), (0.76, 0.76, 0.10), wood, 0.028)
    box("Case", (0, 0, 0.385), (0.81, 0.81, 0.57), case, 0.055)
    box("LidRim", (0, 0, 0.695), (0.88, 0.88, 0.085), wood, 0.024)
    for index, x in enumerate((-0.258, 0.0, 0.258), 1):
        box(f"LidSlat{index}", (x, 0, 0.763), (0.254, 0.80, 0.056), wood, 0.012)

    for sign in (-1, 1):
        y = sign * 0.417
        box(f"Handle{sign}", (0, y, 0.43), (0.29, 0.048, 0.074), brass, 0.016)
        for side in (-1, 1):
            box(f"HandleMount{side}_{sign}", (side * 0.158, y, 0.43),
                (0.067, 0.048, 0.117), brass, 0.012)
            box(f"LidCorner{side}_{sign}", (side * 0.372, sign * 0.368, 0.762),
                (0.105, 0.108, 0.078), brass, 0.018)
        box(f"LowerBand{sign}", (sign * 0.407, 0, 0.18),
            (0.024, 0.73, 0.064), wood, 0.009)

    bpy.ops.object.select_all(action="SELECT")
    bpy.context.view_layer.objects.active = base
    bpy.ops.object.join()
    base.name = "SharedIngredientCrate"
    base.data.name = "SharedIngredientCrate"
    bpy.context.scene.cursor.location = (0, 0, 0)
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

    bpy.ops.export_scene.fbx(
        filepath=str(OUTPUT),
        use_selection=True,
        object_types={"MESH"},
        apply_unit_scale=True,
        apply_scale_options="FBX_SCALE_UNITS",
        axis_forward="-Z",
        axis_up="Y",
        bake_anim=False,
    )
    base.data.calc_loop_triangles()
    print(f"{base.name}: {len(base.data.vertices)} vertices, "
          f"{len(base.data.loop_triangles)} triangles, {len(base.data.materials)} materials")


if __name__ == "__main__":
    export()
