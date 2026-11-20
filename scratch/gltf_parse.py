import hashlib, json, struct, sys, os, array

def parse_glb(path):
    raw = open(path, 'rb').read()
    assert raw[:4] == b'glTF', path
    version, length = struct.unpack('<II', raw[4:12])
    off = 12
    json_bytes = b''
    bin_data = b''
    while off < len(raw):
        cl, ct = struct.unpack('<II', raw[off:off+8])
        cd = raw[off+8:off+8+cl]
        if ct == 0x4E4F534A:  # JSON
            json_bytes = cd
        elif ct == 0x004E4942:  # BIN\0
            bin_data = cd
        off += 8 + cl
    j = json.loads(json_bytes)

    nodes = j.get('nodes', [])
    meshes = j.get('meshes', [])
    primitives = []
    for m in meshes:
        for p in m.get('primitives', []):
            primitives.append(p)
    n_prims = len(primitives)

    def node_name(i):
        n = nodes[i]
        return n.get('name') or ('node_%d' % i)

    def node_trans(i):
        n = nodes[i]
        return n.get('translation') or [0,0,0]

    def node_rot(i):
        n = nodes[i]
        return n.get('rotation') or [0,0,0,1]

    def node_scale(i):
        n = nodes[i]
        return n.get('scale') or [1,1,1]

    children = {}
    meshes_of = {}
    for i in range(len(nodes)):
        children[i] = nodes[i].get('children') or []
        if nodes[i].get('mesh') is not None:
            meshes_of[i] = nodes[i]['mesh']

    pos_accs = []
    for pi, prim in enumerate(primitives):
        attr = prim.get('attributes', {})
        if 'POSITION' in attr:
            acc_idx = attr['POSITION']
            acc = j['accessors'][acc_idx]
            if acc.get('type') == 'VEC3':
                pos_accs.append((pi, acc))

    mesh_boxes = {}
    for pi, acc in pos_accs:
        bv = j['bufferViews'][acc['bufferView']]
        po = bv.get('byteOffset', 0) + acc.get('byteOffset', 0)
        raw_data = bin_data[po:po+bv['byteLength']]
        ct = acc.get('componentType', 5126)
        count = acc.get('count', 0)
        import array
        a = array.array('f')
        try:
            a.frombytes(raw_data)
        except Exception:
            a = array.array('f')
        vals = list(a)
        nverts = min(count, len(vals)//3)
        xs = []; ys = []; zs = []
        for k in range(nverts):
            base = k*3
            xs.append(vals[base]); ys.append(vals[base+1]); zs.append(vals[base+2])
        if not xs:
            mn_total, mx_total = (0,0,0), (0,0,0)
        else:
            mn = (min(xs), min(ys), min(zs))
            mx = (max(xs), max(ys), max(zs))
            mn_total, mx_total = mn, mx
        mesh_boxes[pi] = (mn_total, mx_total)

    node_box = {}

    def node_points(ni):
        pts = []
        for ci in children.get(ni, []):
            pts.extend(node_points(ci))
        if ni in meshes_of:
            mi = meshes_of[ni]
            mn, mx = mesh_boxes[mi]
            # reconstruct actual vertex coords from the mesh box
            pts.append((mn[0], mn[1], mn[2]))
            pts.append((mx[0], mn[1], mn[2]))
            pts.append((mn[0], mx[1], mn[2]))
            pts.append((mx[0], mx[1], mn[2]))
            pts.append((mn[0], mn[1], mx[2]))
            pts.append((mx[0], mn[1], mx[2]))
            pts.append((mn[0], mx[1], mx[2]))
            pts.append((mx[0], mx[1], mx[2]))
        if not pts:
            pts = [(0,0,0)]
        return pts

    def node_box_recursive(ni):
        if ni in node_box:
            return node_box[ni]
        pts = node_points(ni)
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        zs = [p[2] for p in pts]
        mn = (min(xs), min(ys), min(zs))
        mx = (max(xs), max(ys), max(zs))
        node_box[ni] = (mn, mx)
        return node_box[ni]

    for i in range(len(nodes)):
        node_box_recursive(i)

    def box_size(mn, mx):
        dx = mx[0]-mn[0]; dy = mx[1]-mn[1]; dz = mx[2]-mn[2]
        return (dx, dy, dz), (dx*dx+dy*dy+dz*dz)**0.5

    root_names = [node_name(s) for s in j.get('scenes', [{}]) [0].get('nodes', [])]
    root_idxs = j.get('scenes', [{}])[0].get('nodes', [])

    def walk(ni, depth, prefix, out):
        nm = node_name(ni)
        out.append((depth, prefix + nm))
        for ci in children.get(ni, []):
            walk(ci, depth+1, prefix + nm + ' > ', out)

    return {
        'path': path,
        'bytes': len(raw),
        'version': version,
        'root_names': root_names,
        'n_nodes': len(nodes),
        'n_meshes': len(meshes),
        'n_primitives': n_prims,
        'mesh_boxes': mesh_boxes,
        'node_box': node_box,
        'children': children,
        'node_name': node_name,
        'box_size': box_size,
        'walk': walk,
        'root_idxs': root_idxs,
        'meshes_of': meshes_of,
        'nodes': nodes,
    }

if __name__ == '__main__':
    d = sys.argv[1]
    for f in sorted(os.listdir(d)):
        if f.endswith('.glb'):
            p = os.path.join(d, f)
            r = parse_glb(p)
            print(json.dumps(r, default=str, ensure_ascii=False))
