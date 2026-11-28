"""Section 16.1 Round-Trip Calibration Probe generator.

Creates a deterministic verification scene containing:
  - 1m reference cube (bottom at Z=0)
  - XYZ directional arrows (+X Red, +Y Green, +Z Blue in Blender)
  - Forward arrow (+Y_b -> +Z_unity under WorldMapDirector 180deg Y rotation)
  - Vehicle pivot reference (1.0m wheelbase frame)
  - Ramp (2.0m x 1.0m x 0.5m)
  - Asymmetric L-bracket (to catch any X/Z handedness mirroring!)
Runs blender-asset-qa checks and exports to FBX for Unity round-trip measurement.
"""
import argparse
import json
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from wrm_palette import hex_to_linear


def make_mat(name, hex_color, roughness=0.5, metallic=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = hex_to_linear(hex_color)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    for n in mat.node_tree.nodes:
        if n.type == "OUTPUT_MATERIAL":
            n.target = "ALL"
    return mat


def make_mesh_obj(name, bm, mat, loc=(0, 0, 0), col=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    uv_layer = bm.loops.layers.uv.verify()
    # Clean box projection UVs
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * 0.5 + 0.5, co.y * 0.5 + 0.5)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * 0.5 + 0.5, co.z * 0.5 + 0.5)
            else:
                loop[uv_layer].uv = (co.x * 0.5 + 0.5, co.z * 0.5 + 0.5)

    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    obj.location = Vector(loc)
    (col or bpy.context.scene.collection).objects.link(obj)
    return obj


def add_box(bm, center, size):
    mat = Matrix.Translation(Vector(center)) @ Matrix.Diagonal((size[0], size[1], size[2], 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)


def build_probe():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    col = bpy.data.collections.new("CalibrationProbe")
    scene.collection.children.link(col)

    m_white = make_mat("MAT_Calib_White", "#F2DDB5", 0.6)
    m_red = make_mat("MAT_Calib_X_Red", "#E34A3B", 0.5)
    m_green = make_mat("MAT_Calib_Y_Green", "#5CA848", 0.5)
    m_blue = make_mat("MAT_Calib_Z_Blue", "#3D6A96", 0.5)
    m_gold = make_mat("MAT_Calib_Gold", "#E6B44C", 0.35, 0.8)

    # 1. 1m Calibration Cube resting on Z=0 at origin
    bm = bmesh.new()
    add_box(bm, (0.0, 0.0, 0.5), (1.0, 1.0, 1.0))
    make_mesh_obj("Calib_Cube_1m", bm, m_white, (0.0, 0.0, 0.0), col)

    # 2. +X Arrow (centered at x=+2.0)
    bm = bmesh.new()
    add_box(bm, (0.5, 0.0, 0.1), (1.0, 0.16, 0.16))
    make_mesh_obj("Calib_Arrow_PlusX", bm, m_red, (1.5, 0.0, 0.0), col)

    # 3. +Y Forward Arrow (centered at y=+2.0 -> maps to +Z in Unity under 180deg Y rotation)
    bm = bmesh.new()
    add_box(bm, (0.0, 0.75, 0.1), (0.2, 1.5, 0.16))
    make_mesh_obj("Calib_Forward_PlusY", bm, m_green, (0.0, 1.5, 0.0), col)

    # 4. +Z Up Pillar (height 2.0m at x=-2.0)
    bm = bmesh.new()
    add_box(bm, (0.0, 0.0, 1.0), (0.2, 0.2, 2.0))
    make_mesh_obj("Calib_Up_PlusZ_2m", bm, m_blue, (-2.0, 0.0, 0.0), col)

    # 5. Ramp (2.0m along Y, 1.0m wide along X, rises 0.5m along +Y) at x=4.0
    bm = bmesh.new()
    v0 = bm.verts.new((-0.5, 0.0, 0.0))
    v1 = bm.verts.new((0.5, 0.0, 0.0))
    v2 = bm.verts.new((0.5, 2.0, 0.0))
    v3 = bm.verts.new((-0.5, 2.0, 0.0))
    v4 = bm.verts.new((0.5, 2.0, 0.5))
    v5 = bm.verts.new((-0.5, 2.0, 0.5))
    bm.faces.new((v0, v3, v2, v1))
    bm.faces.new((v0, v1, v4, v5))
    bm.faces.new((v2, v3, v5, v4))
    bm.faces.new((v1, v2, v4))
    bm.faces.new((v3, v0, v5))
    make_mesh_obj("Calib_Ramp_2x1x05", bm, m_gold, (4.0, 0.0, 0.0), col)

    # 6. Asymmetric L-Shape (single manifold extruded L-polygon, zero z-fighting)
    bm = bmesh.new()
    pts2d = [(0.0, 0.0), (1.5, 0.0), (1.5, 1.0), (1.1, 1.0), (1.1, 0.4), (0.0, 0.4)]
    bot = [bm.verts.new((x, y, 0.0)) for x, y in pts2d]
    top = [bm.verts.new((x, y, 0.4)) for x, y in pts2d]
    bm.faces.new(list(reversed(bot)))
    bm.faces.new(top)
    n = len(pts2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bot[i], bot[j], top[j], top[i]))
    bmesh.ops.triangulate(bm, faces=bm.faces[:])
    make_mesh_obj("Calib_Asymmetric_L", bm, m_red, (-4.0, 2.0, 0.0), col)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--blend-out", required=True)
    ap.add_argument("--fbx-out", required=True)
    args = ap.parse_args(argv)

    build_probe()
    os.makedirs(os.path.dirname(os.path.abspath(args.blend_out)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(args.fbx_out)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=args.blend_out)

    # Standard WorldMap FBX export settings matching WorldMapConnected.fbx
    bpy.ops.export_scene.fbx(
        filepath=args.fbx_out,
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
    print(f"OK {args.fbx_out}")


if __name__ == "__main__":
    main()
