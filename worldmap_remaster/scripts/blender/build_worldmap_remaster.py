"""Master World Map Remaster Pipeline v3 (Blender 5.3 CLI, Deterministic & Seeded).

Upgrades source/Overcooked2_Story_World_Connected_v05_2.blend + worldmap_connected.json into
a dense, handcrafted Premium Stylized Miniature Diorama across ALL 8 Worlds + Beach Archipelago:
  - Surgical collection-aware purge removing 100% of legacy prototype clouds, duplicate flags,
    shoebox shops, raw icospheres, bare sticks, and floating water planes
  - True 3D sculpted terrain: subdivided relief, gentle rolling backdrop hills away from roads,
    deep submerged coastal cliff skirts (zero razor-thin paper cutouts!), and coastal rock rings
  - True 3D roads & bridges: guaranteed upward normals (fixes invisible single-sided ramps!),
    solid thickness, biome-distinct paving, and handcrafted 3D arched bridges across W3/W4/W5
  - Zero barren zones: every peninsula, causeway, island, and biome densely art-directed with
    8 distinct architectural archetypes, large-scale organic trees, 3D meadow grass tufts & props
  - Strictly preserves:
    * All 70 stage positions & worldmap_connected.json drivable grid heights (BFS 70/70)
    * Section 3.1 exact prefixes ('Far coral house ', 'Blue foreground kiosk ', 'Forest hut ',
      'Forest pennant ') and exact -0.040m terrain grounding
    * Unobstructed TitleSign at (-2.7, -1.2) and unobstructed Food Truck showcase plot
    * Clear Beach Lagoon navigation channels (kind=3, 13 beach beacons)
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
    add_grass_tuft_to_bmesh,
    add_quad_sphere,
    assign_box_uvs,
    build_arched_timber_bridge,
    build_astrolabe_arch,
    build_bamboo_grove,
    build_beach_parasol,
    build_broadleaf_tree,
    build_bush_or_flower_cluster,
    build_crystal_cluster,
    build_desert_cactus,
    build_lighthouse_landmark,
    build_market_stall,
    build_moored_boat,
    build_palm_tree,
    build_pine_tree,
    build_pond_lilies,
    build_ringed_mini_planet,
    build_sculpted_cloud,
    build_stone_toro_lantern,
    build_stone_wall_run,
    build_stylized_building,
    build_stylized_rock,
    build_tiki_torch,
    build_village_well,
    build_willow_tree,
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
        self.obstacles = []      # list of (x, y, radius) for buildings, landmarks, bridges, trees
        self.cloud_boxes = []    # list of (minx, maxx, miny, maxy) for cloud terrace decks

    def register_obstacle(self, bx, by, radius=1.35):
        self.obstacles.append((bx, by, radius))

    def hits_obstacle(self, bx, by, extra_r=0.0):
        for ox, oy, r in self.obstacles:
            lim = r + extra_r
            if (bx - ox) ** 2 + (by - oy) ** 2 < lim * lim:
                return True
        return False

    def register_cloud_box(self, minx, maxx, miny, maxy):
        self.cloud_boxes.append((minx, maxx, miny, maxy))

    def is_on_cloud(self, bx, by, pad=0.70):
        for minx, maxx, miny, maxy in self.cloud_boxes:
            if (minx - pad) <= bx <= (maxx + pad) and (miny - pad) <= by <= (maxy + pad):
                return True
        # Explicit sky-cloud terrace safety zones (W1 1-5/1-6, W2 2-2/2-3, W5 5-2/5-5)
        h = self.sample_bilinear_height(bx, by)
        if -12.5 <= bx <= -0.5 and -12.5 <= by <= -5.2 and h > 0.40:
            return True
        if bx <= -38.5 and by >= 0.0 and h > 0.35:
            return True
        if -9.5 <= bx <= -1.0 and 18.0 <= by <= 24.5 and h > 0.40:
            return True
        return False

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

    def near_road_or_stage(self, bx, by, road_pad=1.55, stage_pad=2.35):
        # Clear TitleSign plot (-2.7, -1.2), Forest Hut shifted shelf (-4.6, 4.1),
        # and Truck hero showcase spot (0.1, -2.05) + spawn!
        if math.hypot(bx - (-2.7), by - (-1.2)) < 2.85:
            return True
        if math.hypot(bx - 0.1, by - (-2.05)) < 1.65:
            return True
        if -5.6 <= bx <= -3.7 and 3.2 <= by <= 4.9:
            return True
        if math.hypot(bx - self.spawn[0], by - self.spawn[1]) < 2.15:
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

    def min_dist_to_road_or_protected(self, bx, by):
        """Fast check whether (bx, by) is far enough from roads/stages/protected buildings for gentle hill sculpting."""
        if math.hypot(bx - (-2.7), by - (-1.2)) < 3.6:
            return 0.0
        if math.hypot(bx - (-9.06), by - (-0.91)) < 2.6:
            return 0.0
        if math.hypot(bx - 5.29, by - (-3.50)) < 2.6:
            return 0.0
        if math.hypot(bx - (-4.59), by - 4.10) < 2.8:
            return 0.0
        if math.hypot(bx - (-7.45), by - 4.45) < 3.6:
            return 0.0
        if math.hypot(bx - 0.1, by - (-2.05)) < 2.2:
            return 0.0
        min_d = 99.0
        for st in self.stages:
            d = math.hypot(bx - st["bx"], by - st["by"])
            if d < min_d:
                min_d = d
        if min_d < 2.8:
            return 0.0
        cx = int(round((bx - self.min_x) / self.step))
        cy = int(round((by - self.min_y) / self.step))
        for dy in range(-2, 3):
            for dx in range(-2, 3):
                ix, iy = cx + dx, cy + dy
                if 0 <= ix < self.nx and 0 <= iy < self.ny:
                    k = self.kinds[iy * self.nx + ix]
                    if k == 2:
                        d = math.hypot(dx * self.step, dy * self.step)
                        if d < min_d:
                            min_d = d
        return min_d


def classify_biome(bx, by):
    if 12.0 <= bx <= 52.0 and -46.0 <= by <= -16.0:
        return "beach"
    if bx <= -28.0 and by >= 32.0:
        return "world6_cosmos"
    if -28.0 < bx <= 10.0 and by >= 10.0:
        return "world5_arcane"
    if bx >= 10.0 and by >= -4.0:
        return "world3_forest"
    if bx <= -20.0 and by <= -14.5:
        return "world4_marsh"
    if bx <= -26.0 and -14.5 < by < 32.0:
        return "world2_skymine"
    return "world1_grassland"


def biome_top_srgb(biome, bx, by, bz, nl=""):
    """Vibrant, rich sRGB ground vertex-color tint per biome & elevation."""
    if "red" in nl or "cracked" in nl or "crimson" in nl:
        return hex_to_srgb("#D0624C")
    if "mustard" in nl or ("ochre" in nl and "edge" not in nl) or "desert" in nl or "mine" in nl or "sand border" in nl or "brown cliff" in nl or "brown ridgeline" in nl or "rock face" in nl or "upper step" in nl:
        return hex_to_srgb("#DB9D56")
    if biome == "world1_grassland":
        if bz > 0.45:
            return hex_to_srgb("#9FD864")
        return hex_to_srgb("#7BC250")
    if biome == "world2_skymine":
        if ("cloud" in nl or "sky" in nl) and by > 0.0 and bz > 0.35:
            return hex_to_srgb("#EFF5FC")
        if bx > -35.0:
            return hex_to_srgb("#78BA52")  # East grassy shoreline leading to W2 water!
        return hex_to_srgb("#DA9652")      # Warm golden-ochre canyon sandstone!
    if biome == "world3_forest":
        if by > 16.5 and bz > 0.45:
            return hex_to_srgb("#C9A24E")
        return hex_to_srgb("#509C48")      # Rich emerald woodland!
    if biome == "world4_marsh":
        if "bog" in nl:
            return hex_to_srgb("#407A62")
        return hex_to_srgb("#549674")      # Luminous misty jade marsh!
    if biome == "world5_arcane":
        if by > 31.0 and bx < -6.0:
            return hex_to_srgb("#CE624E")
        if bx > -1.5 and 19.0 < by < 27.0:
            return hex_to_srgb("#D8A054")
        return hex_to_srgb("#68AE58")
    if biome == "world6_cosmos":
        if by > 53.0 and bx < -53.0:
            return hex_to_srgb("#C85A5E")
        if "golden" in nl or (by > 53.0 and bx > -53.0):
            return hex_to_srgb("#7264B2")
        return hex_to_srgb("#5462A4")
    if biome == "beach":
        return hex_to_srgb("#F6DC9E")
    return hex_to_srgb("#7BC250")


# ---------------------------------------------------------------------------
# Phase 1: SURGICAL Collection-Aware Purge (ZERO Leaked Prototype Garbage!)
# ---------------------------------------------------------------------------
def get_obj_collection_name(obj):
    return obj.users_collection[0].name if obj.users_collection else ""


def purge_prototype_objects(grid):
    """Keep ONLY genuine terrain landmasses, inland pond, and drivable roads/ramps/dashes.
    Purge 100% of legacy prototype clouds, duplicate flags, shoebox shops, primitive trees,
    floating spheres, buoys, rafts, deadwood, rails, monoliths, and open-sea flat planes!"""

    terrain_name_tokens = (
        "landmass", "shelf", "plateau", "terrain", "ground", "glen", "saddle", "bog", "marsh",
        "hill", "terrace", "island", "peninsula", "bank", "embankment", "base", "sod", "floor",
        "mainland", "grass", "coast", "cliff", "ledge", "support", "meadow", "waterfront",
        "shore", "sand border", "ridgeline", "rock face", "upper step", "earth profile",
        "cloud tier", "cloud inlet", "land wedge", "ochre skirt", "underlying land",
    )
    water_drop_tokens = (
        "pond lake", "sea", "ocean", "open water", "water plane", "water surface", "water slab",
        "cloud sea", "w2 pond", "w4 pond", "w4 lake", "shoreline pond", "main flowing river",
        "pond beside stop", "visible pond inlet", "3-5 pond", "void blocker", "water cruise",
        "section ocean",
    )

    kept_tags = {}
    to_delete = []

    for obj in list(bpy.data.objects):
        col_name = get_obj_collection_name(obj)
        nl = obj.name.lower()

        if obj.type != "MESH" or not obj.data or len(obj.data.vertices) == 0:
            to_delete.append(obj)
            continue

        # 1. Always drop legacy UI, camera, lighting, vehicle, prototype village/woods/clouds/landmarks!
        if col_name in (
            "CAPTURE_UI_00m28", "MAP_Reference_Anchors", "MAP_Camera", "MAP_Lighting",
            "MAP_Vehicle", "MAP_Woods", "MAP_Village", "MAP_Clouds", "MAP_Landmarks",
        ):
            to_delete.append(obj)
            continue

        # 2. Drop flat open-sea water polygons & floating ocean cruise strips (keep inland Faint pond!)
        if any(k in nl for k in water_drop_tokens):
            to_delete.append(obj)
            continue
        if "faint pond" in nl:
            kept_tags[obj.name] = "pond"
            continue

        # 3. Genuine MAP_Terrain meshes -> KEEP as terrain (or cloud_terrace if cloud platform!)
        if col_name == "MAP_Terrain":
            if any(k in nl for k in ("cloud", "sky plateau")):
                kept_tags[obj.name] = "cloud_terrace"
            else:
                kept_tags[obj.name] = "terrain"
            continue

        # 4. Genuine MAP_Roads meshes -> KEEP as road / ramp / dash (drop raw plank-seam overlays & water cruise!)
        if col_name == "MAP_Roads":
            if any(k in nl for k in ("water cruise", "plank seam", "plank divider", "plank joint")):
                to_delete.append(obj)
                continue
            is_arrow = ("arrow" in nl and "narrow" not in nl)
            if is_arrow or any(k in nl for k in ("dash", "paint", "stripe", "chevron")):
                kept_tags[obj.name] = "dash"
            elif any(k in nl for k in ("ramp", "bridge", "crossing", "plank", "grade")):
                kept_tags[obj.name] = "ramp"
            else:
                kept_tags[obj.name] = "road"
            continue

        # 5. Inside CASTLE * and WORLD * collections:
        #    ONLY keep genuine terrain shelves, road dashes, ramp arrows, and ramp edges;
        #    PURGE 100% of legacy flags, cloud balls, shops, balloons, rockets, planets, buoys, trees, rocks, granite, rails!
        if "granite" in nl:
            to_delete.append(obj)
            continue
        if any(k in nl for k in (
            "flag", "mast", "pennant", "plinth", "base", "balloon", "rocket", "planet",
            "cloud edge", "cloud fringe", "cloud mist", "cloud rim", "border cloud", "tail cloud",
            "shop", "kiosk", "restaurant", "roof", "awning", "facade", "parapet", "fascia",
            "tree", "pine", "spruce", "trunk", "stem", "crown", "canopy", "evergreen", "tuft",
            "deadwood", "branch", "buoy", "raft", "rail", "sleeper", "tie", "cart", "succulent",
            "cactus", "quartz", "crystal", "ore", "lintel", "monolith", "rubble", "boulder",
            "stone", "rock scattering", "shore rock", "outercrop", "rainbow", "switch",
            "pontoon", "castle", "tower", "arch", "battlement", "blue entry strips",
            "plank seam", "plank divider", "plank joint", "evidence note", "album overview",
            "hud", "capture", "reference", "badge", "sculpture",
        )) and not any(k in nl for k in ("sand border", "rock face", "stone ledge", "non-driving shelf", "underlying land", "grass support", "earth profile", "shelf", "plateau", "ridgeline", "bank", "ledge", "inlet", "island", "tier", "wedge", "skirt")):
            to_delete.append(obj)
            continue

        if ("arrow" in nl and "narrow" not in nl) or any(k in nl for k in ("dash", "paint", "chevron", "raised green stripe")):
            kept_tags[obj.name] = "dash"
            continue
        if any(k in nl for k in ("ramp", "bridge", "road", "asphalt", "lane", "exit", "approach", "shoulder", "verge")):
            if "non-driving" not in nl and "support" not in nl and "shelf" not in nl:
                kept_tags[obj.name] = "ramp" if any(k in nl for k in ("ramp", "bridge")) else "road"
                continue
        if any(k in nl for k in terrain_name_tokens):
            if any(k in nl for k in ("cloud", "astral", "space")):
                kept_tags[obj.name] = "cloud_terrace"
            else:
                kept_tags[obj.name] = "terrain"
            continue

        # Anything unmatched in WORLD */CASTLE * is legacy prototype clutter -> PURGE!
        to_delete.append(obj)

    for obj in to_delete:
        bpy.data.objects.remove(obj, do_unlink=True)

    for col in list(bpy.data.collections):
        if len(col.objects) == 0 and len(col.children) == 0:
            bpy.data.collections.remove(col)

    counts = {}
    for v in kept_tags.values():
        counts[v] = counts.get(v, 0) + 1
    print(f"Surgical purge removed {len(to_delete)} legacy prototype objects; kept={counts}")
    return kept_tags


# ---------------------------------------------------------------------------
# Phase 2: True 3D Sculpted Terrain, Submerged Cliff Skirts & 3D Thickened Roads
# ---------------------------------------------------------------------------
def ensure_faces_face_up_and_solidify_road(bm, z_lift=0.018, thickness=0.075, add_curbs=False, mat_top=0, mat_curb=1):
    """Guarantee EVERY open road/ramp quad faces UP (+Z -> ZERO backface-culled missing bridges!)
    and extrude downward into a crisp solid 3D slab with optional raised stone/timber curbs!"""
    bm.normal_update()
    # Flip any face pointing downward so single-sided ramps NEVER vanish in Unity!
    for f in bm.faces:
        if f.normal.z < -0.05:
            f.normal_flip()
    bm.normal_update()

    for v in bm.verts:
        v.co.z += z_lift

    # Assign top material
    for f in bm.faces:
        f.material_index = mat_top

    # Check if mesh is an open flat sheet (most MAP_Roads meshes) -> extrude downward cleanly for 3D thickness!
    boundary_edges = [e for e in bm.edges if e.is_boundary]
    if boundary_edges and len(bm.faces) < 400:
        # Extrude all faces downward slightly so roads sit solidly in terrain with zero gap!
        orig_faces = bm.faces[:]
        res = bmesh.ops.extrude_face_region(bm, geom=orig_faces)
        ext_verts = [g for g in res["geom"] if isinstance(g, bmesh.types.BMVert)]
        ext_faces = [g for g in res["geom"] if isinstance(g, bmesh.types.BMFace)]
        # Move the original faces down to become the solid bottom, keeping extruded top faces clean!
        # Wait: extrude_face_region moves the NEW faces; let's move ext_verts DOWN so top stays at z_lift
        # and reverse the extruded bottom cap so normals point outward!
        for v in ext_verts:
            v.co.z -= thickness
        for f in ext_faces:
            f.material_index = mat_curb
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

        # Add low charming 3D stone/timber curb beading along outer road edges!
        if add_curbs:
            bm.normal_update()
            top_edges = []
            for e in bm.edges:
                if len(e.link_faces) == 2:
                    n0 = e.link_faces[0].normal
                    n1 = e.link_faces[1].normal
                    if (n0.z > 0.7 and abs(n1.z) < 0.4) or (n1.z > 0.7 and abs(n0.z) < 0.4):
                        if e.calc_length() > 0.25:
                            top_edges.append((e.verts[0].co.copy(), e.verts[1].co.copy()))
            for p0, p1 in top_edges[:180]:
                diff = p1 - p0
                elen = math.hypot(diff.x, diff.y)
                if elen < 0.28 or elen > 5.5:
                    continue
                ang = math.atan2(diff.y, diff.x)
                mid = (p0 + p1) * 0.5
                add_beveled_box(bm, (mid.x, mid.y, mid.z + 0.018), (elen + 0.04, 0.095, 0.068), bevel=0.014, segments=1, mat_idx=mat_curb, rot_euler=(0.0, 0.0, ang))


def sculpt_terrain_mass_and_collect_coast(bm, grid, biome, nl, coastal_pts):
    """Turn flat extruded paper-thin polygons into lush, grounded, sculpted miniature diorama islands:
      1. Subdivide coarse top faces cleanly so shading & hills are silky smooth
      2. Extend cliff bases deeply underwater (z <= -0.95) so NO island ever floats like paper!
      3. Add gentle rolling hills on non-road, non-stage outer meadows & backdrop hillsides
      4. Sample outer cliff perimeter points for automatic coastal rock-outcrop framing!
    """
    bm.normal_update()
    # Fix any inverted normals first
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()

    # Record outer perimeter points BEFORE subdivision for coastal cliff boulder placement
    top_z_max = max((v.co.z for v in bm.verts), default=0.0)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            n0, n1 = e.link_faces[0].normal, e.link_faces[1].normal
            if (n0.z > 0.7 and abs(n1.z) < 0.45) or (n1.z > 0.7 and abs(n0.z) < 0.45):
                mid = (e.verts[0].co + e.verts[1].co) * 0.5
                if e.calc_length() > 0.6:
                    coastal_pts.append((mid.x, mid.y, mid.z, biome, nl))

    # If mesh is an open flat sheet (no bottom skirt), extrude downward into a full diorama landmass!
    boundary_edges = [e for e in bm.edges if e.is_boundary]
    has_side_faces = any(abs(f.normal.z) < 0.5 for f in bm.faces)
    if boundary_edges and not has_side_faces:
        for f in bm.faces:
            if f.normal.z < 0:
                f.normal_flip()
        res = bmesh.ops.extrude_face_region(bm, geom=bm.faces[:])
        for g in res["geom"]:
            if isinstance(g, bmesh.types.BMVert):
                g.co.z = min(g.co.z - 0.85, -0.95)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])

    # Deepen existing shallow cliff bottoms underwater so coastlines ALWAYS meet the turquoise sea cleanly!
    bm.normal_update()
    z_vals = [v.co.z for v in bm.verts]
    z_min_cur = min(z_vals) if z_vals else 0.0
    z_max_cur = max(z_vals) if z_vals else 0.0
    if z_max_cur - z_min_cur > 0.08:
        for v in bm.verts:
            if v.co.z <= z_min_cur + 0.08 and v.co.z < top_z_max - 0.12:
                # Sink cliff skirt cleanly underwater (keep sky cloud platforms thick ~0.65m rather than seabed)
                if "cloud" not in nl:
                    v.co.z = min(v.co.z, -0.95)

    # Subdivide long coarse edges (2 passes up to ~1.6m edge length) for smooth organic gradients & hills
    for thresh in (3.2, 1.8):
        if len(bm.verts) >= 1600:
            break
        long_edges = [e for e in bm.edges if e.calc_length() > thresh]
        if long_edges:
            bmesh.ops.subdivide_edges(bm, edges=long_edges, cuts=1, use_grid_fill=True)

    bm.normal_update()

    # Subtle gentle rolling miniature meadow hills ONLY on safe non-road, non-stage, non-house grass!
    if "cloud" not in nl and "astral" not in nl and biome != "world6_cosmos":
        for v in bm.verts:
            # Only lift upper surface vertices (never cliff bases or overhanging edges)
            if v.co.z < top_z_max - 0.25:
                continue
            avg_nz = sum(f.normal.z for f in v.link_faces) / max(1, len(v.link_faces))
            if avg_nz < 0.82:
                continue
            d_safe = grid.min_dist_to_road_or_protected(v.co.x, v.co.y)
            if d_safe > 2.3:
                blend = min(1.0, (d_safe - 2.3) / 3.2)
                wave = 0.5 + 0.5 * math.sin(v.co.x * 0.24 + 0.7) * math.cos(v.co.y * 0.22 - 0.5)
                hill = (0.14 + 0.36 * wave) * blend
                v.co.z += hill

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bm.normal_update()


def upgrade_retained_geometry(grid, kept_tags, tex_dir):
    """Upgrade every retained terrain, cloud terrace, road, bridge, ramp & dash mesh."""
    m_terrain = get_or_create_material("MAT_WM_Terrain_Main", PALETTE_HEX["grass_base"], "grass", tex_dir, "T_WM_Grass")
    m_cloud_plat = get_or_create_material("MAT_WM_Cloud_Terrace", PALETTE_HEX["cloud_top"], "cloud")
    m_star_deck = get_or_create_material("MAT_WM_Star_Deck", "#646EB4", "rock", tex_dir, "T_WM_StarStone")
    m_cloud_gold = get_or_create_material("MAT_WM_Cloud_GoldRim", PALETTE_HEX["cloud_gold_rim"], "brass")
    m_road_cobble = get_or_create_material("MAT_WM_Road_Cobble", PALETTE_HEX["road_asphalt"], "road", tex_dir, "T_WM_CobbleRoad")
    m_road_curb = get_or_create_material("MAT_WM_Road_Curb", PALETTE_HEX["road_curb"], "rock", tex_dir, "T_WM_StoneBrick")
    m_road_dirt = get_or_create_material("MAT_WM_Road_Dirt", PALETTE_HEX["road_dirt"], "soil", tex_dir, "T_WM_SandBeach")
    m_road_forest = get_or_create_material("MAT_WM_Road_ForestTrail", PALETTE_HEX["road_forest_trail"], "soil", tex_dir, "T_WM_SandBeach")
    m_road_slate = get_or_create_material("MAT_WM_Road_SlateDark", PALETTE_HEX["road_slate_dark"], "road", tex_dir, "T_WM_MossyStone")
    m_road_sky = get_or_create_material("MAT_WM_Road_SkyStone", PALETTE_HEX["road_sky_stone"], "plaster", tex_dir, "T_WM_StoneBrick")
    m_road_cosmos = get_or_create_material("MAT_WM_Road_Cosmos", "#7682C8", "rock", tex_dir, "T_WM_StarStone")
    m_road_dash = get_or_create_material("MAT_WM_Road_Dash", PALETTE_HEX["road_dash"], "plaster")
    m_bridge_wood = get_or_create_material("MAT_WM_Bridge_Wood", PALETTE_HEX["road_plank"], "timber", tex_dir, "T_WM_WoodPlank")
    m_ramp_arcane = get_or_create_material("MAT_WM_Ramp_Arcane", PALETTE_HEX["arcane_ramp"], "rock", tex_dir, "T_WM_StoneBrick")
    m_chevron = get_or_create_material("MAT_WM_Ramp_Chevron", PALETTE_HEX["brass_gold"], "paint")
    m_water_pond = get_or_create_material("MAT_WM_Water_Pond", PALETTE_HEX["water_shallow"], "water")

    coastal_pts = []
    counts = {"terrain": 0, "cloud_terrace": 0, "road": 0, "ramp": 0, "dash": 0, "pond": 0}

    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data or len(obj.data.vertices) == 0:
            continue
        tag = kept_tags.get(obj.name, "terrain")
        nl = obj.name.lower()
        mat_names = " ".join((m.name.lower() for m in obj.data.materials if m))
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        cx = sum(v.x for v in corners) / 8.0
        cy = sum(v.y for v in corners) / 8.0
        biome = classify_biome(cx, cy)

        me = obj.data
        bm = bmesh.new()
        bm.from_mesh(me)
        if obj.matrix_world != Matrix.Identity(4):
            bmesh.ops.transform(bm, matrix=obj.matrix_world, verts=bm.verts[:])
            if obj.matrix_world.determinant() < 0:
                bmesh.ops.reverse_faces(bm, faces=bm.faces[:])
            obj.matrix_world = Matrix.Identity(4)

        bmesh.ops.dissolve_degenerate(bm, dist=1e-4, edges=bm.edges[:])

        if tag == "terrain":
            sculpt_terrain_mass_and_collect_coast(bm, grid, biome, nl, coastal_pts)
            assign_box_uvs(bm, scale=0.28)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                fn = f.normal
                for loop in f.loops:
                    v = loop.vert.co
                    vb = classify_biome(v.x, v.y)
                    r, g, b = biome_top_srgb(vb, v.x, v.y, v.z, nl)
                    w = 0.90 + 0.14 * math.sin(v.x * 0.19 + v.y * 0.14) * math.cos(v.y * 0.17 - v.x * 0.11)
                    # Deep grounded AO near cliff bases & overhangs
                    rim_ao = 0.78 if fn.z < 0.55 and v.z < 0.05 else 1.0
                    loop[col_layer] = (min(1.0, r * w * rim_ao), min(1.0, g * w * rim_ao), min(1.0, b * w * rim_ao), 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_terrain)
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
            counts["terrain"] += 1

        elif tag == "cloud_terrace":
            sculpt_terrain_mass_and_collect_coast(bm, grid, biome, nl, coastal_pts)
            assign_box_uvs(bm, scale=0.30 if biome == "world6_cosmos" else 0.35)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                is_side = abs(f.normal.z) < 0.55
                f.material_index = 1 if is_side else 0
                if biome == "world6_cosmos":
                    c = (0.90, 0.92, 1.00, 1.0) if not is_side else (0.98, 0.84, 0.46, 1.0)
                elif biome == "world5_arcane":
                    c = (0.86, 0.84, 0.98, 1.0) if not is_side else (0.94, 0.80, 0.50, 1.0)
                else:
                    c = (0.92, 0.95, 1.00, 1.0) if not is_side else (0.96, 0.84, 0.56, 1.0)
                for loop in f.loops:
                    loop[col_layer] = c
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_star_deck if biome == "world6_cosmos" else m_cloud_plat)
            me.materials.append(m_cloud_gold)
            me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
            counts["cloud_terrace"] += 1

        elif tag == "dash":
            bm.normal_update()
            for f in bm.faces:
                if f.normal.z < 0:
                    f.normal_flip()
            for v in bm.verts:
                v.co.z += 0.030
            assign_box_uvs(bm, scale=1.0)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (1.0, 0.98, 0.90, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            is_chev = ("arrow" in nl and "narrow" not in nl) or any(k in nl for k in ("chevron", "stripe"))
            me.materials.append(m_chevron if is_chev else m_road_dash)
            counts["dash"] += 1

        elif tag == "ramp":
            ensure_faces_face_up_and_solidify_road(bm, z_lift=0.015, thickness=0.09, add_curbs=True, mat_top=0, mat_curb=1)
            assign_box_uvs(bm, scale=0.80)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (0.98, 0.96, 0.92, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            if "purple" in nl or "purple" in mat_names or biome in ("world5_arcane", "world6_cosmos"):
                me.materials.append(m_ramp_arcane)
                me.materials.append(m_cloud_gold)
            else:
                me.materials.append(m_bridge_wood)
                me.materials.append(m_road_curb)
            counts["ramp"] += 1

        elif tag == "road":
            is_verge = any(k in nl for k in ("verge", "shoulder", "curb", "border"))
            is_dirt = any(k in nl for k in ("dirt", "ridge path", "trail", "sand", "dry road", "tan ", "ochre", "brown"))
            is_cloud_road = any(k in nl for k in ("cloud", "pale ")) and biome != "world6_cosmos"
            z_off = 0.010 if is_verge else 0.020
            add_curbs = (not is_verge) and (not is_dirt) and (biome in ("world1_grassland", "world4_marsh", "world5_arcane", "world6_cosmos"))
            ensure_faces_face_up_and_solidify_road(bm, z_lift=z_off, thickness=0.075, add_curbs=add_curbs, mat_top=0, mat_curb=1)
            assign_box_uvs(bm, scale=0.52 if biome != "world6_cosmos" else 0.42)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (0.97, 0.96, 0.95, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            if is_verge:
                me.materials.append(m_road_curb)
                me.materials.append(m_road_curb)
            elif biome == "world6_cosmos":
                me.materials.append(m_road_cosmos)
                me.materials.append(m_cloud_gold)
            elif is_cloud_road:
                me.materials.append(m_road_sky)
                me.materials.append(m_cloud_gold)
            elif biome == "world3_forest" and (is_dirt or "turn" in nl or "bank" in nl or "shore" in nl or "approach" in nl):
                me.materials.append(m_road_forest)
                me.materials.append(m_road_curb)
            elif is_dirt:
                me.materials.append(m_road_dirt)
                me.materials.append(m_road_curb)
            elif biome == "world4_marsh":
                me.materials.append(m_road_slate)
                me.materials.append(m_road_curb)
            else:
                me.materials.append(m_road_cobble)
                me.materials.append(m_road_curb)
            counts["road"] += 1

        elif tag == "pond":
            bm.normal_update()
            for f in bm.faces:
                if f.normal.z < 0:
                    f.normal_flip()
            assign_box_uvs(bm, scale=0.45)
            col_layer = bm.loops.layers.color.get("Color") or bm.loops.layers.color.new("Color")
            for f in bm.faces:
                for loop in f.loops:
                    loop[col_layer] = (1.0, 1.0, 1.0, 1.0)
            bm.to_mesh(me)
            bm.free()
            me.materials.clear()
            me.materials.append(m_water_pond)
            counts["pond"] += 1

        me.update()

    print(f"Upgraded retained geometry: {counts}, sampled {len(coastal_pts)} coastal cliff edge anchors")
    return coastal_pts


def scatter_coastal_boulders_and_cloud_rims(grid, coastal_pts, col_foliage, tex_dir):
    """Automatically hug sharp terrain cliff edges with sculpted mossy/canyon/cosmos boulders
    and hug cloud terrace edges with silky sculpted multi-lobe cloud billows!"""
    rng = random.Random(8882026)
    placed_rocks = []
    placed_clouds = []

    for idx, (px, py, pz, biome, nl) in enumerate(coastal_pts):
        is_cloud = ("cloud" in nl or "sky plateau" in nl) and biome != "world6_cosmos"
        # Skip right inside TitleSign, Truck showcase, or road centers
        if math.hypot(px + 2.7, py + 1.2) < 2.6:
            continue
        if math.hypot(px - 0.1, py + 2.05) < 1.8:
            continue
        if grid.near_road_or_stage(px, py, road_pad=1.50, stage_pad=2.05):
            continue
        if not is_cloud and grid.hits_obstacle(px, py, extra_r=0.85):
            continue

        if is_cloud:
            if any((px - ox) ** 2 + (py - oy) ** 2 < 2.2 ** 2 for ox, oy in placed_clouds):
                continue
            placed_clouds.append((px, py))
            sc = (rng.uniform(1.3, 2.0), rng.uniform(1.0, 1.6), rng.uniform(0.55, 0.85))
            build_sculpted_cloud(f"SM_CoastCloud_{len(placed_clouds)}", col_foliage, loc=(px, py, pz - 0.18), scale=sc, seed=4000 + idx)
        else:
            if any((px - ox) ** 2 + (py - oy) ** 2 < 3.4 ** 2 for ox, oy in placed_rocks):
                continue
            if rng.random() > 0.52:
                continue
            placed_rocks.append((px, py))
            rkey = {
                "world2_skymine": "mine_rock",
                "world4_marsh": "marsh_cliff",
                "world6_cosmos": "cosmos_ground",
            }.get(biome, "rock_warm")
            mossy = biome in ("world1_grassland", "world3_forest", "world4_marsh", "world5_arcane")
            sx = rng.uniform(0.55, 1.05)
            sy = rng.uniform(0.45, 0.88)
            sz = rng.uniform(0.35, 0.68)
            build_stylized_rock(f"SM_CoastBoulder_{len(placed_rocks)}", col_foliage, loc=(px, py, pz - 0.20), scale=(sx, sy, sz), seed=5000 + idx, rock_key=rkey, mossy=mossy, tex_dir=tex_dir)

    print(f"Coastal framing placed {len(placed_rocks)} cliff boulders and {len(placed_clouds)} sculpted rim clouds.")


# ---------------------------------------------------------------------------
# Phase 3: Handcrafted Home Valley + ALL Worlds + Peninsulas + Beach Archipelago
# ---------------------------------------------------------------------------
def add_streetlamp_to_bmesh(bm, lx, ly, lz, lrot=0.0):
    """Add a cozy curved storybook streetlamp with warm glowing lantern into a batched bmesh."""
    add_cylinder(bm, (lx, ly, lz + 0.06), 0.09, 0.065, 0.14, segs=8, mat_idx=4)
    add_cylinder(bm, (lx, ly, lz + 0.42), 0.038, 0.028, 0.68, segs=8, mat_idx=0)
    arm_x = lx + math.cos(lrot) * 0.13
    arm_y = ly + math.sin(lrot) * 0.13
    add_beveled_box(bm, (lx + math.cos(lrot) * 0.07, ly + math.sin(lrot) * 0.07, lz + 0.75), (0.20, 0.036, 0.036), bevel=0.005, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, lrot))
    add_quad_sphere(bm, (arm_x, arm_y, lz + 0.65), (0.068, 0.068, 0.088), subdiv=1, mat_idx=2)
    add_cylinder(bm, (arm_x, arm_y, lz + 0.74), 0.086, 0.015, 0.060, segs=8, mat_idx=1)


def build_home_valley_slice(grid, col_sec31, col_arch, col_foliage, col_anim, layout_records, tex_dir):
    """Build the showcase Home Valley & World 1 Grassland + Onion Kingdom Castle."""

    # 1. EXACT SECTION 3.1 NAMED BUILDINGS (prefixes NEVER changed; varied distinct silhouettes!)
    build_stylized_building(
        "Far coral house ",
        col_sec31,
        loc=(-9.059, -0.907, 0.0),
        rot_z=-0.34,
        width=1.02, depth=0.86, wall_h=0.60, roof_h=0.38,
        wall_key="wall_coral", roof_key="roof_slate", trim_key="timber_oak", awning_key="awning_cream",
        roof_style="gable", has_awning=False, has_chimney=True, has_shutters=True, has_flowers=True,
        has_dormer=True, has_sign=True, base_embed=0.0, tex_dir=tex_dir,
    )
    layout_records.append({"id": "sec31_far_coral_house", "biome": "world1_grassland", "pos": [-9.059, -0.907, 0.0], "rot_z": -0.34, "asset": "building_gable_dormer_coral"})

    build_stylized_building(
        "Blue foreground kiosk ",
        col_sec31,
        loc=(5.294, -3.503, 0.0),
        rot_z=0.18,
        width=1.06, depth=0.94, wall_h=0.44, roof_h=0.30,
        wall_key="wall_plaster_warm", roof_key="roof_teal", trim_key="timber_warm", awning_key="awning_blue",
        roof_style="flat_cafe", has_awning=True, has_chimney=False, has_shutters=False, has_flowers=True,
        has_sign=True, base_embed=0.0, tex_dir=tex_dir,
    )
    layout_records.append({"id": "sec31_blue_kiosk", "biome": "world1_grassland", "pos": [5.294, -3.503, 0.0], "rot_z": 0.18, "asset": "building_cafe_blue"})

    # Forest hut @ (-4.588, 2.34, 0.24) — shifts +2.13 in Unity Z onto z~4.47 flat 0.18m grass shelf!
    # Seated solidly inside the 0.18m shelf so BOTH mesh triangles AND JSON grid report exact -0.040m grounding!
    build_stylized_building(
        "Forest hut ",
        col_sec31,
        loc=(-4.588, 2.34, 0.24),
        rot_z=-0.18,
        width=0.84, depth=0.68, wall_h=0.44, roof_h=0.32,
        wall_key="wall_cream", roof_key="roof_forest", trim_key="timber_oak", awning_key="awning_mint",
        roof_style="lodge", has_awning=False, has_chimney=True, has_shutters=True, has_flowers=True,
        base_embed=0.0, tex_dir=tex_dir,
    )
    m_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_flag = get_or_create_material("MAT_WM_Roof_roof_forest", PALETTE_HEX["roof_forest"], "fabric")
    m_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    bm_p = bmesh.new()
    add_cylinder(bm_p, (0.0, 0.0, 0.04), 0.11, 0.08, 0.08, segs=10, mat_idx=0)
    add_cylinder(bm_p, (0.0, 0.0, 0.34), 0.032, 0.024, 0.60, segs=8, mat_idx=0)
    add_quad_sphere(bm_p, (0.0, 0.0, 0.66), (0.055, 0.055, 0.055), subdiv=1, mat_idx=2)
    finalize_mesh("Forest pennant pole", bm_p, [m_wood, m_flag, m_brass], col_sec31, loc=(-5.02, 2.48, 0.24))
    bm_f = bmesh.new()
    add_beveled_box(bm_f, (0.20, 0.0, 0.50), (0.38, 0.025, 0.20), bevel=0.006, segments=1, mat_idx=0)
    finalize_mesh("Forest pennant fabric", bm_f, m_flag, col_sec31, loc=(-5.02, 2.48, 0.24))
    layout_records.append({"id": "sec31_forest_hut", "biome": "world1_grassland", "pos": [-4.588, 2.34, 0.24], "rot_z": -0.18, "asset": "building_lodge_forest_hut"})
    for ox, oy, orad in [(-9.059, -0.907, 1.5), (5.294, -3.503, 1.5), (-4.588, 4.30, 1.5), (-1.765, -1.469, 1.5), (2.35, -1.55, 1.5), (-0.824, 5.054, 1.4), (-7.45, 4.45, 2.8), (6.4, 3.6, 2.0)]:
        grid.register_obstacle(ox, oy, orad)

    # 2. HOME VILLAGE HERO SHOPS (distinct architectural silhouettes around 1-1!)
    h_red = grid.sample_bilinear_height(-1.765, -1.469)
    build_stylized_building(
        "SM_W1_RedBakery_", col_arch, loc=(-1.765, -1.469, h_red), rot_z=-0.30,
        width=1.22, depth=0.94, wall_h=0.56, roof_h=0.40,
        wall_key="wall_coral", roof_key="roof_terracotta", trim_key="timber_oak", awning_key="awning_red",
        roof_style="gable", has_awning=True, has_chimney=True, has_shutters=True, has_flowers=True,
        has_dormer=True, has_sign=True, base_embed=0.07, tex_dir=tex_dir,
    )
    # 2-story L-shaped Corner Bistro with balcony, cupola & tiny café table!
    h_org = grid.sample_bilinear_height(2.35, -1.55)
    build_stylized_building(
        "SM_W1_OrangeBistro_", col_arch, loc=(2.35, -1.55, h_org), rot_z=0.14,
        width=1.12, depth=0.96, wall_h=0.68, roof_h=0.40,
        wall_key="wall_ochre", roof_key="roof_teal", trim_key="timber_dark", awning_key="awning_blue",
        roof_style="bistro", has_awning=True, has_chimney=True, has_shutters=True, has_flowers=True,
        has_sign=True, base_embed=0.07, tex_dir=tex_dir,
    )
    h_up = grid.sample_bilinear_height(-0.824, 5.054)
    build_stylized_building(
        "SM_W1_UpperKiosk_", col_arch, loc=(-0.824, 5.054, h_up), rot_z=0.05,
        width=0.96, depth=0.84, wall_h=0.50, roof_h=0.34,
        wall_key="wall_cream", roof_key="roof_cobalt", trim_key="timber_oak", awning_key="awning_mint",
        roof_style="hip", has_awning=True, has_chimney=True, has_shutters=True, has_flowers=True,
        has_sign=True, base_embed=0.07, tex_dir=tex_dir,
    )

    # 3. FAIRYTALE ONION KINGDOM ROYAL CASTLE behind TUT!
    build_onion_kingdom_castle("SM_OnionKingdom_RoyalCastle", col_arch, loc=(-7.45, 4.45, 0.14), rot_z=0.05, scale=1.24, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_onion_castle", "biome": "world1_grassland", "pos": [-7.45, 4.45, 0.14], "rot_z": 0.05, "asset": "onion_kingdom_castle"})

    # 4. GRAND HOME VALLEY WINDMILL + POND PIER & STONE WALLS!
    wm_z = max(0.38, grid.sample_bilinear_height(6.4, 3.6))
    build_windmill_landmark("HomeValley", col_anim, loc=(6.4, 3.6, wm_z), rot_z=-0.55, scale=1.28, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w1_windmill", "biome": "world1_grassland", "pos": [6.4, 3.6, wm_z], "rot_z": -0.55, "asset": "windmill"})

    # Home Valley Pond pier, lilies, mossy boulders & weeping willow framing the water!
    build_wooden_pier("SM_W1_PondPier", col_arch, loc=(3.2, 2.8, 0.34), rot_z=-1.35, length=1.40, width=0.60, tex_dir=tex_dir)
    build_pond_lilies("SM_W1_PondLilies_A", col_foliage, loc=(4.2, 2.3, 0.42), seed=112, scale=0.90)
    build_pond_lilies("SM_W1_PondLilies_B", col_foliage, loc=(4.8, 3.1, 0.42), seed=113, scale=0.82)
    for i, (rx, ry, rs) in enumerate([(4.7, 3.8, (0.55, 0.42, 0.32)), (5.3, 2.7, (0.42, 0.34, 0.25)), (2.8, 3.8, (0.48, 0.38, 0.28)), (3.4, 4.5, (0.40, 0.32, 0.22))]):
        build_stylized_rock(f"SM_W1_PondRock_{i}", col_foliage, loc=(rx, ry, 0.38), scale=rs, seed=100 + i, mossy=True, tex_dir=tex_dir)

    # Village Wishing Well + 2 Market Stalls + Tiny-Glade Dry-Stone Garden Walls!
    h_well = max(0.0, grid.sample_bilinear_height(-3.75, -2.55))
    build_village_well("SM_W1_VillageWell", col_arch, loc=(-3.75, -2.55, h_well - 0.02), scale=0.98, tex_dir=tex_dir)
    h_st1 = max(0.0, grid.sample_bilinear_height(-1.15, -3.55))
    build_market_stall("SM_W1_MarketStall_Red", col_arch, loc=(-1.15, -3.55, h_st1 - 0.02), rot_z=0.22, scale=0.94, stripe_key="awning_red", tex_dir=tex_dir)
    h_st2 = max(0.0, grid.sample_bilinear_height(-5.75, 0.15))
    build_market_stall("SM_W1_MarketStall_Blue", col_arch, loc=(-5.75, 0.15, h_st2 - 0.02), rot_z=-0.55, scale=0.92, stripe_key="awning_blue", tex_dir=tex_dir)

    # Cozy stone garden wall bordering Home Valley upper pasture & castle courtyard!
    def pts_on_ground(xy_list):
        return [(x, y, max(0.0, grid.sample_bilinear_height(x, y)) - 0.02) for x, y in xy_list]

    build_stone_wall_run("SM_W1_GardenWall_East", col_arch, pts_on_ground([(3.9, 0.4), (5.3, 0.7), (6.7, 0.85)]), height=0.26, tex_dir=tex_dir)
    build_stone_wall_run("SM_W1_GardenWall_West", col_arch, pts_on_ground([(-9.8, 0.6), (-8.8, 1.4)]), height=0.26, tex_dir=tex_dir)

    # Wooden farm fence sections
    m_fence = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    bm_fn = bmesh.new()
    for (x0, y0), (x1, y1) in [((-3.4, -3.2), (-1.8, -3.5)), ((3.7, -2.6), (4.8, -2.9)), ((4.4, -1.1), (6.6, -0.8))]:
        dist = math.hypot(x1 - x0, y1 - y0)
        ang = math.atan2(y1 - y0, x1 - x0)
        n_posts = max(3, int(dist / 0.55) + 1)
        for pi in range(n_posts):
            t = pi / (n_posts - 1)
            px, py = x0 + (x1 - x0) * t, y0 + (y1 - y0) * t
            pz = grid.sample_bilinear_height(px, py)
            add_beveled_box(bm_fn, (px, py, pz + 0.15), (0.065, 0.065, 0.34), bevel=0.008, segments=1, mat_idx=0)
        mx, my = (x0 + x1) * 0.5, (y0 + y1) * 0.5
        mz = grid.sample_bilinear_height(mx, my)
        for rz in (0.12, 0.24):
            add_beveled_box(bm_fn, (mx, my, mz + rz), (dist, 0.040, 0.045), bevel=0.006, segments=1, mat_idx=0, rot_euler=(0.0, 0.0, ang))
    finalize_mesh("SM_W1_FarmFences", bm_fn, m_fence, col_arch, uv_scale=1.6)

    # 5. LUSH HAND-CURATED FRAMING GROVES AROUND HOME VALLEY (tall multi-species storytelling!)
    curated_trees = [
        (-10.8,  1.2, "oak",    1.22, "foliage_mid", "foliage_bright"),
        (-10.4,  3.8, "pine",   1.28, "forest_pine_mid", "forest_pine_tip"),
        ( -9.5,  5.8, "oak",    1.15, "foliage_dark", "foliage_mid"),
        ( -5.7,  5.5, "cherry", 1.18, "blossom_deep", "blossom_pink"),
        ( -3.0,  5.7, "pine",   1.24, "forest_pine_mid", "forest_pine_tip"),
        ( -2.1,  4.8, "oak",    1.04, "foliage_mid", "foliage_bright"),
        (  0.7,  5.6, "cherry", 1.16, "blossom_deep", "blossom_pink"),
        (  1.8,  4.9, "pine",   1.18, "forest_pine_mid", "forest_pine_tip"),
        (  7.8,  4.3, "oak",    1.28, "foliage_mid", "foliage_bright"),
        (  8.6,  2.0, "pine",   1.26, "forest_pine_mid", "forest_pine_tip"),
        (  7.6, -1.6, "oak",    1.15, "foliage_autumn", "foliage_gold"),
        (  6.9, -4.6, "cherry", 1.10, "blossom_deep", "blossom_pink"),
        ( -4.3, -3.9, "oak",    1.20, "foliage_mid", "foliage_bright"),
        ( -6.4, -4.5, "oak",    1.12, "foliage_dark", "foliage_mid"),
        ( -9.8, -3.2, "pine",   1.22, "forest_pine_mid", "forest_pine_tip"),
        (  3.8, -5.8, "oak",    1.14, "foliage_mid", "foliage_bright"),
        (  5.9,  1.5, "oak",    1.05, "foliage_mid", "foliage_warm"),
        (  2.6,  5.8, "oak",    1.12, "foliage_mid", "foliage_bright"),
    ]
    for idx, (tx, ty, sp, sc, fk, hk) in enumerate(curated_trees):
        tz = max(0.0, grid.sample_bilinear_height(tx, ty))
        if sp == "pine":
            build_pine_tree(f"SM_W1_Pine_{idx}", col_foliage, loc=(tx, ty, tz - 0.04), scale=sc, seed=200 + idx, pine_key=fk, tip_key=hk, tex_dir=tex_dir)
        else:
            build_broadleaf_tree(f"SM_W1_Tree_{idx}", col_foliage, loc=(tx, ty, tz - 0.04), scale=sc, seed=200 + idx, foliage_key=fk, foliage_hi_key=hk, tex_dir=tex_dir)
        layout_records.append({"id": f"w1_tree_{idx}", "biome": "world1_grassland", "pos": [tx, ty, round(tz, 3)], "scale": sc, "asset": sp})

    # Lush 9-lobe flower bushes (kept 100% clear of truck showcase at (0.1, -2.05)!)
    curated_bushes = [
        (-8.1, -1.6, "#F798B8"), (-3.0, -1.2, "#FFE066"), (4.0, -1.3, "#8AD8FA"),
        (4.5, -4.4, "#FFE066"), (-5.5, 4.7, "#F798B8"), (1.4, 3.3, "#FFE066"),
        (5.1, 4.4, "#F798B8"), (-8.6, 0.5, "#FFE066"), (-4.5, 0.4, "#FFE066"),
        (3.5, 0.9, "#8AD8FA"), (-6.2, -2.5, "#FFE066"), (2.0, 1.4, "#F798B8"),
        (5.8, -1.4, "#FFE066"), (4.5, 0.2, "#F798B8"), (-2.6, -2.7, "#8AD8FA"),
        (6.4, -2.8, "#F798B8"), (1.5, -3.4, "#FFE066"), (-7.0, 1.0, "#F798B8"),
    ]
    for idx, (bx, by, fhex) in enumerate(curated_bushes):
        bz = max(0.0, grid.sample_bilinear_height(bx, by))
        build_bush_or_flower_cluster(f"SM_W1_Bush_{idx}", col_foliage, loc=(bx, by, bz - 0.02), scale=0.92 if idx >= 9 else 1.04, seed=300 + idx, with_flowers=True, flower_hex=fhex, tex_dir=tex_dir)

    # Cozy storybook streetlamps, bakery supply crates/barrels, stepping stones & signpost!
    m_lamp_wood = get_or_create_material("MAT_WM_Timber_timber_dark", PALETTE_HEX["timber_dark"], "timber", tex_dir, "T_WM_WoodPlank")
    m_lamp_brass = get_or_create_material("MAT_WM_Brass", PALETTE_HEX["brass_gold"], "brass")
    m_lamp_glow = get_or_create_material("MAT_WM_Lantern_Glow", PALETTE_HEX["marsh_lantern"], "glass", emission_hex=PALETTE_HEX["marsh_lantern"], emission_strength=1.7)
    m_crate_wood = get_or_create_material("MAT_WM_Timber_timber_warm", PALETTE_HEX["timber_warm"], "timber", tex_dir, "T_WM_WoodPlank")
    m_stone_step = get_or_create_material("MAT_WM_Foundation_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")

    bm_story = bmesh.new()
    for lx, ly, lrot in [
        (-5.6, 1.5, 0.2), (-2.6, -0.7, -0.4), (1.4, -0.8, 0.3), (4.4, -2.8, -0.2),
        (-0.2, 4.3, 0.1), (4.8, 2.5, -0.6), (-8.4, 0.2, 0.4), (-6.1, 3.0, 0.2), (6.0, 1.0, -0.3),
    ]:
        lz = max(0.0, grid.sample_bilinear_height(lx, ly))
        add_streetlamp_to_bmesh(bm_story, lx, ly, lz, lrot)

    for ci, (cx, cy) in enumerate([(-1.1, -2.0), (-2.4, -1.9), (3.1, -1.9), (1.8, -2.2), (5.6, 2.9), (-1.4, 4.9)]):
        cz = max(0.0, grid.sample_bilinear_height(cx, cy))
        add_beveled_box(bm_story, (cx, cy, cz + 0.10), (0.22, 0.22, 0.22), bevel=0.015, segments=1, mat_idx=3, rot_euler=(0.0, 0.0, ci * 0.6))
        add_cylinder(bm_story, (cx + 0.24, cy + 0.06, cz + 0.12), 0.10, 0.092, 0.24, segs=10, mat_idx=0)
        add_cylinder(bm_story, (cx + 0.24, cy + 0.06, cz + 0.12), 0.104, 0.104, 0.032, segs=10, mat_idx=1)

    for si, (sx, sy) in enumerate([(-5.2, 1.3), (-4.6, 1.05), (-4.0, 0.82), (-3.4, 0.62)]):
        sz = max(0.0, grid.sample_bilinear_height(sx, sy))
        add_cylinder(bm_story, (sx, sy, sz + 0.02), 0.25, 0.22, 0.055, segs=8, mat_idx=4, rot_euler=(0.0, 0.0, si * 0.9))

    sp_z = max(0.0, grid.sample_bilinear_height(-3.5, 1.65))
    add_cylinder(bm_story, (-3.5, 1.65, sp_z + 0.32), 0.042, 0.036, 0.68, segs=8, mat_idx=0)
    add_beveled_box(bm_story, (-3.37, 1.65, sp_z + 0.54), (0.36, 0.032, 0.12), bevel=0.006, segments=1, mat_idx=3, rot_euler=(0.0, 0.0, 0.22))
    add_beveled_box(bm_story, (-3.63, 1.65, sp_z + 0.40), (0.34, 0.032, 0.11), bevel=0.006, segments=1, mat_idx=3, rot_euler=(0.0, 0.0, -0.35))

    finalize_mesh("SM_W1_StorytellingMicroProps", bm_story, [m_lamp_wood, m_lamp_brass, m_lamp_glow, m_crate_wood, m_stone_step], col_arch, uv_scale=2.0)

    # Rich 3D Meadow Grass Blade Tufts & Colorful Wildflower Beds breaking up EVERY flat green surface!
    rng_wf = random.Random(777)
    m_wf_g = get_or_create_material("MAT_WM_Leaf_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")
    m_wf_y = get_or_create_material("MAT_WM_Flower_Yellow", "#FFE35A", "foliage")
    m_wf_p = get_or_create_material("MAT_WM_Flower_Pink", "#FA9AC0", "foliage")
    m_wf_w = get_or_create_material("MAT_WM_Flower_White", "#FFFBF0", "foliage")
    bm_wf = bmesh.new()
    for wi in range(210):
        wx = rng_wf.uniform(-10.5, 8.8)
        wy = rng_wf.uniform(-5.8, 5.8)
        if grid.sample(wx, wy)[0] != 1:
            continue
        if grid.near_road_or_stage(wx, wy, road_pad=1.05, stage_pad=1.75):
            continue
        wz = max(0.0, grid.sample_bilinear_height(wx, wy))
        fl = (1 + (wi % 3)) if (wi % 3 == 0) else None
        add_grass_tuft_to_bmesh(bm_wf, wx, wy, wz, scale=rng_wf.uniform(0.85, 1.28), seed=7000 + wi, mat_grass=0, mat_flower=fl)
    finalize_mesh("SM_W1_MeadowGrassAndFlowers", bm_wf, [m_wf_g, m_wf_y, m_wf_p, m_wf_w], col_foliage, uv_scale=2.0, vcol_bottom_dark=0.68)

    # Silky sculpted diorama clouds framing W1 cloud terraces (1-5 & 1-6; clear of Title prompt text!)
    for idx, (cx, cy, cz, sc) in enumerate([
        (-11.8, -11.6, 0.68, (2.4, 1.7, 0.85)),
        (-8.2, -12.4, 0.82, (2.6, 1.8, 0.90)),
        (-6.6, -11.0, 0.95, (2.0, 1.5, 0.78)),
        (-1.6, -6.2, 1.12, (1.8, 1.4, 0.74)),
        (-5.8, -6.4, 1.08, (2.0, 1.4, 0.76)),
        (-11.4, -8.4, 0.72, (2.2, 1.6, 0.82)),
    ]):
        build_sculpted_cloud(f"SM_W1_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=400 + idx)

    # Moored Hot Air Balloon hero prop beside 1-5/1-6 (positioned cleanly clear of Title foreground!)
    build_hot_air_balloon("W1_SkyBalloon", col_anim, loc=(-6.2, -10.4, 1.52), scale=0.94, tex_dir=tex_dir)
    layout_records.append({"id": "landmark_w1_balloon", "biome": "world1_grassland", "pos": [-6.2, -10.4, 1.52], "asset": "hot_air_balloon"})


def find_safe_land_spot(grid, x, y, max_r=5.5, pad_road=1.40, pad_stage=2.10, require_footprint=0.50, min_clear=1.25, forbid_cloud=True):
    def is_ok(px, py):
        if grid.sample(px, py)[0] != 1:
            return False
        if forbid_cloud and grid.is_on_cloud(px, py, pad=0.65):
            return False
        if min_clear > 0.0 and grid.hits_obstacle(px, py, extra_r=min_clear):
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
    """Densely art-direct ALL remaining regions (ZERO empty wastelands anywhere on the overview!)."""

    # --- WORLD 1 SOUTH COASTAL VILLAGES & FARMSTEADS (1-2, 1-3, 1-4, K1) ---
    w1_south_houses = [
        (5.5, -11.2, 0.4, "wall_cream", "roof_terracotta", "bistro", "awning_red"),
        (-1.8, -16.8, -0.2, "wall_sage", "roof_slate", "gable", "awning_mint"),
        (-14.2, -18.2, 0.3, "wall_plaster_warm", "roof_terracotta", "lodge", "awning_blue"),
        (-8.6, -15.6, -0.4, "wall_ochre", "roof_cobalt", "flat_cafe", "awning_blue"),
        (3.8, -7.8, 0.2, "wall_coral", "roof_terracotta", "gable", "awning_red"),
        (-20.5, -14.2, 0.35, "wall_cream", "roof_forest", "lodge", "awning_mint"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs, ak) in enumerate(w1_south_houses):
        spot = find_safe_land_spot(grid, hx, hy, min_clear=1.45)
        if not spot:
            continue
        build_stylized_building(f"SM_W1S_House{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.18, depth=0.96, wall_h=0.60, roof_h=0.40, wall_key=wk, roof_key=rk, awning_key=ak, roof_style=rs, has_dormer=(rs == "gable"), has_sign=True, base_embed=0.08, tex_dir=tex_dir)
        grid.register_obstacle(spot[0], spot[1], 1.55)
    # South W1 secondary windmill & market stall on southern plateau!
    spot_swm = find_safe_land_spot(grid, -10.5, -19.8, max_r=4.0, pad_road=1.3, pad_stage=2.0, require_footprint=0.35, min_clear=1.6)
    if spot_swm:
        build_windmill_landmark("W1SouthFarm", col_anim, loc=(spot_swm[0], spot_swm[1], spot_swm[2]), rot_z=0.35, scale=1.15, tex_dir=tex_dir)
        grid.register_obstacle(spot_swm[0], spot_swm[1], 2.0)

    # --- INTER-WORLD PENINSULAS & CAUSEWAYS (FILLING NW, WEST & SW BARREN PENINSULAS!) ---
    # 1. Northwest Peninsula (BX[-36..-14], BY[10..30] — Castle to W6 + 7-6)
    nw_houses = [
        (-26.8, 22.8, -0.35, "wall_plaster_warm", "roof_cobalt", "lodge"),
        (-33.5, 24.5, 0.45, "wall_cream", "roof_slate", "bistro"),
        (-17.4, 12.2, 0.25, "wall_coral", "roof_terracotta", "gable"),
        (-31.8, 21.6, -0.20, "wall_ochre", "roof_terracotta", "gable"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate(nw_houses):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.5, pad_road=1.45, pad_stage=2.05, require_footprint=0.52, min_clear=1.5)
        if spot:
            build_stylized_building(f"SM_NWPen_House{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.12, depth=0.92, wall_h=0.56, roof_h=0.38, wall_key=wk, roof_key=rk, awning_key="awning_blue", roof_style=rs, has_dormer=(rs == "gable"), has_sign=True, base_embed=0.08, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 1.65)
    # Scenic bushes & trees hugging the wider shoulders of the NW causeway so it feels lush & hand-crafted!
    for bi, (bx, by, fhex) in enumerate([(-19.5, 14.5, "#F798B8"), (-22.2, 16.5, "#FFE066"), (-24.6, 18.8, "#8AD8FA"), (-26.4, 20.4, "#F798B8")]):
        spot = find_safe_land_spot(grid, bx, by, max_r=2.5, pad_road=1.05, pad_stage=1.8, require_footprint=0.20, min_clear=0.85)
        if spot:
            build_bush_or_flower_cluster(f"SM_NW_CausewayBush_{bi}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.02), scale=0.95, seed=960 + bi, with_flowers=True, flower_hex=fhex, tex_dir=tex_dir)
    # Sculpted mossy coastal cliff boulders & garden wall rounding off the angular NW western headland!
    for bi, (bx, by, bs) in enumerate([
        (-35.6, 21.8, (1.15, 0.92, 0.72)), (-35.2, 24.2, (1.05, 0.88, 0.68)),
        (-34.2, 26.5, (1.10, 0.90, 0.65)), (-31.6, 27.6, (0.95, 0.80, 0.58)),
        (-33.4, 20.6, (0.98, 0.82, 0.62)), (-29.8, 20.2, (0.85, 0.72, 0.54)),
    ]):
        bz = max(-0.08, grid.sample_bilinear_height(bx, by) - 0.16)
        build_stylized_rock(f"SM_NW_HeadlandRock_{bi}", col_foliage, loc=(bx, by, bz), scale=bs, seed=980 + bi, rock_key="rock_warm", mossy=True, tex_dir=tex_dir)
    build_stone_wall_run(
        "SM_NW_HeadlandWall",
        col_arch,
        [(x, y, max(0.0, grid.sample_bilinear_height(x, y)) - 0.02) for x, y in [(-34.2, 21.5), (-33.5, 23.6), (-32.4, 25.5)]],
        height=0.26,
        tex_dir=tex_dir,
    )
    # 2. West Shore Peninsula (BX[-32..-14], BY[-8..+4] — Castle to W2)
    west_houses = [
        (-29.2, -3.6, 0.3, "wall_cream", "roof_teal", "gable"),
        (-19.5, -1.2, -0.25, "wall_ochre", "roof_terracotta", "lodge"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate(west_houses):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.0, pad_road=1.40, pad_stage=1.95, require_footprint=0.35, min_clear=1.5)
        if spot:
            build_stylized_building(f"SM_WestPen_House{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.12, depth=0.90, wall_h=0.56, roof_h=0.38, wall_key=wk, roof_key=rk, awning_key="awning_red", roof_style=rs, has_dormer=True, base_embed=0.08, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 1.65)
    build_wooden_pier("SM_W2_WestPier", col_arch, loc=(-32.8, -5.6, -0.04), rot_z=1.55, length=2.1, width=0.90, tex_dir=tex_dir)
    build_moored_boat("W2_WestBoat", col_anim, loc=(-34.4, -3.2, -0.14), rot_z=0.5, scale=0.95, hull_key="beach_boat_teal", tex_dir=tex_dir)

    # Dense curated groves along ALL 3 inter-world causeways & peninsulas (strictly collision-guarded!)
    causeway_trees = [
        # West causeway (Castle -> W2)
        (-13.5, 2.2, "oak"), (-16.2, 0.8, "cherry"), (-19.2, 0.2, "pine"), (-22.6, -1.6, "oak"),
        (-26.4, -3.2, "pine"), (-28.8, -6.8, "oak"), (-31.0, -4.2, "cherry"), (-15.5, -3.2, "oak"),
        # NW peninsula (Castle -> W6)
        (-13.4, 7.6, "cherry"), (-16.2, 11.4, "pine"), (-19.5, 14.8, "oak"), (-23.2, 18.2, "pine"),
        (-25.8, 20.6, "cherry"), (-29.8, 22.8, "pine"), (-31.6, 26.8, "oak"), (-25.0, 26.2, "pine"),
        (-27.8, 28.4, "oak"), (-34.6, 22.8, "cherry"), (-32.4, 24.0, "pine"), (-21.8, 12.2, "oak"), (-14.8, 6.2, "pine"),
        # SW causeway (Castle -> W4)
        (-13.2, -3.8, "oak"), (-15.8, -7.2, "cherry"), (-18.8, -10.8, "pine"), (-21.8, -13.6, "oak"),
        (-24.8, -12.2, "cherry"), (-19.2, -16.8, "oak"), (-15.0, -14.2, "pine"), (-27.8, -14.8, "oak"),
    ]
    for ci, (cx, cy, sp) in enumerate(causeway_trees):
        spot = find_safe_land_spot(grid, cx, cy, max_r=3.2, pad_road=1.45, pad_stage=2.05, require_footprint=0.25, min_clear=1.35)
        if not spot:
            continue
        grid.register_obstacle(spot[0], spot[1], 1.20)
        if sp == "pine":
            build_pine_tree(f"SM_Causeway_Pine_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=1.14, seed=870 + ci, tex_dir=tex_dir)
        elif sp == "cherry":
            build_broadleaf_tree(f"SM_Causeway_Cherry_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=1.12, seed=870 + ci, foliage_key="blossom_deep", foliage_hi_key="blossom_pink", tex_dir=tex_dir)
        else:
            build_broadleaf_tree(f"SM_Causeway_Oak_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=1.14, seed=870 + ci, tex_dir=tex_dir)

    # --- WORLD 2: SKY PENINSULA & CRYSTAL CANYON MINES ---
    # Silky sculpted cloud pillows hugging the 2-2/2-3 sky terrace perimeter (ZERO faceted icospheres!)
    for idx, (cx, cy, cz, sc) in enumerate([
        (-41.2, 4.6, 0.56, (2.6, 1.8, 0.85)), (-46.5, 6.8, 0.64, (2.8, 2.0, 0.92)),
        (-52.8, 7.2, 0.62, (2.6, 1.9, 0.88)), (-45.6, 1.0, 0.54, (2.3, 1.6, 0.80)),
        (-51.8, 2.2, 0.58, (2.5, 1.7, 0.84)), (-55.8, 4.4, 0.58, (2.4, 1.8, 0.82)),
        (-48.8, 2.4, 0.56, (2.3, 1.6, 0.78)), (-41.8, 1.8, 0.54, (2.1, 1.5, 0.76)),
    ]):
        build_sculpted_cloud(f"SM_W2_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=500 + idx)

    # 2 Sky Hot-Air Balloons + Golden Sky Pillars framing 2-2 & 2-3!
    build_hot_air_balloon("W2_SkyBalloon_A", col_anim, loc=(-43.8, 5.4, 1.48), scale=1.02, tex_dir=tex_dir)
    build_hot_air_balloon("W2_SkyBalloon_B", col_anim, loc=(-53.4, 6.2, 1.44), scale=0.92, tex_dir=tex_dir)
    for ai, (ax, ay) in enumerate([(-43.6, 1.8), (-48.2, 5.6), (-52.2, 3.6)]):
        az = max(0.75, grid.sample_bilinear_height(ax, ay))
        build_astrolabe_arch(f"SM_W2_SkyPillar_{ai}", col_arch, loc=(ax, ay, az), rot_z=ai * 0.7, scale=0.92, tex_dir=tex_dir)
    # Channel buoys marking the water crossing into 2-1!
    for bi, (bx, by) in enumerate([(-35.2, -4.6), (-41.8, -3.2), (-44.8, -0.5)]):
        build_channel_buoy(f"W2_Channel_{bi}", col_anim, loc=(bx, by, -0.14), scale=0.90)

    # Crystal Canyon Mines (2-4, 2-5, 2-6, K2): Hero Minehead + 2 Cabins + Quarry Rim Boulders + Crystal Spires + Desert Cacti!
    spot_m = find_safe_land_spot(grid, -52.2, -13.6, pad_road=1.1, pad_stage=1.8, require_footprint=0.3, min_clear=1.4)
    if spot_m:
        build_minehead_landmark("SM_W2_Minehead", col_arch, loc=(spot_m[0], spot_m[1], spot_m[2]), rot_z=0.55, scale=1.32, tex_dir=tex_dir)
        grid.register_obstacle(spot_m[0], spot_m[1], 2.0)
    # Sculpted Canyon Quarry Rim Boulders framing the sunken 2-5 / 2-6 dry mine basin cleanly above sea level!
    for qi, (qx, qy, qz, qsc) in enumerate([
        (-46.0, -11.4, -0.35, (1.15, 0.95, 0.85)), (-47.2, -13.2, -0.45, (1.25, 1.05, 0.90)),
        (-49.2, -13.8, -0.50, (1.10, 0.92, 0.85)), (-51.4, -15.6, -0.60, (1.28, 1.05, 0.95)),
        (-54.4, -16.2, -0.65, (1.32, 1.08, 1.00)), (-57.2, -14.8, -0.65, (1.35, 1.12, 1.02)),
        (-57.6, -12.6, -0.62, (1.25, 1.02, 0.96)), (-55.8, -11.0, -0.58, (1.20, 0.96, 0.92)),
        (-53.2, -10.8, -0.52, (1.10, 0.90, 0.84)), (-50.8, -9.6, -0.42, (1.05, 0.88, 0.78)),
    ]):
        build_stylized_rock(f"SM_W2_QuarryRim_{qi}", col_foliage, loc=(qx, qy, qz), scale=qsc, seed=565 + qi, rock_key="mine_rock", mossy=False, tex_dir=tex_dir)
    for ci, (hx, hy, rot, rs) in enumerate([(-45.5, -2.5, -0.4, "lodge"), (-51.8, -6.4, 0.35, "gable")]):
        spot_mc = find_safe_land_spot(grid, hx, hy, max_r=4.0, pad_road=1.35, pad_stage=1.95, require_footprint=0.35, min_clear=1.5)
        if spot_mc:
            build_stylized_building(f"SM_W2_MineCabin{ci}_", col_arch, loc=(spot_mc[0], spot_mc[1], spot_mc[2]), rot_z=rot, width=1.12, depth=0.90, wall_h=0.54, roof_h=0.38, wall_key="wall_ochre", roof_key="roof_terracotta_dark", trim_key="mine_timber", roof_style=rs, has_awning=False, base_embed=0.08, tex_dir=tex_dir)
            grid.register_obstacle(spot_mc[0], spot_mc[1], 1.65)

    for idx, (cx, cy, ck, sc) in enumerate([
        (-46.2, -5.8, "crystal_cyan", 1.25), (-50.8, -5.2, "crystal_emerald", 1.15),
        (-47.4, -9.8, "crystal_cyan", 1.32), (-52.4, -10.5, "crystal_emerald", 1.28),
        (-56.2, -11.8, "crystal_cyan", 1.40), (-53.5, -14.0, "crystal_emerald", 1.18),
        (-53.2, -1.6, "crystal_cyan", 1.22), (-49.2, -1.8, "crystal_emerald", 1.15),
    ]):
        spot = find_safe_land_spot(grid, cx, cy, pad_road=1.25, pad_stage=1.90, require_footprint=0.25, min_clear=1.15)
        if spot:
            build_crystal_cluster(f"SM_W2_Crystal_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=550 + idx, crystal_key=ck)
            grid.register_obstacle(spot[0], spot[1], 0.95)
            build_stylized_rock(f"SM_W2_Rock_{idx}", col_foliage, loc=(spot[0] + 0.55, spot[1] - 0.42, spot[2] - 0.05), scale=(0.68, 0.56, 0.46), seed=580 + idx, rock_key="mine_rock", mossy=False, tex_dir=tex_dir)

    # Desert cacti STRICTLY on warm desert canyon floor (by < -1.5, NEVER on white sky cloud terraces!)
    for ci, (cx, cy) in enumerate([(-46.8, -7.8), (-51.2, -4.6), (-48.2, -3.2), (-54.2, -10.2), (-44.4, -5.4), (-50.0, -8.2)]):
        spot = find_safe_land_spot(grid, cx, cy, max_r=2.8, pad_road=1.25, pad_stage=1.85, require_footprint=0.2, min_clear=1.0, forbid_cloud=True)
        if spot and spot[1] < -1.2 and spot[2] < 0.25:
            build_desert_cactus(f"SM_W2_Cactus_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.02), scale=1.08, seed=590 + ci)
            grid.register_obstacle(spot[0], spot[1], 0.90)

    # --- WORLD 3: EMERALD FOREST, ARCHED BRIDGES & FAR-EAST ISLANDS ---
    # 3 Handcrafted 3D Arched Timber Bridges with glowing bridge lanterns!
    build_arched_timber_bridge("SM_W3_EntryTimberBridge", col_arch, start_xyz=(10.55, 12.60, 0.12), end_xyz=(12.75, 13.78, 0.62), width=1.52, arch_h=0.22, style="timber", tex_dir=tex_dir)
    build_arched_timber_bridge("SM_W3_RiverBridge_East", col_arch, start_xyz=(29.2, 2.5, 0.14), end_xyz=(32.0, 4.4, 0.44), width=1.42, arch_h=0.18, style="timber", tex_dir=tex_dir)
    build_arched_timber_bridge("SM_W3_NorthBridge_36", col_arch, start_xyz=(27.2, 13.2, 0.25), end_xyz=(28.0, 15.2, 0.66), width=1.42, arch_h=0.18, style="timber", tex_dir=tex_dir)
    for ox, oy in [(11.6, 13.2), (30.6, 3.45), (27.6, 14.2)]:
        grid.register_obstacle(ox, oy, 1.9)

    spot_mill = find_safe_land_spot(grid, 25.2, 8.6, pad_road=1.35, pad_stage=2.05, require_footprint=0.35, min_clear=1.6)
    if spot_mill:
        build_waterwheel_mill("W3_RiverMill", col_anim, loc=(spot_mill[0], spot_mill[1], spot_mill[2]), rot_z=0.35, scale=1.28, tex_dir=tex_dir)
        grid.register_obstacle(spot_mill[0], spot_mill[1], 2.0)

    # 6 Varied Forest Lodges & Cottages across ALL W3 islands (registered BEFORE trees so ZERO clipping!)
    w3_cottages = [
        (14.5, 14.8, 0.3, "wall_plaster_warm", "roof_forest", "lodge"),
        (19.6, 13.0, -0.5, "wall_cream", "roof_terracotta", "gable"),
        (31.2, 4.4, 0.7, "wall_sage", "roof_slate", "lodge"),
        (29.8, 18.8, -0.2, "wall_cream", "roof_cobalt", "bistro"),
        (40.2, 7.6, -0.4, "wall_ochre", "roof_terracotta", "lodge"),
        (21.4, 4.8, 0.5, "wall_plaster_warm", "roof_forest", "gable"),
    ]
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate(w3_cottages):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.5, pad_road=1.35, pad_stage=2.05, require_footprint=0.35, min_clear=1.55)
        if spot:
            build_stylized_building(f"SM_W3_Cottage{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.16, depth=0.94, wall_h=0.56, roof_h=0.40, wall_key=wk, roof_key=rk, awning_key="awning_mint", roof_style=rs, has_dormer=(rs == "gable"), has_sign=True, base_embed=0.08, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 1.75)

    # Lush Towering Alpine Pine & Oak Forest blanketing ALL World 3 hills & eastern brown ridges (collision-guarded!)
    w3_hero_trees = [
        (13.6, 11.4, "pine", 1.24), (16.5, 10.6, "pine", 1.28), (18.4, 16.2, "pine", 1.25), (15.0, 16.8, "oak", 1.18),
        (21.5, 11.5, "pine", 1.20), (12.8, 15.6, "pine", 1.22), (20.4, 15.8, "oak", 1.22), (23.8, 12.2, "pine", 1.24),
        (17.8, 13.4, "pine", 1.16), (13.6, 13.8, "oak", 1.12), (24.6, 17.6, "pine", 1.28), (26.4, 19.6, "pine", 1.26),
        (28.8, 20.6, "oak", 1.22), (31.4, 18.2, "pine", 1.20), (34.2, 19.2, "pine", 1.26), (36.8, 20.2, "pine", 1.20),
        (36.2, 6.2, "pine", 1.22), (38.8, 6.0, "oak", 1.20), (41.5, 8.0, "pine", 1.26), (41.4, 12.0, "pine", 1.30),
        (44.2, 12.6, "pine", 1.24), (46.2, 13.0, "oak", 1.18), (39.6, 12.8, "pine", 1.20), (29.2, 1.8, "oak", 1.16),
    ]
    for pi, (px, py, sp, psc) in enumerate(w3_hero_trees):
        if px > 36.0 and py > 10.0:
            tz = 0.56 if px < 43.5 else 0.88
            sx, sy = px, py
            if grid.hits_obstacle(sx, sy, 1.3):
                continue
        elif px > 33.5 and py > 18.0:
            tz = 0.72
            sx, sy = px, py
            if grid.hits_obstacle(sx, sy, 1.3):
                continue
        else:
            spot = find_safe_land_spot(grid, px, py, max_r=3.2, pad_road=1.35, pad_stage=2.0, require_footprint=0.22, min_clear=1.40)
            if not spot:
                continue
            sx, sy, tz = spot
        grid.register_obstacle(sx, sy, 1.30)
        if sp == "pine":
            build_pine_tree(f"SM_W3_HeroPine_{pi}", col_foliage, loc=(sx, sy, tz - 0.04), scale=psc, seed=610 + pi, pine_key="forest_pine_mid", tip_key="forest_pine_tip", tex_dir=tex_dir)
        else:
            build_broadleaf_tree(f"SM_W3_HeroOak_{pi}", col_foliage, loc=(sx, sy, tz - 0.04), scale=psc, seed=610 + pi, foliage_key="foliage_mid", foliage_hi_key="foliage_bright", tex_dir=tex_dir)

    # W3 Village Well, Bushes, Crystal Ore Cluster at 3-6, Pier, Lilies & River Boat!
    spot_w3w = find_safe_land_spot(grid, 17.5, 11.8, max_r=3.0, pad_road=1.15, pad_stage=1.8, require_footprint=0.25)
    if spot_w3w:
        build_village_well("SM_W3_Well", col_arch, loc=(spot_w3w[0], spot_w3w[1], spot_w3w[2] - 0.02), scale=0.96, tex_dir=tex_dir)
    for bi, (bx, by) in enumerate([(14.2, 13.0), (18.4, 12.2), (16.8, 14.8), (21.0, 13.8), (23.2, 7.2), (33.0, 7.6), (26.6, 17.8)]):
        spot = find_safe_land_spot(grid, bx, by, max_r=2.5, pad_road=1.05, pad_stage=1.7, require_footprint=0.2)
        if spot:
            build_bush_or_flower_cluster(f"SM_W3_Bush_{bi}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.02), scale=0.98, seed=640 + bi, with_flowers=True, flower_hex="#FFE066", tex_dir=tex_dir)
    spot_36c = find_safe_land_spot(grid, 25.4, 16.0, max_r=3.0, pad_road=1.1, pad_stage=1.8, require_footprint=0.25)
    if spot_36c:
        build_crystal_cluster("SM_W3_36Crystal", col_foliage, loc=(spot_36c[0], spot_36c[1], spot_36c[2] - 0.03), scale=1.18, seed=648, crystal_key="crystal_cyan")
    build_wooden_pier("SM_W3_RiverPier", col_arch, loc=(32.0, 11.4, -0.02), rot_z=0.4, length=2.2, width=0.88, tex_dir=tex_dir)
    build_pond_lilies("SM_W3_RiverLilies", col_foliage, loc=(29.4, 11.2, -0.10), seed=649, scale=1.15)
    build_moored_boat("W3_RiverBoat", col_anim, loc=(30.4, 12.6, -0.10), rot_z=0.9, scale=0.92, hull_key="beach_boat_yellow", tex_dir=tex_dir)

    # --- WORLD 4: TWILIGHT MARSH & LANTERN SUSHI CITY (COLLISION-GUARDED ARCHITECTURE FIRST!) ---
    # 1. Place Torii gates, Red Drum Bridge & ALL 7 Pagodas FIRST and register clearance radii so ZERO bamboo/trees clip roofs!
    for ti, (tx, ty, trot) in enumerate([(-26.8, -18.8, 0.45), (-35.4, -21.8, -0.35), (-37.8, -37.2, 0.25)]):
        spot_torii = find_safe_land_spot(grid, tx, ty, max_r=4.0, pad_road=0.9, pad_stage=1.8, require_footprint=0.3, min_clear=1.4)
        if spot_torii:
            build_sushi_torii_and_lanterns(f"SM_W4_ToriiGate_{ti}", col_arch, loc=(spot_torii[0], spot_torii[1], spot_torii[2]), rot_z=trot, scale=1.22, tex_dir=tex_dir)
            grid.register_obstacle(spot_torii[0], spot_torii[1], 1.65)

    build_arched_timber_bridge("SM_W4_RedDrumBridge", col_arch, start_xyz=(-44.8, -38.4, 0.36), end_xyz=(-43.8, -40.2, 0.14), width=1.45, arch_h=0.20, style="red_drum", tex_dir=tex_dir)
    grid.register_obstacle(-44.3, -39.3, 1.8)

    for idx, (hx, hy, rot, wk, rk) in enumerate([
        (-22.2, -18.2, 0.25, "wall_plaster_warm", "marsh_pagoda_roof"),
        (-38.8, -21.0, -0.35, "wall_coral", "marsh_pagoda_roof"),
        (-34.6, -26.4, 0.40, "wall_cream", "roof_teal"),
        (-49.5, -34.2, 0.50, "wall_cream", "roof_slate"),
        (-39.6, -40.4, -0.20, "wall_plaster_warm", "marsh_pagoda_roof"),
        (-45.8, -29.8, 0.15, "wall_ochre", "roof_teal"),
        (-46.8, -24.2, -0.45, "wall_coral", "marsh_pagoda_roof"),
    ]):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.5, pad_road=1.40, pad_stage=2.10, require_footprint=0.55, min_clear=1.7)
        if spot:
            build_stylized_building(f"SM_W4_Pagoda{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.22, depth=1.04, wall_h=0.58, roof_h=0.46, wall_key=wk, roof_key=rk, trim_key="marsh_pagoda_red", awning_key="awning_red", roof_style="pagoda", has_chimney=False, base_embed=0.08, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 1.85)

    for li, (lx, ly) in enumerate([
        (-24.2, -17.5), (-37.2, -21.2), (-33.6, -22.2), (-38.2, -24.8), (-34.2, -26.2),
        (-42.2, -26.4), (-46.5, -32.0), (-38.2, -37.2), (-40.6, -39.2), (-46.2, -25.4),
        (-49.2, -35.8), (-42.8, -30.2), (-36.0, -34.6), (-32.4, -23.6),
    ]):
        spot = find_safe_land_spot(grid, lx, ly, max_r=3.2, pad_road=1.10, pad_stage=1.70, require_footprint=0.22, min_clear=0.85)
        if spot:
            build_stone_toro_lantern(f"SM_W4_Toro_{li}", col_arch, loc=(spot[0], spot[1], spot[2] - 0.02), scale=1.10, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 0.70)

    # 2. World 4 Cherry Blossoms, Bamboo Groves, Graceful Weeping Willows & Giant Mushrooms (lush & clip-free!)
    for ci, (tx, ty, sp) in enumerate([
        (-35.2, -20.6, "cherry"), (-40.8, -23.6, "bamboo"), (-32.4, -21.8, "willow"), (-36.0, -25.8, "cherry"),
        (-38.6, -24.4, "cherry"), (-33.0, -24.4, "willow"), (-41.8, -22.0, "bamboo"), (-44.6, -23.6, "willow"),
        (-48.2, -24.4, "bamboo"), (-46.2, -28.0, "cherry"), (-49.6, -30.2, "willow"), (-44.2, -33.2, "bamboo"),
        (-38.2, -35.8, "cherry"), (-35.2, -37.2, "cherry"), (-41.6, -41.0, "bamboo"), (-47.2, -38.8, "willow"),
        (-25.2, -15.4, "cherry"), (-28.6, -16.8, "bamboo"), (-33.4, -27.2, "bamboo"), (-37.8, -19.8, "willow"),
    ]):
        spot = find_safe_land_spot(grid, tx, ty, max_r=3.2, pad_road=1.20, pad_stage=1.80, require_footprint=0.22, min_clear=1.18)
        if not spot:
            continue
        grid.register_obstacle(spot[0], spot[1], 1.15)
        if sp == "cherry":
            build_broadleaf_tree(f"SM_W4_Cherry_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=1.12, seed=660 + ci, foliage_key="blossom_deep", foliage_hi_key="blossom_pink", tex_dir=tex_dir)
        elif sp == "bamboo":
            build_bamboo_grove(f"SM_W4_Bamboo_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.03), scale=1.10, seed=660 + ci, tex_dir=tex_dir)
        else:
            build_willow_tree(f"SM_W4_Willow_{ci}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=1.08, seed=660 + ci, tex_dir=tex_dir)

    for idx, (mx, my, sc) in enumerate([
        (-36.2, -24.6, 1.12), (-38.2, -23.4, 1.05), (-41.5, -26.0, 1.25), (-44.5, -24.8, 1.32),
        (-49.2, -28.6, 1.28), (-45.6, -38.8, 1.20), (-39.0, -25.8, 1.18),
        (-47.4, -33.6, 1.24), (-43.2, -28.8, 1.15),
    ]):
        spot = find_safe_land_spot(grid, mx, my, max_r=3.5, pad_road=1.15, pad_stage=1.80, require_footprint=0.28, min_clear=1.05)
        if spot:
            build_giant_mushroom_cluster(f"SM_W4_Mushroom_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=650 + idx)
            grid.register_obstacle(spot[0], spot[1], 1.05)

    for li, (lx, ly) in enumerate([(-34.8, -19.2), (-40.8, -28.0), (-32.0, -20.5), (-39.0, -32.2)]):
        build_pond_lilies(f"SM_W4_MarshLilies_{li}", col_foliage, loc=(lx, ly, -0.11), seed=675 + li, scale=1.22)

    # --- WORLD 5 / WORLD 7: ARCANE HIGHLANDS & RED MESA (FIXED BRIDGES + RICH WIZARD REALM!) ---
    # Solid 3D Arcane Crystal Bridges fixing the broken 2-stick bridge at 5-2 and linking all sky shelves!
    build_arched_timber_bridge("SM_W5_Bridge_51_52", col_arch, start_xyz=(-6.15, 17.05, 0.10), end_xyz=(-6.05, 18.65, 0.72), width=1.48, arch_h=0.14, style="arcane", tex_dir=tex_dir)
    build_arched_timber_bridge("SM_W5_Bridge_52_53", col_arch, start_xyz=(-3.65, 22.85, 0.72), end_xyz=(-2.05, 22.95, 0.38), width=1.42, arch_h=0.14, style="arcane", tex_dir=tex_dir)
    build_arched_timber_bridge("SM_W5_Bridge_53_54", col_arch, start_xyz=(5.40, 26.80, 0.56), end_xyz=(5.55, 28.45, 0.90), width=1.42, arch_h=0.14, style="arcane", tex_dir=tex_dir)

    # Sculpted floating rock crag island + swirling clouds + Twin-Spire Wizard Academy!
    wiz_x, wiz_y, wiz_z = -9.8, 25.4, 0.65
    m_wiz_rock = get_or_create_material("MAT_WM_Castle_Stone", PALETTE_HEX["stone_castle"], "rock", tex_dir, "T_WM_StoneBrick")
    m_wiz_grass = get_or_create_material("MAT_WM_Leaf_foliage_mid", PALETTE_HEX["foliage_mid"], "foliage", tex_dir, "T_WM_Foliage")
    bm_wp = bmesh.new()
    add_cylinder(bm_wp, (0.0, 0.0, -0.42), 0.52, 1.92, 1.15, segs=12, mat_idx=0)
    add_cylinder(bm_wp, (0.0, 0.0, 0.16), 1.96, 1.78, 0.24, segs=12, mat_idx=1)
    finalize_mesh("SM_W5_WizardIslandPedestal", bm_wp, [m_wiz_rock, m_wiz_grass], col_arch, loc=(wiz_x, wiz_y, wiz_z - 0.18), uv_scale=0.8)
    build_sculpted_cloud("SM_W5_WizardPedestalCloud_A", col_foliage, loc=(wiz_x - 0.6, wiz_y - 0.4, wiz_z - 0.72), scale=(2.6, 2.2, 0.76), seed=711)
    build_sculpted_cloud("SM_W5_WizardPedestalCloud_B", col_foliage, loc=(wiz_x + 0.8, wiz_y + 0.5, wiz_z - 0.68), scale=(2.2, 1.9, 0.68), seed=712)
    build_arcane_wizard_spire("W5_WizardAcademy", col_anim, loc=(wiz_x, wiz_y, wiz_z), scale=1.42, tex_dir=tex_dir)

    # Fluffy sculpted clouds hugging 5-2 & 5-5 sky cloud decks!
    for idx, (cx, cy, cz, sc) in enumerate([
        (-7.6, 19.6, 0.45, (2.4, 1.8, 0.78)), (-3.6, 19.6, 0.45, (2.4, 1.8, 0.78)),
        (-7.2, 22.6, 0.48, (2.2, 1.7, 0.76)), (-4.2, 21.8, 0.42, (2.6, 2.0, 0.72)),
        (-1.2, 20.5, 0.58, (2.3, 1.7, 0.85)), (-3.8, 28.5, 0.74, (2.5, 1.9, 0.90)),
        (2.8, 31.8, 0.82, (2.3, 1.7, 0.82)), (-5.8, 35.4, 0.92, (2.6, 1.9, 0.86)),
    ]):
        build_sculpted_cloud(f"SM_W5_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=740 + idx)

    # 6 Fairytale Wizard Cottages & Arcane Towers + Amethyst Spires + Astrolabe Pillars (allowed on W5 arcane cloud shelf!)
    for idx, (hx, hy, rot, wk, rk, rs) in enumerate([
        (-8.4, 14.8, 0.2, "wall_cream", "wizard_roof", "arcane"),
        (-4.6, 20.4, -0.3, "wall_lavender", "wizard_roof", "arcane"),
        (3.8, 22.0, -0.4, "wall_plaster_warm", "roof_plum", "gable"),
        (1.6, 32.0, 0.1, "wall_ochre", "roof_terracotta", "dome"),
        (-11.4, 33.4, 0.5, "wall_cream", "wizard_roof", "arcane"),
        (4.2, 28.6, -0.2, "wall_lavender", "roof_plum", "bistro"),
    ]):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.2, pad_road=1.30, pad_stage=1.95, require_footprint=0.45, min_clear=1.35, forbid_cloud=False)
        if spot:
            build_stylized_building(f"SM_W5_House{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.16, depth=0.96, wall_h=0.58, roof_h=0.44, wall_key=wk, roof_key=rk, awning_key="awning_blue", roof_style=rs, base_embed=0.08, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 1.50)

    for idx, (cx, cy, sc) in enumerate([
        (-7.4, 20.8, 1.18), (-4.6, 19.6, 1.12), (-8.5, 14.5, 1.22), (0.8, 24.4, 1.28),
        (3.8, 30.8, 1.22), (-5.8, 34.4, 1.25), (-12.5, 33.6, 1.30), (4.8, 25.2, 1.18),
    ]):
        spot = find_safe_land_spot(grid, cx, cy, max_r=3.5, pad_road=1.15, pad_stage=1.85, require_footprint=0.25, min_clear=0.90, forbid_cloud=False)
        if spot:
            build_crystal_cluster(f"SM_W5_Amethyst_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=720 + idx, crystal_key="crystal_amethyst")
            grid.register_obstacle(spot[0], spot[1], 0.85)
    for ai, (ax, ay) in enumerate([(-6.8, 19.5), (-4.5, 22.0), (-8.2, 16.5), (1.8, 29.8)]):
        spot = find_safe_land_spot(grid, ax, ay, max_r=3.0, pad_road=1.10, pad_stage=1.75, require_footprint=0.22, min_clear=0.80, forbid_cloud=False)
        if spot:
            build_astrolabe_arch(f"SM_W5_Pillar_{ai}", col_arch, loc=(spot[0], spot[1], spot[2] - 0.02), rot_z=ai * 0.8, scale=0.88, tex_dir=tex_dir)
            grid.register_obstacle(spot[0], spot[1], 0.75)
    # Hot air balloon moored above World 5 cloud bridge!
    build_hot_air_balloon("W5_ArcaneBalloon", col_anim, loc=(-4.5, 34.8, 1.58), scale=0.96, tex_dir=tex_dir)

    # --- WORLD 6 / WORLD 8: STARLIGHT REACH & COSMIC OBSERVATORY ---
    spot_obs = find_safe_land_spot(grid, -47.4, 58.6, max_r=4.0, pad_road=1.4, pad_stage=2.0, require_footprint=0.45)
    obs_x, obs_y, h_obs = spot_obs if spot_obs else (-47.4, 58.6, max(0.75, grid.sample_bilinear_height(-47.4, 58.6)))
    build_cosmic_observatory("W6_Observatory", col_anim, loc=(obs_x, obs_y, h_obs), scale=1.45, tex_dir=tex_dir)

    for idx, (hx, hy, rot, wk, rk, rs) in enumerate([
        (-36.5, 40.5, 0.2, "wall_sky", "cosmos_dome", "dome"),
        (-46.0, 48.0, -0.3, "wall_lavender", "roof_plum", "dome"),
        (-58.5, 56.2, 0.4, "wall_sky", "cosmos_dome", "dome"),
        (-52.2, 62.5, -0.2, "wall_cream", "wizard_roof", "arcane"),
        (-44.0, 56.8, 0.3, "wall_lavender", "cosmos_dome", "dome"),
    ]):
        spot = find_safe_land_spot(grid, hx, hy, max_r=4.5, pad_road=1.40, pad_stage=2.05, require_footprint=0.45)
        if spot:
            build_stylized_building(f"SM_W6_Dome{idx}_", col_arch, loc=(spot[0], spot[1], spot[2]), rot_z=rot, width=1.22, depth=1.08, wall_h=0.58, roof_h=0.48, wall_key=wk, roof_key=rk, trim_key="brass_gold", awning_key="awning_blue", roof_style=rs, has_awning=False, has_chimney=False, base_embed=0.08, tex_dir=tex_dir)

    # Sculpted Ringed Mini-Planets floating magically around World 6 (replaces ugly grey icospheres!)
    for pi, (px, py, pz, psc, phex) in enumerate([
        (-48.4, 57.6, 1.85, 0.95, "#4E82D8"),
        (-52.8, 63.2, 1.95, 1.05, "#C86A9C"),
        (-43.2, 53.8, 1.65, 0.85, "#4EC4B8"),
        (-57.2, 50.8, 1.75, 0.92, "#926AE2"),
        (-37.8, 37.8, 1.45, 0.82, "#E89C4E"),
    ]):
        build_ringed_mini_planet(f"W6_Planet_{pi}", col_anim, loc=(px, py, pz), scale=psc, planet_hex=phex)

    for idx, (cx, cy, sc) in enumerate([(-35.2, 39.2, 1.28), (-49.2, 46.8, 1.32), (-57.5, 52.5, 1.28), (-60.0, 59.5, 1.38), (-45.5, 61.5, 1.25), (-52.5, 52.5, 1.20)]):
        spot = find_safe_land_spot(grid, cx, cy, max_r=4.0, pad_road=1.35, pad_stage=2.0, require_footprint=0.35)
        if spot:
            build_crystal_cluster(f"SM_W6_StarCrystal_{idx}", col_foliage, loc=(spot[0], spot[1], spot[2] - 0.04), scale=sc, seed=820 + idx, crystal_key="crystal_cyan")
    for ai, (ax, ay) in enumerate([(-49.6, 55.2), (-45.6, 55.6), (-48.4, 51.0), (-36.0, 37.8), (-55.8, 56.5), (-43.2, 50.2), (-51.8, 45.2)]):
        spot = find_safe_land_spot(grid, ax, ay, max_r=3.5, pad_road=1.25, pad_stage=1.85, require_footprint=0.25)
        if spot:
            build_astrolabe_arch(f"SM_W6_Astrolabe_{ai}", col_arch, loc=(spot[0], spot[1], spot[2] - 0.02), rot_z=ai * 0.6, scale=0.98, tex_dir=tex_dir)
    for idx, (cx, cy, cz, sc) in enumerate([
        (-39.5, 39.2, 0.42, (2.6, 1.9, 0.90)), (-42.2, 53.0, 0.72, (2.6, 1.8, 0.88)),
        (-53.5, 57.0, 0.88, (2.8, 2.0, 0.95)), (-61.5, 52.0, 0.82, (2.4, 1.7, 0.85)),
        (-48.6, 44.2, 0.48, (2.4, 1.8, 0.82)), (-33.0, 35.8, 0.36, (2.3, 1.7, 0.80)),
    ]):
        build_sculpted_cloud(f"SM_W6_Cloud_{idx}", col_foliage, loc=(cx, cy, cz), scale=sc, seed=850 + idx)

    # --- BEACH ARCHIPELAGO (44-SEGMENT SILKY CURVED ISLETS, TIKI BARS, SURFBOARDS, LIGHTHOUSE!) ---
    m_sand_terrain = get_or_create_material("MAT_WM_Terrain_BeachSand", PALETTE_HEX["beach_sand"], "sand", tex_dir, "T_WM_SandBeach")

    beach_islets = [
        ("SM_Beach_Islet_NW_Gateway",   13.6, -28.8, 3.0, 3.4, 0.56, True,  901),
        ("SM_Beach_Islet_North_Cove",   26.0, -18.8, 4.7, 2.25, 0.62, True,  902),
        ("SM_Beach_Islet_NE_Tiki",      38.5, -18.6, 4.4, 2.35, 0.66, True,  903),
        ("SM_Beach_Islet_Center_Reef",  29.9, -29.8, 1.58, 1.28, 0.38, False, 904),
        ("SM_Beach_Islet_SW_Lagoon",    15.2, -39.8, 3.7, 2.85, 0.58, True,  905),
        ("SM_Beach_Islet_South_Atoll",  29.5, -43.4, 5.3, 2.45, 0.64, True,  906),
        ("SM_Beach_Islet_SE_Lighthouse",48.4, -36.5, 3.9, 4.9, 0.82, True,  907),
    ]

    for iname, ix, iy, rx, ry, tz, has_grass, iseed in beach_islets:
        rng = random.Random(iseed)
        bm = bmesh.new()
        # High-resolution 44-segment curved organic sandbar sloping gently into shallow turquoise lagoon!
        # Steep drop below z=-0.22 so shoreline foam hugs cleanly with ZERO wide banded skirts!
        rings_spec = [
            (1.16, -1.05, "#C4A262"),
            (1.06, -0.22, "#DFC07C"),
            (0.95,  0.04, "#F2D796"),
            (0.80,  0.22, "#F8E2A8"),
            (0.58,  tz * 0.82, "#7AC254" if has_grass else "#F8E2A8"),
            (0.30,  tz, "#96D668" if has_grass else "#FCF0C6"),
        ]
        segs = 44
        ring_verts = []
        ring_cols = []
        for rad_m, rz, chex in rings_spec:
            rv = []
            for s in range(segs):
                a = (s / segs) * math.pi * 2.0
                wobble = 1.0 + 0.12 * math.sin(a * 3.0 + iseed) + 0.06 * math.cos(a * 5.0 - iseed * 0.7)
                px = ix + math.cos(a) * rx * rad_m * wobble
                py = iy + math.sin(a) * ry * rad_m * wobble
                rv.append(bm.verts.new((px, py, rz)))
            ring_verts.append(rv)
            ring_cols.append(hex_to_srgb(chex))
        v_top = bm.verts.new((ix, iy, tz + 0.10))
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

        # Lush coconut palm clusters + coastal coral rock coves!
        n_palms = 5 if rx >= 3.6 else 3
        for pi in range(n_palms):
            pa = (pi / n_palms) * 6.28 + iseed * 0.4
            rad_f = 0.48 if pi % 2 == 0 else 0.34
            px = ix + math.cos(pa) * rx * rad_f
            py = iy + math.sin(pa) * ry * rad_f
            build_palm_tree(f"SM_Beach_Palm_{iseed}_{pi}", col_foliage, loc=(px, py, tz * 0.78), scale=rng.uniform(0.92, 1.25), seed=iseed * 10 + pi, tex_dir=tex_dir)
        for ri in range(3):
            ra = (ri / 3.0) * 6.28 + iseed * 0.9
            build_stylized_rock(
                f"SM_Beach_CoralRock_{iseed}_{ri}",
                col_foliage,
                loc=(ix + math.cos(ra) * rx * 0.80, iy + math.sin(ra) * ry * 0.80, 0.04),
                scale=(0.64, 0.50, 0.40),
                seed=iseed * 20 + ri,
                rock_key="beach_coral_pink" if ri == 0 else ("beach_coral_orange" if ri == 1 else "rock_warm"),
                mossy=False,
                tex_dir=tex_dir,
            )

    # Grand Headland Lighthouse + Keeper's Cottage!
    build_lighthouse_landmark("Beach_Headland", col_anim, loc=(48.4, -37.2, 0.76), scale=1.38, tex_dir=tex_dir)

    # Open-Air Woven-Thatch Tiki Beach Bars across the Resort!
    build_stylized_building("SM_Beach_TikiNorth_", col_arch, loc=(25.8, -18.8, 0.60), rot_z=0.05, width=1.28, depth=1.02, wall_h=0.54, roof_h=0.44, wall_key="wall_cream", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_mint", roof_style="tiki", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)
    build_stylized_building("SM_Beach_TikiNE_", col_arch, loc=(38.6, -18.5, 0.64), rot_z=-0.18, width=1.18, depth=0.96, wall_h=0.52, roof_h=0.42, wall_key="wall_coral", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_red", roof_style="tiki", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)
    build_stylized_building("SM_Beach_TikiSouth_", col_arch, loc=(29.5, -43.2, 0.62), rot_z=3.14, width=1.30, depth=1.00, wall_h=0.54, roof_h=0.44, wall_key="wall_sky", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_blue", roof_style="tiki", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)
    build_stylized_building("SM_Beach_TikiSW_", col_arch, loc=(15.0, -39.8, 0.56), rot_z=0.45, width=1.10, depth=0.90, wall_h=0.50, roof_h=0.40, wall_key="wall_ochre", roof_key="roof_thatch", trim_key="beach_pier_wood", awning_key="awning_red", roof_style="tiki", has_chimney=False, base_embed=0.10, tex_dir=tex_dir)

    # Wooden Fishing Piers with glowing lanterns!
    build_wooden_pier("SM_Beach_Pier_North", col_arch, loc=(23.6, -20.1, -0.05), rot_z=3.14, length=2.1, width=0.98, tex_dir=tex_dir)
    build_wooden_pier("SM_Beach_Pier_SE", col_arch, loc=(46.2, -33.6, -0.05), rot_z=1.57, length=2.0, width=0.98, tex_dir=tex_dir)
    build_wooden_pier("SM_Beach_Pier_NE", col_arch, loc=(36.8, -20.0, -0.05), rot_z=3.14, length=1.8, width=0.92, tex_dir=tex_dir)

    # Striped Parasol + Lounge Chair + Surfboard Sets + Giant Sandcastles!
    for idx, (px, py, pz, sk) in enumerate([
        (13.6, -27.0, 0.36, "awning_red"), (28.0, -19.2, 0.44, "awning_blue"),
        (36.8, -19.2, 0.46, "awning_mint"), (16.2, -39.0, 0.40, "awning_red"),
        (31.8, -43.0, 0.44, "awning_blue"), (47.4, -33.6, 0.50, "awning_red"),
        (24.2, -18.8, 0.44, "awning_gold"), (40.4, -18.6, 0.46, "awning_blue"),
        (27.0, -43.6, 0.44, "awning_mint"),
    ]):
        build_beach_parasol(f"SM_Beach_Parasol_{idx}", col_foliage, loc=(px, py, pz), scale=1.12, stripe_key=sk)

    build_sandcastle_prop("SM_Beach_Sandcastle_1", col_foliage, loc=(29.9, -29.8, 0.38), scale=1.15, tex_dir=tex_dir)
    build_sandcastle_prop("SM_Beach_Sandcastle_2", col_foliage, loc=(27.4, -42.6, 0.48), scale=1.15, tex_dir=tex_dir)

    # Colorful Curved-Sail Moored Sailboats + Channel Buoys!
    for idx, (bx, by, brot, hk) in enumerate([
        (15.2, -23.0, 0.4, "beach_boat_teal"), (44.2, -26.5, -0.6, "beach_boat_yellow"),
        (21.5, -40.8, 1.1, "awning_red"), (39.0, -40.5, -1.2, "beach_boat_teal"),
        (32.5, -20.8, 0.8, "beach_boat_yellow"),
    ]):
        build_moored_boat(f"Beach_{idx}", col_anim, loc=(bx, by, -0.14), rot_z=brot, scale=1.08, hull_key=hk, tex_dir=tex_dir)
    for idx, (bx, by) in enumerate([(11.8, -19.8), (14.6, -21.2), (16.4, -22.2), (43.8, -22.2)]):
        build_channel_buoy(f"Channel_{idx}", col_anim, loc=(bx, by, -0.14), scale=0.95)

    # Tiki Torches & Lush Tropical Hibiscus Bushes!
    for ti, (tx, ty, tz) in enumerate([
        (24.6, -19.5, 0.48), (27.0, -19.5, 0.48), (37.5, -19.2, 0.50), (39.7, -19.2, 0.50),
        (28.3, -42.4, 0.48), (30.7, -42.4, 0.48), (46.8, -34.8, 0.58), (48.2, -39.0, 0.56),
        (14.5, -28.0, 0.42), (15.2, -38.6, 0.44), (13.0, -29.8, 0.42), (49.2, -35.0, 0.58),
    ]):
        build_tiki_torch(f"SM_Beach_TikiTorch_{ti}", col_arch, loc=(tx, ty, tz), scale=1.0)
    for hi, (hx, hy, hz, hcol) in enumerate([
        (24.2, -18.2, 0.48, "#FF6688"), (27.6, -18.2, 0.46, "#FFD446"),
        (37.2, -17.8, 0.50, "#FF6688"), (39.8, -17.8, 0.48, "#FFD446"),
        (12.8, -29.8, 0.44, "#FF6688"), (14.4, -40.4, 0.46, "#FFD446"),
        (28.0, -44.0, 0.48, "#FF6688"), (49.4, -35.2, 0.58, "#FFD446"),
        (31.2, -44.0, 0.48, "#FF8A5C"), (16.4, -40.4, 0.44, "#FF6688"),
    ]):
        build_bush_or_flower_cluster(f"SM_Beach_Hibiscus_{hi}", col_foliage, loc=(hx, hy, hz), scale=0.98, seed=940 + hi, foliage_key="beach_palm_frond", with_flowers=True, flower_hex=hcol, tex_dir=tex_dir)


# ---------------------------------------------------------------------------
# Phase 4: Rich Deterministic Ecological Biome Scatter + Global 3D Grass Tufts
# ---------------------------------------------------------------------------
def scatter_biome_flora(grid, col_foliage, layout_records, tex_dir, vertical_slice_only=False):
    """Dense, ecological biome-specific scatter covering ALL landmasses + global 3D grass tufts!"""
    rng = random.Random(20261128)
    placed_pts = []

    m_tuft_g = get_or_create_material("MAT_WM_Leaf_foliage_bright", PALETTE_HEX["foliage_bright"], "foliage", tex_dir, "T_WM_Foliage")
    m_tuft_y = get_or_create_material("MAT_WM_Flower_Yellow", "#FFE35A", "foliage")
    m_tuft_p = get_or_create_material("MAT_WM_Flower_Pink", "#FA9AC0", "foliage")
    bm_global_tufts = bmesh.new()
    tuft_count = 0

    for iy in range(1, grid.ny - 1, 2):
        by = grid.min_y + iy * grid.step
        for ix in range(1, grid.nx - 1, 2):
            bx = grid.min_x + ix * grid.step
            if vertical_slice_only and not (-12.5 <= bx <= 10.5 and -10.5 <= by <= 7.5):
                continue
            if -10.5 <= bx <= 8.5 and -5.5 <= by <= 6.2:
                continue

            k, h = grid.sample(bx, by)
            if k != 1:
                continue
            jx = bx + rng.uniform(-0.65, 0.65)
            jy = by + rng.uniform(-0.65, 0.65)
            if grid.sample(jx, jy)[0] != 1:
                continue
            if grid.near_road_or_stage(jx, jy, road_pad=1.50, stage_pad=2.30):
                continue
            if grid.is_on_cloud(jx, jy, pad=0.80):
                continue
            if grid.hits_obstacle(jx, jy, extra_r=1.45):
                continue

            biome = classify_biome(jx, jy)
            if biome == "beach":
                continue

            # Scatter subtle 3D meadow grass/wildflower tufts on grassy biomes!
            if biome in ("world1_grassland", "world3_forest", "world4_marsh", "world5_arcane") and rng.random() < 0.36 and tuft_count < 420:
                jz_t = grid.sample_bilinear_height(jx, jy)
                fl_m = (1 if tuft_count % 2 == 0 else 2) if (tuft_count % 3 == 0) else None
                add_grass_tuft_to_bmesh(bm_global_tufts, jx, jy, jz_t, scale=rng.uniform(0.9, 1.35), seed=9000 + tuft_count, mat_grass=0, mat_flower=fl_m)
                tuft_count += 1

            min_sep = 2.40 if biome in ("world3_forest", "world1_grassland", "world4_marsh") else 2.85
            if any((jx - px) ** 2 + (jy - py) ** 2 < min_sep * min_sep for px, py in placed_pts):
                continue

            prob = {
                "world1_grassland": 0.68,
                "world2_skymine": 0.44,
                "world3_forest": 0.80,
                "world4_marsh": 0.58,
                "world5_arcane": 0.54,
                "world6_cosmos": 0.34,
            }.get(biome, 0.45)
            if rng.random() > prob:
                continue

            placed_pts.append((jx, jy))
            grid.register_obstacle(jx, jy, 1.25)
            jz = grid.sample_bilinear_height(jx, jy) - 0.04
            idx = len(placed_pts)
            sc = rng.uniform(0.92, 1.28)

            if biome == "world1_grassland":
                roll = rng.random()
                if roll < 0.40:
                    build_broadleaf_tree(f"SM_Scat_W1Oak_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", "foliage_bright", tex_dir)
                elif roll < 0.56:
                    build_broadleaf_tree(f"SM_Scat_W1Cherry_{idx}", col_foliage, (jx, jy, jz), sc * 0.96, 1000 + idx, "blossom_deep", "blossom_pink", tex_dir)
                elif roll < 0.70:
                    build_broadleaf_tree(f"SM_Scat_W1Autumn_{idx}", col_foliage, (jx, jy, jz), sc * 0.96, 1000 + idx, "foliage_autumn", "foliage_gold", tex_dir)
                elif roll < 0.84:
                    build_pine_tree(f"SM_Scat_W1Pine_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "forest_pine_mid", "forest_pine_tip", tex_dir)
                else:
                    build_bush_or_flower_cluster(f"SM_Scat_W1Bush_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", True, "#FFE066", tex_dir)
            elif biome == "world2_skymine":
                if jy > -1.0 or jz > 0.25:
                    build_stylized_rock(f"SM_Scat_W2Boulder_{idx}", col_foliage, (jx, jy, jz), (0.60 * sc, 0.48 * sc, 0.40 * sc), 1000 + idx, "mine_rock", False, tex_dir)
                elif jx > -35.0:
                    build_pine_tree(f"SM_Scat_W2CoastPine_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "forest_pine_mid", "forest_pine_tip", tex_dir)
                elif rng.random() < 0.40:
                    build_desert_cactus(f"SM_Scat_W2Cactus_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx)
                else:
                    build_stylized_rock(f"SM_Scat_W2Boulder_{idx}", col_foliage, (jx, jy, jz), (0.62 * sc, 0.50 * sc, 0.42 * sc), 1000 + idx, "mine_rock", False, tex_dir)
            elif biome == "world3_forest":
                roll = rng.random()
                if roll < 0.62:
                    build_pine_tree(f"SM_Scat_W3Pine_{idx}", col_foliage, (jx, jy, jz), sc * 1.12, 1000 + idx, "forest_pine_mid", "forest_pine_tip", tex_dir)
                elif roll < 0.84:
                    build_broadleaf_tree(f"SM_Scat_W3Oak_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", "foliage_bright", tex_dir)
                else:
                    build_bush_or_flower_cluster(f"SM_Scat_W3Bush_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", True, "#FFE066", tex_dir)
            elif biome == "world4_marsh":
                roll = rng.random()
                if roll < 0.35:
                    build_willow_tree(f"SM_Scat_W4Willow_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, tex_dir)
                elif roll < 0.62:
                    build_bamboo_grove(f"SM_Scat_W4Bamboo_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, tex_dir)
                elif roll < 0.80:
                    build_broadleaf_tree(f"SM_Scat_W4Cherry_{idx}", col_foliage, (jx, jy, jz), sc * 0.95, 1000 + idx, "blossom_deep", "blossom_pink", tex_dir)
                else:
                    build_stylized_rock(f"SM_Scat_W4Rock_{idx}", col_foliage, (jx, jy, jz), (0.56 * sc, 0.46 * sc, 0.34 * sc), 1000 + idx, "marsh_cliff", True, tex_dir)
            elif biome == "world5_arcane":
                roll = rng.random()
                if roll < 0.42:
                    build_pine_tree(f"SM_Scat_W5Pine_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "forest_pine_mid", "foliage_bright", tex_dir)
                elif roll < 0.72:
                    build_broadleaf_tree(f"SM_Scat_W5GoldTree_{idx}", col_foliage, (jx, jy, jz), sc * 0.95, 1000 + idx, "foliage_autumn", "foliage_gold", tex_dir)
                else:
                    build_bush_or_flower_cluster(f"SM_Scat_W5Bush_{idx}", col_foliage, (jx, jy, jz), sc, 1000 + idx, "foliage_mid", True, "#D29BFF", tex_dir)
            elif biome == "world6_cosmos":
                build_stylized_rock(f"SM_Scat_W6Meteor_{idx}", col_foliage, (jx, jy, jz), (0.58 * sc, 0.50 * sc, 0.38 * sc), 1000 + idx, "cosmos_ground", False, tex_dir)

            layout_records.append({"id": f"scatter_{biome}_{idx}", "biome": biome, "pos": [round(jx, 2), round(jy, 2), round(jz, 2)], "scale": round(sc, 2)})

    if len(bm_global_tufts.verts) > 0:
        finalize_mesh("SM_Global_MeadowGrassTufts", bm_global_tufts, [m_tuft_g, m_tuft_y, m_tuft_p], col_foliage, uv_scale=2.0, vcol_bottom_dark=0.68)
    else:
        bm_global_tufts.free()

    print(f"Ecological scatter placed {len(placed_pts)} flora/rock instances + {tuft_count} 3D grass/flower tufts.")


# ---------------------------------------------------------------------------
# Phase 5: Smart Spatial Batching (Preserves Section 3.1 & WM_Anim_*!)
# ---------------------------------------------------------------------------
def merge_static_chunks(protected_prefixes):
    # CRITICAL: refresh dependency graph so newly created objects have true world-space matrix_world!
    bpy.context.view_layer.update()
    groups = {}
    for obj in list(bpy.data.objects):
        if obj.type != "MESH" or not obj.data or len(obj.data.vertices) == 0:
            continue
        if any(obj.name.startswith(p) for p in protected_prefixes):
            continue
        if obj.name.startswith("WM_Anim_"):
            continue
        nl = obj.name.lower()
        mat0 = obj.data.materials[0].name if obj.data.materials and obj.data.materials[0] else "default"
        corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
        cx = sum(v.x for v in corners) / 8.0
        cy = sum(v.y for v in corners) / 8.0
        biome = classify_biome(cx, cy)
        # 24m spatial grid cells so Unity frustum & shadow-cascade culling skips ~85% of off-screen meshes!
        gx = int(math.floor(cx / 24.0))
        gy = int(math.floor(cy / 24.0))

        if any(k in nl for k in ("_canopy", "pine", "palm", "bush", "willow", "cherry", "bamboo", "tuft", "grassandflowers")):
            role = "FoliageWind"
        elif "MAT_WM_Terrain" in mat0 or "MAT_WM_Cloud_Terrace" in mat0 or "MAT_WM_Star_Deck" in mat0:
            role = "Terrain"
        elif "MAT_WM_Road" in mat0 or "MAT_WM_Bridge" in mat0 or "MAT_WM_Ramp" in mat0:
            role = "Roads"
        elif "MAT_WM_Cloud_Fluffy" in mat0:
            role = "Clouds"
        elif "MAT_WM_Water" in mat0:
            role = "Water"
        else:
            role = "ArchitectureProps"

        groups.setdefault((biome, gx, gy, role), []).append(obj)

    col_baked = bpy.data.collections.get("WRM_Chunked_World") or bpy.data.collections.new("WRM_Chunked_World")
    if col_baked.name not in bpy.context.scene.collection.children:
        bpy.context.scene.collection.children.link(col_baked)

    merged_count = 0
    for (biome, gx, gy, role), objs in groups.items():
        if len(objs) <= 1:
            continue
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.hide_viewport = False
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        with bpy.context.temp_override(active_object=objs[0], selected_objects=objs, selected_editable_objects=objs):
            bpy.ops.object.join()
        joined = bpy.context.view_layer.objects.active
        joined.name = f"SM_Chunk_{biome}_{gx}_{gy}_{role}"
        for c in list(joined.users_collection):
            c.objects.unlink(joined)
        col_baked.objects.link(joined)
        merged_count += len(objs)

    print(f"Spatial chunking merged {merged_count} static meshes into {len(groups)} tightly-culled spatial chunks; total scene objects={len(bpy.data.objects)}")


# ---------------------------------------------------------------------------
# Phase 6: Export Data Manifests (Section 16.5)
# ---------------------------------------------------------------------------
def write_manifests(data_dir, grid, layout_records, fbx_out, blend_out, tex_dir):
    os.makedirs(data_dir, exist_ok=True)
    header = {
        "schema_version": "1.1.0",
        "units": "meters",
        "source_coord_system": "Blender_RightHanded_ZUp",
        "unity_coord_system": "Unity_LeftHanded_YUp_Via_180Y_Root",
        "transform_rule": "Blender(X,Y,Z) -> UnityWorld(X,Z,Y) under WorldMapDirector localRotation Euler(0,180,0)",
        "rotation_convention": "Euler_XYZ_Radians",
    }

    with open(os.path.join(data_dir, "world_layout.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "seed": 20261128, "instance_count": len(layout_records), "instances": layout_records}, f, ensure_ascii=False, indent=2)

    with open(os.path.join(data_dir, "stage_anchors.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "stage_count": len(grid.stages), "spawn_unity": [grid.spawn[0], grid.spawn[2], grid.spawn[1]], "stages": grid.stages}, f, ensure_ascii=False, indent=2)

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
            "shader_spec": "Overcooked/WrmStylizedTerrain v3 (sculpted hills + deep submerged cliffs + coastal boulders + painterly grass)",
        }, f, ensure_ascii=False, indent=2)

    road_cells = []
    for iy in range(g["ny"]):
        for ix in range(g["nx"]):
            if g["kindCodes"][iy * g["nx"] + ix] == 2:
                road_cells.append([round(g["blMinX"] + ix * g["step"], 2), round(g["blMinY"] + iy * g["step"], 2), round(g["heights"][iy * g["nx"] + ix], 3)])
    with open(os.path.join(data_dir, "road_graph.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "road_cell_count": len(road_cells), "road_cells_sample_stride1": road_cells[:500], "stage_count": len(grid.stages)}, f, ensure_ascii=False, indent=2)

    mats = []
    for m in sorted(bpy.data.materials, key=lambda x: x.name):
        if m.users == 0:
            continue
        bsdf = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None) if m.use_nodes and m.node_tree else None
        bc = list(bsdf.inputs["Base Color"].default_value) if bsdf else [1, 1, 1, 1]
        mats.append({
            "id": m.name,
            "base_color_linear": [round(c, 4) for c in bc],
            "roughness": round(float(bsdf.inputs["Roughness"].default_value), 3) if bsdf else 0.75,
            "metallic": round(float(bsdf.inputs["Metallic"].default_value), 3) if bsdf else 0.0,
            "unity_shader_route": (
                "Overcooked/WrmStylizedTerrain" if "Terrain" in m.name
                else ("Overcooked/WrmStylizedWater" if "Water" in m.name else "Overcooked/WrmStylizedDiorama")
            ),
        })
    with open(os.path.join(data_dir, "material_manifest.json"), "w", encoding="utf-8") as f:
        json.dump({**header, "material_count": len(mats), "materials": mats}, f, ensure_ascii=False, indent=2)

    assets = []
    for o in sorted(bpy.data.objects, key=lambda x: x.name):
        if o.type != "MESH" or not o.data:
            continue
        corners = [o.matrix_world @ Vector(c) for c in o.bound_box]
        bmin = [round(min(v[i] for v in corners), 3) for i in range(3)]
        bmax = [round(max(v[i] for v in corners), 3) for i in range(3)]
        assets.append({
            "id": o.name,
            "source_blend": os.path.relpath(blend_out, os.path.dirname(data_dir)).replace("\\", "/"),
            "export_fbx": os.path.relpath(fbx_out, os.path.dirname(data_dir)).replace("\\", "/"),
            "materials": [m.name for m in o.data.materials if m],
            "verts": len(o.data.vertices),
            "polys": len(o.data.polygons),
            "bounds_min": bmin,
            "bounds_max": bmax,
            "collider_policy": "grid_driven_WorldMapTerrainSampler_non_mesh",
            "license": "Original procedural project asset (CC0 / Proprietary project code)",
            "version": "3.0.0",
        })
    total_polys = sum(a["polys"] for a in assets)
    with open(os.path.join(data_dir, "asset_manifest.json"), "w", encoding="utf-8") as f:
        json.dump({
            **header,
            "source_blend": os.path.relpath(blend_out, os.path.dirname(data_dir)).replace("\\", "/"),
            "export_fbx": os.path.relpath(fbx_out, os.path.dirname(data_dir)).replace("\\", "/"),
            "asset_count": len(assets),
            "total_tris": total_polys,
            "meshes": assets,
            "assets": assets,
        }, f, ensure_ascii=False, indent=2)

    with open(os.path.join(data_dir, "lighting_camera.json"), "w", encoding="utf-8") as f:
        json.dump({
            **header,
            "directional_key_light": {"color_srgb": "#FFF0D2", "intensity": 1.62, "shadow_type": "Soft", "shadow_resolution": 4096, "shadow_cascades": 4, "shadow_depth_bias": 0.02, "shadow_normal_bias": 0.12},
            "sky_fill_light": {"color_srgb": "#94C8FF", "intensity": 0.50},
            "ambient_trilight": {"sky": "#8AC8FF", "equator": "#B2DCF8", "ground": "#5A4A38"},
            "post_processing": {"tonemapping": "Neutral", "bloom_threshold": 1.05, "bloom_intensity": 0.32, "contrast": 14, "saturation": 16, "vignette": 0.12, "ssao_intensity": 0.85, "ssao_radius": 0.45},
            "cameras": {
                "title_camera": {"fov": 35.0, "near": 0.1, "far": 5000.0},
                "follow_camera": {"fov": 35.0, "offset_unity": [0.0, 9.0, -8.8], "pitch_deg": 47.0},
                "overview_camera": {"fov": 42.0, "height_unity": 56.0, "pitch_deg": 54.0},
            },
        }, f, ensure_ascii=False, indent=2)


# ---------------------------------------------------------------------------
# Main Entrypoint
# ---------------------------------------------------------------------------
def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=("vertical_slice", "full"), default="full")
    ap.add_argument("--source-blend", required=True)
    ap.add_argument("--wm-json", required=True)
    ap.add_argument("--tex-dir", required=True)
    ap.add_argument("--blend-out", required=True)
    ap.add_argument("--fbx-out", required=True)
    ap.add_argument("--glb-out", default=None)
    ap.add_argument("--data-dir", required=True)
    args = ap.parse_args(argv)

    bpy.ops.wm.open_mainfile(filepath=args.source_blend)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0

    grid = WorldGrid(args.wm_json)
    layout_records = []

    kept_tags = purge_prototype_objects(grid)
    coastal_pts = upgrade_retained_geometry(grid, kept_tags, args.tex_dir)

    # Register exact 2D bounding boxes of all cloud terraces so NO trees/cacti ever spawn on white clouds!
    bpy.context.view_layer.update()
    for obj_name, tag in kept_tags.items():
        if tag == "cloud_terrace":
            obj = bpy.data.objects.get(obj_name)
            if obj is not None:
                cs = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
                grid.register_cloud_box(min(v.x for v in cs), max(v.x for v in cs), min(v.y for v in cs), max(v.y for v in cs))

    col_sec31 = bpy.data.collections.new("WRM_Section31_Protected")
    col_arch = bpy.data.collections.new("WRM_Architecture")
    col_foliage = bpy.data.collections.new("WRM_Foliage_And_Rocks")
    col_anim = bpy.data.collections.new("WRM_Animated_Landmarks")
    col_beach = bpy.data.collections.new("WRM_Beach_Archipelago")
    for c in (col_sec31, col_arch, col_foliage, col_anim, col_beach):
        scene.collection.children.link(c)

    build_home_valley_slice(grid, col_sec31, col_arch, col_foliage, col_anim, layout_records, args.tex_dir)

    if args.mode == "full":
        build_all_other_worlds_and_beach(grid, col_arch, col_foliage, col_anim, col_beach, layout_records, args.tex_dir)
        scatter_coastal_boulders_and_cloud_rims(grid, coastal_pts, col_foliage, args.tex_dir)
        scatter_biome_flora(grid, col_foliage, layout_records, args.tex_dir, vertical_slice_only=False)
    else:
        scatter_coastal_boulders_and_cloud_rims(grid, coastal_pts, col_foliage, args.tex_dir)
        scatter_biome_flora(grid, col_foliage, layout_records, args.tex_dir, vertical_slice_only=True)

    protected_prefixes = ("Far coral house ", "Blue foreground kiosk ", "Forest hut ", "Forest pennant ")
    merge_static_chunks(protected_prefixes)

    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)
    for mat in list(bpy.data.materials):
        if mat.users == 0:
            bpy.data.materials.remove(mat)

    os.makedirs(os.path.dirname(os.path.abspath(args.blend_out)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(args.fbx_out)), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=args.blend_out)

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

    if args.glb_out:
        os.makedirs(os.path.dirname(os.path.abspath(args.glb_out)), exist_ok=True)
        bpy.ops.export_scene.gltf(
            filepath=args.glb_out,
            export_format="GLB",
            export_texcoords=True,
            export_normals=True,
            export_attributes=True,
            export_materials="EXPORT",
            export_image_format="NONE",
        )

    write_manifests(args.data_dir, grid, layout_records, args.fbx_out, args.blend_out, args.tex_dir)

    total_tris = sum(len(o.data.polygons) for o in bpy.data.objects if o.type == "MESH" and o.data)
    sec31_count = sum(1 for o in bpy.data.objects if any(o.name.startswith(p) for p in protected_prefixes))
    anim_count = sum(1 for o in bpy.data.objects if o.name.startswith("WM_Anim_"))
    print(f"OK {args.fbx_out} (objects={len(bpy.data.objects)}, tris={total_tris}, sec31={sec31_count}, anim={anim_count})")


if __name__ == "__main__":
    main()
