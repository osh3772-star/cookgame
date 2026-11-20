"""Run from the project root with Blender B --background --factory-startup --disable-autoexec --python-exit-code 1 --python <this file>."""

import hashlib
import json
import math
import struct
from pathlib import Path

import bpy
from mathutils import Vector, kdtree


ROOT = Path(__file__).resolve().parents[3]
BLEND = ROOT / "art/fixtures/roundtrip.blend"
GLB = ROOT / "fixtures/assets/roundtrip/roundtrip.glb"
SPEC = GLB.with_name("walk-fixture.json")
OUT = ROOT / "evidence/T04-roundtrip/G1/blender"
TOLERANCE = 0.0001  # Numerical comparison tolerance in metres, specific to this fixture.


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def vertices(name):
    obj = bpy.data.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [obj.matrix_world @ vertex.co for vertex in obj.data.vertices]


def hausdorff(left, right):
    # Export may split or reorder vertices at UV/normal/material seams.
    def directed(source, target):
        tree = kdtree.KDTree(len(target))
        for index, vertex in enumerate(target):
            tree.insert(vertex, index)
        tree.balance()
        return max(tree.find(vertex)[2] for vertex in source)

    return max(directed(left, right), directed(right, left))


def bounds(points):
    return [[op(point[i] for point in points) for i in range(3)] for op in (min, max)]


def world_matrix(rig, name):
    bone = rig.pose.bones.get(name)
    if bone:
        return rig.matrix_world @ bone.matrix
    return bpy.data.objects[name].matrix_world.copy()


def sample(label, spec):
    scene = bpy.context.scene
    rig = next(obj for obj in scene.objects if obj.type == "ARMATURE")
    mesh = bpy.data.objects["ChefFixtureBody"]
    skinned = mesh.find_armature() == rig and len(mesh.vertex_groups) > 0
    static = {}
    for name in ("unit_marker_1u", "forward_arrow_tip", "forward_arrow_shaft"):
        static[name] = bounds(vertices(name))
    rig.data.pose_position = "REST"
    bpy.context.view_layer.update()
    rest = bounds(vertices(mesh.name))
    rig.data.pose_position = "POSE"
    fps = scene.render.fps / scene.render.fps_base
    samples = []
    poses = []
    grips = []
    begin, end = spec["frames_inclusive"]
    for f in range(begin, end + 1):
        scene.frame_set(f)
        bpy.context.view_layer.update()
        body = vertices(mesh.name)
        poses.append(body)
        sock = world_matrix(rig, "hand_r_socket")
        prop = bpy.data.objects["GripProbe"].matrix_world.copy()
        # Measuring the entire probe in socket space also catches rotation or scale drift.
        grips.append([sock.inverted_safe() @ point for point in vertices("GripProbe")])
        samples.append({
            "frame": f,
            "body_min_z_u": min(p.z for p in body),
            "root_world_u": list(world_matrix(rig, "root").translation),
            "socket_world_u": list(sock.translation),
            "socket_to_prop_origin_u": (prop.translation - sock.translation).length,
        })
    action = rig.animation_data.action
    return {
        "label": label, "fps": fps, "action": action.name,
        "action_frame_range": list(action.frame_range),
        "body_vertex_count": len(poses[0]), "skin_bound": skinned,
        "viewport_material_rgba": {m.name: list(m.diffuse_color) for m in bpy.data.materials if m.name.startswith("Fixture_")},
        "static_bounds_blender_xyz": static, "body_rest_bounds_blender_xyz": rest,
        "body_first_last_delta_u": hausdorff(poses[0], poses[-1]),
        "greatest_mesh_vertex_motion_u": max(
            (a - b).length for pose in poses for a, b in zip(poses[0], pose)),
        "max_socket_space_probe_drift_u": max(hausdorff(grips[0], grip) for grip in grips),
        "frames": samples,
    }, poses


def capture(label, frame):
    scene = bpy.context.scene
    scene.frame_set(frame)
    camera_data = bpy.data.cameras.new("Q orthographic")
    camera = bpy.data.objects.new("Q camera", camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    camera_data.type = "ORTHO"
    camera_data.ortho_scale = 2.10
    scene.render.engine = "BLENDER_WORKBENCH"
    shading = scene.display.shading
    shading.light = "STUDIO"
    shading.color_type = "MATERIAL"
    shading.background_type = "WORLD"
    if scene.world is None:
        scene.world = bpy.data.worlds.new("Q background")
    scene.world.color = (.18, .19, .21)
    shading.show_shadows = True
    shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 640, 520
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False
    target = Vector((.28, -.28, .62))
    for name, offset in (("front", (0, -4, .73)), ("side", (-4, 0, .73))):
        camera.location = target + Vector(offset)
        camera.rotation_euler = (-Vector(offset)).to_track_quat("-Z", "Y").to_euler()
        scene.render.filepath = str(OUT / f"{label}-{name}.png")
        bpy.ops.render.render(write_still=True)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    spec = json.loads(SPEC.read_text(encoding="utf-8-sig"))
    meta = json.loads((ROOT / "ops/runs/C/T04/1/result.json").read_text(encoding="utf-8-sig"))
    hashes = {path.name: digest(path) for path in (BLEND, GLB, SPEC)}
    if hashes[GLB.name] != meta["artifact"]["glb_sha256"] or hashes[BLEND.name] != meta["artifact"]["blend_sha256"]:
        raise ValueError("Inputs differ from C T04/1 receipt")
    binary = GLB.read_bytes()
    json_length = struct.unpack_from("<I", binary, 12)[0]
    gltf = json.loads(binary[20:20 + json_length])
    bpy.ops.wm.open_mainfile(filepath=str(BLEND), use_scripts=False)
    source, source_poses = sample("source", spec)
    capture("source", 6)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = spec["source_fps"]
    bpy.ops.import_scene.gltf(filepath=str(GLB))
    imported, imported_poses = sample("reimport", spec)
    capture("reimport", 6)
    errors = [hausdorff(a, b) for a, b in zip(source_poses, imported_poses)]
    checks = {}
    for record in (source, imported):
        s = record["static_bounds_blender_xyz"]
        unit_min, unit_max = s["unit_marker_1u"]
        arrow_tip, shaft = s["forward_arrow_tip"], s["forward_arrow_shaft"]
        samples = record["frames"]
        prefix = record["label"] + "/"
        checks[prefix + "one_unit_marker_height"] = abs(unit_max[2] - unit_min[2] - 1) <= TOLERANCE
        checks[prefix + "forward_tip_extends_beyond_shaft_in_negative_y"] = arrow_tip[0][1] < shaft[0][1] < shaft[1][1] < 0
        checks[prefix + "rest_feet_at_floor"] = abs(record["body_rest_bounds_blender_xyz"][0][2]) <= TOLERANCE
        checks[prefix + "root_remains_at_origin"] = max(Vector(f["root_world_u"]).length for f in samples) <= TOLERANCE
        checks[prefix + "walk_range_and_duration"] = (
            record["action"] == spec["clip"] and
            record["action_frame_range"] == spec["frames_inclusive"] and
            math.isclose((samples[-1]["frame"] - samples[0]["frame"]) / record["fps"], spec["duration_seconds"]))
        checks[prefix + "evaluated_skin_moves"] = record["skin_bound"] and record["greatest_mesh_vertex_motion_u"] > TOLERANCE
        checks[prefix + "loop_geometry_returns"] = record["body_first_last_delta_u"] <= TOLERANCE
        checks[prefix + "probe_follows_moving_socket"] = (
            record["max_socket_space_probe_drift_u"] <= TOLERANCE and
            max(f["socket_to_prop_origin_u"] for f in samples) <= TOLERANCE and
            max((Vector(f["socket_world_u"]) - Vector(samples[0]["socket_world_u"])).length for f in samples) > TOLERANCE)
    checks["all_19_skin_poses_survive_conversion"] = max(errors) <= TOLERANCE
    socket_error = max((Vector(a["socket_world_u"]) - Vector(b["socket_world_u"])).length
                       for a, b in zip(source["frames"], imported["frames"]))
    checks["all_socket_positions_survive_conversion"] = socket_error <= TOLERANCE
    report = {
        "status": "PASS" if all(checks.values()) else "FAIL", "scope": "Blender B technical fixture observations only",
        "blender": bpy.app.version_string, "blender_build": bpy.app.build_hash.decode(), "input_sha256": hashes,
        "coordinates": "Blender +Z up, -Y forward, distances in metres",
        "conversion_tolerance_u": TOLERANCE, "body_comparison": "symmetric nearest-world-vertex maximum in each evaluated skin",
        "skin_frame_error_u": errors, "max_skin_frame_error_u": max(errors), "max_socket_error_u": socket_error,
        "capture": {"frame": 6, "orthographic_scale_u": 2.10, "views": ["front", "side"], "resolution": [640,520]},
        "observations": {
            "animated_lowest_vertex_range_u": {
                r["label"]: [op(f["body_min_z_u"] for f in r["frames"]) for op in (min, max)]
                for r in (source, imported)
            },
            "glb_pbr_base_color_by_material": {
                m["name"]: m.get("pbrMetallicRoughness", {}).get("baseColorFactor", [1, 1, 1, 1])
                for m in gltf.get("materials", [])
            },
            "interpretation": [
                "The clip has slight sole penetration in both files. The measurements compare conversion fidelity and do not certify production foot contact.",
                "Six different source viewport colors become one neutral GLB base color. See the original and reimported captures. Visual material fidelity is unapproved."
            ],
        },
        "source": source, "reimport": imported, "checks": checks,
    }
    (OUT / "measurements.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("Q_BLENDER", report["status"], "max skin discrepancy", max(errors),
          "failed", [name for name, ok in checks.items() if not ok])
    if not all(checks.values()):
        raise RuntimeError("Check measurements.json")


main()
