#!/usr/bin/env python3
"""
Open all blocked sea-crossing routes on the World Map terrainGrid so the
amphibious Food Truck (with automatic pontoons on kind == 3 water lanes)
never hits invisible walls when entering or crossing the ocean between
Mainland (W1-W6), Beach Archipelago, and Winter Island.

Preserves all existing land (kind == 1), road (kind == 2), and beach water
(kind == 3) cells, keeps a 1-cell outer world-edge safety border (kind == 0),
and converts all navigable interior ocean & coastal cove cells from kind == 0
to kind == 3 at sea level (-0.13m, matching StylizedWorldSea at y = -0.14m).
"""
import json
from collections import Counter, deque
from pathlib import Path

JSON_PATH = (
    Path(__file__).resolve().parents[1]
    / "Assets"
    / "Resources"
    / "Data"
    / "worldmap_connected.json"
)

SEA_LEVEL_Y = -0.13


def main() -> None:
    data = json.loads(JSON_PATH.read_text(encoding="utf-8"))
    grid = data["terrainGrid"]
    nx, ny = int(grid["nx"]), int(grid["ny"])
    minx, miny = float(grid["blMinX"]), float(grid["blMinY"])
    kinds = list(grid["kindCodes"])
    heights = list(grid["heights"])

    before_counts = Counter(kinds)

    # 1. Identify exterior ocean via 4-neighbor BFS from grid boundary over kind in {0, 3}
    exterior = set()
    q = deque()
    for ix in range(nx):
        for iy in (0, ny - 1):
            idx = iy * nx + ix
            if kinds[idx] in (0, 3) and idx not in exterior:
                exterior.add(idx)
                q.append(idx)
    for iy in range(ny):
        for ix in (0, nx - 1):
            idx = iy * nx + ix
            if kinds[idx] in (0, 3) and idx not in exterior:
                exterior.add(idx)
                q.append(idx)

    while q:
        cur = q.popleft()
        cx, cy = cur % nx, cur // nx
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            tx, ty = cx + dx, cy + dy
            if 0 <= tx < nx and 0 <= ty < ny:
                tidx = ty * nx + tx
                if kinds[tidx] in (0, 3) and tidx not in exterior:
                    exterior.add(tidx)
                    q.append(tidx)

    opened_ocean = 0
    opened_coves = 0
    patched_land_holes = 0

    for iy in range(ny):
        for ix in range(nx):
            idx = iy * nx + ix
            if kinds[idx] != 0:
                continue

            # Keep a crisp 1-cell outer map-edge safety boundary as kind == 0
            if ix == 0 or ix == nx - 1 or iy == 0 or iy == ny - 1:
                continue

            if idx in exterior:
                kinds[idx] = 3
                heights[idx] = SEA_LEVEL_Y
                opened_ocean += 1
            else:
                # Interior pocket inside an island: water/marsh cove vs tiny land gap
                if heights[idx] <= 0.15:
                    kinds[idx] = 3
                    heights[idx] = SEA_LEVEL_Y
                    opened_coves += 1
                else:
                    kinds[idx] = 1
                    patched_land_holes += 1

    # 2. Smooth the Winter Island SW entry pier ramp (ux=20..25, uz=-16..-18)
    #    so the truck rolls gently from ocean (-0.13) onto the snow plaza (0.69)
    ramp_rows = {
        -16: 0.24,
        -17: 0.04,
        -18: -0.08,
    }
    for uz, target_h in ramp_rows.items():
        iy = round(uz - miny)
        if not (1 <= iy < ny - 1):
            continue
        for ux in range(20, 26):
            ix = round(ux - minx)
            if not (1 <= ix < nx - 1):
                continue
            idx = iy * nx + ix
            if kinds[idx] == 3:
                heights[idx] = target_h

    # Ensure existing Winter pier cells (ux=21..24, uz=-19..-20) sit cleanly at sea level
    for uz in (-19, -20):
        iy = round(uz - miny)
        for ux in range(20, 26):
            ix = round(ux - minx)
            idx = iy * nx + ix
            if kinds[idx] == 3:
                heights[idx] = SEA_LEVEL_Y

    grid["kindCodes"] = kinds
    grid["heights"] = [round(float(h), 4) for h in heights]

    # 3. Verify all invariants before writing
    # (a) Forest Hut footprint must stay kind == 1
    for uz in (4, 5):
        for ux in (-5, -4):
            iy = round(uz - miny)
            ix = round(ux - minx)
            assert kinds[iy * nx + ix] == 1, f"Forest hut cell ({ux},{uz}) must remain kind 1!"

    # (b) All 13 Beach beacons must stay kind == 3
    beach_stages = [s for s in data["stages"] if s["id"].startswith("beach-")]
    assert len(beach_stages) == 13, f"Expected 13 beach stages, got {len(beach_stages)}"
    for st in beach_stages:
        ux, uz = st["pos"][0], -st["pos"][2]
        ix, iy = round(ux - minx), round(uz - miny)
        assert kinds[iy * nx + ix] == 3, f"{st['id']} at ({ux},{uz}) must be kind 3!"

    # (c) All 8 Winter beacons must stay kind == 1
    winter_stages = [s for s in data["stages"] if s["kind"] == "winter"]
    assert len(winter_stages) == 8, f"Expected 8 winter stages, got {len(winter_stages)}"
    for st in winter_stages:
        ux, uz = st["pos"][0], -st["pos"][2]
        ix, iy = round(ux - minx), round(uz - miny)
        assert kinds[iy * nx + ix] == 1, f"{st['id']} at ({ux},{uz}) must be kind 1!"

    # (d) Full 4-neighbor BFS reachability from spawn to all 78 stages
    sx = round(data["spawn"]["x"] - minx)
    sy = round(-data["spawn"]["z"] - miny)
    assert kinds[sy * nx + sx] > 0, "Spawn cell must be drivable"
    seen = {sy * nx + sx}
    bfs = deque([sy * nx + sx])
    while bfs:
        cur = bfs.popleft()
        cx, cy = cur % nx, cur // nx
        for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
            tx, ty = cx + dx, cy + dy
            if 0 <= tx < nx and 0 <= ty < ny:
                tidx = ty * nx + tx
                if kinds[tidx] > 0 and tidx not in seen:
                    seen.add(tidx)
                    bfs.append(tidx)

    for st in data["stages"]:
        ux, uz = st["pos"][0], -st["pos"][2]
        ix, iy = round(ux - minx), round(uz - miny)
        assert (iy * nx + ix) in seen, f"Stage {st['id']} at ({ux},{uz}) is NOT reachable!"

    JSON_PATH.write_text(
        json.dumps(data, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    after_counts = Counter(kinds)
    print(f"Updated {JSON_PATH}")
    print(f"Before kinds: {dict(before_counts)}")
    print(f"After  kinds: {dict(after_counts)}")
    print(
        f"Opened exterior ocean={opened_ocean}, interior coves={opened_coves}, "
        f"patched land holes={patched_land_holes}"
    )
    print(
        f"Verified: {len(data['stages'])}/78 stages reachable ({len(seen)} drivable cells), "
        f"13/13 beach kind=3, 8/8 winter kind=1, Forest Hut intact."
    )


if __name__ == "__main__":
    main()
