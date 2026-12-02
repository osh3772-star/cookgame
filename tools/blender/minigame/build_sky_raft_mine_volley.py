"""SkyDive, Raft, Mine, Castle bumper ball and Beach Volley props. Run after load_mglib.py."""
import math, random
import bmesh
import mglib as L
from mathutils import Vector

L.reset()
L.REPORT.clear()
random.seed(11)

white = L.mat("Plain", "F7F4EE")
slot = L.mat("Slot", "4A90D9")
wood_d = L.mat("Plain", "6B4428")
wood_m = L.mat("Plain", "8A5A36")
wood_l = L.mat("Plain", "B07A45")
rope = L.mat("Plain", "C8A46A")
iron = L.mat("Metal", "4A4E57")
gold = L.mat("Gold", "F6C343")
leaf = L.mat("Plain", "5BA84A")
leaf_d = L.mat("Plain", "3E7D36")

# ------------------------------------------------------------ sky dive
# open parasol: origin at the bottom of the handle, canopy ~1.05 m above
can = []
N = 16
for i in range(N):
    a0, a1 = 2 * math.pi * i / N, 2 * math.pi * (i + 1) / N
    bm = bmesh.new()
    tip = bm.verts.new((0, 0, 1.08))
    ring = []
    for a in (a0, (a0 + a1) / 2, a1):
        sag = 0.0 if a in (a0, a1) else 0.035
        ring.append(bm.verts.new((math.cos(a) * 0.78, math.sin(a) * 0.78, 0.82 + sag)))
    mid_r = 0.5
    mids = [bm.verts.new((math.cos(a) * mid_r, math.sin(a) * mid_r, 1.0 + (0.0 if a in (a0, a1) else 0.012))) for a in (a0, (a0 + a1) / 2, a1)]
    bm.faces.new((tip, mids[0], mids[1]))
    bm.faces.new((tip, mids[1], mids[2]))
    bm.faces.new((mids[0], ring[0], ring[1], mids[1]))
    bm.faces.new((mids[1], ring[1], ring[2], mids[2]))
    bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.012)
    can.append(L.from_bm(f"panel{i}", bm, slot if i % 2 == 0 else white))
can.append(L.cyl("pole", 0.018, 1.12, wood_d, loc=(0, 0, 0.56), n=8))
can.append(L.sphere("finial", 0.035, wood_d, loc=(0, 0, 1.12), u=10, v=6))
can.append(L.torus("hook", 0.06, 0.016, wood_d, loc=(0.06, 0, 0.02), rot=(90, 0, 0), n=16, m=6, arc=math.pi))
for i in range(0, N, 2):
    a = 2 * math.pi * i / N
    can.append(L.sphere(f"tipball{i}", 0.018, wood_d, loc=(math.cos(a) * 0.79, math.sin(a) * 0.79, 0.81), u=8, v=5))
L.finish("MgParasolOpen", [L.join(can, "Parasol")], angle=(65, 0, 30))

closed = [L.cyl("pole", 0.018, 1.0, wood_d, loc=(0, 0, 0.5), n=8),
          L.cone("furl", 0.075, 0.62, slot, loc=(0, 0, 0.62), n=12, r2=0.02),
          L.torus("strap", 0.06, 0.012, white, loc=(0, 0, 0.6), n=12, m=5),
          L.torus("hook", 0.06, 0.016, wood_d, loc=(0.06, 0, 0.02), rot=(90, 0, 0), n=16, m=6, arc=math.pi)]
L.finish("MgParasolClosed", [L.join(closed, "Parasol")], angle=(80, 0, 30))

tomato = L.mat("Gloss", "E84338")
carrot = L.mat("Plain", "F59E0B")
lettuce = L.mat("Plain", "37C864")
lettuce_d = L.mat("Plain", "2A9A4C")
shrimp = L.mat("Gloss", "F472B6")
shrimp_s = L.mat("Gloss", "F9A8D4")
bread = L.mat("Plain", "A16207")
bread_l = L.mat("Plain", "E0B262")
eggplant = L.mat("Gloss", "8B5CF6")
stem = L.mat("Plain", "3F7A2E")


def token_tomato():
    p = [L.ico("t", 0.24, tomato, scale=(1, 1, 0.82), sub=3)]
    for k in range(5):
        a = 2 * math.pi * k / 5
        p.append(L.box(f"sepal{k}", (0.13, 0.04, 0.015), stem, loc=(math.cos(a) * 0.06, math.sin(a) * 0.06, 0.2), rot=(0, -12, math.degrees(a)), bevel=0.006))
    p.append(L.cyl("stalk", 0.015, 0.06, stem, loc=(0, 0, 0.23), n=8))
    return p


def token_carrot(length=0.5, r=0.1):
    p = [L.cone("body", r, length, carrot, loc=(0, 0, 0), rot=(0, 90, 0), n=14)]
    for k in range(3):
        p.append(L.cone(f"leaf{k}", 0.035, 0.22, leaf, loc=(-length / 2 - 0.09, (k - 1) * 0.03, 0.02 + (k % 2) * 0.03), rot=(0, -90 + (k - 1) * 22, 0), n=6))
    for k in range(3):
        x = -length / 2 + 0.12 + k * 0.12
        p.append(L.torus(f"ring{k}", r * (0.5 - x / length) * 1.0, 0.006, L.mat("Plain", "D9860A"), loc=(x, 0, 0), rot=(0, 90, 0), n=14, m=4))
    return p


def token_lettuce():
    p = [L.ico("core", 0.2, lettuce, scale=(1, 1, 0.85), sub=2)]
    for k in range(7):
        a = 2 * math.pi * k / 7
        lf = L.ico(f"leaf{k}", 0.16, lettuce if k % 2 else lettuce_d, loc=(math.cos(a) * 0.1, math.sin(a) * 0.1, -0.02), scale=(1.0, 0.5, 0.9), rot=(0, 0, math.degrees(a)), sub=2)
        L.displace(lf, 0.02, 9.0, seed=k)
        p.append(lf)
    return p


def token_shrimp():
    # plump C-curved cooked shrimp: overlapping shell segments tapering to a fan tail
    p = []
    n = 8
    for k in range(n):
        a = math.radians(210 - k * 28)
        c = (math.cos(a) * 0.13, 0, math.sin(a) * 0.13)
        r = 0.1 - k * 0.008
        seg = L.ico(f"seg{k}", r, shrimp, loc=c, scale=(1, 0.85, 1), sub=2)
        p.append(seg)
        p.append(L.torus(f"band{k}", r * 0.92, 0.012, shrimp_s, loc=c, rot=(90, 0, math.degrees(a) + 90), n=16, m=4, scale=(1, 0.85, 1)))
    a = math.radians(210 - n * 28)
    tail = Vector((math.cos(a) * 0.15, 0, math.sin(a) * 0.15))
    for k, yaw in enumerate((-30, 30)):
        p.append(L.cone(f"fan{k}", 0.07, 0.12, shrimp_s, loc=tail + Vector((0.02, yaw * 0.001, -0.03)), rot=(0, 150, yaw), n=10, scale=(0.3, 1, 1)))
    head = Vector((math.cos(math.radians(210)) * 0.13, 0, math.sin(math.radians(210)) * 0.13))
    p.append(L.sphere("eye", 0.022, L.mat("Plain", "2A2A2E"), loc=head + Vector((-0.02, -0.075, 0.04)), u=8, v=5))
    for k in range(2):
        p.append(L.cone(f"feeler{k}", 0.008, 0.22, shrimp_s, loc=head + Vector((-0.1, (k - 0.5) * 0.04, 0.08)), rot=(0, -60, 0), n=5))
    return p


def token_bread(length=0.42):
    b = L.box("loaf", (length, 0.24, 0.16), bread, bevel=0.07, seg=4)
    p = [b]
    for k in range(3):
        p.append(L.box(f"score{k}", (0.03, 0.18, 0.02), bread_l, loc=(-length / 3.5 + k * length / 3.5, 0, 0.078), rot=(0, 0, 30), bevel=0.008))
    return p


def token_eggplant(length=0.46):
    body = L.ico("body", 0.13, eggplant, scale=(length / 0.26, 1, 1), sub=3)
    for v in body.data.vertices:  # fat bottom end
        t = v.co.x / (length / 2)
        v.co.y *= 1.0 + 0.3 * t
        v.co.z *= 1.0 + 0.3 * t
    return [body, L.cone("cap", 0.09, 0.08, stem, loc=(-length / 2 + 0.01, 0, 0), rot=(0, -90, 0), n=8),
            L.cyl("stalk", 0.018, 0.08, stem, loc=(-length / 2 - 0.06, 0, 0), rot=(0, 90, 0), n=8)]


builders = [token_tomato, token_carrot, token_lettuce, token_shrimp, token_bread, token_eggplant]
for i, fn in enumerate(builders):
    L.finish(f"MgSkyToken{i}", [L.join(fn(), "Token", pivot=(0, 0, 0))], angle=(70, 0, 30))

# golden star (Ø 0.6)
bm = bmesh.new()
outer, inner = 0.3, 0.13
top, bot = [], []
for k in range(10):
    a = math.pi / 2 + k * math.pi / 5
    r = outer if k % 2 == 0 else inner
    top.append(bm.verts.new((math.cos(a) * r, 0.06, math.sin(a) * r)))
    bot.append(bm.verts.new((math.cos(a) * r, -0.06, math.sin(a) * r)))
cf = bm.verts.new((0, 0.11, 0))
cb = bm.verts.new((0, -0.11, 0))
for k in range(10):
    bm.faces.new((cf, top[k], top[(k + 1) % 10]))
    bm.faces.new((cb, bot[(k + 1) % 10], bot[k]))
    bm.faces.new((top[k], bot[k], bot[(k + 1) % 10], top[(k + 1) % 10]))
star = L.from_bm("star", bm, gold)
L.finish("MgGoldenStar", [L.join([star], "Star", smooth_angle=30)], angle=(90, 0, 10))

cloud = []
for k, (x, z, r) in enumerate([(0, 0.1, 0.55), (-0.55, 0, 0.42), (0.55, 0, 0.45), (-0.95, -0.08, 0.3), (0.98, -0.06, 0.32), (0.2, 0.35, 0.4)]):
    c = L.ico(f"puff{k}", r, white, loc=(x, 0, z), scale=(1, 0.75, 0.85), sub=2)
    cloud.append(c)
L.finish("MgCloud", [L.join(cloud, "Cloud", smooth_angle=None)], angle=(85, 0, 0))

# ------------------------------------------------------------ raft keep-away
raft = []
for i in range(-2, 3):
    lg = L.cyl(f"log{i}", 0.14, 1.55 + (0.08 if i % 2 else 0), wood_m if i % 2 else wood_l, loc=(i * 0.29, 0, 0.06), rot=(90, 0, 0), n=12, bevel=0.03)
    raft.append(lg)
    raft.append(L.cyl(f"end{i}", 0.1, 0.012, L.mat("Plain", "D9B07A"), loc=(i * 0.29, -0.78 - (0.04 if i % 2 else 0), 0.06), rot=(90, 0, 0), n=12))
for y in (-0.5, 0.5):
    raft.append(L.box(f"bind{y}", (1.5, 0.08, 0.04), rope, loc=(0, y, 0.2), bevel=0.015))
raft.append(L.cyl("mast", 0.035, 1.0, wood_d, loc=(0.52, 0.52, 0.65), n=8))
bm = bmesh.new()
v0 = bm.verts.new((0.0, 0, 0.0)); v1 = bm.verts.new((0.0, 0, 0.36)); v2 = bm.verts.new((0.42, 0, 0.18))
bm.faces.new((v0, v1, v2))
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=0.015)
raft.append(L.from_bm("flag", bm, slot, loc=(0.55, 0.52, 0.78)))
L.finish("MgRaft", [L.join(raft, "Raft")], angle=(60, 0, 35))

pad = L.cyl("pad", 0.42, 0.02, leaf, n=28)
bm_pad = pad.data
for v in bm_pad.vertices:
    a = math.atan2(v.co.y, v.co.x)
    if -0.25 < a < 0.25 and math.hypot(v.co.x, v.co.y) > 0.05:
        v.co.x *= 0.15
        v.co.y *= 0.15
lily = [pad, L.cone("petals", 0.09, 0.09, L.mat("Plain", "F5A3C7"), loc=(-0.12, 0.08, 0.06), n=8, r2=0.03),
        L.sphere("heart", 0.035, L.mat("Plain", "F6D04D"), loc=(-0.12, 0.08, 0.1), u=8, v=6)]
L.finish("MgLilyPad", [L.join(lily, "LilyPad")], angle=(55, 0, 20))

rock = L.ico("rock", 0.7, L.mat("Plain", "7C7F86"), loc=(0, 0, 0.3), scale=(1, 0.95, 0.75), sub=3)
L.displace(rock, 0.12, 1.8, seed=5)
moss = L.ico("moss", 0.55, leaf_d, loc=(0.05, 0.02, 0.62), scale=(1, 0.9, 0.35), sub=2)
L.displace(moss, 0.06, 3.0, seed=6)
L.finish("MgPondRock", [L.join([rock, moss], "Rock", smooth_angle=None)], angle=(65, 0, 30))

reeds = []
for k in range(7):
    x, y = random.uniform(-0.3, 0.3), random.uniform(-0.3, 0.3)
    h = random.uniform(0.8, 1.3)
    reeds.append(L.cone(f"blade{k}", 0.03, h, leaf if k % 2 else leaf_d, loc=(x, y, h / 2), rot=(random.uniform(-8, 8), random.uniform(-8, 8), 0), n=5))
    if k % 2 == 0:
        reeds.append(L.cyl(f"cat{k}", 0.035, 0.18, L.mat("Plain", "6B4428"), loc=(x, y, h + 0.02), n=8, bevel=0.015))
L.finish("MgReeds", [L.join(reeds, "Reeds")], angle=(80, 0, 20))

# ------------------------------------------------------------ mine cart race
gem_m = L.mat("Gloss", "56E0F2")
gem_d = L.mat("Gloss", "2BB3D6")
gem = []
for k, (x, y, s, tilt) in enumerate([(0, 0, 1.0, 0), (0.12, 0.05, 0.7, 25), (-0.11, -0.04, 0.6, -28)]):
    c1 = L.cone(f"up{k}", 0.09 * s, 0.32 * s, gem_m if k == 0 else gem_d, loc=(x, y, 0.16 * s + 0.08 * s), rot=(tilt, 0, k * 30), n=6)
    c2 = L.cone(f"dn{k}", 0.09 * s, 0.12 * s, gem_d, loc=(x, y, 0.02 * s), rot=(180 + tilt, 0, k * 30), n=6)
    gem += [c1, c2]
L.finish("MgGem", [L.join(gem, "Gem", pivot=(0, 0, 0.18), smooth_angle=20)], angle=(75, 0, 30))

lantern_glow = L.mat("Glow", "FFC24D")
lp = [L.box("post", (0.14, 0.14, 2.0), wood_d, loc=(0, 0, 1.0), bevel=0.02),
      L.box("arm", (0.5, 0.1, 0.1), wood_d, loc=(0.2, 0, 1.92), bevel=0.02),
      L.cyl("chain", 0.01, 0.16, iron, loc=(0.4, 0, 1.8), n=6),
      L.cyl("cap", 0.12, 0.06, iron, loc=(0.4, 0, 1.7), n=12, r2=0.05),
      L.cyl("glass", 0.09, 0.2, lantern_glow, loc=(0.4, 0, 1.56), n=12),
      L.cyl("base", 0.11, 0.04, iron, loc=(0.4, 0, 1.44), n=12)]
for k in range(4):
    a = math.pi / 4 + k * math.pi / 2
    lp.append(L.cyl(f"bar{k}", 0.008, 0.22, iron, loc=(0.4 + math.cos(a) * 0.095, math.sin(a) * 0.095, 1.56), n=5))
L.finish("MgMineLantern", [L.join(lp, "Lantern")], angle=(78, 0, 30))

arch = [L.box("postL", (0.22, 0.22, 2.4), wood_m, loc=(-1.7, 0, 1.2), bevel=0.03),
        L.box("postR", (0.22, 0.22, 2.4), wood_m, loc=(1.7, 0, 1.2), bevel=0.03),
        L.box("beam", (3.8, 0.26, 0.26), wood_l, loc=(0, 0, 2.5), bevel=0.03),
        L.box("braceL", (0.12, 0.14, 0.7), wood_d, loc=(-1.45, 0, 2.15), rot=(0, 45, 0), bevel=0.02),
        L.box("braceR", (0.12, 0.14, 0.7), wood_d, loc=(1.45, 0, 2.15), rot=(0, -45, 0), bevel=0.02)]
L.finish("MgMineArch", [L.join(arch, "Arch")], angle=(85, 0, 15))

# ------------------------------------------------------------ castle bumper ball (avatar shell)
shell = L.ico("shell", 0.62, L.mat("Glass", "CFE8FF"), sub=3)
ball = [shell,
        L.torus("seam", 0.62, 0.018, white, n=48, m=6),
        L.torus("seam2", 0.62, 0.014, white, rot=(90, 0, 0), n=48, m=6),
        L.torus("seam3", 0.62, 0.014, white, rot=(90, 0, 90), n=48, m=6),
        L.cyl("pad", 0.26, 0.04, slot, loc=(0, 0, 0.6), n=24, bevel=0.015)]
for sx in (-1, 1):
    ball.append(L.torus(f"handle{sx}", 0.11, 0.025, L.mat("Plain", "2A2A2E"), loc=(sx * 0.48, -0.1, 0.3), rot=(0, 90 - sx * 35, 0), n=16, m=6, arc=math.pi))
L.finish("MgBumperBall", [L.join(ball, "BumperBall", smooth_angle=None)], angle=(70, 0, 30))

# ------------------------------------------------------------ beach volley
vb_cols = [L.mat("Plain", "FFF4D6"), L.mat("Plain", "F2C14E"), L.mat("Plain", "2E86DE")]
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=36, v_segments=18, radius=0.21)
vb = L.from_bm("ball", bm, vb_cols[0])
for m in vb_cols[1:]:
    vb.data.materials.append(m)
for p in vb.data.polygons:
    c = p.center
    a = (math.degrees(math.atan2(c.y, c.x)) + 360) % 360
    band = int(a // 60) % 3
    if abs(c.z) > 0.18:
        band = 0
    p.material_index = band
L.finish("MgVolleyball", [L.join([vb], "Volleyball", smooth_angle=None)], angle=(60, 0, 30))

# net spans Y (5.6 m), height 0.9 -> 1.6 m, posts 1.85 m
net_m = L.mat("Plain", "2A2C33")
net = [L.cyl("postA", 0.06, 1.85, white, loc=(0, -2.85, 0.925), n=12),
       L.cyl("postB", 0.06, 1.85, white, loc=(0, 2.85, 0.925), n=12),
       L.box("tape", (0.03, 5.7, 0.07), white, loc=(0, 0, 1.6), bevel=0.01),
       L.box("bottom", (0.02, 5.7, 0.03), white, loc=(0, 0, 0.9), bevel=0.005)]
for k in range(1, 6):
    net.append(L.box(f"h{k}", (0.012, 5.6, 0.012), net_m, loc=(0, 0, 0.9 + k * 0.7 / 6), bevel=0.0))
for k in range(-27, 28):
    net.append(L.box(f"v{k}", (0.012, 0.012, 0.7), net_m, loc=(0, k * 0.1, 1.25), bevel=0.0))
for y in (-2.85, 2.85):
    net.append(L.cyl(f"foot{y}", 0.14, 0.05, iron, loc=(0, y, 0.025), n=12))
    net.append(L.sphere(f"cap{y}", 0.07, L.mat("Plain", "E84338"), loc=(0, y, 1.86), u=10, v=6))
L.finish("MgVolleyNet", [L.join(net, "Net")], angle=(75, 0, 60))

palm = []
pts = [(0, 0, 0)]
for k in range(1, 9):
    pts.append((math.sin(k / 8 * 1.2) * 0.5, 0, k * 0.36))
for k in range(len(pts) - 1):
    a, b = Vector(pts[k]), Vector(pts[k + 1])
    mid = (a + b) / 2
    d = b - a
    tilt = math.degrees(math.atan2(d.x, d.z))
    palm.append(L.cyl(f"trunk{k}", 0.13 - k * 0.008, 0.38, wood_l if k % 2 else wood_m, loc=mid, rot=(0, tilt, 0), n=10, r2=0.115 - k * 0.008))
crown = Vector(pts[-1])
for k in range(7):
    a = 2 * math.pi * k / 7
    for j in range(4):
        t = j / 3
        pos = crown + Vector((math.cos(a) * (0.3 + t * 1.1), math.sin(a) * (0.3 + t * 1.1), 0.12 - t * t * 0.75))
        palm.append(L.ico(f"frond{k}_{j}", 0.42 - j * 0.06, leaf if k % 2 else leaf_d, loc=pos, scale=(1.3, 0.55, 0.16), rot=(0, 25 * t, math.degrees(a)), sub=1))
for k in range(3):
    a = 2 * math.pi * k / 3
    palm.append(L.sphere(f"coco{k}", 0.1, L.mat("Plain", "6B4428"), loc=crown + Vector((math.cos(a) * 0.14, math.sin(a) * 0.14, -0.12)), u=10, v=6))
L.finish("MgPalmTree", [L.join(palm, "Palm")], angle=(82, 0, 30))

print("\n".join(L.REPORT))
