"""Deep analysis of Overcooked2_Story_World_Connected_v05_2.blend, WorldMapConnected.fbx, and worldmap_connected.json."""
import json
import os
import collections

WRM = r"C:\Users\eric5\OneDrive\Desktop\오버쿡\worldmap_remaster"
PROJ = r"C:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP"

with open(os.path.join(WRM, "validation", "source_audit.json"), encoding="utf-8") as f:
    audit = json.load(f)
with open(os.path.join(PROJ, "Assets", "Resources", "Data", "worldmap_connected.json"), encoding="utf-8") as f:
    wm_json = json.load(f)

bl = audit["Overcooked2_Story_World_Connected_v05_2.blend"]
fbx = audit["WorldMapConnected.fbx"]

bl_names = set(bl["all_object_names"])
fbx_names = set(fbx["all_object_names"])

print("=== BLEND vs FBX DIFF ===")
print(f"BLEND objects: {len(bl_names)} | FBX objects: {len(fbx_names)} | Shared: {len(bl_names & fbx_names)}")
print(f"Only in BLEND ({len(bl_names - fbx_names)}): {sorted(bl_names - fbx_names)[:40]}")
print(f"Only in FBX ({len(fbx_names - bl_names)}): {sorted(fbx_names - bl_names)[:40]}")

print("\n=== ALL BLEND COLLECTIONS ===")
for cn, cv in sorted(bl["collections"].items()):
    print(f"  {cn:62s} objs={cv['objects']}")

print("\n=== ALL 27 SECTION 3.1 TARGETS IN FBX ===")
for t in fbx["section_3_1_targets"]:
    b = t["bounds"]
    print(f"  {t['name']:46s} bl_min={b['min']} bl_max={b['max']} mats={t['mats']}")

print("\n=== ALL 70 STAGES IN worldmap_connected.json ===")
by_world = collections.OrderedDict()
for st in wm_json["stages"]:
    ux, uy, uz = st["pos"][0], st["pos"][1], -st["pos"][2]
    by_world.setdefault(st["world"], []).append((st["id"], st["label"], st["kind"], st.get("courseId", ""), round(ux, 2), round(uy, 2), round(uz, 2)))

for w, items in by_world.items():
    xs = [i[4] for i in items]
    zs = [i[6] for i in items]
    print(f"\n[{w}] count={len(items)} Unity X=[{min(xs):.1f}..{max(xs):.1f}] Z=[{min(zs):.1f}..{max(zs):.1f}]")
    for it in items:
        print(f"  {it[0]:14s} label={it[1]:8s} kind={it[2]:8s} course={it[3]:14s} unity=({it[4]:6.2f}, {it[5]:5.2f}, {it[6]:6.2f})")

print("\n=== TERRAIN GRID SUMMARY ===")
g = wm_json["terrainGrid"]
kc = collections.Counter(g["kindCodes"])
print(f"Grid: nx={g['nx']} ny={g['ny']} step={g['step']} blMinX={g['blMinX']} blMaxX={g['blMaxX']} blMinY={g['blMinY']} blMaxY={g['blMaxY']}")
print(f"Kind counts: {dict(kc)} (0=void, 1=grass/land, 2=road, 3=water-lane)")
hs = [h for k, h in zip(g["kindCodes"], g["heights"]) if k > 0]
print(f"Drivable height range: min={min(hs):.3f} max={max(hs):.3f}")
# Check if FBX has any meshes in beach region X in [15,45], Y_bl in [-41,-21]
print("\n=== CHECK FBX COVERAGE OF EACH WORLD BOUNDING BOX ===")
# Re-read full mesh bounds from source_audit? Wait: source_audit only stored top_meshes_by_tris!
print("(Note: full per-mesh spatial map will be generated directly in Blender.)")
