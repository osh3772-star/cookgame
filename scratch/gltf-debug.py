import hashlib, json, struct, sys, os, array

def parse_glb_debug(path):
    raw = open(path, 'rb').read()
    assert raw[:4] == b'glTF', path
    version, length = struct.unpack('<II', raw[4:12])
    off = 12
    j = None
    bin_data = b''
    chunks = []
    while off < len(raw):
        cl, ct = struct.unpack('<II', raw[off:off+8])
        cd = raw[off+8:off+8+cl]
        chunks.append((ct, cl))
        if ct == 0x4E4F534A:
            j = json.loads(cd)
        elif ct == 0x004E494D:
            bin_data = cd
        off += 8 + cl
    print("file:", path)
    print("size:", len(raw), "bin_size:", len(bin_data), "json_len:", len(j))
    print("chunks:", chunks)
    nodes = j.get('nodes', [])
    meshes = j.get('meshes', [])
    primitives = []
    for m in meshes:
        for p in m.get('primitives', []):
            primitives.append(p)
    print("n_nodes:", len(nodes), "n_meshes:", len(meshes), "n_primitives:", len(primitives))
    for pi, prim in enumerate(primitives[:2]):
        print("prim", pi, "attributes:", prim.get('attributes'))
        for k, v in prim.get('attributes', {}).items():
            acc = j['accessors'][v]
            bv = j['bufferViews'][acc['bufferView']]
            print("   attr", k, "acc_idx", v, "bufferView", acc['bufferView'], "byteOffset", acc.get('byteOffset'), "count", acc.get('count'), "type", acc.get('type'), "compType", acc.get('componentType'), "bv_byteLength", bv['byteLength'], "bv_byteOffset", bv.get('byteOffset'))
    return

if __name__ == '__main__':
    parse_glb_debug(sys.argv[1])
