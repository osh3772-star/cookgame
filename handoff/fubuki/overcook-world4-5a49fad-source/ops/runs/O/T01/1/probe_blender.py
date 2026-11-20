"""Run in Blender B with --background --factory-startup --python-exit-code 1.

Pass an empty temporary output directory after '--'. This probe tests only the
toolchain. The markers, temporary .blend and GLB have no production content.
"""
import ctypes
import datetime as dt
import hashlib
import json
import os
import platform
import struct
import sys
from ctypes import wintypes
from pathlib import Path

import bpy
import io_scene_gltf2
from mathutils import Vector


def process_started_at():
    kernel = ctypes.WinDLL("kernel32", use_last_error=True)
    kernel.GetCurrentProcess.restype = wintypes.HANDLE
    kernel.GetProcessTimes.argtypes = [wintypes.HANDLE] + [ctypes.POINTER(wintypes.FILETIME)] * 4
    times = [wintypes.FILETIME() for _ in range(4)]
    if not kernel.GetProcessTimes(kernel.GetCurrentProcess(), *map(ctypes.byref, times)):
        raise ctypes.WinError(ctypes.get_last_error())
    ticks = times[0].dwHighDateTime << 32 | times[0].dwLowDateTime
    return dt.datetime.fromtimestamp(ticks / 10**7 - 11644473600, dt.timezone.utc).isoformat()


def check_vector(actual, expected):
    assert (Vector(actual) - Vector(expected)).length < 1e-6, (actual, expected)


out = Path(sys.argv[sys.argv.index("--") + 1]).resolve()
assert out.is_dir() and not list(out.iterdir()), "Use a new empty scratch directory"
blend_file = out / "environment-marker.blend"
glb_file = out / "environment-marker.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.unit_settings.scale_length = 1

# The asymmetric axes and a one-metre edge catch mirrored, rotated or scaled exports.
bpy.ops.mesh.primitive_cube_add(size=1, location=(2, -3, 1))
marker = bpy.context.object
marker.name = "unit_marker"
forward = bpy.data.objects.new("negative_y_marker", None)
scene.collection.objects.link(forward)
forward.parent = marker
forward.location = (0, -1, 0)
bpy.ops.wm.save_as_mainfile(filepath=str(blend_file))
bpy.ops.wm.open_mainfile(filepath=str(blend_file))
marker = bpy.data.objects["unit_marker"]
check_vector(marker.dimensions, (1, 1, 1))
check_vector(marker.scale, (1, 1, 1))
check_vector(bpy.data.objects["negative_y_marker"].matrix_world.translation, (2, -4, 1))

export_options = {
    "export_format": "GLB",
    "export_yup": True,
    "export_animations": False,
    "export_cameras": False,
    "export_lights": False,
    "export_draco_mesh_compression_enable": False,
}
assert bpy.ops.export_scene.gltf(filepath=str(glb_file), **export_options) == {"FINISHED"}
blob = glb_file.read_bytes()
magic, version, length, json_length, chunk_type = struct.unpack_from("<4sIII4s", blob)
assert (magic, version, length, chunk_type) == (b"glTF", 2, len(blob), b"JSON")
gltf = json.loads(blob[20:20+json_length])
nodes = {node["name"]: node for node in gltf["nodes"]}
cube = nodes["unit_marker"]
tip = nodes["negative_y_marker"]
assert gltf["nodes"][cube["children"][0]] == tip
check_vector(cube["translation"], (2, 1, 3))
check_vector(tip["translation"], (0, 0, 1))
for node in (cube, tip):
    check_vector(node.get("scale", (1, 1, 1)), (1, 1, 1))
    check_vector(node.get("rotation", (0, 0, 0, 1)), (0, 0, 0, 1))
position_accessor = gltf["meshes"][cube["mesh"]]["primitives"][0]["attributes"]["POSITION"]
positions = gltf["accessors"][position_accessor]
check_vector(Vector(positions["max"]) - Vector(positions["min"]), (1, 1, 1))

bpy.ops.wm.read_factory_settings(use_empty=True)
assert bpy.ops.import_scene.gltf(filepath=str(glb_file)) == {"FINISHED"}
check_vector(bpy.data.objects["unit_marker"].dimensions, (1, 1, 1))
check_vector(bpy.data.objects["unit_marker"].matrix_world.translation, (2, -3, 1))
check_vector(bpy.data.objects["negative_y_marker"].matrix_world.translation, (2, -4, 1))
result = {
    "status": "PASS",
    "observedAtUtc": dt.datetime.now(dt.timezone.utc).isoformat(),
    "host": platform.node(),
    "pid": os.getpid(),
    "processStartedAtUtc": process_started_at(),
    "scratch": str(out),
    "blenderVersion": bpy.app.version_string,
    "blenderBuildHash": bpy.app.build_hash.decode(),
    "binary": bpy.app.binary_path,
    "background": bpy.app.background,
    "exporterVersion": io_scene_gltf2.get_version_string(),
    "exportOptions": export_options,
    "unitScaleMeters": 1,
    "gltfAssetMetadata": gltf["asset"],
    "gltfMarkerTranslation": cube["translation"],
    "gltfChildTranslation": tip["translation"],
    "gltfMeshBounds": [positions["min"], positions["max"]],
    "reimportedMarkerDimensions": list(bpy.data.objects["unit_marker"].dimensions),
    "reimportedChildWorldPosition": list(bpy.data.objects["negative_y_marker"].matrix_world.translation),
    "glbBytes": len(blob),
    "glbSha256": hashlib.sha256(blob).hexdigest(),
    "blendReopened": True,
    "glbReimported": True
}
(out / "blender-measurement.json").write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
