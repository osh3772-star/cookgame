"""Section 17.3 BFS reachability & Section 3.1 preservation checker for worldmap_connected.json."""
import argparse
import collections
import json
import math
import os
import sys


def clamp(v, lo, hi):
    return lo if v < lo else (hi if v > hi else v)


def sample_grid(grid, ux, uz):
    nx = grid["nx"]
    ny = grid["ny"]
    step = grid["step"]
    fx = (ux - grid["blMinX"]) / step
    fy = (uz - grid["blMinY"]) / step
    ix0 = clamp(int(math.floor(fx)), 0, nx - 2)
    iy0 = clamp(int(math.floor(fy)), 0, ny - 2)
    tx = clamp(fx - ix0, 0.0, 1.0)
    ty = clamp(fy - iy0, 0.0, 1.0)
    nix = clamp(int(round(fx)), 0, nx - 1)
    niy = clamp(int(round(fy)), 0, ny - 1)
    kinds = grid["kindCodes"]
    heights = grid["heights"]
    center_kind = kinds[niy * nx + nix]

    corners = [
        nx * iy0 + ix0,
        nx * iy0 + ix0 + 1,
        nx * (iy0 + 1) + ix0,
        nx * (iy0 + 1) + ix0 + 1,
    ]
    weights = [
        (1.0 - tx) * (1.0 - ty),
        tx * (1.0 - ty),
        (1.0 - tx) * ty,
        tx * ty,
    ]
    w_sum = 0.0
    h_sum = 0.0
    fallback_kind = center_kind
    for idx, w in zip(corners, weights):
        k = kinds[idx]
        if k > 0:
            w_sum += w
            h_sum += heights[idx] * w
            if fallback_kind == 0:
                fallback_kind = k
    height_y = (h_sum / w_sum) if w_sum > 1e-4 else heights[niy * nx + nix]
    final_kind = center_kind if center_kind > 0 else (fallback_kind if w_sum > 0.25 else 0)
    return final_kind, height_y


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--json", required=True, help="Path to worldmap_connected.json")
    parser.add_argument("--out", required=True, help="Output JSON report path")
    args = parser.parse_args()

    with open(args.json, "r", encoding="utf-8") as f:
        data = json.load(f)

    grid = data["terrainGrid"]
    nx, ny = grid["nx"], grid["ny"]
    kinds = grid["kindCodes"]
    heights = grid["heights"]
    spawn = data["spawn"]
    sx = int(round(spawn["x"] - grid["blMinX"]))
    sy = int(round(-spawn["z"] - grid["blMinY"]))

    spawn_idx = sy * nx + sx
    spawn_kind = kinds[spawn_idx]
    reachable = set()
    if spawn_kind > 0:
        reachable.add(spawn_idx)
        q = collections.deque([spawn_idx])
        while q:
            cur = q.popleft()
            cx, cy = cur % nx, cur // nx
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nx_, ny_ = cx + dx, cy + dy
                if 0 <= nx_ < nx and 0 <= ny_ < ny:
                    idx = ny_ * nx + nx_
                    if kinds[idx] > 0 and idx not in reachable:
                        reachable.add(idx)
                        q.append(idx)

    # Precompute reachable (x, z) coordinates
    reach_coords = [(grid["blMinX"] + (idx % nx), grid["blMinY"] + (idx // nx)) for idx in reachable]
    radius = 2.35
    r2 = radius * radius

    stages = data["stages"]
    stage_results = []
    reached_count = 0
    beach_count = 0
    beach_water_ok = 0
    world_counts = {}
    kind_counts = {}

    for st in stages:
        ux, uy, uz = st["pos"][0], st["pos"][1], -st["pos"][2]
        k, h = sample_grid(grid, ux, uz)
        can_reach = any((cx - ux) ** 2 + (cz - uz) ** 2 <= r2 for cx, cz in reach_coords)
        ok = (k > 0) and can_reach
        if ok:
            reached_count += 1
        is_beach = st["id"].startswith("beach-")
        if is_beach:
            beach_count += 1
            if k == 3:
                beach_water_ok += 1
        w = st.get("world", "")
        world_counts[w] = world_counts.get(w, 0) + 1
        sk = st.get("kind", "")
        kind_counts[sk] = kind_counts.get(sk, 0) + 1
        stage_results.append({
            "id": st["id"],
            "label": st.get("label"),
            "world": w,
            "stage_kind": sk,
            "unity_pos": [round(ux, 3), round(uy, 3), round(uz, 3)],
            "sampled_kind": k,
            "sampled_height": round(h, 4),
            "reachable": ok,
        })

    # Count lagoon cells (kind == 3)
    water_lane_cells = sum(1 for k in kinds if k == 3)
    drivable_cells = sum(1 for k in kinds if k > 0)
    lagoon_box_cells = 0
    for iy in range(ny):
        uz = grid["blMinY"] + iy * grid["step"]
        for ix in range(nx):
            ux = grid["blMinX"] + ix * grid["step"]
            idx = iy * nx + ix
            if 15 <= ux <= 45 and -41 <= uz <= -21 and kinds[idx] == 3:
                lagoon_box_cells += 1

    passed = (
        len(stages) == 70
        and reached_count == 70
        and beach_count == 13
        and beach_water_ok == 13
        and spawn_kind > 0
    )

    report = {
        "passed": passed,
        "json_path": args.json,
        "stage_total": len(stages),
        "stage_reachable": reached_count,
        "beach_total": beach_count,
        "beach_on_water_lane": beach_water_ok,
        "spawn_unity": [spawn["x"], spawn["y"], -spawn["z"]],
        "spawn_grid_kind": spawn_kind,
        "grid_size": [nx, ny],
        "drivable_cells": drivable_cells,
        "reachable_cells": len(reachable),
        "water_lane_cells_total": water_lane_cells,
        "beach_lagoon_box_water_cells": lagoon_box_cells,
        "world_counts": world_counts,
        "stage_kind_counts": kind_counts,
        "unreachable_stages": [s for s in stage_results if not s["reachable"]],
        "stages": stage_results,
    }

    os.makedirs(os.path.dirname(os.path.abspath(args.out)), exist_ok=True)
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)

    print(f"BFS: {reached_count}/{len(stages)} reachable | Beach water-lane: {beach_water_ok}/{beach_count} | Water cells: {water_lane_cells} (lagoon box: {lagoon_box_cells})")
    if not passed:
        print("FAIL BFS check", file=sys.stderr)
        sys.exit(1)
    print(f"OK {args.out}")


if __name__ == "__main__":
    main()
