import json, struct, os

ROOT = 'C:/Users/eric5/OneDrive/Desktop/오버쿡'

def load_gltf(p):
    # These .glb files carry a custom header: JSON text runs from offset 20
    # up to the BIN payload (preceded by its byteLength prefix).
    data = open(p, 'rb').read()
    assert data[0:4] == b'glTF', 'not a glTF (magic)'
    i = data.find(b'BIN', 24)
    if i == -1:
        j = json.loads(data[24:].decode('utf-8'))
    else:
        j = json.loads(data[20:i - 4].decode('utf-8'))
    return j

GLTF = None

def parse_glb_min_size(p):
    global GLTF
    GLTF = load_gltf(p)
    nodes = GLTF.get('nodes', [])

    def walk(ni, trans):
        n = nodes[ni]
        t = n.get('translation', [0, 0, 0])
        s = n.get('scale', [1, 1, 1])
        x = t[0] + trans[0] * s[0]
        y = t[1] + trans[1] * s[1]
        z = t[2] + trans[2] * s[2]
        mn = [x, y, z]
        mx = [x, y, z]
        for c in n.get('children', []):
            if isinstance(c, int):
                cmn, cmx = walk(c, (x, y, z))
                mn = [min(mn[0], cmn[0]), min(mn[1], cmn[1]), min(mn[2], cmn[2])]
                mx = [max(mx[0], cmx[0]), max(mx[1], cmx[1]), max(mx[2], cmx[2])]
        for m in n.get('meshes', []) or []:
            for prim in m.get('primitives', []) or []:
                accs = prim.get('attributes', {}) or {}
                if 'POSITION' in accs:
                    ai = accs['POSITION']
                    bv = GLTF['accessors'][ai]['bufferView']
                    ext = GLTF['bufferViews'][bv]
                    buf_idx = ext.get('buffer', 0)
                    buf_offset = ext.get('byteOffset', 0)
                    count = GLTF['accessors'][ai]['count']
                    comp = GLTF['accessors'][ai]['componentType']
                    fmt = {5126: 'f', 5120: 'i'}[comp]
                    raw = GLTF_bin.get('BIN' + str(buf_idx), b'')
                    offs = raw[buf_offset:]
                    for k in range(min(count, 5000)):
                        o = k * 12
                        x, y, z = struct.unpack('<3f', offs[o:o + 12])
                        mn = [min(mn[0], x), min(mn[1], y), min(mn[2], z)]
                        mx = [max(mx[0], x), max(mx[1], y), max(mx[2], z)]
        return mn, mx

    # walk from the node below the scene root, so the scene root's own
    # transform (setup offset) is not baked into the box
    sr = GLTF.get('scene', 0)
    sc = GLTF['nodes'][sr]
    st = sc.get('translation', [0, 0, 0])
    sc2 = sc.get('children', [])
    if sc2 and isinstance(sc2, list) and sc2 and isinstance(sc2[0], int):
        mn, mx = walk(sc2[0], [0, 0, 0])
    else:
        mn, mx = walk(sr, [0, 0, 0])
    if st and st != [0, 0, 0]:
        mn = [mn[i] - st[i] for i in range(3)]
        mx = [mx[i] - st[i] for i in range(3)]
    size = [round(mx[i] - mn[i], 3) for i in range(3)]
    return [round(mn[i], 3) for i in range(3)], size
    size = [round(mx[i] - mn[i], 3) for i in range(3)]
    return [round(mn[i], 3) for i in range(3)], size

if __name__ == '__main__':
    for setname, sub in [('Set A (w12-salad-equipment-v0.1)', 'dist/assets/sets/w12-salad-equipment-v0.1'),
                         ('Set B (map-tools-v0.1)', 'dist/assets/sets/map-tools-v0.1')]:
        print('###', setname)
        for fn in ['appliances.glb','equipment.glb','w12_salad_props.glb',
                   'story23-shuttle-basket.glb','story33-floor-seam.glb','story41-traffic-signal.glb',
                   'story43-belt-tile.glb','story44-rope-bridge.glb','story45-sushi-neon.glb',
                   'w12-waterside-lantern.glb']:
            mn, sz = parse_glb_min_size(os.path.join(ROOT, sub, fn))
            print(f"{fn}: min={mn} size={sz}")
