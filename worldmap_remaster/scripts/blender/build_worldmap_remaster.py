"""Master World Map Remaster Pipeline (Blender 5.3 CLI, Deterministic & Seeded).

Transforms source/Overcooked2_Story_World_Connected_v05_2.blend + worldmap_connected.json into
a handcrafted Premium Stylized Miniature Diorama across all 8 Worlds + Brand-New Beach Archipelago,
while strictly preserving:
  - All 70 stage positions & worldmap_connected.json drivable grid heights
  - Section 3.1 grounding-pass name prefixes ('Far coral house ', 'Blue foreground kiosk ',
    'Forest hut ', 'Forest pennant ') and Forest hut footprint at y_b ~ 1.97 (shifts +2.13 to z~4.10)
  - Clear TitleSign plot at (-2.7, -1.2)
  - Clear Beach Lagoon navigation channels (kind=3, 13 beach beacons)

Usage:
  blender --background --factory-startup --python-exit-code 1 --python build_worldmap_remaster.py -- \
    --mode full|vertical_slice \
    --source-blend <in.blend> \
    --wm-json <worldmap_connected.json> \
    --tex-dir <textures_dir> \
    --blend-out <out.blend> \
    --fbx-out <WorldMapConnected.fbx> \
    --data-dir <data_dir>
"""
import argparse
import json
import math
import os
import random
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from wrm_palette import PALETTE_HEX, hex_to_linear, hex_to_srgb
from wrm_mesh_lib import (
    add_beveled_box,
    add_cylinder,
    add_quad_sphere,
    assign_box_uvs,
    build_arched_timber_bridge,
    build_astrolabe_arch,
    build_beach_parasol,
    build_broadleaf_tree,
    build_bush_or_flower_cluster,
    build_crystal_cluster,
    build_lighthouse_landmark,
    build_market_stall,
    build_moored_boat,
    build_palm_tree,
    build_pine_tree,
    build_pond_lilies,
    build_sculpted_cloud,
    build_stone_toro_lantern,
    build_stylized_building,
    build_stylized_rock,
    build_tiki_torch,
    build_village_well,
    build_windmill_landmark,
    finalize_mesh,
    get_or_create_material,
)
from wrm_landmarks import (
    build_arcane_wizard_spire,
    build_channel_buoy,
    build_cosmic_observatory,
    build_giant_mushroom_cluster,
    build_hot_air_balloon,
    build_minehead_landmark,
    build_onion_kingdom_castle,
    build_sandcastle_prop,
    build_sushi_torii_and_lanterns,
    build_waterwheel_mill,
    build_wooden_pier,
)


# ---------------------------------------------------------------------------
# Grid & Spatial Safety Helpers (driven directly by worldmap_connected.json)
# ---------------------------------------------------------------------------
class WorldGrid:
    def __init__(self, json_path):
        with open(json_path, "r", encoding="utf-8") as f:
            self.data = json.load(f)
        g = self.data["terrainGrid"]
        self.nx = g["nx"]
        self.ny = g["ny"]
        self.step = g["step"]
        self.min_x = g["blMinX"]
        self.min_y = g["blMinY"]
        self.kinds = g["kindCodes"]
        self.heights = g["heights"]
        self.stages = []
        for st in self.data["stages"]:
            # JSON pos [x, y_up, -z_unity] -> Blender (x, y_b = -pos[2], z_b = pos[1])
            self.stages.append({
                "id": st["id"],
                "world": st.get("world", ""),
                "kind": st.get("kind", ""),
                "label": st.get("label", ""),
                "bx": float(st["pos"][0]),
                "by": float(-st["pos"][2]),
                "bz": float(st["pos"][1]),
            })
        self.spawn = (float(self.data["spawn"]["x"]), float(-self.data["spawn"]["z"]), float(self.data["spawn"]["y"]))

    def sample(self, bx, by):
        ix = max(0, min(self.nx - 1, int(round((bx - self.min_x) / self.step))))
        iy = max(0, min(self.ny - 1, int(round((by - self.min_y) / self.step))))
        idx = iy * self.nx + ix
        return self.kinds[idx], self.heights[idx]

    def sample_bilinear_height(self, bx, by):
        fx = (bx - self.min_x) / self.step
        fy = (by - self.min_y) / self.step
        ix0 = max(0, min(self.nx - 2, int(math.floor(fx))))
        iy0 = max(0, min(self.ny - 2, int(math.floor(fy))))
        tx = max(0.0, min(1.0, fx - ix0))
        ty = max(0.0, min(1.0, fy - iy0))
        cs = [
            iy0 * self.nx + ix0,
            iy0 * self.nx + ix0 + 1,
            (iy0 + 1) * self.nx + ix0,
            (iy0 + 1) * self.nx + ix0 + 1,
        ]
        ws = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty]
        ws_sum = 0.0
        hs_sum = 0.0
        for idx, w in zip(cs, ws):
            if self.kinds[idx] > 0:
                ws_sum += w
                hs_sum += self.heights[idx] * w
        if ws_sum > 1e-4:
            return hs_sum / ws_sum
        return self.sample(bx, by)[1]

    def near_road_or_stage(self, bx, by, road_pad=1.6, stage_pad=2.4):
        # Check TitleSign plot (-2.7, -1.2) and Forest Hut shifted shelf (-4.6, 4.1)
        if math.hypot(bx - (-2.7), by - (-1.2)) < 2.8:
            return True
        if -5.6 <= bx <= -3.7 and 3.2 <= by <= 4.9:
            return True
        if math.hypot(bx - self.spawn[0], by - self.spawn[1]) < 2.2:
            return True
        for st in self.stages:
            if math.hypot(bx - st["bx"], by - st["by"]) < stage_pad:
                return True
        r = int(math.ceil(road_pad))
        cx = int(round((bx - self.min_x) / self.step))
        cy = int(round((by - self.min_y) / self.step))
        for dy in range(-r, r + 1):
            for dx in range(-r, r + 1):
                ix, iy = cx + dx, cy + dy
                if 0 <= ix < self.nx and 0 <= iy < self.ny:
                    k = self.kinds[iy * self.nx + ix]
                    if k == 2:
                        if dx * dx + dy * dy <= road_pad * road_pad:
                            return True
        return False

    def is_land_drivable(self, bx, by):
        k, _ = self.sample(bx, by)
        return k == 1

    def dist_to_any_stage(self, bx, by):
        return min(math.hypot(bx - s["bx"], by - s["by"]) for s in self.stages)


def classify_biome(bx, by):
    """Map Blender world (bx, by) to semantic biome key matching actual game worlds."""
    if 12.0 <= bx <= 50.0 and -45.0 <= by <= -18.0:
        return "beach"
    if bx <= -28.0 and by >= 32.0:
        return "world6_cosmos"
    if -28.0 < bx <= 10.0 and by >= 10.0:
        return "world5_arcane"
    if bx >= 10.0 and by >= -4.0:
        return "world3_forest"
    if bx <= -20.0 and by <= -14.5:
        return "world4_marsh"
    if bx <= -28.0 and -14.5 < by < 32.0:
        return "world2_skymine"
    return "world1_grassland"


def biome_top_srgb(biome, bx, by, bz, nl=""):
    """Rich harmonious sRGB ground tint for vertex-colored stylized terrain across all 8 worlds + Beach."""
    if "red" in nl or "cracked" in nl:
        return hex_to_srgb("#C96552")  # dramatic red mesa / cracked starlight plateau (5-6 / 6-5..6-6)
    if "mustard" in nl or ("ochre" in nl and "edge" not in nl) or "desert" in nl or "mine" in nl:
        return hex_to_srgb("#D69B5C")  # warm sandstone canyon / gold mine terrace
    if biome == "world1_grassland":
        if bz > 0.55:
            return hex_to_srgb("#9BD068")  # sunlit upper meadow ridge
        return hex_to_srgb("#7DC056")
    if biome == "world2_skymine":
        if ("cloud" in nl or "sky" in nl) and by > -1.0 and bz > 0.35:
            return hex_to_srgb("#EFF3FA")
        return hex_to_srgb("#D49558")  # warm terracotta sandstone mine
    if biome == "world3_forest":
        if by > 16.5 and bz > 0.45:
            return hex_to_srgb("#C9A250")  # 3-6 golden mustard highland
        return hex_to_srgb("#55964B")  # deep emerald woodland moss
    if biome == "world4_marsh":
        if "bog" in nl:
            return hex_to_srgb("#46755E")
        return hex_to_srgb("#578B6F")  # misty twilight teal-jade marsh
    if biome == "world5_arcane":
        if by > 31.0 and bx < -6.0:
            return hex_to_srgb("#C86452")  # 5-6 red mesa north terrace
        if bx > -1.5 and 19.0 < by < 26.5:
            return hex_to_srgb("#D19F5C")  # 5-3 ochre highland
        return hex_to_srgb("#6BA35B")  # vibrant highland emerald
    if biome == "world6_cosmos":
        if by > 53.0 and bx < -53.0:
            return hex_to_srgb("#C45C5E")  # 6-5..6-6 crimson starlight plateau
        if "golden" in nl or (by > 53.0 and bx > -53.0):
            return hex_to_srgb("#7C68B0")  # royal twilight amethyst observatory plateau
        return hex_to_srgb("#5E6DA8")  # deep sapphire starlight highland
    if biome == "beach":
        return hex_to_srgb("#F2D89B")
    return hex_to_srgb("#7DC056")


# ---------------------------------------------------------------------------
# Phase 1: Purge Prototype Boxes, Flat Water Slabs & Raw Cones
# ---------------------------------------------------------------------------
def purge_prototype_objects(grid):
    """Remove HUD mocks, flat open-sea water slabs, raw cone trees, and old shoebox village houses."""
    drop_collections = {
        "CAPTURE_UI_00m28",
        "MAP_Reference_Anchors",
        "MAP_Camera",
        "MAP_Lighting",
        "MAP_Vehicle",
        "MAP_Woods",
        "MAP_Village",
    }

    to_delete = set()
    for col_name in drop_collections:
        col = bpy.data.collections.get(col_name)
        if col:
            for o in list(col.all_objects):
                to_delete.add(o)

    for obj in list(bpy.data.objects):
        if obj in to_delete:
            continue
        nl = obj.name.lower()
        # Non-renderable notes / reference planes (NEVER drop actual roads/ramps whose note mentions 'HUD'!)
        is_nav_geo = any(k in nl for k in ("road", "exit", "centerline", "lane", "ramp", "bridge", "shelf", "plateau", "island", "grade", "deck"))
        if (not is_nav_geo) and any(k in nl for k in ("evidence note", "album overview", "switch overlap", "hud", "capture", "balloon mustard badge", "cloud balloon", "cloud blue balloon")):
            to_delete.add(obj)
            continue
        if obj.type != "MESH" or not obj.data:
            to_delete.add(obj)
            continue

        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        cx = sum(v.x for v in corners) / 8.0
        cy = sum(v.y for v in corners) / 8.0
        min_z = min(v.z for v in corners)
        max_z = max(v.z for v in corners)
        sx = max(v.x for v in corners) - min(v.x for v in corners)
        sy = max(v.y for v in corners) - min(v.y for v in corners)

        # Remove old Forest pennant (rebuilt cleanly with exact 'Forest pennant ' prefix!)
        if obj.name.startswith("Forest pennant "):
            to_delete.add(obj)
            continue

        # Remove raw Angular stone pyramids & old home castle box/cylinders near TUT (-7.4, 2.2)
        if obj.name.startswith("Angular stone") or obj.name.startswith("Home sign") or obj.name.startswith("Home world") or obj.name.startswith("Home pictogram"):
            to_delete.add(obj)
            continue
        # Remove raw prototype castle geometry (keep roads/asphalt/embankment/terrain!)
        if "castle" in nl and not any(k in nl for k in ("road", "asphalt", "dash", "verge", "shore", "embankment", "terrain", "approach", "land", "water", "bridge", "ramp", "lane")):
            if -12.0 <= cx <= -3.5 and -1.0 <= cy <= 7.5:
                to_delete.add(obj)
                continue

        # Remove ugly giant open-sea flat water polygons (they create razor-sharp seams over StylizedWorldSea!)
        # Keep elevated inland ponds (like Faint pond at z~0.45) and water cruise strips
        if (any(k in nl for k in ("pond lake", "sea", "ocean", "open water", "water plane", "water surface", "water slab", "w6 cloud sea", "w2 pond", "w4 lake", "lake non-driveable", "shoreline pond", "main flowing river", "pond beside stop", "visible pond inlet", "3-5 pond", "void blocker")) or (
            any(k in nl for k in ("water", "lake", "pond")) and "cruise" not in nl and max_z < 0.12 and max(sx, sy) > 4.5
        )):
            to_delete.add(obj)
            continue

        # Remove raw cone/icosphere trees in World 1-6 (replaced with bent-normal organic trees!)
        if any(k in nl for k in ("spruce", "pine", "tree", "shrub", "bush", "foliage", "canopy", "grass /")) and not any(
            k in nl for k in ("shelf", "terrain", "plateau", "bank", "ground", "landmass", "road", "path")
        ):
            to_delete.add(obj)
            continue

        # Remove ugly low-poly floating cloud lobes (NEVER delete solid driveable cloud shelves/plateaus!)
        if (not any(k in nl for k in ("shelf", "plateau", "platform", "peninsula", "island", "arc", "lane", "road", "ramp", "bridge", "inlet"))) and (
            ("cloud" in nl and any(k in nl for k in ("lobe", "puff", "ball", "ring", "tuft", "cluster", "border cloud")))
            or (obj.users_collection and any(c.name == "MAP_Clouds" for c in obj.users_collection))
        ):
            to_delete.add(obj)
            continue

        # Remove World 1-6 tiny untextured prototype filler houses/props if they look like plain cubes
        if any(k in nl for k in ("w5 tower", "w6 dome", "w6 ball", "w5 orb", "w5 sphere")):
            to_delete.add(obj)
            continue

    for obj in list(to_delete):
        bpy.data.objects.remove(obj, do_unlink=True)
    for col_name in drop_collections:
        col = bpy.data.collections.get(col_name)
        if col:
            bpy.data.collections.remove(col)

    print(f"Purged {len(to_delete)} prototype objects; {len(bpy.data.objects)} core terrain/road meshes retained.")


# ---------------------------------------------------------------------------
# Phase 2: Upgrade Retained Terrain, Roads, Bridges & Cloud Platforms
# ---------------------------------------------------------------------------
def upgrade_retained_geometry(grid, tex_dir):
    """Apply clean UVs, biome vertex colors, stylized materials, and safe z-separation to retained terrain/roads."""
    m_terrain = get_or_create_material("MAT_WM_Terrain_Main", PALETTE_HEX["grass_base"], "grass", tex_dir, "T_WM_Grass")
    m_cloud_plat = get_or_create_material("MAT_WM_Cloud_Terrace", PALETTE_HEX["cloud_top"], "cloud")
    m_star_deck = get_or_create_material("MAT_WM_Star_Deck", "#747EC0", "rock", tex_dir, "T_WM_StarStone")
    m_cloud_gold = get_or_create_material("MAT_WM_Cloud_GoldRim", PALETTE_HEX["cloud_gold_rim"], "plaster")
    m_road_cobble = get_or_create_material("MAT_WM_Road_Cobble", PALETTE_HEX["road_asphalt"], "road", tex_dir, "T_WM_CobbleRoad")
    m_road_curb = get_or_create_material("MAT_WM_Road_Curb", PALETTE_HEX["road_curb"], "rock", tex_dir, "T_WM_StoneBrick")
    m_road_dirt = get_or_create_material("MAT_WM_Road_Dirt", PALETTE_HEX["road_dirt"], "soil", tex_dir, "T_WM_SandBeach")
    m_road_dash = get_or_create_material("MAT_WM_Road_Dash", PALETTE_HEX["road_dash"], "plaster")
    m_bridge_wood = get_or_create_material("MAT_WM_Bridge_Wood", PALETTE_HEX["road_plank"], "timber", tex_dir, "T_WM_WoodPlank")
    m_ramp_arcane = get_or_create_material("MAT_WM_Ramp_Arcane", PALETTE_HEX["arcane_ramp"], "plaster", tex_dir, "T_WM_StoneBrick")
    m_chevron = get_or_create_material("MAT_WM_Ramp_Chevron", PALETTE_HEX["brass_gold"], "paint")
    m_water_pond = get_or_create_material("MAT_WM_Water_Pond", PALETTE_HEX["water_shallow"], "water")
    m_stone = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wood = get_or_create_material("MAT_WM_Timber_timber_oak", PALETTE_HEX["timber_oak"], "timber", tex_dir, "T_WM_WoodPlank")
    m_plaster = get_or_create_material("MAT_WM_Wall_wall_cream", PALETTE_HEX["wall_cream"], "plaster", tex_dir, "T_WM_Plaster")
    m_roof_terra = get_or_create_material("MAT_WM_Roof_roof_terracotta", PALETTE_HEX["roof_terracotta"], "roof_tile", tex_dir, "T_WM_RoofTiles")

    upgraded_terrain = 0
    upgraded_roads = 0
    upgraded_other = 0

    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data or len(obj.data.vertices) == 0:
            continue
        nl = obj.name.lower()
        mat_names = " ".join((m.name.lower() for m in obj.data.materials if m))
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        cx = sum(v.x for v in corners) / 8.0
        cy = sum(v.y for v in corners) / 8.0
        cz = sum(v.z for v in corners) / 8.0
        biome = classify_biome(cx, cy)

        # Bake world transform into mesh for clean uniform scale (1,1,1) & world-space vertex colors!
        me = obj.data
        bm = bmesh.new()
        bm.from_mesh(me)
        if obj.matrix_world != Matrix.Identity(4):
            bmesh.ops.transform(bm, matrix=obj.matrix_world, verts=bm.verts[:])
            if obj.matrix_world.determinant() < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
            obj.matrix_world = Matrix.Identity(4)

        bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges[:])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.normal_update()

        is_dash = any(k in nl for k in ("dash", "stripe", "chevron", "arrow")) or any(k in mat_names for k in ("dash", "arrow", "chevron"))
        is_bridge_ramp = any(k in nl for k in ("bridge", "ramp", "crossing", "plank", "boardwalk", "grade"))
        is_pond = any(k in nl for k in ("pond", "river", "stream", "pool", "water cruise", "water lane")) or ("water" in nl and "waterfront" not in nl and "grade" not in nl)
        is_road = any(k in nl for k in ("road", "asphalt", "tarmac", "approach", "branch", "exit", "lane", "path", "verge", "shoulder", "perimeter", "track")) and not is_dash and not is_pond
        is_cloud_surf = ("cloud" in nl or "cloud" in mat_names) and not is_road and not is_dash and not is_pond and not any(k in nl for k in ("access", "edge to cloud", "green", "red", "ochre", "mine"))
        is_terrain = any(k in nl for k in (
            "landmass", "shelf", "plateau", "terrain", "ground", "glen", "saddle", "bog", "marsh",
            "hill", "terrace", "island", "peninsula", "bank", "embankment", "base", "sod", "floor",
            "turn", "mainland", "grass", "coast", "green", "cliff", "ledge", "bend", "support",
            "meadow", "field", "border", "waterfront", "shore", "mine"
        )) and not is_cloud_surf and not is_road and not is_pond and not is_bridge_ramp and not is_dash

        if is_terrain:
            # Subdivide long coarse edges for smooth organic lighting & vertex-color gradients
            long_edges = [e for e in bm.edges if e.calc_length() > 2.4]
            if long_edges and len(bm.verts) < 1200:
                bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)
            bm.normal_update()
            assign_box_uvs(bm, scale=0.25)

            # Paint rich biome vertex colors (sunlit meadow variation + shaded underside AO)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                fn = f.normal
                for loop in f.loops:
                    v = loop.vert.co
                    vb = classify_biome(v.x, v.y)
                    r, g, b = biome_top_srgb(vb, v.x, v.y, v.z, nl)
                    # Subtle organic variation wave (never noisy!)
                    w = 0.93 + 0.09 * math.sin(v.x * 0.19 + v.y * 0.14) * math.cos(v.y * 0.17 - v.x * 0.11)
                    # Slightly richer shadow under cliff rims
                    rim_ao = 0.84 if fn.z < 0.55 and v.z < 0.05 else 1.0
                    loop[col_layer] = (min(1.0, r * w * rim_ao), min(1.0, g * w * rim_ao), min(1.0, b * w * rim_ao), 1.0)

            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_terrain)
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
            upgraded_terrain += 1

        elif is_cloud_surf:
            assign_box_uvs(bm, scale=0.22 if biome == "world6_cosmos" else 0.35)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                is_side = abs(f.normal.z) < 0.55
                f.material_index = 1 if is_side else 0
                if biome == "world6_cosmos":
                    # Engraved StarStone twilight deck with gleaming gold edges so cyan beacons & dots shine!
                    c = (0.86, 0.88, 1.00, 1.0) if not is_side else (0.96, 0.82, 0.46, 1.0)
                elif biome == "world5_arcane":
                    c = (0.82, 0.80, 0.94, 1.0) if not is_side else (0.93, 0.78, 0.52, 1.0)
                else:
                    c = (0.88, 0.92, 0.98, 1.0) if not is_side else (0.93, 0.82, 0.62, 1.0)
                for loop in f.loops:
                    loop[col_layer] = c
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_star_deck if biome == "world6_cosmos" else m_cloud_plat)
            me.materials.append(m_cloud_gold)
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
            upgraded_terrain += 1

        elif is_dash:
            # Lift dashes/chevrons slightly (+0.024m) so zero z-fighting with road surface!
            for v in bm.verts:
                v.co.z += 0.024
            assign_box_uvs(bm, scale=1.0)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (1.0, 0.98, 0.92, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_chevron if ("arrow" in nl or "chevron" in nl or "violet" in mat_names) else m_road_dash)
            upgraded_roads += 1

        elif is_bridge_ramp:
            for v in bm.verts:
                v.co.z += 0.012
            assign_box_uvs(bm, scale=0.75)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (0.98, 0.96, 0.92, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            if "purple" in nl or "purple" in mat_names or biome in ("world5_arcane", "world6_cosmos"):
                me.materials.append(m_ramp_arcane)
            else:
                me.materials.append(m_bridge_wood)
            upgraded_roads += 1

        elif is_road:
            is_verge = any(k in nl for k in ("verge", "shoulder", "curb", "border"))
            is_dirt = any(k in nl for k in ("dirt", "ridge path", "trail", "sand"))
            z_off = 0.008 if is_verge else 0.016
            for v in bm.verts:
                v.co.z += z_off
            assign_box_uvs(bm, scale=0.60)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (0.96, 0.95, 0.94, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            if is_verge:
                me.materials.append(m_road_curb)
            elif is_dirt:
                me.materials.append(m_road_dirt)
            else:
                me.materials.append(m_road_cobble)
            upgraded_roads += 1

        elif is_pond:
            assign_box_uvs(bm, scale=0.40)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (1.0, 1.0, 1.0, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_water_pond)
            upgraded_other += 1

        else:
            # Remaining structural/decorative pieces: ensure clean UV, vertex color, non-white material!
            assign_box_uvs(bm, scale=0.8)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (0.96, 0.95, 0.93, 1.0)
            bm.to_mesh(me)
            bm.free()

            # Replace any white-broken or untextured legacy material cleanly by semantic name
            new_mats = []
            for m in me.materials:
                mn = m.name.lower() if m else ""
                if any(k in mn for k in ("roof", "tile")):
                    new_mats.append(m_roof_terra)
                elif any(k in mn for k in ("wood", "timber", "ramp", "plank", "ochre", "brown")):
                    new_mats.append(m_wood)
                elif any(k in mn for k in ("stone", "rock", "cliff", "castle", "wall", "battlement")):
                    new_mats.append(m_stone)
                elif any(k in mn for k in ("water", "pond", "river", "rim")):
                    new_mats.append(m_water_pond)
                elif any(k in mn for k in ("cloud",)):
                    new_mats.append(m_cloud_plat)
                elif any(k in mn for k in ("road", "asphalt")):
                    new_mats.append(m_road_cobble)
                elif any(k in mn for k in ("gold", "brass", "yellow", "arrow")):
                    new_mats.append(m_chevron)
                elif any(k in mn for k in ("purple", "violet", "magic")):
                    new_mats.append(m_ramp_arcane)
                elif any(k in mn for k in ("grass", "green", "sod", "brush", "living", "plateau", "marsh")):
                    new_mats.append(m_terrain)
                else:
                    new_mats.append(m_plaster)
            if not new_mats:
                new_mats = [m_plaster]
            me.materials.clear()
            for nm in new_mats:
                me.materials.append(nm)
            upgraded_other += 1

        me.update()

    print(f"Upgraded retained meshes: terrain={upgraded_terrain}, roads/bridges={upgraded_roads}, other={upgraded_other}")


# ---------------------------------------------------------------------------
# Phase 3: Build Handcrafted Village, Landmarks, Beach Archipelago & Flora
# ---------------------------------------------------------------------------
def build_home_valley_slice(grid, col_sec31, col_arch, col_foliage, col_anim, layout_records, tex_dir):
    """Build the Phase B Vertical Slice (Home Valley & World 1 Grassland + Onion Kingdom Castle)."""

    # 1. EXACT SECTION 3.1 NAMED BUILDINGS (prefixes NEVER changed!)
    # Far coral house @ (-9.059, -0.907, 0.0)
    build_stylized_building(
        "Far coral house ",
        col_sec31,
        loc=(-9.059, -0.907, 0.0),
        rot_z=-0.34,
        width=0.96,
        depth=0.82,
        wall_h=0.58,
        roof_h=0.34,
        wall_key="wall_coral",
        roof_key="roof_slate",
        trim_key="timber_oak",
        awning_key="awning_cream",
        roof_style="gable",
        has_awning=False,
        has_chimney=True,
        has_shutters=True,
        has_flowers=True,
        base_embed=0.0,
        tex_dir=tex_dir,
    )
    layout_records.append({"id": "sec31_far_coral_house", "biome": "world1_grassland", "pos": [-9.059, -0.907, 0.0], "rot_z": -0.34, "asset": "building_gable_coral"})

    # Blue foreground kiosk @ (5.294, -3.503, 0.0)
    build_stylized_building(
        "Blue foreground kiosk ",
        col_sec31,
        loc=(5.294, -3.503, 0.0),
        rot_z=0.18,
        width=1.02,
        depth=0.94,
        wall_h=0.40,
        roof_h=0.28,
        wall_key="wall_plaster_warm",
        roof_key="roof_teal",
        trim_key="timber_warm",
        awning_key="awning_blue",
        roof_style="flat_cafe",
        has_awning=True,
        has_chimney=False,
        has_shutters=False,
        has_flowers=True,
        base_embed=0.0,
        tex_dir=tex_dir,
    )
    layout_records.append({"id": "sec31_blue_kiosk", "biome": "world1_grassland", "pos": [5.294, -3.503, 0.0], "rot_z": 0.18, "asset": "building_cafe_blue"})

    # Forest hut @ (-4.588, 1.968, 0.15) — WorldMapDirector shifts +2.13 in Unity Z onto z~4.10 grass shelf (h~0.11)!
    # Placing baked Z at 0.15 ensures GroundGroupOnTerrain hits the 0.11 grass shelf top and embeds cleanly to -0.04!
    build_stylized_building(
        "Forest hut ",
        col_sec31,
        loc=(-4.588, 1.968, 0.15),
        rot_z=-0.18,
        width=0.78,
        depth=0.64,
        wall_h=0.42,
        roof_h=0.28,
        wall_key="wall_cream",
        roof_key="roof_forest",
        trim_key="timber_oak",
        awning_key="awning_mint",
        roof_style="gable",
        has_awning=False,
        has_chimney=True,
        has_shutters=True,
        has_flowers=True,
        base_embed=0.0,
        tex_dir=tex_dir,
    )
    # Forest pennant @ (-5.059, 2.109, 0.15) — shifted together with Forest hut!
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_flag = get_or_create_material("MAT_WM_Roof_roof_forest", PALETTE_HEX["roof_forest"], "fabric")
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    bm_p = bmesh.new()
    add_cylinder(bm_p, (0.0, 0.0, 0.04), 0.11, 0.08, 0.08, segs=10, mat_idx=0)
    add_cylinder(bm_p, (0.0, 0.0, 0.34), 0.032, 0.024, 0.60, segs=8, mat_idx=0)
    add_quad_sphere(bm_p, (0.0, 0.0, 0.66), (0.055, 0.055, 0.055), subdiv=1, mat_idx=2)
    finalize_mesh("Forest pennant pole", bm_p, [m_wood, m_flag, m_brass], col_sec31, loc=(-5.059, 2.109, 0.15))
    bm_f = bmesh.new()
    add_beveled_box(bm_f, (0.20, 0.0, 0.50), (0.38, 0.025, 0.20), bevel=0.006, segments=1, mat_idx=0)
    finalize_mesh("Forest pennant fabric", bm_f, m_flag, col_sec31, loc=(-5.059, 2.109, 0.15))
    layout_records.append({"id": "sec31_forest_hut", "biome": "world1_grassland", "pos": [-4.588, 1.968, 0.15], "rot_z": -0.18, "asset": "building_gable_forest_hut"})

    # 2. HOME VILLAGE HERO SHOPS (replacing flat shoeboxes around 1-1!)
    # Red canopy bakery shop @ (-1.765, -1.469)
    h_red = grid.sample_bilinear_height(-1.765, -1.469)
    build_stylized_building(
        "SM_W1_RedBakery_",
        col_arch,
        loc=(-1.765, -1.469, h_red),
        rot_z=-0.30,
        width=1.18,
        depth=0.92,
        wall_h=0.52,
        roof_h=0.36,
        wall_key="wall_coral",
        roof_key="roof_terracotta",
        trim_key="timber_oak",
        awning_key="awning_red",
        roof_style="gable",
        has_awning=True,
        has_chimney=True,
        has_shutters=True,
        has_flowers=True,
        base_embed=0.06,
        tex_dir=tex_dir,
    )
    # Orange corner bistro @ (2.235, -1.539)
    h_org = grid.sample_bilinear_height(2.235, -1.539)
    build_stylized_building(
        "SM_W1_OrangeBistro_",
        col_arch,
        loc=(2.235, -1.539, h_org),
        rot_z=0.14,
        width=1.08,
        depth=0.94,
        wall_h=0.60,
        roof_h=0.38,
        wall_key="wall_ochre",
        roof_key="roof_teal",
        trim_key="timber_dark",
        awning_key="awning_blue",
        roof_style="hip",
        has_awning=True,
        has_chimney=True,
        has_shutters=True,
        has_flowers=True,
        base_embed=0.06,
        tex_dir=tex_dir,
    )
    # Upper blue hillside pastry kiosk @ (-0.824, 5.054)
    h_up = grid.sample_bilinear_height(-0.824, 5.054)
    build_stylized_building(
        "SM_W1_UpperKiosk_",
        col_arch,
        loc=(-0.824, 5.054, h_up),
        rot_z=0.05,
        width=0.92,
        depth=0.80,
        wall_h=0.46,
        roof_h=0.30,
        wall_key="wall_cream",
        roof_key="roof_cobalt",
        trim_key="timber_oak",
        awning_key="awning_mint",
        roof_style="hip",
        has_awning=True,
        has_chimney=False,
        has_shutters=True,
        has_flowers=True,
        base_embed=0.06,
        tex_dir=tex_dir,
    )

    # 3. ONION KINGDOM ROYAL CASTLE behind TUT (-7.39, 2.22)!
    # Sit proudly at (-7.45, 4.45, 0.14) facing South (-Y) toward the valley & Title Camera!
    build_onion_kingdom_castle("SM_OnionKingdom_RoyalCastle", col_arch, loc=(-7.45, 4.45, 0.14), rot_z=0.05, scale=1.18, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_onion_castle", "biome": "world1_grassland", "pos": [-7.45, 4.45, 0.14], "rot_z": 0.05, "asset": "onion_kingdom_castle"})

    # 4. HOME VALLEY HERO WINDMILL + POND PIER & STONE RIM!
    wm_z = max(0.35, grid.sample_bilinear_height(6.3, 3.6))
    build_windmill_landmark("HomeValley", col_anim, loc=(6.3, 3.6, wm_z), rot_z=-0.55, scale=1.22, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w1_windmill", "biome": "world1_grassland", "pos": [6.3, 3.6, wm_z], "rot_z": -0.55, "asset": "windmill"})

    # Wooden duck pier, lily pads & boulder cluster hugging the Home Valley Pond (~4.3, 2.3)
    build_wooden_pier("SM_W1_PondPier", col_arch, loc=(3.2, 2.8, 0.34), rot_z=-1.35, length=1.35, width=0.58, tex_dir=tex_dir)
    build_pond_lilies("SM_W1_PondLilies_A", col_foliage, loc=(4.2, 2.2, 0.39), seed=112, scale=0.85)
    build_pond_lilies("SM_W1_PondLilies_B", col_foliage, loc=(4.8, 3.0, 0.39), seed=113, scale=0.78)
    for i, (rx, ry, rs) in enumerate([(4.7, 3.7, (0.48, 0.38, 0.28)), (5.2, 2.7, (0.36, 0.30, 0.22)), (2.8, 3.8, (0.42, 0.34, 0.24))]):
        build_stylized_rock(f"SM_W1_PondRock_{i}", col_foliage, loc=(rx, ry, 0.38), scale=rs, seed=100 + i, mossy=True, tex_dir=tex_dir)

    # Village Wishing Well + 2 Culinary Market Stalls framing Home Valley plaza (clear of TitleSign, roads & truck!)
    h_well = max(0.0, grid.sample_bilinear_height(-3.75, -2.55))
    build_village_well("SM_W1_VillageWell", col_arch, loc=(-3.75, -2.55, h_well - 0.02), scale=0.95, tex_dir=tex_dir)
    h_st1 = max(0.0, grid.sample_bilinear_height(-0.95, -3.45))
    build_market_stall("SM_W1_MarketStall_Red", col_arch, loc=(-0.95, -3.45, h_st1 - 0.02), rot_z=0.22, scale=0.90, stripe_key="awning_red", tex_dir=tex_dir)
    h_st2 = max(0.0, grid.sample_bilinear_height(-5.75, 0.15))
    build_market_stall("SM_W1_MarketStall_Blue", col_arch, loc=(-5.75, 0.15, h_st2 - 0.02), rot_z=-0.55, scale=0.88, stripe_key="awning_blue", tex_dir=tex_dir)

    # Wooden farm fence sections framing Home Valley pasture
    m_fence = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    bm_fn = bmesh.new()
    fence_runs = [
        ((-3.2, -3.1), (-0.8, -3.5)),
        ((3.5, -2.5), (4.6, -2.8)),
        ((4.2, 0.6), (6.4, 0.9)),
    ]
    for (x0, y0), (x1, y1) in fence_runs:
        dist = math.hypot(x1 - x0, y1 - y0)
        ang = math.atan2(y1 - y0, x1 - x0)
        n_posts = max(3, int(dist / 0.55) + 1)
        for pi in range(n_posts):
            t = pi / (n_posts - 1)
            px = x0 + (x1 - x0) * t
            py = y0 + (y1 - y0) * t
            pz = grid.sample_bilinear_height(px, py)
            add_beveled_box(bm_fn, (px, py, pz + 0.14), (0.06, 0.06, 0.32), bevel=0.008, segments=1, mat_idx=0)
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        mz = grid.sample_bilinear_height(mx, my)
        for rz in (0.11, 0.22):
            add_beveled_box(bm_fn, (mx, my, mz + rz), (dist, 0.038, 0.042), bevel=0.006, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, ang))
    finalize_mesh("SM_W1_FarmFences", bm_fn, m_fence, col_arch, uv_scale=1.6)

    # 5. Hand-curated framing groves around Home Valley (keeping camera sightlines & roads crystal clear!)
    curated_trees = [
        # (x, y, species, scale, foliage_key, hi_key)
        (-10.5,  1.2, "oak",    1.15, "foliage_mid", "foliage_bright"),
        (-10.2,  3.8, "pine",   1.25, "forest_pine_mid", "forest_pine_tip"),
        ( -9.4,  5.6, "oak",    1.05, "foliage_dark", "foliage_mid"),
        ( -5.8,  5.4, "cherry", 1.12, "blossom_deep", "blossom_pink"),
        ( -3.1,  5.6, "pine",   1.18, "forest_pine_mid", "forest_pine_tip"),
        ( -2.2,  4.7, "oak",    0.96, "foliage_mid", "foliage_bright"),
        (  0.6,  5.5, "cherry", 1.08, "blossom_deep", "blossom_pink"),
        (  1.6,  4.8, "pine",   1.10, "forest_pine_mid", "forest_pine_tip"),
        (  7.6,  4.2, "oak",    1.22, "foliage_mid", "foliage_bright"),
        (  8.4,  2.1, "pine",   1.20, "forest_pine_mid", "forest_pine_tip"),
        (  7.5, -1.6, "oak",    1.05, "foliage_mid", "foliage_warm"),
        (  6.8, -4.6, "cherry", 1.00, "blossom_deep", "blossom_pink"),
        ( -4.2, -3.8, "oak",    1.15, "foliage_mid", "foliage_bright"),
        ( -6.4, -4.4, "oak",    1.00, "foliage_dark", "foliage_mid"),
        ( -9.6, -3.2, "pine",   1.15, "forest_pine_mid", "forest_pine_tip"),
        (  3.8, -5.8, "oak",    1.05, "foliage_mid", "foliage_bright"),
    ]
    for idx, (tx, ty, sp, sc, fk, hk) in enumerate(curated_trees):
        tz = max(0.0, grid.sample_bilinear_height(tx, ty))
        if sp == "pine":
            build_pine_tree(f"SM_W1_Pine_{idx}", col_foliage, loc=(tx, ty, tz - 0.03), scale=sc, seed=200 + idx, pine_key=fk, tip_key=hk, tex_dir=tex_dir)
        else:
            build_broadleaf_tree(f"SM_W1_Tree_{idx}", col_foliage, loc=(tx, ty, tz - 0.03), scale=sc, seed=200 + idx, foliage_key=fk, foliage_hi_key=hk, tex_dir=tex_dir)
        layout_records.append({"id": f"w1_tree_{idx}", "biome": "world1_grassland", "pos": [tx, ty, round(tz, 3)], "scale": sc, "asset": sp})

    # Curated colorful flower bushes, glowing streetlamps, barrels/crates & wildflowers framing Home Valley!
    curated_bushes = [
        (-8.1, -1.6, "#F0A6BD"), (-3.0, -1.2, "#FFE07D"), (1.2, -2.4, "#F0A6BD"),
        (3.8, -1.3, "#96D8F5"), (4.5, -4.4, "#FFE07D"), (-5.5, 4.7, "#F0A6BD"),
        (1.4, 3.3, "#FFE07D"), (5.1, 4.4, "#F0A6BD"), (-8.6, 0.5, "#FFE07D"),
        (-4.5, 0.4, "#FFE07D"), (-0.5, -3.4, "#F0A6BD"), (3.5, 0.9, "#96D8F5"),
        (-6.2, -2.5, "#FFE07D"), (1.8, 1.2, "#F0A6BD"), (5.6, -1.4, "#FFE07D"),
    ]
    for idx, (bx, by, fhex) in enumerate(curated_bushes):
        bz = max(0.0, grid.sample_bilinear_height(bx, by))
        build_bush_or_flower_cluster(f"SM_W1_Bush_{idx}", col_foliage, loc=(bx, by, bz - 0.02), scale=0.88 if idx >= 9 else 0.98, seed=300 + idx, with_flowers=True, flower_hex=fhex, tex_dir=tex_dir)

    # Cozy storybook wooden streetlamps with warm glowing lanterns + village bakery barrels/crates + signpost!
    m_lamp_wood = get_or_create_material("MAT_WM_Timber_timber_dark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_lamp_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_lamp_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.6)
    m_crate_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone_step = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")

    bm_story = bmesh.new()
    # mat_idx: 0=dark wood, 1=brass, 2=lantern glow, 3=warm wood, 4=stone
    lamp_spots = [
        (-5.6, 1.5, 0.2), (-2.6, -0.7, -0.4), (1.4, -0.8, 0.3), (4.4, -2.8, -0.2),
        (-0.2, 4.3, 0.1), (4.8, 2.5, -0.6), (-8.4, 0.2, 0.4),
    ]
    for lx, ly, lrot in lamp_spots:
        lz = max(0.0, grid.sample_bilinear_height(lx, ly))
        add_cylinder(bm_story, (lx, ly, lz + 0.06), 0.08, 0.06, 0.12, segs=8, mat_idx=4)
        add_cylinder(bm_story, (lx, ly, lz + 0.38), 0.036, 0.026, 0.62, segs=8, mat_idx=0)
        arm_x = lx + math.cos(lrot) * 0.11
        arm_y = ly + math.sin(lrot) * 0.11
        add_beveled_box(bm_story, (lx + math.cos(lrot) * 0.06, ly + math.sin(lrot) * 0.06, lz + 0.68), (0.18, 0.035, 0.035), bevel=0.005, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, lrot))
        add_quad_sphere(bm_story, (arm_x, arm_y, lz + 0.59), (0.062, 0.062, 0.080), subdiv=1, mat_idx=2)
        add_cylinder(bm_story, (arm_x, arm_y, lz + 0.67), 0.078, 0.015, 0.055, segs=8, mat_idx=1)

    # Cozy supply barrels & wooden ingredient crates tucked beside Bakery, Bistro & Windmill
    crate_spots = [
        (-1.1, -2.0), (-2.4, -1.9), (2.9, -1.9), (1.7, -2.1), (5.6, 2.9), (-1.4, 4.9),
    ]
    for ci, (cx, cy) in enumerate(crate_spots):
        cz = max(0.0, grid.sample_bilinear_height(cx, cy))
        add_beveled_box(bm_story, (cx, cy, cz + 0.10), (0.20, 0.20, 0.20), bevel=0.014, segments=1, mat_idx=3, rot_euler=(0.0, 0.0, ci * 0.6))
        add_cylinder(bm_story, (cx + 0.22, cy + 0.06, cz + 0.11), 0.095, 0.090, 0.22, segs=10, mat_idx=0)
        add_cylinder(bm_story, (cx + 0.22, cy + 0.06, cz + 0.11), 0.098, 0.098, 0.03, segs=10, mat_idx=1)

    # Stone stepping stones gracefully bridging the wooden road start near (-5.0, 0.8) toward 1-1!
    for si, (sx, sy) in enumerate([(-5.2, 1.3), (-4.6, 1.05), (-4.0, 0.82), (-3.4, 0.62)]):
        sz = max(0.0, grid.sample_bilinear_height(sx, sy))
        add_cylinder(bm_story, (sx, sy, sz + 0.02), 0.24, 0.21, 0.055, segs=7, mat_idx=4, rot_euler=(0.0, 0.0, si * 0.9))

    # Cute wooden village directional signpost at crossroads (-3.5, 1.65)
    sp_z = max(0.0, grid.sample_bilinear_height(-3.5, 1.65))
    add_cylinder(bm_story, (-3.5, 1.65, sp_z + 0.30), 0.04, 0.035, 0.64, segs=8, mat_idx=0)
    add_beveled_box(bm_story, (-3.38, 1.65, sp_z + 0.50), (0.34, 0.03, 0.11), bevel=0.006, segments=1, mat_idx=3, rot_euler=(0.0, 0.0, 0.22))
    add_beveled_box(bm_story, (-3.62, 1.65, sp_z + 0.38), (0.32, 0.03, 0.10), bevel=0.006, segments=1, mat_idx=3, rot_euler=(0.0, 0.0, -0.35))

    finalize_mesh("SM_W1_StorytellingMicroProps", bm_story, [m_lamp_wood, m_lamp_brass, m_lamp_glow, m_crate_wood, m_stone_step], col_arch, uv_scale=2.0)

    # Low wildflower meadow tufts (tiny colorful blossoms breaking up open green grass like Tiny Glade!)
    rng_wf = random.Random(777)
    m_wf_y = get_or_create_material("MAT_WM_Flower_Yellow", "#FFE066", "foliage")
    m_wf_p = get_or_create_material("MAT_WM_Flower_Pink", "#F59EBB", "foliage")
    m_wf_w = get_or_create_material("MAT_WM_Flower_White", "#FFF8E8", "foliage")
    m_wf_g = get_or_create_material("MAT_WM_Leaf_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")
    bm_wf = bmesh.new()
    for wi in range(65):
        wx = rng_wf.uniform(-9.8, 7.2)
        wy = rng_wf.uniform(-4.8, 5.2)
        if grid.sample(wx, wy)[0] != 1:
            continue
        if grid.near_road_or_stage(wx, wy, road_pad=1.05, stage_pad=1.75):
            continue
        # Keep clear of TitleSign center (-2.7, -1.2)
        if math.hypot(wx + 2.7, wy + 1.2) < 1.8:
            continue
        wz = max(0.0, grid.sample_bilinear_height(wx, wy))
        mi = wi % 3
        for bi in range(3):
            ox = rng_wf.uniform(-0.18, 0.18)
            oy = rng_wf.uniform(-0.18, 0.18)
            add_quad_sphere(bm_wf, (wx + ox, wy + oy, wz + 0.025), (0.075, 0.075, 0.042), subdiv=1, mat_idx=3)
            add_quad_sphere(bm_wf, (wx + ox, wy + oy, wz + 0.065), (0.042, 0.042, 0.032), subdiv=1, mat_idx=mi)
    finalize_mesh("SM_W1_MeadowWildflowers", bm_wf, [m_wf_y, m_wf_p, m_wf_w, m_wf_g], col_foliage, uv_scale=2.0)

    # Sculpted fluffy diorama clouds framing W1 cloud terrace (1-5 & 1-6)
    w1_clouds = [
        (-11.5, -11.5, 0.85, (2.2, 1.6, 0.85)),
        (-8.2, -11.8, 1.05, (2.4, 1.7, 0.90)),
        (-5.4, -8.8, 1.25, (2.1, 1.5, 0.82)),
        (-2.2, -6.2, 1.35, (1.9, 1.4, 0.78)),
    ]
    for idx, (cx, cy, cz, sc) in enumerate(w1_clouds):
        build_sculpted_cloud(f"SM_W1_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=400 + idx)

    # Moored Hot Air Balloon hero prop beside 1-6!
    build_hot_air_balloon("W1_SkyBalloon", col_anim, loc=(-1.4, -7.8, 1.60), scale=0.92, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w1_balloon", "biome": "world1_grassland", "pos": [-1.4, -7.8, 1.60], "asset": "hot_air_balloon"})


def find_safe_land_spot(grid, x, y, max_r=5.5, pad_road=1.45, pad_stage=2.15, require_footprint=0.55):
    """Snap (x, y) to the nearest solid kind==1 land cell with full footprint support & zero road/stage collision!"""
    def is_ok(px, py):
        if grid.sample(px, py)[0] != 1:
            return False
        if require_footprint > 0.0:
            for dx in (-require_footprint, require_footprint):
                for dy in (-require_footprint, require_footprint):
                    if grid.sample(px + dx, py + dy)[0] != 1:
                        return False
        return not grid.near_road_or_stage(px, py, road_pad=pad_road, stage_pad=pad_stage)

    if is_ok(x, y):
        return (x, y, grid.sample_bilinear_height(x, y))
    for r in (0.6, 1.2, 1.8, 2.5, 3.3, 4.2, max_r):
        steps = 16
        for i in range(steps):
            a = (i / steps) * math.pi * 2.0
            cx, cy = x + math.cos(a) * r, y + math.sin(a) * r
            if is_ok(cx, cy):
                return (cx, cy, grid.sample_bilinear_height(cx, cy))
    return None


def build_all_other_worlds_and_beach(grid, col_arch, col_foliage, col_anim, col_beach_terrain, layout_records, tex_dir):
    """Build Worlds 1(south), 2, 3, 4, 5/7, 6/8, AND the brand-new Beach Archipelago!"""

    # --- WORLD 1 SOUTH COASTAL VILLAGE (near 1-2, 1-3, 1-4) ---
    w1_south_houses = [
        (5.5, -11.2, 0.4, "wall_cream", "roof_terracotta", "gable", "awning_red"),
        (-1.8, -16.8, -0.2, "wall_sage", "roof_slate", "hip", "awning_mint"),
        (-14.2, -18.2, 0.3, "wall_plaster_warm", "roof_terracotta", "gable", "awning_blue"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs, ak) in enumerate(w1_south_houses):
        spot = find_safe_land_spot(grid, hx, hy)
        if not spot:
            continue
        sx, sy, hz = spot
        build_stylized_building(f"SM_W1S_House{idx}_", col_arch, loc=(sx, sy, hz), rot_z=rot, width=1.15, depth=0.95, wall_h=0.58, roof_h=0.38, wall_key=wk, roof_key=rk, awning_key=ak, roof_style=rs, base_embed=0.08, tex_dir=tex_dir)
        layout_records.append({"id": f"w1s_house_{idx}", "biome": "world1_grassland", "pos": [round(sx, 2), round(sy, 2), round(hz, 3)], "asset": rs})

    # --- WORLD 2: SKY PENINSULA & CRYSTAL MINES ---
    w2_clouds = [
        (-41.5, 4.8, 0.72, (2.6, 1.8, 0.95)),
        (-46.8, 6.8, 0.80, (2.8, 2.0, 1.05)),
        (-52.8, 7.2, 0.75, (2.5, 1.9, 0.95)),
        (-45.2, 0.8, 0.65, (2.3, 1.6, 0.85)),
        (-51.8, 2.4, 0.70, (2.4, 1.7, 0.90)),
    ]
    for idx, (cx, cy, cz, sc) in enumerate(w2_clouds):
        build_sculpted_cloud(f"SM_W2_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=500 + idx)
    # Sky Peninsula Hot Air Balloon + Golden Astrolabe Sky Beacons framing 2-2/2-3!
    build_hot_air_balloon("W2_SkyBalloon", col_anim, loc=(-43.8, 5.4, 1.45), scale=0.95, tex_dir=tex_dir)
    for ai, (ax, ay) in enumerate([(-43.6, 1.8), (-48.2, 5.6)]):
        az = max(0.65, grid.sample_bilinear_height(ax, ay))
        build_astrolabe_arch(f"SM_W2_SkyPillar_{ai}", col_arch, loc=(ax, ay, az), rot_z=ai * 0.7, scale=0.88, tex_dir=tex_dir)

    spot_m = find_safe_land_spot(grid, -52.2, -13.6, pad_road=1.1, pad_stage=1.8, require_footprint=0.3)
    if spot_m:
        mx, my, h_m = spot_m
        build_minehead_landmark("SM_W2_Minehead", col_arch, loc=(mx, my, h_m), rot_z=0.55, scale=1.25, tex_dir=tex_dir)
        layout_records.append({"id": "landmark_w2_minehead", "biome": "world2_skymine", "pos": [round(mx, 2), round(my, 2), round(h_m, 3)], "asset": "minehead"})

    spot_mc = find_safe_land_spot(grid, -45.5, -2.5)
    if spot_mc:
        build_stylized_building("SM_W2_MineCabin_", col_arch, loc=(spot_mc[0], spot_mc[1], spot_mc[2]), rot_z=-0.4, width=1.1, depth=0.88, wall_h=0.52, roof_h=0.36, wall_key="wall_ochre", roof_key="roof_terracotta_dark", trim_key="mine_timber", roof_style="gable", has_awning=False, base_embed=0.08, tex_dir=tex_dir)

    w2_crystals = [
        (-46.2, -5.8, "crystal_cyan", 1.15), (-50.8, -5.2, "crystal_emerald", 1.05),
        (-47.4, -9.8, "crystal_cyan", 1.25), (-52.4, -10.5, "crystal_emerald", 1.20),
        (-56.2, -11.8, "crystal_cyan", 1.35), (-53.5, -14.0, "crystal_emerald", 1.10),
    ]
    for idx, (cx, cy, ck, sc) in enumerate(w2_crystals):
        spot = find_safe_land_spot(grid, cx, cy, pad_road=1.2, pad_stage=1.9, require_footprint=0.25)
        if not spot:
            continue
        sx, sy, cz = spot
        build_crystal_cluster(f"SM_W2_Crystal_{idx}", col_foliage, loc=(sx, sy, cz - 0.04), scale=sc, seed=550 + idx, crystal_key=ck)
        build_stylized_rock(f"SM_W2_Rock_{idx}", col_foliage, loc=(sx + 0.45, sy - 0.35, cz - 0.05), scale=(0.55, 0.45, 0.36), seed=580 + idx, rock_key="mine_rock", mossy=False, tex_dir=tex_dir)

    # --- WORLD 3: EMERALD FOREST & WINDING RIVER ---
    # Grand arched wooden timber bridge with guardrails & glowing bridge lanterns entering 3-1!
    build_arched_timber_bridge("SM_W3_EntryTimberBridge", col_arch, start_xyz=(10.55, 12.60, 0.14), end_xyz=(12.65, 13.72, 0.60), width=1.48, arch_h=0.22, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w3_entry_bridge", "biome": "world3_forest", "pos": [11.6, 13.16, 0.37], "asset": "arched_timber_bridge"})

    spot_mill = find_safe_land_spot(grid, 25.2, 8.6, pad_road=1.2, pad_stage=2.0, require_footprint=0.35)
    if spot_mill:
        build_waterwheel_mill("W3_RiverMill", col_anim, loc=(spot_mill[0], spot_mill[1], spot_mill[2]), rot_z=0.35, scale=1.22, tex_dir=tex_dir)
        layout_records.append({"id": "landmark_w3_waterwheel", "biome": "world3_forest", "pos": [round(spot_mill[0], 2), round(spot_mill[1], 2), round(spot_mill[2], 3)], "asset": "waterwheel_mill"})

    w3_cottages = [
        (14.5, 14.8, 0.3, "wall_plaster_warm", "roof_forest", "gable"),
        (19.6, 13.0, -0.5, "wall_cream", "roof_terracotta", "hip"),
        (31.2, 4.4, 0.7, "wall_sage", "roof_slate", "gable"),
        (29.8, 18.8, -0.2, "wall_cream", "roof_cobalt", "hip"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate(w3_cottages):
        spot = find_safe_land_spot(grid, hx, hy)
        if not spot:
            continue
        build_stylized_building(f"SM_W3_Cottage{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.12, depth=0.90, wall_h=0.54, roof_h=0.38, wall_key=wk, roof_key=rk, awning_key="awning_mint", roof_style=rs, base_embed=0.08, tex_dir=tex_dir)
    # Lush alpine pine grove, mossy boulders, village well & flower bushes around 3-1..3-4!
    for pi, (px, py, psc) in enumerate([
        (13.8, 11.4, 1.15), (16.5, 10.6, 1.25), (18.2, 16.0, 1.20), (15.0, 16.4, 1.05),
        (21.5, 11.5, 1.10), (12.8, 15.2, 1.12), (20.4, 15.6, 1.22), (23.8, 12.2, 1.18),
    ]):
        spot = find_safe_land_spot(grid, px, py, max_r=3.0, pad_road=1.2, pad_stage=2.0, require_footprint=0.25)
        if spot:
            build_pine_tree(f"SM_W3_HeroPine_{pi}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.03), scale=psc, seed=610 + pi, pine_key="forest_pine_dark", tip_key="forest_pine_tip", tex_dir=tex_dir)
    spot_w3w = find_safe_land_spot(grid, 17.5, 11.8, max_r=3.0, pad_road=1.15, pad_stage=1.8, require_footprint=0.25)
    if spot_w3w:
        build_village_well("SM_W3_Well", col_arch, loc=(spot_w3w[0], spot_w3w[1], spot_w3w[2] - 0.02), scale=0.92, tex_dir=tex_dir)
    for bi, (bx, by) in enumerate([(14.2, 13.0), (18.4, 12.2), (16.8, 14.8), (21.0, 13.8)]):
        spot = find_safe_land_spot(grid, bx, by, max_r=2.5, pad_road=1.1, pad_stage=1.7, require_footprint=0.2)
        if spot:
            build_bush_or_flower_cluster(f"SM_W3_Bush_{bi}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.02), scale=0.95, seed=640 + bi, with_flowers=True, flower_hex="#FFE07D", tex_dir=tex_dir)
    # River fishing pier, lotus lily pads & moored boat near 3-5
    build_wooden_pier("SM_W3_RiverPier", col_arch, loc=(32.0, 11.4, -0.02), rot_z=0.4, length=2.2, width=0.85, tex_dir=tex_dir)
    build_pond_lilies("SM_W3_RiverLilies", col_foliage, loc=(29.4, 11.2, -0.10), seed=649, scale=1.1)
    build_moored_boat("W3_RiverBoat", col_anim, loc=(30.4, 12.6, -0.10), rot_z=0.9, scale=0.85, hull_key="beach_boat_yellow", tex_dir=tex_dir)

    # --- WORLD 4: TWILIGHT MARSH & LANTERN SUSHI CITY ---
    spot_torii = find_safe_land_spot(grid, -26.8, -18.8, pad_road=0.9, pad_stage=1.8, require_footprint=0.3)
    if spot_torii:
        build_sushi_torii_and_lanterns("SM_W4_ToriiGate", col_arch, loc=(spot_torii[0], spot_torii[1], spot_torii[2]), rot_z=0.45, scale=1.18, tex_dir=tex_dir)
        layout_records.append({"id": "landmark_w4_torii", "biome": "world4_marsh", "pos": [round(spot_torii[0], 2), round(spot_torii[1], 2), round(spot_torii[2], 3)], "asset": "sushi_torii"})

    # Warm glowing Japanese Stone Tōrō Lanterns lining World 4 Sushi City & Marsh!
    for li, (lx, ly) in enumerate([(-24.2, -17.5), (-37.0, -23.0), (-33.5, -24.2), (-42.2, -26.4), (-46.5, -32.0), (-38.2, -37.2)]):
        spot = find_safe_land_spot(grid, lx, ly, max_r=3.5, pad_road=1.1, pad_stage=1.7, require_footprint=0.25)
        if spot:
            build_stone_toro_lantern(f"SM_W4_Toro_{li}", col_arch, loc=(spot[0], spot[1], spot[2] - 0.02), scale=1.08, tex_dir=tex_dir)
    # Floating lotus lily pads near W4 marsh shore
    for li, (lx, ly) in enumerate([(-34.8, -19.2), (-40.8, -28.0)]):
        build_pond_lilies(f"SM_W4_MarshLilies_{li}", col_foliage, loc=(lx, ly, -0.11), seed=675 + li, scale=1.15)

    # Curved-eave Pagoda Sushi Pavilions strictly snapped onto solid kind==1 land!
    w4_pagodas = [
        (-22.2, -18.2, 0.25, "wall_plaster_warm", "marsh_pagoda_roof"),
        (-40.2, -23.0, -0.35, "wall_coral", "marsh_pagoda_roof"),
        (-49.5, -34.2, 0.50, "wall_cream", "roof_slate"),
        (-38.6, -40.2, -0.20, "wall_plaster_warm", "marsh_pagoda_roof"),
        (-45.8, -29.8, 0.15, "wall_ochre", "roof_teal"),
    ]
    for idx, (hx, hy, rot, wk, rk) in enumerate(w4_pagodas):
        spot = find_safe_land_spot(grid, hx, hy, max_r=5.0, pad_road=1.5, pad_stage=2.2, require_footprint=0.75)
        if not spot:
            continue
        build_stylized_building(f"SM_W4_Pagoda{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.18, depth=1.02, wall_h=0.56, roof_h=0.42, wall_key=wk, roof_key=rk, trim_key="marsh_pagoda_red", awning_key="awning_red", roof_style="pagoda", has_chimney=False, base_embed=0.08, tex_dir=tex_dir)

    # Giant Bioluminescent Swamp Mushrooms strictly on solid bog ground!
    w4_mush = [
        (-36.2, -22.8, 1.25), (-41.5, -26.0, 1.25), (-44.5, -24.8, 1.35),
        (-49.2, -28.6, 1.30), (-45.6, -38.8, 1.20), (-39.0, -25.8, 1.15),
    ]
    for idx, (mx, my, sc) in enumerate(w4_mush):
        spot = find_safe_land_spot(grid, mx, my, max_r=4.5, pad_road=1.25, pad_stage=2.0, require_footprint=0.45)
        if not spot:
            continue
        build_giant_mushroom_cluster(f"SM_W4_Mushroom_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=650 + idx)

    # --- WORLD 5 / WORLD 7: ARCANE HIGHLANDS & RED MESA ---
    # Build a dramatic sculpted floating magical stone-and-cloud sky pedestal beneath the Wizard Spire!
    wiz_x, wiz_y, wiz_z = -9.8, 25.4, 0.62
    m_wiz_rock = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wiz_grass = get_or_create_material("MAT_WM_Leaf_foliage_mid", PALETTE_HEX["foliage_mid"], "foliage", tex_dir, "T_WM_Foliage")
    bm_wp = bmesh.new()
    add_cylinder(bm_wp, (0.0, 0.0, -0.35), 0.72, 1.75, 0.95, segs=12, mat_idx=0)
    add_cylinder(bm_wp, (0.0, 0.0, 0.14), 1.78, 1.62, 0.22, segs=12, mat_idx=1)
    finalize_mesh("SM_W5_WizardIslandPedestal", bm_wp, [m_wiz_rock, m_wiz_grass], col_arch, loc=(wiz_x, wiz_y, wiz_z - 0.18), uv_scale=0.8)
    build_sculpted_cloud("SM_W5_WizardPedestalCloud", col_foliage, loc=(wiz_x, wiz_y, wiz_z - 0.65), scale=(2.4, 2.2, 0.72), seed=711)
    build_arcane_wizard_spire("W5_WizardAcademy", col_anim, loc=(wiz_x, wiz_y, wiz_z), scale=1.35, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w5_wizard_spire", "biome": "world5_arcane", "pos": [wiz_x, wiz_y, wiz_z], "asset": "arcane_wizard_spire"})

    # Sculpted fluffy cloud cushion directly supporting 5-2 cloud terrace so it feels buoyant and solid!
    build_sculpted_cloud("SM_W5_52_BaseCloud_A", col_foliage, loc=(-6.2, 20.6, 0.25), scale=(3.4, 2.8, 0.70), seed=741)
    build_sculpted_cloud("SM_W5_52_BaseCloud_B", col_foliage, loc=(-4.2, 21.6, 0.28), scale=(2.8, 2.2, 0.65), seed=742)

    w5_houses = [
        (-8.2, 14.8, 0.2, "wall_cream", "wizard_roof", "hip"),
        (3.8, 22.0, -0.4, "wall_plaster_warm", "roof_plum", "gable"),
        (1.6, 32.0, 0.1, "wall_ochre", "roof_terracotta", "dome"),
        (-11.4, 33.4, 0.5, "wall_cream", "wizard_roof", "gable"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate(w5_houses):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.5, pad_road=1.4, pad_stage=2.1, require_footprint=0.55)
        if not spot:
            continue
        build_stylized_building(f"SM_W5_House{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.15, depth=0.94, wall_h=0.58, roof_h=0.42, wall_key=wk, roof_key=rk, awning_key="awning_blue", roof_style=rs, base_embed=0.08, tex_dir=tex_dir)

    for idx, (cx, cy, sc) in enumerate([(-8.5, 14.5, 1.15), (0.8, 24.4, 1.25), (3.8, 30.8, 1.15), (-5.8, 34.4, 1.20), (-12.5, 33.6, 1.25)]):
        spot = find_safe_land_spot(grid, cx, cy, max_r=4.0, pad_road=1.25, pad_stage=2.0, require_footprint=0.35)
        if not spot:
            continue
        build_crystal_cluster(f"SM_W5_Amethyst_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=720 + idx, crystal_key="crystal_amethyst")
    for idx, (cx, cy, cz, sc) in enumerate([(-1.2, 20.5, 0.62, (2.2, 1.6, 0.85)), (-3.8, 28.5, 0.78, (2.4, 1.8, 0.90)), (2.8, 31.8, 0.85, (2.2, 1.6, 0.82))]):
        build_sculpted_cloud(f"SM_W5_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=750 + idx)

    # --- WORLD 6 / WORLD 8: STARLIGHT CLOUD REACH & COSMIC OBSERVATORY ---
    spot_obs = find_safe_land_spot(grid, -47.4, 58.6, max_r=4.0, pad_road=1.4, pad_stage=2.0, require_footprint=0.45)
    obs_x, obs_y, h_obs = spot_obs if spot_obs else (-47.4, 58.6, max(0.65, grid.sample_bilinear_height(-47.4, 58.6)))
    build_cosmic_observatory("W6_Observatory", col_anim, loc=(obs_x, obs_y, h_obs), scale=1.40, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w6_observatory", "biome": "world6_cosmos", "pos": [round(obs_x, 2), round(obs_y, 2), round(h_obs, 3)], "asset": "cosmic_observatory"})

    w6_domes = [
        (-36.5, 40.5, 0.2, "wall_sky", "cosmos_dome", "dome"),
        (-46.0, 48.0, -0.3, "wall_plaster_warm", "roof_plum", "dome"),
        (-58.5, 56.2, 0.4, "wall_sky", "cosmos_dome", "dome"),
        (-52.2, 62.5, -0.2, "wall_cream", "wizard_roof", "dome"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate(w6_domes):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.5, pad_road=1.5, pad_stage=2.2, require_footprint=0.55)
        if not spot:
            continue
        build_stylized_building(f"SM_W6_Dome{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.18, depth=1.06, wall_h=0.56, roof_h=0.46, wall_key=wk, roof_key=rk, trim_key="brass_gold", awning_key="awning_blue", roof_style=rs, has_awning=False, has_chimney=False, base_embed=0.08, tex_dir=tex_dir)

    for idx, (cx, cy, sc) in enumerate([(-35.2, 39.2, 1.25), (-49.2, 46.8, 1.30), (-57.5, 52.5, 1.25), (-60.0, 59.5, 1.35), (-45.5, 61.5, 1.20)]):
        spot = find_safe_land_spot(grid, cx, cy, max_r=4.0, pad_road=1.45, pad_stage=2.15, require_footprint=0.45)
        if not spot:
            continue
        build_crystal_cluster(f"SM_W6_StarCrystal_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=820 + idx, crystal_key="crystal_cyan")
    # Golden Brass Astrolabe Star Pillars framing World 6 Observatory & 6-2/6-3!
    for ai, (ax, ay) in enumerate([(-49.6, 55.2), (-45.6, 55.6), (-48.4, 51.0), (-36.0, 37.8), (-55.8, 56.5)]):
        spot = find_safe_land_spot(grid, ax, ay, max_r=3.5, pad_road=1.30, pad_stage=1.95, require_footprint=0.30)
        if spot:
            build_astrolabe_arch(f"SM_W6_Astrolabe_{ai}", col_arch, loc=(spot[0], spot[1], spot[2] - 0.02), rot_z=ai * 0.6, scale=0.95, tex_dir=tex_dir)
    for idx, (cx, cy, cz, sc) in enumerate([(-39.5, 39.2, 0.45, (2.6, 1.9, 0.95)), (-42.2, 53.0, 0.78, (2.5, 1.8, 0.90)), (-53.5, 57.0, 0.95, (2.8, 2.0, 1.00)), (-61.5, 52.0, 0.85, (2.4, 1.7, 0.88))]):
        build_sculpted_cloud(f"SM_W6_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=850 + idx)

    # --- INTER-WORLD CAUSEWAY FRAMING (Trees & Lantern Milestones along Castle-to-W2/W4/W6 highways!) ---
    causeway_trees = [
        (-13.8, 1.8, "oak"), (-17.2, 0.6, "cherry"), (-21.0, -0.4, "pine"), (-25.0, -3.5, "oak"),
        (-13.2, 7.6, "cherry"), (-16.8, 11.4, "pine"), (-20.8, 15.6, "oak"), (-25.2, 20.5, "pine"),
        (-13.4, -3.6, "oak"), (-16.4, -7.8, "cherry"), (-19.6, -11.5, "pine"), (-23.2, -13.8, "oak"),
    ]
    for ci, (cx, cy, sp) in enumerate(causeway_trees):
        spot = find_safe_land_spot(grid, cx, cy, max_r=3.2, pad_road=1.35, pad_stage=2.0, require_footprint=0.25)
        if not spot:
            continue
        if sp == "pine":
            build_pine_tree(f"SM_Causeway_Pine_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.03), scale=1.08, seed=870 + ci, tex_dir=tex_dir)
        elif sp == "cherry":
            build_broadleaf_tree(f"SM_Causeway_Cherry_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.03), scale=1.02, seed=870 + ci, foliage_key="blossom_deep", foliage_hi_key="blossom_pink", tex_dir=tex_dir)
        else:
            build_broadleaf_tree(f"SM_Causeway_Oak_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.03), scale=1.05, seed=870 + ci, tex_dir=tex_dir)

    # --- BRAND-NEW BEACH ARCHIPELAGO (framing all 13 beach stages in X[18..42] Y[-38..-24]!) ---
    m_sand_terrain = get_or_create_material("MAT_WM_Terrain_BeachSand", PALETTE_HEX["beach_sand"], "sand", tex_dir, "T_WM_SandBeach")

    beach_islets = [
        # (name, cx, cy, rx, ry, top_z, grass_cap, seed) — cleanly clear of ALL 13 beach beacons!
        ("SM_Beach_Islet_NW_Gateway",   13.6, -28.8, 3.0, 3.4, 0.52, True,  901),
        ("SM_Beach_Islet_North_Cove",   26.0, -18.8, 4.6, 2.2, 0.58, True,  902),
        ("SM_Beach_Islet_NE_Tiki",      38.5, -18.6, 4.3, 2.3, 0.62, True,  903),
        ("SM_Beach_Islet_Center_Reef",  29.9, -29.8, 1.55, 1.25, 0.36, False, 904),
        ("SM_Beach_Islet_SW_Lagoon",    15.2, -39.8, 3.6, 2.8, 0.55, True,  905),
        ("SM_Beach_Islet_South_Atoll",  29.5, -43.4, 5.2, 2.4, 0.60, True,  906),
        ("SM_Beach_Islet_SE_Lighthouse",48.4, -36.5, 3.8, 4.8, 0.78, True,  907),
    ]

    for iname, ix, iy, rx, ry, tz, has_grass, iseed in beach_islets:
        rng = random.Random(iseed)
        bm = bmesh.new()
        # Sculpted multi-ring organic sandbar islet sloping from z=-0.85 underwater up to tz
        # (Underwater skirt triggers crisp animated white shoreline foam in WrmStylizedWater!)
        rings_spec = [
            (1.32, -0.85, "#CFAF74"),
            (1.06, -0.16, "#E3C78C"),
            (0.84,  0.14, "#F1D89F"),
            (0.58,  tz * 0.85, "#8CC462" if has_grass else "#F1D89F"),
            (0.28,  tz, "#9AD06D" if has_grass else "#F5E2B2"),
        ]
        segs = 20
        ring_verts = []
        ring_cols = []
        for rad_m, rz, chex in rings_spec:
            rv = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                wobble = 1.0 + 0.14 * math.sin(a * 3.0 + iseed) + 0.08 * math.cos(a * 5.0 - iseed * 0.7)
                px = ix + math.cos(a) * rx * rad_m * wobble
                py = iy + math.sin(a) * ry * rad_m * wobble
                rv.append(bm.verts.new((px, py, rz)))
            ring_verts.append(rv)
            ring_cols.append(hex_to_srgb(chex))
        v_top = bm.verts.new((ix, iy, tz + 0.08))
        top_c = ring_cols[-1]

        col_layer = bm.loops.layers.color.new("Color")
        for ri in range(len(ring_verts) - 1):
            c0, c1 = ring_cols[ri], ring_cols[ri + 1]
            for s in range(segs):
                sj = (s + 1) % segs
                f = bm.faces.new((ring_verts[ri][s], ring_verts[ri][sj], ring_verts[ri + 1][sj], ring_verts[ri + 1][s]))
                for li, loop in enumerate(f.loops):
                    cc = c0 if li < 2 else c1
                    loop[col_layer] = (cc[0], cc[1], cc[2], 1.0)
        for s in range(segs):
            sj = (s + 1) % segs
            f = bm.faces.new((ring_verts[-1][s], ring_verts[-1][sj], v_top))
            for loop in f.loops:
                loop[col_layer] = (top_c[0], top_c[1], top_c[2], 1.0)

        finalize_mesh(iname, bm, m_sand_terrain, col_beach_terrain, uv_scale=0.35, sharp_angle_deg=None)
        layout_records.append({"id": iname, "biome": "beach", "pos": [ix, iy, tz], "radius": [rx, ry]})

        # Populate each beach islet with curved coconut palms, parasols & coral rocks!
        n_palms = 3 if rx >= 3.5 else 2
        for pi in range(n_palms):
            pa = (pi / n_palms) * 6.28 + iseed * 0.4
            px = ix + math.cos(pa) * rx * 0.42
            py = iy + math.sin(pa) * ry * 0.42
            build_palm_tree(f"SM_Beach_Palm_{iseed}_{pi}", col_foliage, loc=(px, py, tz * 0.82), scale=rng.uniform(0.95, 1.28), seed=iseed * 10 + pi, tex_dir=tex_dir)
        # Coral reef boulders on beach edge
        for ri in range(2):
            ra = ri * 3.1 + iseed * 0.9
            build_stylized_rock(
                f"SM_Beach_CoralRock_{iseed}_{ri}",
                col_foliage,
                loc=(ix + math.cos(ra) * rx * 0.78, iy + math.sin(ra) * ry * 0.78, 0.02),
                scale=(0.55, 0.44, 0.34),
                seed=iseed * 20 + ri,
                rock_key="beach_coral_pink" if ri == 0 else "rock_warm",
                mossy=False,
                tex_dir=tex_dir,
            )

    # Grand Beach Lighthouse Landmark on SE Headland!
    build_lighthouse_landmark("Beach_Headland", col_anim, loc=(48.4, -37.0, 0.72), scale=1.35, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_beach_lighthouse", "biome": "beach", "pos": [48.4, -37.0, 0.72], "asset": "lighthouse"})

    # Beach Tiki Cabanas & Beach Café on North & South islets
    build_stylized_building("SM_Beach_TikiNorth_", col_arch, loc=(25.8, -18.8, 0.56), rot_z=0.05, width=1.22, depth=0.98, wall_h=0.52, roof_h=0.40, wall_key="wall_cream", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_mint", roof_style="hip", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)
    build_stylized_building("SM_Beach_TikiNE_", col_arch, loc=(38.6, -18.5, 0.60), rot_z=-0.18, width=1.12, depth=0.92, wall_h=0.50, roof_h=0.38, wall_key="wall_coral", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_red", roof_style="hip", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)
    build_stylized_building("SM_Beach_TikiSouth_", col_arch, loc=(29.5, -43.2, 0.58), rot_z=3.14, width=1.26, depth=0.96, wall_h=0.52, roof_h=0.42, wall_key="wall_sky", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_blue", roof_style="hip", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)

    # Wooden Fishing Piers jutting gently into the turquoise lagoon
    build_wooden_pier("SM_Beach_Pier_North", col_arch, loc=(23.6, -20.1, -0.05), rot_z=3.14, length=2.0, width=0.95, tex_dir=tex_dir)
    build_wooden_pier("SM_Beach_Pier_SE", col_arch, loc=(46.2, -33.6, -0.05), rot_z=1.57, length=1.9, width=0.95, tex_dir=tex_dir)

    # Striped Beach Parasols + Giant Sandcastles
    for idx, (px, py, pz, sk) in enumerate([
        (13.6, -27.0, 0.35, "awning_red"),
        (28.0, -19.2, 0.42, "awning_blue"),
        (36.8, -19.2, 0.44, "awning_mint"),
        (16.0, -39.2, 0.38, "awning_red"),
        (31.8, -43.0, 0.42, "awning_blue"),
        (47.4, -33.6, 0.48, "awning_red"),
    ]):
        build_beach_parasol(f"SM_Beach_Parasol_{idx}", col_foliage, loc=(px, py, pz), scale=1.08, stripe_key=sk)

    build_sandcastle_prop("SM_Beach_Sandcastle_1", col_foliage, loc=(29.9, -29.8, 0.36), scale=1.10, tex_dir=tex_dir)
    build_sandcastle_prop("SM_Beach_Sandcastle_2", col_foliage, loc=(27.4, -42.6, 0.45), scale=1.10, tex_dir=tex_dir)

    # Moored Colorful Sailboats bobbing peacefully around the lagoon edges
    for idx, (bx, by, brot, hk) in enumerate([
        (15.2, -23.0, 0.4, "beach_boat_teal"),
        (44.2, -26.5, -0.6, "beach_boat_yellow"),
        (21.5, -40.8, 1.1, "awning_red"),
        (39.0, -40.5, -1.2, "beach_boat_teal"),
    ]):
        build_moored_boat(f"Beach_{idx}", col_anim, loc=(bx, by, -0.14), rot_z=brot, scale=1.05, hull_key=hk, tex_dir=tex_dir)

    # Channel Buoys guiding the food truck from World 1 East Coast into the Beach Lagoon!
    for idx, (bx, by) in enumerate([(11.8, -19.8), (14.6, -21.2), (16.4, -22.2), (43.8, -22.2)]):
        build_channel_buoy(f"Channel_{idx}", col_anim, loc=(bx, by, -0.14), scale=0.92)

    # Warm glowing Bamboo Tiki Torches & Tropical Hibiscus Bushes lighting the Beach Resort!
    tiki_torches = [
        (24.6, -19.5, 0.46), (27.0, -19.5, 0.46),
        (37.5, -19.2, 0.48), (39.7, -19.2, 0.48),
        (28.3, -42.4, 0.46), (30.7, -42.4, 0.46),
        (46.8, -34.8, 0.56), (48.2, -39.0, 0.54),
        (14.5, -28.0, 0.40), (15.2, -38.6, 0.42),
    ]
    for ti, (tx, ty, tz) in enumerate(tiki_torches):
        build_tiki_torch(f"SM_Beach_TikiTorch_{ti}", col_arch, loc=(tx, ty, tz), scale=0.96)
    hibiscus_spots = [
        (24.2, -18.2, 0.46, "#FF6B8A"), (27.6, -18.2, 0.44, "#FFD24C"),
        (37.2, -17.8, 0.48, "#FF6B8A"), (39.8, -17.8, 0.46, "#FFD24C"),
        (12.8, -29.8, 0.42, "#FF6B8A"), (14.4, -40.4, 0.44, "#FFD24C"),
        (28.0, -44.0, 0.46, "#FF6B8A"), (49.4, -35.2, 0.56, "#FFD24C"),
    ]
    for hi, (hx, hy, hz, hcol) in enumerate(hibiscus_spots):
        build_bush_or_flower_cluster(f"SM_Beach_Hibiscus_{hi}", col_foliage, loc=(hx, hy, hz), scale=0.92, seed=940 + hi, foliage_key="beach_palm_frond", with_flowers=True, flower_hex=hcol, tex_dir=tex_dir)


# ---------------------------------------------------------------------------
# Phase 4: Deterministic Ecological Biome Scatter (Section 9)
# ---------------------------------------------------------------------------
def scatter_biome_flora(grid, col_foliage, layout_records, tex_dir, vertical_slice_only=False):
    """Deterministic Poisson-like ecological scatter on kind==1 land cells avoiding roads & stages."""
    rng = random.Random(20261128)
    placed_pts = []

    # Candidate land cells (stride 2m for balanced diorama density without cluttering camera!)
    for iy in range(1, grid.ny - 1, 2):
        by = grid.min_y + iy * grid.step
        for ix in range(1, grid.nx - 1, 2):
            bx = grid.min_x + ix * grid.step
            if vertical_slice_only and not (-12.5 <= bx <= 10.5 and -10.5 <= by <= 7.5):
                continue
            # Home valley immediate core already hand-curated!
            if -10.5 <= bx <= 8.5 and -5.5 <= by <= 6.2:
                continue

            k, h = grid.sample(bx, by)
            if k != 1:
                continue
            # Jitter slightly inside cell
            jx = bx + rng.uniform(-0.65, 0.65)
            jy = by + rng.uniform(-0.65, 0.65)
            if grid.sample(jx, jy)[0] != 1:
                continue
            if grid.near_road_or_stage(jx, jy, road_pad=1.65, stage_pad=2.45):
                continue

            biome = classify_biome(jx, jy)
            min_sep = 2.5 if biome == "world3_forest" else 3.2
            if any((jx - px) ** 2 + (jy - py) ** 2 < min_sep * min_sep for px, py in placed_pts):
                continue

            # Ecological density probability per biome
            prob = {
                "world1_grassland": 0.42,
                "world2_skymine": 0.24,
                "world3_forest": 0.62,
                "world4_marsh": 0.36,
                "world5_arcane": 0.35,
                "world6_cosmos": 0.22,
                "beach": 0.0,
            }.get(biome, 0.30)
            if rng.random() > prob:
                continue

            placed_pts.append((jx, jy))
            jz = grid.sample_bilinear_height(jx, jy) - 0.03
            idx = len(placed_pts)
            sc = rng.uniform(0.85, 1.25)

            if biome == "world1_grassland":
                roll = rng.random()
                if roll < 0.48:
                    build_broadleaf_tree(f"SM_Scat_W1Oak_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", "foliage_bright", tex_dir)
                elif roll < 0.65:
                    build_broadleaf_tree(f"SM_Scat_W1Cherry_{idx}", col_foliage, (jx, jy, jz), sc * 0.95, 1000 + idx, "blossom_deep", "blossom_pink", tex_dir)
                elif roll < 0.82:
                    build_pine_tree(f"SM_Scat_W1Pine_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "forest_pine_mid", "forest_pine_tip", tex_dir)
                else:
                    build_bush_or_flower_cluster(f"SM_Scat_W1Bush_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", True, "#FFE07D", tex_dir)
            elif biome == "world2_skymine":
                build_stylized_rock(f"SM_Scat_W2Boulder_{idx}", col_foliage, (jx, jy, jz), (0.55 * sc, 0.45 * sc, 0.36 * sc), 1000 + idx, "mine_rock", False, tex_dir)
            elif biome == "world3_forest":
                if rng.random() < 0.68:
                    build_pine_tree(f"SM_Scat_W3Pine_{idx}", col_foliage, (jx, jy, jz), sc * 1.12, 1000 + idx, "forest_pine_dark", "forest_pine_tip", tex_dir)
                else:
                    build_broadleaf_tree(f"SM_Scat_W3Oak_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_dark", "foliage_mid", tex_dir)
            elif biome == "world4_marsh":
                if rng.random() < 0.55:
                    build_broadleaf_tree(f"SM_Scat_W4Willow_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "marsh_bog", "marsh_ground", tex_dir)
                else:
                    build_stylized_rock(f"SM_Scat_W4Rock_{idx}", col_foliage, (jx, jy, jz), (0.5 * sc, 0.42 * sc, 0.30 * sc), 1000 + idx, "marsh_cliff", True, tex_dir)
            elif biome == "world5_arcane":
                if rng.random() < 0.55:
                    build_pine_tree(f"SM_Scat_W5Pine_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "forest_pine_mid", "foliage_bright", tex_dir)
                else:
                    build_bush_or_flower_cluster(f"SM_Scat_W5Bush_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", True, "#C996FF", tex_dir)
            elif biome == "world6_cosmos":
                build_stylized_rock(f"SM_Scat_W6Meteor_{idx}", col_foliage, (jx, jy, jz), (0.52 * sc, 0.46 * sc, 0.35 * sc), 1000 + idx, "cosmos_ground", False, tex_dir)

            layout_records.append({"id": f"scatter_{biome}_{idx}", "biome": biome, "pos": [round(jx, 2), round(jy, 2), round(jz, 2)], "scale": round(sc, 2)})

    print(f"Ecological scatter placed {len(placed_pts)} deterministic flora/rock instances.")


# ---------------------------------------------------------------------------
# Phase 5: Smart Spatial Batching (Cut 3,313 draw calls down to ~60-120!)
# ---------------------------------------------------------------------------
def merge_static_chunks(protected_prefixes):
    """Merge static world meshes by biome + semantic category so Unity draw calls drop dramatically!
    STRICTLY skips:
      - Any object starting with Section 3.1 prefixes ('Far coral house ', 'Blue foreground kiosk ',
        'Forest hut ', 'Forest pennant ')
      - Any object starting with 'WM_Anim_' (animated windmills, waterwheels, lighthouse, boats, buoys, rings!)
    """
    groups = {}
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data or len(obj.data.vertices) == 0:
            continue
        if any(obj.name.startswith(p) for p in protected_prefixes):
            continue
        if obj.name.startswith("WM_Anim_"):
            continue
        # Keep key landmarks addressable by name if helpful, or batch by biome+role
        nl = obj.name.lower()
        mat0 = obj.data.materials[0].name if obj.data.materials and obj.data.materials[0] else "default"
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        cx = sum(v.x for v in corners) / 8.0
        cy = sum(v.y for v in corners) / 8.0
        biome = classify_biome(cx, cy)

        # Keep foliage canopies separate from rigid props so WrmStylizedDiorama wind sway ONLY sways canopies!
        if "_canopy" in nl or "pine" in nl or "palm" in nl or "bush" in nl or "willow" in nl or "cherry" in nl:
            role = "FoliageWind"
        elif "MAT_WM_Terrain" in mat0 or "MAT_WM_Cloud_Terrace" in mat0:
            role = "Terrain"
        elif "MAT_WM_Road" in mat0 or "MAT_WM_Bridge" in mat0 or "MAT_WM_Ramp" in mat0:
            role = "Roads"
        elif "MAT_WM_Cloud_Fluffy" in mat0:
            role = "Clouds"
        elif "MAT_WM_Water" in mat0:
            role = "Water"
        else:
            role = "ArchitectureProps"

        key = (biome, role)
        groups.setdefault(key, []).append(obj)

    col_baked = bpy.data.collections.get("WRM_Chunked_World") or bpy.data.collections.new("WRM_Chunked_World")
    if col_baked.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col_baked)

    merged_count = 0
    for (biome, role), objs in groups.items():
        if len(objs) <= 1:
            continue
        # Join via bpy.ops.object.join inside clean temp_override!
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.hide_viewport = False
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        with bpy.context.temp_override(active_object=objs[0], selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = f"SM_Chunk_{biome}_{role}"
        # Move cleanly into WRM_Chunked_World
        for c in list(joined.users_collection):
            c.objects.unlink(joined)
        col_baked.objects.link(joined)
        merged_count += len(objs)

    print(f"Spatial chunking merged {merged_count} static meshes into {len(groups)} optimized biome chunks; total scene objects={len(bpy.data.objects)}")


# ---------------------------------------------------------------------------
# Phase 6: Export Data Manifests (Section 16.5)
# ---------------------------------------------------------------------------
def write_manifests(data_dir, grid, layout_records, fbx_out, blend_out, tex_dir):
    os.makedirs(data_dir, exist_ok=True)
    header = {
        "schema_version": "1.0.0",
        "units": "meters",
        "source_coord_system": "Blender_RightHanded_ZUp",
        "unity_coord_system": "Unity_LeftHanded_YUp_Via_180Y_Root",
        "transform_rule": "Blender(X,Y,Z) -> UnityWorld(X,Z,Y) under WorldMapDirector localRotation Euler(0,180,0)",
        "rotation_convention": "Euler_XYZ_Radians",
    }

    # 1. world_layout.json
    with open(os.path.join(data_dir, "world_layout.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "seed": 20261128, "instance_count": len(layout_records), "instances": layout_records}, f, ensure_ascii=False, indent=2)

    # 2. stage_anchors.json
    with open(os.path.join(data_dir, "stage_anchors.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "stage_count": len(grid.stages), "spawn_unity": [grid.spawn[0], grid.spawn[2], grid.spawn[1]], "stages": grid.stages}, f, ensure_ascii=False, indent=2)

    # 3. terrain_manifest.json
    g = grid.data["terrainGrid"]
    with open(os.path.join(data_dir, "terrain_manifest.json"), "w", encoding="utf-8") as f:
        json.dump({
            **header,
            "grid_nx": g["nx"],
            "grid_ny": g["ny"],
            "step_m": g["step"],
            "bounds_xy_m": [g["blMinX"], g["blMaxX"], g["blMinY"], g["blMaxY"]],
            "drivable_cells": sum(1 for k in g["kindCodes"] if k > 0),
            "road_cells": sum(1 for k in g["kindCodes"] if k == 2),
            "water_lane_cells": sum(1 for k in g["kindCodes"] if k == 3),
            "shader_spec": "Overcooked/WrmStylizedTerrain (slope triplanar cliffs + world macro meadow + shore wet sand + vertex-color biome tint)",
        }, f, ensure_ascii=False, indent=2)

    # 4. road_graph.json
    road_cells = []
    for iy in range(g["ny"]):
        for ix in range(g["nx"]):
            if g["kindCodes"][iy * g["nx"] + ix] == 2:
                road_cells.append([g["blMinX"] + ix, g["blMinY"] + iy, round(g["heights"][iy * g["nx"] + ix], 3)])
    with open(os.path.join(data_dir, "road_graph.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "road_cell_count": len(road_cells), "stage_count": len(grid.stages), "road_cells_sample": road_cells[:100]}, f, ensure_ascii=False, indent=2)

    # 5. material_manifest.json
    mats_out = []
    for m in bpy.data.materials:
        bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.node_tree else None
        bc = [round(float(x), 4) for x in bsdf.inputs["Base Color"].default_value[:4]] if bsdf else None
        rough = round(float(bsdf.inputs["Roughness"].default_value), 3) if bsdf else 0.5
        metal = round(float(bsdf.inputs["Metallic"].default_value), 3) if bsdf else 0.0
        mats_out.append({"id": m.name, "users": m.users, "linear_base_color": bc, "roughness": rough, "urp_smoothness": round(1.0 - rough, 3), "metallic": metal})
    with open(os.path.join(data_dir, "material_manifest.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "material_count": len(mats_out), "materials": mats_out}, f, ensure_ascii=False, indent=2)

    # 6. asset_manifest.json
    objs_out = []
    total_tris = 0
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data:
            o.data.calc_loop_triangles()
            nt = len(o.data.loop_triangles)
            total_tris += nt
            corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
            objs_out.append({
                "id": o.name,
                "tris": nt,
                "verts": len(o.data.vertices),
                "materials": [m.name for m in o.data.materials if m],
                "bounds_min": [round(min(v[i] for v in corners), 3) for i in range(3)],
                "bounds_max": [round(max(v[i] for v in corners), 3) for i in range(3)],
            })
    with open(os.path.join(data_dir, "asset_manifest.json"), "w", encoding="utf-8") as f:
        json.dump({
            **header,
            "source_blend": os.path.relpath(blend_out, os.path.dirname(data_dir)).replace("\\", "/"),
            "export_fbx": os.path.relpath(fbx_out, os.path.dirname(data_dir)).replace("\\", "/"),
            "license": "Original project assets generated via deterministic bpy scripts",
            "total_meshes": len(objs_out),
            "total_tris": total_tris,
            "meshes": objs_out,
        }, f, ensure_ascii=False, indent=2)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["vertical_slice", "full"], default="full")
    ap.add_argument("--source-blend", required=True)
    ap.add_argument("--wm-json", required=True)
    ap.add_argument("--tex-dir", required=True)
    ap.add_argument("--blend-out", required=True)
    ap.add_argument("--fbx-out", required=True)
    ap.add_argument("--glb-out", default=None)
    ap.add_argument("--data-dir", required=True)
    args = ap.parse_args(argv)

    grid = WorldGrid(args.wm_json)
    bpy.ops.wm.open_mainfile(filepath=args.source_blend)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0

    # 1. Purge prototype boxes, flat open-sea water slabs & cone trees
    purge_prototype_objects(grid)

    # 2. Upgrade all retained terrain slabs, roads, curbs, ramps & bridges
    upgrade_retained_geometry(grid, args.tex_dir)

    # Create clean semantic collections
    def make_col(name):
        c = bpy.data.collections.new(name)
        bpy.context.scene.collection.children.link(c)
        return c

    col_sec31 = make_col("WRM_Section31_GroundedHouses")
    col_arch = make_col("WRM_Architecture_Landmarks")
    col_foliage = make_col("WRM_Vegetation_Nature")
    col_anim = make_col("WRM_Animated_WorldProps")
    col_beach = make_col("WRM_Beach_Archipelago_Terrain")

    layout_records = []

    # 3. Build Home Valley & World 1 Vertical Slice (ALWAYS built in both modes!)
    build_home_valley_slice(grid, col_sec31, col_arch, col_foliage, col_anim, layout_records, args.tex_dir)

    # 4. Build Worlds 2-8 + Beach Archipelago in full mode
    if args.mode == "full":
        build_all_other_worlds_and_beach(grid, col_arch, col_foliage, col_anim, col_beach, layout_records, args.tex_dir)

    # 5. Deterministic ecological scatter
    scatter_biome_flora(grid, col_foliage, layout_records, args.tex_dir, vertical_slice_only=(args.mode == "vertical_slice"))

    # 6. Merge static geometry into optimized biome chunks (strictly preserving Section 3.1 & WM_Anim_!)
    protected = ("Far coral house ", "Blue foreground kiosk ", "Forest hut ", "Forest pennant ")
    merge_static_chunks(protected)

    # Purge orphaned data blocks so .blend & .fbx stay compact and clean
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)

    # Save editable .blend source copy
    os.makedirs(os.path.dirname(os.path.abspath(args.blend_out)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(args.fbx_out)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=args.blend_out)

    # Export Unity FBX with exact verified coordinate & scale settings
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
        colors_type="SRGB",
        path_mode="AUTO",
        embed_textures=False,
    )

    if args.glb_out:
        os.makedirs(os.path.dirname(os.path.abspath(args.glb_out)), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=args.glb_out,
            export_format="GLB",
            use_selection=False,
            export_apply=True,
            export_texcoords=True,
            export_normals=True,
            export_tangents=False,
            export_vertex_color="MATERIAL",
            export_materials="EXPORT",
        )
        print(f"OK {args.glb_out}")

    # Export all Section 16.5 JSON manifests
    write_manifests(args.data_dir, grid, layout_records, args.fbx_out, args.blend_out, args.tex_dir)

    tot_tris = 0
    for o in bpy.data.objects:
        if o.type == "MESH" and o.data:
            o.data.calc_loop_triangles()
            tot_tris += len(o.data.loop_triangles)
    print(f"SUMMARY mode={args.mode} objects={len(bpy.data.objects)} mats={len(bpy.data.materials)} tris={tot_tris} layout_instances={len(layout_records)}")
    print(f"OK {args.fbx_out}")


if __name__ == "__main__":
    main()
