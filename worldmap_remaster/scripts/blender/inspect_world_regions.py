"""Categorize all meshes in Overcooked2_Story_World_Connected_v05_2.blend and render quick baseline preview sheets."""
import json
import math
import os
import sys
import bpy
from mathutils import Vector

WRM = r"C:\Users\eric5\OneDrive\Desktop\오버쿡\worldmap_remaster"
BLEND = os.path.join(WRM, "source", "Overcooked2_Story_World_Connected_v05_2.blend")
OUT_JSON = os.path.join(WRM, "validation", "blend_region_inventory.json")

bpy.ops.wm.open_mainfile(filepath=BLEND)
scene = bpy.context.scene

# Hide HUD / reference / notes collections so we inspect real map geometry
HIDE_COLS = {"CAPTURE_UI_00m28", "MAP_Reference_Anchors"}
for c in bpy.data.collections:
    if c.name in HIDE_COLS:
        c.hide_viewport = True
        c.hide_render = True

# Categorize objects by collection and semantic role
col_summary = {}
beach_objs = []
home_objs = []
all_materials_info = {}

for mat in bpy.data.materials:
    col = [0.8, 0.8, 0.8, 1.0]
    rough = 0.5
    metal = 0.0
    is_procedural = False
    if mat.node_tree:
        for n in mat.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                bc = n.inputs.get("Base Color")
                if bc:
                    if bc.is_linked:
                        is_procedural = True
                        fn = bc.links[0].from_node
                        if fn.type == "VALTORGB" and fn.color_ramp:
                            col = [round(float(x), 4) for x in fn.color_ramp.evaluate(0.5)]
                        else:
                            col = [round(float(x), 4) for x in bc.default_value[:4]]
                    else:
                        col = [round(float(x), 4) for x in bc.default_value[:4]]
                ri = n.inputs.get("Roughness")
                if ri and not ri.is_linked:
                    rough = round(float(ri.default_value), 3)
                mi = n.inputs.get("Metallic")
                if mi and not mi.is_linked:
                    metal = round(float(mi.default_value), 3)
            elif n.type == "BSDF_DIFFUSE":
                c_in = n.inputs.get("Color")
                if c_in and not c_in.is_linked:
                    col = [round(float(x), 4) for x in c_in.default_value[:4]]
    all_materials_info[mat.name] = {
        "linear_rgba": col,
        "roughness": rough,
        "metallic": metal,
        "procedural_linked": is_procedural,
        "users": mat.users,
    }

def classify_obj(name):
    nl = name.lower()
    if any(k in nl for k in ("cloud", "puff")):
        return "cloud"
    if any(k in nl for k in ("tree", "pine", "spruce", "bush", "shrub", "hedge", "foliage", "canopy", "trunk", "bark", "woods", "cypress", "palm", "grass /", "flower", "mushroom")):
        return "vegetation"
    if any(k in nl for k in ("house", "kiosk", "hut", "shop", "building", "roof", "fascia", "window", "entrance", "castle", "tower", "battlement", "arch", "gate", "pennant", "barn", "mill", "tent", "lighthouse", "pagoda", "shrine", "lamp", "lantern", "sign", "fence", "wall", "chimney", "door")):
        return "architecture"
    if any(k in nl for k in ("road", "asphalt", "tarmac", "dash", "verge", "shoulder", "path", "branch", "exit", "approach", "ramp", "bridge", "crossing", "curb", "lane", "track")):
        return "road"
    if any(k in nl for k in ("water", "pond", "lake", "river", "sea", "ocean", "stream", "lagoon", "shoreline", "foam")):
        return "water"
    if any(k in nl for k in ("rock", "boulder", "stone", "cliff", "peak", "crag", "crystal")):
        return "rock_cliff"
    if any(k in nl for k in ("landmass", "shelf", "plateau", "terrain", "ground", "glen", "saddle", "bog", "marsh", "hill", "terrace", "island", "peninsula", "bank", "embankment", "base", "sod", "floor", "deck")):
        return "terrain"
    return "prop_other"

for col in bpy.data.collections:
    if col.name in HIDE_COLS or col.name in ("MAP_Camera", "MAP_Lighting", "MAP_Vehicle"):
        continue
    cats = {}
    bmin = [1e9, 1e9, 1e9]
    bmax = [-1e9, -1e9, -1e9]
    tris_sum = 0
    for obj in col.objects:
        if obj.type != "MESH" or not obj.data:
            continue
        cat = classify_obj(obj.name)
        cats[cat] = cats.get(cat, 0) + 1
        obj.data.calc_loop_triangles()
        tris_sum += len(obj.data.loop_triangles)
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        cx = sum(v.x for v in corners) / 8.0
        cy = sum(v.y for v in corners) / 8.0
        cz = sum(v.z for v in corners) / 8.0
        for i in range(3):
            bmin[i] = min(bmin[i], min(v[i] for v in corners))
            bmax[i] = max(bmax[i], max(v[i] for v in corners))
        if 12.0 <= cx <= 48.0 and -45.0 <= cy <= -18.0:
            beach_objs.append({"name": obj.name, "col": col.name, "center": [round(cx, 2), round(cy, 2), round(cz, 2)]})
        if -12.0 <= cx <= 10.0 and -10.0 <= cy <= 6.0:
            home_objs.append({"name": obj.name, "col": col.name, "cat": cat, "tris": len(obj.data.loop_triangles), "center": [round(cx, 2), round(cy, 2), round(cz, 2)], "mats": [m.name for m in obj.data.materials if m]})
    col_summary[col.name] = {
        "mesh_count": sum(cats.values()),
        "tris": tris_sum,
        "categories": cats,
        "bounds_min": [round(x, 2) for x in bmin] if cats else None,
        "bounds_max": [round(x, 2) for x in bmax] if cats else None,
    }

# Also list all objects in MAP_Village, MAP_Landmarks, MAP_Terrain, MAP_Woods (sample)
village_objs = [
    {"name": o.name, "loc": [round(x, 3) for x in o.location], "mats": [m.name for m in o.data.materials if m]}
    for o in bpy.data.collections["MAP_Village"].objects if o.type == "MESH"
] if "MAP_Village" in bpy.data.collections else []

landmark_objs = [
    {"name": o.name, "loc": [round(x, 3) for x in o.location], "mats": [m.name for m in o.data.materials if m]}
    for o in bpy.data.collections["MAP_Landmarks"].objects if o.type == "MESH"
] if "MAP_Landmarks" in bpy.data.collections else []

terrain_objs = [
    {"name": o.name, "loc": [round(x, 3) for x in o.location], "tris": len(o.data.loop_triangles), "mats": [m.name for m in o.data.materials if m]}
    for o in bpy.data.collections["MAP_Terrain"].objects if o.type == "MESH"
] if "MAP_Terrain" in bpy.data.collections else []

report = {
    "collection_summary": col_summary,
    "beach_region_objects_count": len(beach_objs),
    "beach_region_objects": beach_objs[:30],
    "home_valley_objects_count": len(home_objs),
    "map_village_objects": village_objs,
    "map_landmarks_objects": landmark_objs,
    "map_terrain_objects": terrain_objs,
    "materials_count": len(all_materials_info),
    "procedural_materials_count": sum(1 for v in all_materials_info.values() if v["procedural_linked"]),
    "materials": all_materials_info,
}

with open(OUT_JSON, "w", encoding="utf-8") as f:
    json.dump(report, f, ensure_ascii=False, indent=2)

print(f"Beach objects in X[12..48] Y[-45..-18]: {len(beach_objs)}")
print(f"Home valley objects: {len(home_objs)}")
print(f"Total materials: {len(all_materials_info)}, procedural: {report['procedural_materials_count']}")
print(f"OK {OUT_JSON}")
