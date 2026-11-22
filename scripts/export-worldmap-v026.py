import json
import math
import os
import sys
import types
import bpy
from mathutils import Vector

WM_DIR = r"C:\Users\eric5\.gemini\antigravity\brain\af49e749-1014-4804-b6d6-58d73ee87d95\scratch\frontend_zips\worldmap_v02_6"
OUT_GLB_DIR = r"c:\Users\eric5\OneDrive\Desktop\오버쿡\public\assets\frontend\worldmap"
OUT_JSON_PATH = r"c:\Users\eric5\OneDrive\Desktop\오버쿡\src\visual\frontend\worldmap-v026-data.json"


def b2g_pos(x, y, z):
    """Convert Blender Z-up (x, y, z) to glTF Y-up (x, z, -y)."""
    return [round(float(x), 4), round(float(z), 4), round(float(-y), 4)]


def load_embedded_mod(name):
    txt = bpy.data.texts.get(name + ".py")
    if not txt:
        raise RuntimeError(f"Missing embedded module {name}.py")
    mod = types.ModuleType(name)
    sys.modules[name] = mod
    exec(compile(txt.as_string(), name + ".py", "exec"), mod.__dict__)
    return mod


def ensure_collections_visible(names):
    selected = []
    for name in names:
        coll = bpy.data.collections.get(name)
        if not coll:
            continue
        coll.hide_viewport = False
        coll.hide_render = False
        for obj in list(coll.all_objects):
            if obj is None or obj.name not in bpy.context.scene.objects:
                continue
            obj.hide_viewport = False
            obj.hide_render = False
            if obj.type == "FONT":
                selected.append(obj)
            elif obj.type in ("MESH", "CURVE", "SURFACE", "EMPTY"):
                selected.append(obj)
    return selected


def select_only(objs):
    bpy.ops.object.select_all(action="DESELECT")
    vl = bpy.context.view_layer
    valid = []
    for obj in objs:
        if obj.name in bpy.context.scene.objects:
            obj.hide_set(False)
            obj.select_set(True)
            valid.append(obj)
    if valid:
        vl.objects.active = valid[0]
    return valid


def convert_fonts_to_mesh(objs):
    fonts = [o for o in objs if o.type == "FONT"]
    if not fonts:
        return
    select_only(fonts)
    try:
        bpy.ops.object.convert(target="MESH")
    except Exception as exc:
        print("Font convert warning:", exc)


def normalize_materials_for_gltf():
    """
    Blender 5.3 glTF exporter ignores ShaderNodeOutputMaterial with target='EEVEE' and falls back
    to default white unless target='ALL'. Normalize every active Output node to target='ALL', and
    unlink non-image procedural nodes (such as VALTORGB) from Principled BSDF Base Color so glTF
    exports the authored RGB color instead of falling back to white.
    """
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        outputs = [n for n in mat.node_tree.nodes if n.type == "OUTPUT_MATERIAL"]
        if outputs and not any(o.is_active_output for o in outputs):
            linked = [o for o in outputs if o.inputs.get("Surface") and o.inputs["Surface"].is_linked]
            (linked[0] if linked else outputs[0]).is_active_output = True
        for out in outputs:
            if out.is_active_output:
                out.target = "ALL"
        for node in mat.node_tree.nodes:
            if node.type != "BSDF_PRINCIPLED":
                continue
            bc = node.inputs.get("Base Color")
            if bc and bc.is_linked and bc.links[0].from_node.type != "TEX_IMAGE":
                from_node = bc.links[0].from_node
                dv = bc.default_value[:3]
                is_default = all(abs(c - 0.8) < 0.02 for c in dv) or all(c > 0.98 for c in dv)
                if is_default and from_node.type == "VALTORGB" and getattr(from_node, "color_ramp", None):
                    bc.default_value = tuple(from_node.color_ramp.evaluate(0.5))
                for lnk in list(bc.links):
                    mat.node_tree.links.remove(lnk)


def export_selected_glb(out_path, objs):
    normalize_materials_for_gltf()
    select_only(objs)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_apply=True,
        export_yup=True,
        export_materials="EXPORT",
        export_texcoords=True,
        export_normals=True,
    )


def extract_pilot_and_truck():
    bpy.ops.wm.open_mainfile(filepath=os.path.join(WM_DIR, "01_Story_1-1_Drive.blend"))
    scene = bpy.context.scene

    # Compute pilot metadata first
    route = scene.objects["TRUCK_ROUTE_11"]
    pts = [route.matrix_world @ Vector(q.co[:3]) for q in route.data.splines[0].points]
    idx = max(7, int(len(pts) * 0.19))
    spawn_b = pts[idx].copy()
    p_next = pts[idx + 1]
    initial_yaw = math.atan2(spawn_b.x - p_next.x, p_next.y - spawn_b.y)
    target_11 = pts[-1].copy()

    ground = scene.objects["Foreground spring-green landmass"]
    corners = [ground.matrix_world @ Vector(v) for v in ground.bound_box]
    b_min_x = min(v.x for v in corners) + 0.65
    b_max_x = max(v.x for v in corners) - 0.65
    b_min_y = min(v.y for v in corners) + 0.65
    b_max_y = max(v.y for v in corners) - 0.65

    cam = scene.camera
    cam_pos = b2g_pos(cam.location.x, cam.location.y, cam.location.z)

    # Export truck separately normalized at origin
    truck = scene.objects["vehicle_root"]
    truck_parts = [truck] + list(truck.children_recursive)
    for o in truck_parts:
        o.animation_data_clear()
        o.hide_viewport = False
        o.hide_render = False
    truck.location = Vector((0.0, 0.0, 0.0))
    truck.rotation_mode = "XYZ"
    truck.rotation_euler = (0.0, 0.0, 0.0)
    truck.scale = Vector((1.0, 1.0, 1.0))
    bpy.context.view_layer.update()
    export_selected_glb(os.path.join(OUT_GLB_DIR, "worldmap-truck-v026.glb"), truck_parts)

    # Export pilot map without CAPTURE_UI_00m28 or vehicle
    pilot_cols = ["MAP_Terrain", "MAP_Roads", "MAP_Village", "MAP_Landmarks", "MAP_Woods", "MAP_Clouds"]
    pilot_objs = ensure_collections_visible(pilot_cols)
    pilot_objs = [o for o in pilot_objs if "capture" not in o.name.lower() and o not in truck_parts]
    convert_fonts_to_mesh(pilot_objs)
    pilot_objs = [
        o
        for o in ensure_collections_visible(pilot_cols)
        if o is not None and o.type == "MESH" and o not in truck_parts
    ]
    export_selected_glb(os.path.join(OUT_GLB_DIR, "worldmap-pilot-v026.glb"), pilot_objs)

    return {
        "id": "pilot",
        "title": "1-1 마을 디오라마",
        "glbUrl": "/assets/frontend/worldmap/worldmap-pilot-v026.glb",
        "boundsXZ": [round(b_min_x, 3), round(b_max_x, 3), round(-b_max_y, 3), round(-b_min_y, 3)],
        "groundY": round(float(spawn_b.z), 4),
        "spawn": {
            "x": round(float(spawn_b.x), 4),
            "y": round(float(spawn_b.z), 4),
            "z": round(float(-spawn_b.y), 4),
            "yaw": round(float(initial_yaw), 4),
        },
        "truckScale": 1.0,
        "enterRadius": 1.1,
        "exitRadius": 1.6,
        "topSpeed": 3.5,
        "wheelRadius": 0.126,
        "camera": {
            "position": cam_pos,
            "lookAt": b2g_pos(0.0, -9.8035 * 0.15, float(spawn_b.z)),
            "rotationX": round(float(cam.rotation_euler.x), 4),
            "orthoScale": round(float(cam.data.ortho_scale), 3),
        },
        "stages": [
            {
                "id": "story-1-1",
                "label": "1-1",
                "world": "1",
                "kind": "story",
                "courseId": "",
                "pos": b2g_pos(target_11.x, target_11.y, target_11.z),
            }
        ],
    }


def extract_schematic_atlas(blend_name, atlas_id, title, glb_filename, visible_cols, font_cols, top_speed_override=None):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(WM_DIR, blend_name))
    scene = bpy.context.scene
    ac = load_embedded_mod("atlas_config")
    cfg = ac.load_atlas(scene)

    xmin, xmax, ymin, ymax = cfg.bounds
    spawn = cfg.spawn_position
    initial_yaw = float(cfg.truck.rotation_euler.z)
    truck_scale = abs(float(cfg.truck.scale.x))
    cam = cfg.camera

    # Convert FONT objects in labels collections so Blender 3D signs render in WebGL
    all_objs = ensure_collections_visible(visible_cols)
    font_objs = ensure_collections_visible(font_cols)
    convert_fonts_to_mesh(font_objs)
    export_objs = [
        o
        for o in ensure_collections_visible(visible_cols)
        if o.type in ("MESH", "CURVE", "SURFACE")
        and o != cfg.truck
        and o not in set(cfg.truck.children_recursive)
    ]
    export_selected_glb(os.path.join(OUT_GLB_DIR, glb_filename), export_objs)

    # Convert Blender camera ortho lookAt point on ground plane (z = ground_z)
    cam_dir = cam.matrix_world.to_quaternion() @ Vector((0.0, 0.0, -1.0))
    t_hit = (cfg.ground_z - cam.location.z) / cam_dir.z if abs(cam_dir.z) > 1e-5 else 0.0
    look_b = cam.location + cam_dir * t_hit

    stages_out = []
    for s in cfg.stages.values():
        stages_out.append({
            "id": s.id,
            "label": s.label,
            "world": s.world,
            "kind": s.kind,
            "courseId": s.course_id,
            "pos": b2g_pos(s.position.x, s.position.y, s.position.z),
        })

    top_speed = top_speed_override or max(2.3, min(13.0, (xmax - xmin) * 0.12))
    return {
        "id": atlas_id,
        "title": title,
        "glbUrl": f"/assets/frontend/worldmap/{glb_filename}",
        "boundsXZ": [round(xmin, 3), round(xmax, 3), round(-ymax, 3), round(-ymin, 3)],
        "groundY": round(float(cfg.ground_z), 4),
        "spawn": {
            "x": round(float(spawn.x), 4),
            "y": round(float(cfg.ground_z), 4),
            "z": round(float(-spawn.y), 4),
            "yaw": round(float(initial_yaw), 4),
        },
        "truckScale": round(truck_scale, 4),
        "enterRadius": round(float(cfg.proximity_radius), 4),
        "exitRadius": round(float(cfg.proximity_radius * 1.4), 4),
        "topSpeed": round(float(top_speed), 3),
        "wheelRadius": round(0.126 * truck_scale, 4),
        "camera": {
            "position": b2g_pos(cam.location.x, cam.location.y, cam.location.z),
            "lookAt": b2g_pos(look_b.x, look_b.y, look_b.z),
            "rotationX": round(float(cam.rotation_euler.x), 4),
            "orthoScale": round(float(cam.data.ortho_scale), 3),
        },
        "stages": stages_out,
    }


def main():
    pilot_meta = extract_pilot_and_truck()
    base_meta = extract_schematic_atlas(
        "02_Base_World_Drive.blend",
        "base",
        "본편 월드 (45스테이지)",
        "worldmap-base-v026.glb",
        ["01 Terrain", "02 Roads", "03 Stage nodes", "04 Labels", "05 Landmarks"],
        ["04 Labels"],
    )
    dlc_meta = extract_schematic_atlas(
        "03_Surf_Horde_Drive.blend",
        "dlc",
        "DLC (서프·호드 33스테이지)",
        "worldmap-dlc-v026.glb",
        ["Overview_board", "Official_pack_region", "Surf_islands", "Horde_stone", "Seasonal_motifs", "Route_curves", "Stops", "Signs"],
        ["Signs"],
    )
    extras_meta = extract_schematic_atlas(
        "04_Extras_Seasonal_Drive.blend",
        "extras",
        "엑스트라 · 시즌 (62스테이지)",
        "worldmap-extras-v026.glb",
        ["01 Basin and regions", "02 Drivable paths", "03 Stages", "04 Titles and labels"],
        ["04 Titles and labels"],
    )

    payload = {
        "version": "v02.6",
        "truckGlbUrl": "/assets/frontend/worldmap/worldmap-truck-v026.glb",
        "atlases": {
            "base": base_meta,
            "pilot": pilot_meta,
            "dlc": dlc_meta,
            "extras": extras_meta,
        },
    }
    os.makedirs(os.path.dirname(OUT_JSON_PATH), exist_ok=True)
    with open(OUT_JSON_PATH, "w", encoding="utf-8") as f:
        json.dump(payload, f, ensure_ascii=False, indent=2)
    print("EXPORT_DONE:", {k: len(v["stages"]) for k, v in payload["atlases"].items()})


if __name__ == "__main__":
    main()
