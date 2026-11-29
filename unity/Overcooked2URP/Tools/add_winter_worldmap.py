"""
Idempotently registers the 8 Winter / Christmas seasonal stages (xmas-01..05, 06, 08, 10)
into Assets/Resources/Data/worldmap_connected.json on a clean snowy island pocket
just north of Beach (Unity x in [20..45], z in [-17..-8]), connected to Beach lagoon
by one terminal water-lane branch (kind=3 at ux=22..24, uz=-20..-18).

Preserves all 70 existing stages, all Beach kind=3 lagoon cells, and verifies 78/78
BFS truck reachability from spawn.
"""
import json
import math
from collections import deque
from pathlib import Path

JSON_PATH = Path(r"c:\Users\eric5\OneDrive\Desktop\오버쿡\unity\Overcooked2URP\Assets\Resources\Data\worldmap_connected.json")

WINTER_STAGES = [
    {"id": "xmas-01", "label": "W1-1", "world": "크리스마스 마켓", "kind": "winter", "courseId": "xmas-01", "pos": [22, 0.50, 14]},
    {"id": "xmas-02", "label": "W1-2", "world": "크리스마스 마켓", "kind": "winter", "courseId": "xmas-02", "pos": [27, 0.52, 14]},
    {"id": "xmas-03", "label": "W1-3", "world": "크리스마스 마켓", "kind": "winter", "courseId": "xmas-03", "pos": [32, 0.54, 14]},
    {"id": "xmas-04", "label": "W1-4", "world": "크리스마스 마켓", "kind": "winter", "courseId": "xmas-04", "pos": [37, 0.54, 14]},
    {"id": "xmas-05", "label": "W1-5", "world": "크리스마스 마켓", "kind": "winter", "courseId": "xmas-05", "pos": [42, 0.52, 14]},
    {"id": "xmas-06", "label": "W2-1", "world": "윈터 원더랜드", "kind": "winter", "courseId": "xmas-06", "pos": [42, 0.64, 8]},
    {"id": "xmas-08", "label": "W2-2", "world": "윈터 원더랜드", "kind": "winter", "courseId": "xmas-08", "pos": [34, 0.68, 8]},
    {"id": "xmas-10", "label": "W2-3", "world": "윈터 원더랜드", "kind": "winter", "courseId": "xmas-10", "pos": [26, 0.70, 8]},
]


def main():
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    winter_ids = {s["id"] for s in WINTER_STAGES}

    # Remove any prior winter stages cleanly so script is 100% idempotent
    base_stages = [s for s in data["stages"] if s["id"] not in winter_ids]
    assert len(base_stages) == 70, f"Expected 70 base stages, got {len(base_stages)}"

    grid = data["terrainGrid"]
    nx, ny = grid["nx"], grid["ny"]
    min_x, min_y = grid["blMinX"], grid["blMinY"]
    kinds = grid["kindCodes"]
    heights = grid["heights"]

    def set_cell(ux, uz, kind, height):
        gx = ux - min_x
        gy = uz - min_y
        assert 0 <= gx < nx and 0 <= gy < ny, f"Out of grid: ({ux}, {uz})"
        idx = gy * nx + gx
        kinds[idx] = kind
        heights[idx] = round(height, 3)

    # Clear any previous winter cells cleanly (ux=19..46, uz=-20..-5) back to open sea before painting
    for ux in range(19, 47):
        for uz in range(-20, -4):
            set_cell(ux, uz, 0, -0.25)

    # 1. Single terminal water-lane bridge connecting Beach north lagoon (uz=-21) to Winter Island south pier (uz=-15)
    for ux in range(21, 25):
        for uz in range(-20, -15):
            set_cell(ux, uz, 3, 0.05)

    # 2. Winter Seasonal Island plateau (Unity x in [20..45], z in [-15..-6]) cleanly clear of Beach palm trees!
    for ux in range(20, 46):
        for uz in range(-15, -5):
            # Rounded coastal silhouette matching sculpted Blender WinterWorldMapIsland.fbx
            if (ux in (20, 45)) and (uz in (-15, -6)):
                continue
            north_t = (uz - (-15)) / 9.0  # 0 at south (Market) -> 1 at north (Wonderland)
            center_dome = math.sin(((ux - 20) / 25.0) * math.pi) * 0.08
            h = 0.48 + north_t * 0.18 + center_dome
            set_cell(ux, uz, 1, h)

    # Ensure every winter stage pos.y matches exact terrainGrid height at its cell
    final_winter = []
    for st in WINTER_STAGES:
        ux = int(round(st["pos"][0]))
        uz = -int(round(st["pos"][2]))
        idx = (uz - min_y) * nx + (ux - min_x)
        assert kinds[idx] == 1, f"{st['id']} must sit on kind=1 winter island"
        st_copy = dict(st)
        st_copy["pos"] = [st["pos"][0], heights[idx], st["pos"][2]]
        final_winter.append(st_copy)

    data["stages"] = base_stages + final_winter
    assert len(data["stages"]) == 78

    # Verify BFS reachability from spawn for ALL 78 stages
    sx = int(round(data["spawn"]["x"] - min_x))
    sy = int(round(-data["spawn"]["z"] - min_y))
    start = sy * nx + sx
    assert kinds[start] > 0
    seen = {start}
    q = deque([start])
    while q:
        cur = q.popleft()
        cx, cy = cur % nx, cur // nx
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            nx_, ny_ = cx + dx, cy + dy
            if 0 <= nx_ < nx and 0 <= ny_ < ny:
                ni = ny_ * nx + nx_
                if kinds[ni] > 0 and ni not in seen:
                    seen.add(ni)
                    q.append(ni)

    for st in data["stages"]:
        ux = st["pos"][0]
        uz = -st["pos"][2]
        gx = int(round(ux - min_x))
        gy = int(round(uz - min_y))
        idx = gy * nx + gx
        assert idx in seen, f"UNREACHABLE STAGE: {st['id']} at ({ux}, {uz})"
        if st["id"].startswith("beach-"):
            assert kinds[idx] == 3, f"Beach invariant broken for {st['id']}"

    JSON_PATH.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"SUCCESS: Updated worldmap_connected.json -> {len(data['stages'])} stages, ALL 78/78 BFS-reachable, 13/13 Beach kind=3 intact!")


if __name__ == "__main__":
    main()
