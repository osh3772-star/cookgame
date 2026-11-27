"""Summarize source_audit.json cleanly."""
import json
import sys

path = sys.argv[1] if len(sys.argv) > 1 else r"C:\Users\eric5\OneDrive\Desktop\오버쿡\worldmap_remaster\validation\source_audit.json"
with open(path, encoding="utf-8") as f:
    d = json.load(f)

for k, v in d.items():
    print("========================================")
    print(f"FILE: {k}")
    print(f"  objects={v['object_count']}, meshes={v['mesh_count']}, verts={v['total_verts']}, tris={v['total_tris']}, mats={v['material_count']}")
    print(f"  bounds={v['global_bounds']}")
    print(f"  collections={list(v['collections'].items())[:25]}")
    print(f"  top_prefixes={v['top_prefixes'][:25]}")
    print(f"  section_3_1_targets count={len(v['section_3_1_targets'])}")
    for t in v["section_3_1_targets"][:15]:
        print(f"    3.1: {t['name']} loc={t['loc']} bounds={t['bounds']} mats={t['mats']}")
    print("  top_meshes_by_tris (top 15):")
    for m in v["top_meshes_by_tris"][:15]:
        sz = m["bounds"]["size"] if m["bounds"] else None
        print(f"    {m['name']}: tris={m['tris']} mats={m['mats'][:3]} uv={m['uv_layers']} vcol={m['color_attrs']} size={sz}")
    print("  sample materials (first 25):")
    for mat in v["materials"][:25]:
        print(f"    MAT {mat['name']}: users={mat['users']} base={mat['base_color']} img={mat['has_image']} nodes={mat['node_types']}")
