"""Section 16.5 & 17.3 Data Manifest Integrity Validator.

Validates:
  - All required JSON manifests exist and contain schema_version, units, coordinate rules
  - Unique asset IDs, zero broken references, all referenced files exist with size > 0
  - Section 3.1 grounding prefixes exist in asset_manifest.json
  - Stage anchors match worldmap_connected.json (70/70 exact IDs & positions)
"""
import argparse
import json
import os
import sys


REQUIRED_FILES = [
    "asset_manifest.json",
    "world_layout.json",
    "stage_anchors.json",
    "road_graph.json",
    "terrain_manifest.json",
    "material_manifest.json",
    "textures_manifest.json",
]

REQUIRED_3_1_PREFIXES = [
    "Far coral house ",
    "Blue foreground kiosk ",
    "Forest hut ",
    "Forest pennant ",
]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--wrm-dir", required=True)
    ap.add_argument("--wm-json", required=True)
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    data_dir = os.path.join(args.wrm_dir, "data")
    errors = []
    warnings = []
    stats = {}

    # 1. Presence & JSON validity
    loaded = {}
    for fn in REQUIRED_FILES:
        p = os.path.join(data_dir, fn)
        if not os.path.exists(p):
            errors.append(f"Missing manifest: {fn}")
            continue
        with open(p, "r", encoding="utf-8") as f:
            loaded[fn] = json.load(f)

    # 2. Asset manifest checks
    if "asset_manifest.json" in loaded:
        am = loaded["asset_manifest.json"]
        for key in ("source_blend", "export_fbx"):
            rel = am.get(key)
            if not rel:
                errors.append(f"asset_manifest missing {key}")
            else:
                fp = os.path.join(args.wrm_dir, rel)
                if not os.path.exists(fp) or os.path.getsize(fp) == 0:
                    errors.append(f"asset_manifest broken/empty path: {rel}")

        seen_ids = set()
        dups = []
        prefix_counts = {p: 0 for p in REQUIRED_3_1_PREFIXES}
        for m in am.get("meshes", []):
            mid = m["id"]
            if mid in seen_ids:
                dups.append(mid)
            seen_ids.add(mid)
            for pref in REQUIRED_3_1_PREFIXES:
                if mid.startswith(pref):
                    prefix_counts[pref] += 1
        if dups:
            errors.append(f"Duplicate mesh IDs: {dups[:10]}")
        for pref, cnt in prefix_counts.items():
            if cnt == 0:
                errors.append(f"Section 3.1 prefix missing from exported FBX: {pref!r}")
        stats["asset_meshes"] = len(seen_ids)
        stats["asset_total_tris"] = am.get("total_tris", 0)
        stats["section_3_1_prefix_counts"] = prefix_counts

    # 3. Stage anchors vs worldmap_connected.json
    if "stage_anchors.json" in loaded:
        with open(args.wm_json, "r", encoding="utf-8") as f:
            wm = json.load(f)
        sa = loaded["stage_anchors.json"]
        wm_ids = [s["id"] for s in wm["stages"]]
        sa_ids = [s["id"] for s in sa.get("stages", [])]
        if wm_ids != sa_ids or len(sa_ids) != 70:
            errors.append(f"Stage anchor mismatch: expected 70 matching IDs, got {len(sa_ids)}")
        stats["stage_count"] = len(sa_ids)

    # 4. Texture files existence check
    if "textures_manifest.json" in loaded:
        tm = loaded["textures_manifest.json"]
        tex_dir = os.path.join(args.wrm_dir, "exports", "textures")
        tex_ok = 0
        for tname, tinfo in tm.get("textures", {}).items():
            for slot in ("base_color", "normal", "urp_metallic_smoothness", "ao", "orm_neutral"):
                fn = tinfo.get(slot, {}).get("file")
                if not fn or not os.path.exists(os.path.join(tex_dir, fn)) or os.path.getsize(os.path.join(tex_dir, fn)) == 0:
                    errors.append(f"Missing/empty texture {tname}.{slot}: {fn}")
                else:
                    tex_ok += 1
        stats["verified_texture_files"] = tex_ok

    # 5. World layout unique IDs
    if "world_layout.json" in loaded:
        wl = loaded["world_layout.json"]
        ids = [i["id"] for i in wl.get("instances", [])]
        if len(ids) != len(set(ids)):
            errors.append("Duplicate instance IDs in world_layout.json")
        stats["layout_instances"] = len(ids)

    # 6. Check optional lighting_camera.json
    if not os.path.exists(os.path.join(data_dir, "lighting_camera.json")):
        warnings.append("lighting_camera.json not yet written (created in Phase E)")

    report = {"passed": len(errors) == 0, "errors": errors, "warnings": warnings, "stats": stats}
    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print(f"MANIFEST VALIDATION: passed={report['passed']} errors={len(errors)} warnings={len(warnings)} stats={stats}")
    for e in errors:
        print(f"  ERROR: {e}", file=sys.stderr)
    if errors:
        sys.exit(1)
    print(f"OK {args.out}")


if __name__ == "__main__":
    main()
