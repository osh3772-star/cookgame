"""Rune floor, Meteor, Market crane and Chop timing props. Run after load_mglib.py."""
import math, random
import bmesh
import mglib as L
from mathutils import Vector

L.reset()
L.REPORT.clear()
random.seed(23)

white = L.mat("Plain", "F7F4EE")
slot = L.mat("Slot", "4A90D9")
tint = L.mat("Tint", "E84338")
iron = L.mat("Metal", "4A4E57")
iron_l = L.mat("Metal", "8A909A")
gold = L.mat("Gold", "F6C343")
wood_d = L.mat("Plain", "6B4428")
wood_m = L.mat("Plain", "8A5A36")
wood_l = L.mat("Plain", "B07A45")

# ------------------------------------------------------------ rune floor tile (1.72 x 1.72 x 0.24, origin centre)
stone_t = L.mat("Shade", "3B3152")
stone_e = L.mat("Plain", "2A2340")
tile = [L.box("slab", (1.72, 1.72, 0.2), stone_t, loc=(0, 0, -0.02), bevel=0.06, seg=2),
        L.box("under", (1.6, 1.6, 0.06), stone_e, loc=(0, 0, -0.11), bevel=0.02)]
tile.append(L.torus("ring", 0.62, 0.035, tint, loc=(0, 0, 0.085), n=48, m=6, scale=(1, 1, 0.5)))
tile.append(L.torus("ring2", 0.42, 0.02, tint, loc=(0, 0, 0.085), n=40, m=5, scale=(1, 1, 0.5)))
for k in range(6):  # glyph strokes between the rings
    a = 2 * math.pi * k / 6
    tile.append(L.box(f"glyph{k}", (0.16, 0.035, 0.02), tint, loc=(math.cos(a) * 0.52, math.sin(a) * 0.52, 0.085), rot=(0, 0, math.degrees(a) + 90), bevel=0.008))
    tile.append(L.box(f"tick{k}", (0.05, 0.035, 0.02), tint, loc=(math.cos(a + 0.25) * 0.52, math.sin(a + 0.25) * 0.52, 0.085), rot=(0, 0, math.degrees(a)), bevel=0.008))
bm = bmesh.new()  # centre star
pts = []
for k in range(10):
    a = math.pi / 2 + k * math.pi / 5
    r = 0.2 if k % 2 == 0 else 0.08
    pts.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, 0)))
bm.faces.new(pts)
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.02)
tile.append(L.from_bm("star", bm, tint, loc=(0, 0, 0.075)))
for sx in (-1, 1):
    for sy in (-1, 1):
        tile.append(L.cyl(f"stud{sx}{sy}", 0.05, 0.03, L.mat("Metal", "8C7BB5"), loc=(sx * 0.72, sy * 0.72, 0.085), n=10, bevel=0.01))
L.finish("MgRuneTile", [L.join(tile, "Tile")], angle=(55, 0, 25))

candle_w = L.mat("Plain", "EFE6D2")
flame = L.mat("Glow", "FFB347")
cand = []
for k, (x, y, h) in enumerate([(0, 0, 0.42), (0.14, 0.08, 0.3), (-0.12, 0.1, 0.24), (0.05, -0.14, 0.34)]):
    cand.append(L.cyl(f"wax{k}", 0.055, h, candle_w, loc=(x, y, h / 2), n=12, bevel=0.01))
    cand.append(L.ico(f"flame{k}", 0.03, flame, loc=(x, y, h + 0.05), scale=(1, 1, 1.8), sub=1))
cand.append(L.cyl("dish", 0.26, 0.03, L.mat("Metal", "B08D57"), loc=(0, 0, 0.015), n=20, bevel=0.01))
L.finish("MgCandles", [L.join(cand, "Candles")], angle=(70, 0, 30))

# ------------------------------------------------------------ meteors (Ø ~0.65, origin centre)
rock = L.mat("Plain", "7A4E33")
rock_d = L.mat("Plain", "4E3426")
lava = L.mat("Glow", "FF8A3D")


def meteor(name, body_mat, crack_mat, seed, spikes=0, spike_mat=None):
    core = L.ico("core", 0.3, body_mat, sub=3)
    L.displace(core, 0.06, 4.0, seed=seed)
    parts = [core]
    rnd = random.Random(seed)
    for k in range(7):
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))).normalized()
        parts.append(L.ico(f"crack{k}", 0.05, crack_mat, loc=d * 0.29, scale=(1.6, 0.5, 0.25), rot=(rnd.uniform(0, 180), rnd.uniform(0, 180), 0), sub=1))
    for k in range(spikes):
        phi = math.acos(1 - 2 * (k + 0.5) / spikes)
        th = math.pi * (1 + 5 ** 0.5) * k
        d = Vector((math.cos(th) * math.sin(phi), math.sin(th) * math.sin(phi), math.cos(phi)))
        rot = d.to_track_quat("Z", "Y").to_euler()
        parts.append(L.cone(f"spike{k}", 0.06, 0.2, spike_mat, loc=d * 0.33, rot=tuple(math.degrees(a) for a in rot), n=6))
    return L.join(parts, name, smooth_angle=50)


L.finish("MgMeteor", [meteor("Meteor", rock, lava, 3)])
L.finish("MgMeteorGold", [meteor("Meteor", gold, L.mat("Glow", "FFF1A8"), 9)])
L.finish("MgMeteorSpiked", [meteor("Meteor", L.mat("Plain", "3A1414"), L.mat("Glow", "FF3B30"), 17, spikes=14, spike_mat=L.mat("Plain", "1E0A0A"))])

# ------------------------------------------------------------ market crane
# heavy crate 0.62 (iron banded), golden crate 0.5 — origin centre
hv = [L.box("box", (0.6, 0.6, 0.6), L.mat("Plain", "5A4232"), bevel=0.02)]
for k in range(3):
    hv.append(L.box(f"plankH{k}", (0.61, 0.61, 0.012), L.mat("Plain", "3E2D22"), loc=(0, 0, -0.2 + k * 0.2), bevel=0.0))
for ax in range(3):
    for s in (-1, 1):
        size = [0.63, 0.63, 0.63]
        size[ax] = 0.05
        loc = [0, 0, 0]
        loc[ax] = s * 0.22
        hv.append(L.box(f"band{ax}{s}", tuple(size if ax != 2 else (0.63, 0.63, 0.05)), iron, loc=tuple(loc), bevel=0.01))
for sx in (-1, 1):
    for sy in (-1, 1):
        for sz in (-1, 1):
            hv.append(L.sphere(f"rivet{sx}{sy}{sz}", 0.025, iron_l, loc=(sx * 0.3, sy * 0.3, sz * 0.3), u=8, v=6))
hv.append(L.box("label", (0.26, 0.01, 0.14), L.mat("Plain", "D9C7A0"), loc=(0, -0.312, 0.05), bevel=0.005))
hv.append(L.box("labelmark", (0.12, 0.012, 0.03), L.mat("Plain", "2A2A2E"), loc=(0, -0.317, 0.05), bevel=0.0))
L.finish("MgCrateHeavy", [L.join(hv, "Crate")], angle=(65, 0, 30))

gd = [L.box("box", (0.48, 0.48, 0.42), gold, loc=(0, 0, -0.03), bevel=0.03),
      L.box("lid", (0.5, 0.5, 0.1), L.mat("Gold", "E9B32F"), loc=(0, 0, 0.2), bevel=0.03)]
for sx in (-1, 1):
    gd.append(L.box(f"strap{sx}", (0.06, 0.51, 0.53), L.mat("Plain", "8A3B2A"), loc=(sx * 0.14, 0, 0.0), bevel=0.01))
gd.append(L.box("lock", (0.08, 0.03, 0.1), iron_l, loc=(0, -0.255, 0.12), bevel=0.01))
for k, c in enumerate(("E84338", "37C864", "4A90D9")):
    gd.append(L.ico(f"jewel{k}", 0.035, L.mat("Gloss", c), loc=(-0.1 + k * 0.1, -0.245, -0.05), sub=1))
L.finish("MgCrateGold", [L.join(gd, "Crate")], angle=(65, 0, 30))

# claw head: hub "Claw" + four prongs "Prong0..3" with their pivot on the hub rim
claw = [L.cyl("hub", 0.2, 0.16, iron_l, loc=(0, 0, 0.0), n=20, bevel=0.03),
        L.cyl("cap", 0.12, 0.1, iron, loc=(0, 0, 0.12), n=16, bevel=0.02),
        L.torus("ringtop", 0.05, 0.018, iron, loc=(0, 0, 0.2), rot=(90, 0, 0), n=14, m=6)]
claw_obj = L.join(claw, "Claw")
prongs = []
for k in range(4):
    a = k * 90
    pr = [L.box("upper", (0.05, 0.05, 0.22), iron, loc=(0, -0.05, -0.1), rot=(-25, 0, 0), bevel=0.012),
          L.box("lower", (0.05, 0.05, 0.2), iron, loc=(0, -0.06, -0.28), rot=(25, 0, 0), bevel=0.012),
          L.cone("tip", 0.03, 0.06, iron_l, loc=(0, -0.02, -0.39), rot=(180, 0, 0), n=6)]
    pj = L.join(pr, f"Prong{k}")
    me = pj.data
    from mathutils import Matrix
    me.transform(Matrix.Translation((0, -0.17, -0.05)))  # hang off the hub rim
    me.transform(Matrix.Rotation(math.radians(a), 4, "Z"))
    pivot = Matrix.Rotation(math.radians(a), 4, "Z") @ Vector((0, -0.17, -0.05))
    me.transform(Matrix.Translation(-pivot))
    pj.location = pivot
    prongs.append(pj)
L.finish("MgCraneClaw", [claw_obj] + prongs, angle=(80, 0, 30))

trolley = [L.box("body", (1.0, 0.8, 0.3), slot, loc=(0, 0, 0.0), bevel=0.05),
           L.box("roof", (0.6, 0.5, 0.18), L.mat("Plain", "F2F2F2"), loc=(0, 0.05, 0.24), bevel=0.04),
           L.box("window", (0.5, 0.01, 0.1), L.mat("Gloss", "9FD3F0"), loc=(0, -0.2, 0.25), bevel=0.0),
           L.cyl("pulley", 0.12, 0.12, iron, loc=(0, 0, -0.2), rot=(0, 90, 0), n=16, bevel=0.02)]
for sx in (-1, 1):
    for sy in (-1, 1):
        trolley.append(L.cyl(f"wheel{sx}{sy}", 0.09, 0.06, L.mat("Plain", "2A2A2E"), loc=(sx * 0.52, sy * 0.3, 0.12), rot=(0, 90, 0), n=14, bevel=0.015))
trolley.append(L.box("stripe", (1.02, 0.82, 0.05), L.mat("Plain", "2A2A2E"), loc=(0, 0, -0.08), bevel=0.01))
L.finish("MgCraneTrolley", [L.join(trolley, "Trolley")], angle=(65, 0, 30))

wick = L.mat("Plain", "C9A36A")
wick_d = L.mat("Plain", "A9834C")
basket = [L.lathe("weave", [(0.9, 0.0), (0.92, 0.02), (1.0, 0.35), (1.05, 0.68), (0.98, 0.68), (0.93, 0.36), (0.85, 0.06), (0.0, 0.06)], wick, n=40, cap_bottom=True)]
for k in range(5):
    basket.append(L.torus(f"rib{k}", 0.93 + k * 0.024, 0.018, wick_d, loc=(0, 0, 0.1 + k * 0.12), n=40, m=6))
basket.append(L.torus("rim", 1.03, 0.05, slot, loc=(0, 0, 0.68), n=40, m=8))
L.finish("MgBasket", [L.join(basket, "Basket")], angle=(55, 0, 30))

# ------------------------------------------------------------ chop timing
knife_b = L.mat("Metal", "D8DEE6")
handle = L.mat("Plain", "3A2A20")
kn = [L.box("blade", (0.04, 0.9, 0.22), knife_b, loc=(0, 0, 0.11), bevel=0.012)]
for v in kn[0].data.vertices:  # chef-knife belly and point
    t = (v.co.y + 0.45) / 0.9
    if v.co.z < 0:
        v.co.z += t * t * 0.08
    if v.co.z > 0 and t > 0.75:
        v.co.z -= (t - 0.75) * 0.6
    v.co.x *= 1.0 if v.co.z > 0 else 0.35
kn.append(L.box("bolster", (0.07, 0.05, 0.18), iron_l, loc=(0, -0.475, 0.14), bevel=0.012))
kn.append(L.box("handle", (0.07, 0.36, 0.1), handle, loc=(0, -0.68, 0.17), bevel=0.03))
for k in range(3):
    kn.append(L.cyl(f"rivet{k}", 0.012, 0.075, iron_l, loc=(0, -0.58 - k * 0.1, 0.17), rot=(0, 90, 0), n=8))
L.finish("MgKnife", [L.join(kn, "Knife", pivot=(0, 0, 0))], angle=(75, 0, 70))

board = L.mat("Plain", "E9D2A8")
board_e = L.mat("Plain", "D3B27E")
bd = [L.box("board", (2.6, 0.9, 0.06), board, loc=(0, 0, 0.03), bevel=0.025, seg=3),
      L.box("groove", (2.4, 0.02, 0.008), board_e, loc=(0, -0.38, 0.06), bevel=0.0),
      L.box("groove2", (2.4, 0.02, 0.008), board_e, loc=(0, 0.38, 0.06), bevel=0.0),
      L.cyl("hole", 0.05, 0.065, L.mat("Plain", "B5915C"), loc=(1.15, 0.28, 0.03), n=14)]
L.finish("MgCuttingBoard", [L.join(bd, "Board")], angle=(65, 0, 20))

# long ingredients lying along X, ~0.9 m, origin centre (ChopTiming header[14] look 0..5)
sausage = L.mat("Gloss", "C2412D")
carrot = L.mat("Plain", "F59E0B")
cuke = L.mat("Plain", "37C864")
cuke_d = L.mat("Plain", "23863F")
fish = L.mat("Gloss", "F472B6")
fish_l = L.mat("Gloss", "FBCFE8")
bread = L.mat("Plain", "A16207")
bread_l = L.mat("Plain", "E0B262")
egg = L.mat("Gloss", "8B5CF6")
stem = L.mat("Plain", "3F7A2E")


def capsule(name, length, r, m, flat=1.0):
    body = L.ico(name, r, m, scale=(length / (2 * r), 1, flat), sub=3)
    return body


veg = {
    0: lambda: [capsule("sausage", 0.9, 0.13, sausage), L.torus("tieA", 0.06, 0.02, L.mat("Plain", "F2E3C6"), loc=(-0.45, 0, 0), rot=(0, 90, 0), n=10, m=5), L.torus("tieB", 0.06, 0.02, L.mat("Plain", "F2E3C6"), loc=(0.45, 0, 0), rot=(0, 90, 0), n=10, m=5)],
    1: lambda: [L.cone("carrot", 0.15, 0.9, carrot, rot=(0, 90, 0), n=16)] + [L.cone(f"top{k}", 0.04, 0.3, stem, loc=(-0.58, (k - 1) * 0.04, 0.02 * k), rot=(0, -90 + (k - 1) * 18, 0), n=6) for k in range(3)],
    2: lambda: [capsule("cuke", 0.9, 0.12, cuke)] + [L.ico(f"bump{k}", 0.02, cuke_d, loc=(-0.35 + k * 0.1, 0.0, 0.115), sub=1) for k in range(8)],
    3: lambda: [L.box("fillet", (0.9, 0.3, 0.1), fish, bevel=0.045, seg=3)] + [L.box(f"fat{k}", (0.02, 0.26, 0.012), fish_l, loc=(-0.3 + k * 0.15, 0, 0.052), rot=(0, 0, 25), bevel=0.004) for k in range(5)],
    4: lambda: [capsule("baguette", 0.95, 0.12, bread, flat=0.85)] + [L.box(f"score{k}", (0.12, 0.05, 0.02), bread_l, loc=(-0.3 + k * 0.2, 0, 0.1), rot=(0, 0, 35), bevel=0.008) for k in range(4)],
    5: lambda: [capsule("eggplant", 0.85, 0.15, egg), L.cone("cap", 0.1, 0.1, stem, loc=(-0.44, 0, 0), rot=(0, -90, 0), n=8), L.cyl("stalk", 0.02, 0.1, stem, loc=(-0.52, 0, 0), rot=(0, 90, 0), n=8)],
}
for i, fn in veg.items():
    L.finish(f"MgChopFood{i}", [L.join(fn(), "Food", pivot=(0, 0, 0))], angle=(65, 0, 25))

rot_m = L.mat("Plain", "6B7A3A")
rot_d = L.mat("Plain", "3D4222")
rt = [capsule("rotten", 0.85, 0.13, rot_m)]
for v in rt[0].data.vertices:
    v.co.z += math.sin(v.co.x * 6) * 0.02
L.displace(rt[0], 0.03, 6.0, seed=31)
for k in range(6):
    rt.append(L.ico(f"spot{k}", 0.035, rot_d, loc=(-0.3 + k * 0.12, random.uniform(-0.05, 0.05), 0.11), scale=(1.4, 1, 0.4), sub=1))
for k in range(3):  # stink flies
    rt.append(L.sphere(f"fly{k}", 0.02, L.mat("Plain", "1E1E22"), loc=(-0.15 + k * 0.15, 0.05, 0.3 + k * 0.05), u=6, v=4))
L.finish("MgChopRotten", [L.join(rt, "Food", pivot=(0, 0, 0))], angle=(65, 0, 25))

print("\n".join(L.REPORT))
