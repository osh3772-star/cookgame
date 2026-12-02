"""Castle (bumper table), Snowball and Sushi props. Run after load_mglib.py."""
import math, random
import mglib as L
from mathutils import Vector

L.reset()
L.REPORT.clear()
random.seed(7)

# ------------------------------------------------------------ castle
cloth = L.mat("Plain", "F3E2B8")
skirt_red = L.mat("Plain", "B8433A")
gold = L.mat("Gold", "F6C343")
wood_d = L.mat("Plain", "6B4428")
wood_m = L.mat("Plain", "8A5A36")
stone = L.mat("Plain", "9A9488")
stone_d = L.mat("Plain", "6F6A61")
iron = L.mat("Metal", "4A4E57")
flame = L.mat("Glow", "FFB347")
flame_core = L.mat("Glow", "FFE08A")

# Table top authored at the full 5 m radius; the game scales X/Z as it shrinks.
R = 5.0
parts = [L.cyl("top", R, 0.3, cloth, loc=(0, 0, -0.15), n=72, bevel=0.05)]
parts.append(L.lathe("skirt", [(R + 0.06, -0.62), (R + 0.05, -0.25), (R + 0.02, -0.05), (R - 0.02, 0.0)], skirt_red, n=72))
parts.append(L.torus("trim", R - 0.02, 0.05, gold, loc=(0, 0, -0.02), n=72, m=8))
parts.append(L.torus("trim2", R - 0.55, 0.025, gold, loc=(0, 0, 0.0), n=72, m=6, scale=(1, 1, 0.3)))
# scalloped hem
for i in range(36):
    a = 2 * math.pi * i / 36
    parts.append(L.sphere(f"tassel{i}", 0.07, gold, loc=(math.cos(a) * (R + 0.07), math.sin(a) * (R + 0.07), -0.66), u=8, v=6))
L.finish("MgCastleTable", [L.join(parts, "Top", pivot=(0, 0, 0))], angle=(58, 0, 30))

col = [L.lathe("column", [(1.25, -3.4), (1.25, -3.2), (0.95, -3.0), (0.8, -2.7), (0.72, -1.6), (0.8, -0.9), (1.05, -0.62), (1.1, -0.45)], stone, n=32, cap_top=True)]
for i in range(8):
    a = 2 * math.pi * i / 8
    col.append(L.box(f"flute{i}", (0.08, 0.08, 1.6), stone_d, loc=(math.cos(a) * 0.74, math.sin(a) * 0.74, -1.95), rot=(0, 0, math.degrees(a)), bevel=0.03))
L.finish("MgCastlePedestal", [L.join(col, "Pedestal")], angle=(75, 0, 30))

t = [L.cyl("pole", 0.07, 1.5, wood_d, loc=(0, 0, 0.75), n=12),
     L.cyl("foot", 0.22, 0.1, iron, loc=(0, 0, 0.05), n=16, bevel=0.03),
     L.lathe("bowl", [(0.06, 1.48), (0.2, 1.55), (0.26, 1.72), (0.24, 1.74), (0.17, 1.6), (0.0, 1.6)], iron, n=16, cap_bottom=True),
     L.torus("band", 0.08, 0.025, gold, loc=(0, 0, 1.2), n=16, m=6)]
f1 = L.ico("flame", 0.2, flame, loc=(0, 0, 1.86), scale=(1, 1, 1.6), sub=2)
L.displace(f1, 0.05, 4.0, seed=3)
t.append(f1)
t.append(L.ico("core", 0.11, flame_core, loc=(0, 0, 1.83), scale=(1, 1, 1.5), sub=2))
L.finish("MgTorch", [L.join(t, "Torch")], angle=(70, 0, 30))

# ------------------------------------------------------------ snowball
snow = L.mat("Plain", "F4F8FC")
snow_shadow = L.mat("Plain", "DCE7F2")
ice = L.mat("Glass", "BFE3F5")
pine = L.mat("Plain", "2F6B3A")
pine_l = L.mat("Plain", "3F7A55")
bark = L.mat("Plain", "6B4A30")
coal = L.mat("Plain", "2A2A2E")
carrot = L.mat("Plain", "F08A24")
scarf = L.mat("Plain", "D9443B")

b = L.ico("ball", 0.5, snow, sub=3)
L.displace(b, 0.035, 3.0, seed=11)
L.finish("MgSnowball", [L.join([b], "Snowball", smooth_angle=None)])

# Fort wall: 2.2 long (X) x 0.7 deep x 0.9 high, snow bricks + soft cap
wall = []
rows, h = 3, 0.26
for r in range(rows):
    off = 0.0 if r % 2 == 0 else 0.18
    x = -1.1 + off
    i = 0
    while x < 1.08:
        w = min(0.36, 1.1 - x)
        if w > 0.12:
            br = L.box(f"brick{r}_{i}", (w - 0.03, 0.66, h - 0.025), snow if (r + i) % 3 else snow_shadow,
                       loc=(x + w / 2, 0, r * h + h / 2), bevel=0.06, seg=3)
            wall.append(br)
        x += 0.36
        i += 1
cap = L.box("cap", (2.2, 0.72, 0.16), snow, loc=(0, 0, rows * h + 0.04), bevel=0.08, seg=3)
L.displace(cap, 0.02, 5.0, seed=4)
wall.append(cap)
for k in range(5):
    lump = L.ico(f"lump{k}", 0.16, snow, loc=(-0.9 + k * 0.45 + random.uniform(-0.05, 0.05), random.uniform(-0.15, 0.15), rows * h + 0.12), scale=(1.4, 1.0, 0.6), sub=2)
    wall.append(lump)
L.finish("MgSnowFort", [L.join(wall, "Fort")], angle=(62, 0, 25))

tree = [L.cyl("trunk", 0.12, 0.6, bark, loc=(0, 0, 0.3), n=10)]
for k, (r, z, hh) in enumerate([(0.85, 0.5, 0.9), (0.68, 1.05, 0.8), (0.48, 1.55, 0.75)]):
    c = L.cone(f"tier{k}", r, hh, pine if k % 2 == 0 else pine_l, loc=(0, 0, z + hh / 2), n=14)
    tree.append(c)
    s = L.cone(f"snowcap{k}", r * 0.72, hh * 0.45, snow, loc=(0, 0, z + hh * 0.78), n=14)
    tree.append(s)
tree.append(L.ico("topsnow", 0.09, snow, loc=(0, 0, 2.33), sub=1))
L.finish("MgPineTree", [L.join(tree, "Pine")], angle=(72, 0, 30))

sm = [L.ico("base", 0.42, snow, loc=(0, 0, 0.38), scale=(1, 1, 0.92), sub=3),
      L.ico("mid", 0.31, snow, loc=(0, 0, 0.98), sub=3),
      L.ico("head", 0.23, snow, loc=(0, 0, 1.42), sub=3),
      L.cone("nose", 0.045, 0.22, carrot, loc=(0, -0.3, 1.43), rot=(90, 0, 0), n=10),
      L.sphere("eyeL", 0.03, coal, loc=(-0.08, -0.2, 1.5), u=8, v=6),
      L.sphere("eyeR", 0.03, coal, loc=(0.08, -0.2, 1.5), u=8, v=6),
      L.torus("scarf", 0.22, 0.06, scarf, loc=(0, 0, 1.2), n=20, m=8),
      L.box("scarfTail", (0.1, 0.04, 0.3), scarf, loc=(0.12, -0.22, 1.05), rot=(10, 0, -10), bevel=0.02),
      L.cyl("hat", 0.16, 0.22, coal, loc=(0, 0, 1.73), n=16, bevel=0.01),
      L.cyl("brim", 0.25, 0.03, coal, loc=(0, 0, 1.62), n=20)]
for k in range(3):
    sm.append(L.sphere(f"btn{k}", 0.03, coal, loc=(0, -0.3 + k * 0.01, 1.1 - k * 0.14), u=8, v=6))
L.finish("MgSnowman", [L.join(sm, "Snowman")], angle=(78, 0, 20))

# ------------------------------------------------------------ sushi
porcelain = L.mat("Gloss", "F7F4EE")
rim_blue = L.mat("Gloss", "2E5C8A")
cloche = L.mat("Metal", "C9CED6")
cloche_d = L.mat("Metal", "9AA3AE")
rice = L.mat("Plain", "F8F6EF")
nori = L.mat("Plain", "1F2A22")
salmon = L.mat("Gloss", "F28B5B")
salmon_fat = L.mat("Gloss", "FAD0B8")
tuna = L.mat("Gloss", "C0392B")
shrimp = L.mat("Gloss", "F5A3A3")
shrimp_s = L.mat("Gloss", "F07B4B")
cucumber = L.mat("Plain", "3FA34D")
egg = L.mat("Gloss", "F6D04D")
belt = L.mat("Plain", "3A3A40")
belt_frame = L.mat("Metal", "A8AEB8")

plate = L.join([
    L.lathe("dish", [(0.0, 0.0), (0.22, 0.0), (0.26, 0.012), (0.33, 0.03), (0.375, 0.05), (0.37, 0.058), (0.31, 0.04), (0.0, 0.032)], porcelain, n=40, cap_bottom=True),
    L.torus("band", 0.345, 0.008, rim_blue, loc=(0, 0, 0.047), n=40, m=6),
], "Plate")
dome = L.lathe("dome", [(0.36, 0.0), (0.36, 0.02), (0.34, 0.1), (0.29, 0.22), (0.2, 0.32), (0.1, 0.37), (0.0, 0.385)], cloche, n=40)
solid = dome.modifiers.new("Shell", "SOLIDIFY")   # the open lid is seen from inside: give it real thickness
solid.thickness = 0.014
solid.offset = -1.0
lid = L.join([
    dome,
    L.torus("lip", 0.355, 0.015, cloche_d, loc=(0, 0, 0.012), n=40, m=6),
    L.sphere("knob", 0.05, cloche_d, loc=(0, 0, 0.43), scale=(1, 1, 0.8), u=16, v=10),
    L.cyl("stem", 0.02, 0.05, cloche_d, loc=(0, 0, 0.395), n=10),
], "Lid", pivot=(0, 0, 0.05))
L.finish("MgSushiPlate", [plate, lid], angle=(62, 0, 30))


def rice_block(name, z0=0.05):
    rb = L.box(name, (0.3, 0.15, 0.1), rice, loc=(0, 0, z0 + 0.05), bevel=0.045, seg=3)
    L.displace(rb, 0.006, 40.0, seed=hash(name) % 50)
    return rb


def slice_on(name, m, stripe=None, z=0.165, length=0.38, width=0.17):
    s = L.box(name, (length, width, 0.045), m, loc=(0, 0, z), bevel=0.02, seg=3)
    for v in s.data.vertices:  # drape over the rice
        v.co.z -= (v.co.x / (length / 2)) ** 2 * 0.03
    out = [s]
    if stripe is not None:
        for k in range(4):
            x = -0.12 + k * 0.08
            st = L.box(f"{name}_st{k}", (0.016, width * 0.55, 0.006), stripe,
                       loc=(x, 0, z + 0.0205 - (x / (length / 2)) ** 2 * 0.03), rot=(0, 0, 25), bevel=0.002, seg=1)
            out.append(st)
    return out


# 0 salmon nigiri
p = [rice_block("rice0")] + slice_on("salmon", salmon, salmon_fat)
L.finish("MgSushi0", [L.join(p, "Dish")], angle=(55, 0, 30))
# 1 shrimp nigiri
p = [rice_block("rice1")] + slice_on("shrimp", shrimp, shrimp_s, length=0.34)
for k, yaw in enumerate((-28, 28)):
    p.append(L.cone(f"tail{k}", 0.055, 0.11, shrimp_s, loc=(0.2, yaw * 0.0012, 0.165), rot=(0, 90, yaw), n=10, scale=(0.3, 1, 1)))
L.finish("MgSushi1", [L.join(p, "Dish")], angle=(55, 0, 30))
# 2 tuna nigiri
p = [rice_block("rice2")] + slice_on("tuna", tuna)
L.finish("MgSushi2", [L.join(p, "Dish")], angle=(55, 0, 30))
# 3 cucumber maki (two rolls)
p = []
for k, x in enumerate((-0.1, 0.1)):
    p.append(L.cyl(f"nori{k}", 0.09, 0.12, nori, loc=(x, 0, 0.11), n=20, bevel=0.01))
    p.append(L.cyl(f"rice{k}", 0.078, 0.125, rice, loc=(x, 0, 0.111), n=20))
    p.append(L.cyl(f"cuke{k}", 0.03, 0.128, cucumber, loc=(x, 0, 0.112), n=10))
L.finish("MgSushi3", [L.join(p, "Dish")], angle=(55, 0, 30))
# 4 tamago nigiri
p = [rice_block("rice4"), L.box("egg", (0.34, 0.16, 0.07), egg, loc=(0, 0, 0.185), bevel=0.02, seg=2),
     L.box("band", (0.06, 0.172, 0.19), nori, loc=(0, 0, 0.14), bevel=0.01)]
L.finish("MgSushi4", [L.join(p, "Dish")], angle=(55, 0, 30))

# Conveyor segment: 0.95 long (X) x 0.55 wide x 0.5 tall, origin bottom centre
seg = [L.box("bed", (0.95, 0.5, 0.06), belt, loc=(0, 0, 0.47), bevel=0.01)]
for sgn in (-1, 1):
    seg.append(L.box(f"rail{sgn}", (0.95, 0.04, 0.12), belt_frame, loc=(0, sgn * 0.27, 0.46), bevel=0.015))
    seg.append(L.box(f"leg{sgn}", (0.06, 0.06, 0.42), belt_frame, loc=(0, sgn * 0.22, 0.21), bevel=0.01))
for k in range(5):
    seg.append(L.box(f"slat{k}", (0.02, 0.48, 0.008), belt_frame, loc=(-0.38 + k * 0.19, 0, 0.502), bevel=0.003))
L.finish("MgBeltSegment", [L.join(seg, "Belt")], angle=(60, 0, 30))

result = "\n".join(L.REPORT)
print(result)
