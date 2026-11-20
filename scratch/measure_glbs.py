import json, struct, os

ROOT = 'C:/Users/eric5/OneDrive/Desktop/오버쿡'

def load_gltf(p):
    data = open(p, 'rb').read()
    assert data[0:4] == b'glTF', 'not a glTF (magic)'
    l0, l1 = struct.unpack('<II', data[8:16])
    chunks = {}
    off = 16
    while off < len(data):
        ctype = data[off:off + 4]
        clen = struct.unpack('<I', data[off + 4:off + 8])[0]
        payload = data[off + 8:off + 8 + clen]
        chunks[ctype.decode('latin1')] = payload
        off += 8 + clen
    j = json.loads(chunks.get('JSON', b'{}').decode('utf-8'))
    return j

def parse_glb_min_size(p):
    j = load_gltf(p)
    nodes = j.get('nodes', [])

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
                    bv = j['accessors'][ai]['bufferView']
                    ext = j['bufferViews'][bv]
                    buf_idx = ext.get('buffer', 0)
                    buf_offset = ext.get('byteOffset', 0)
                    count = j['accessors'][ai]['count']
                    comp = j['accessors'][ai]['componentType']
                    fmt = {5126: 'f', 5120: 'i'}[comp]
                    acc_data = chunks.get('BIN' + str(buf_idx), b'')
                    raw = acc_data[buf_offset:]
                    for k in range(min(count, 5000)):
                        o = k * 12
                        x, y, z = struct.unpack('<3f', raw[o:o + 12])
                        mn = [min(mn[0], x), min(mn[1], y), min(mn[2], z)]
                        mx = [max(mx[0], x), max(mx[1], y), max(mx[2], z)]
        return mn, mx

    mn, mx = walk(j.get('scene', 0), [0, 0, 0])
    size = [round(mx[i] - mn[i], 3) for i in range(3)]
    return [round(mn[i], 3) for i in range(3)], size

if __name__ == '__main__':
    for setname, sub in [('Set A (w12-salad-equipment-v0.1)', 'dist/assets/sets/w12-salad-equipment-v0.1'),
                         ('Set B (map-tools-v0.1)', 'dist/assets/sets/map-tools-v0.1')]:
        print('###', setname)
        for fn in ['appliances.glb','equipment.glb','w12_salad_props.glb',