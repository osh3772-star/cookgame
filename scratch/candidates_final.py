import hashlib, json, os, struct

ROOT = os.getcwd()  # run from repo root
PUBLIC = os.path.join(ROOT, 'public/assets')

def sha256_of(path):
    h = hashlib.sha256()
    with open(path, 'rb') as fh:
        for chunk in iter(lambda: fh.read(1024*1024), b''):
            h.update(chunk)
    return h.hexdigest()

def list_glbs(d):
    out = []
    for dirpath, dirnames, filenames in os.walk(d):
        for fn in sorted(filenames):
            if fn.lower().endswith('.glb'):
                out.append(os.path.join(dirpath, fn))
    return out

def parse_glb_stats(path):
    raw = open(path, 'rb').read()
    assert raw[:4] == b'glTF'
    version, length = struct.unpack('<II', raw[4:12])
    off = 12
    json_bytes = b''
    bin_data = b''
    while off < len(raw):
        cl, ct = struct.unpack('<II', raw[off:off+8])
        cd = raw[off+8:off+8+cl]
        if ct == 0x4E4F534A:
            json_bytes = cd
        elif ct == 0x004E4942:
            bin_data = cd
        off += 8 + cl
    j = json.loads(json_bytes)
    nodes = j.get('nodes', [])
    meshes = j.get('meshes', [])
    primitives = []
    for m in meshes:
        for p in m.get('primitives', []):
            primitives.append(p)
    root_idxs = j.get('scenes', [{}])[0].get('nodes', [])
    def node_name(i):
        n = nodes[i]
        return n.get('name') or ('node_%d' % i)
    node_box = {}
    children = {}
    meshes_of = {}
    for i in range(len(nodes)):
        children[i] = nodes[i].get('children') or []
        if nodes[i].get('mesh') is not None:
            meshes_of[i] = nodes[i]['mesh']
    mesh_boxes = {}
    for pi, prim in enumerate(primitives):
        attr = prim.get('attributes', {})
        acc_idx = attr.get('POSITION')
        if acc_idx is None:
            mesh_boxes[pi] = ((0,0,0),(0,0,0))
            continue
        acc = j['accessors'][acc_idx]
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
        xs = [vals[k*3] for k in range(nverts)]
        ys = [vals[k*3+1] for k in range(nverts)]
        zs = [vals[k*3+2] for k in range(nverts)]
        if not xs:
            mesh_boxes[pi] = ((0,0,0),(0,0,0))
        else:
            mesh_boxes[pi] = ((min(xs),min(ys),min(zs)), (max(xs),max(ys),max(zs)))
    def node_points(ni):
        pts = []
        for ci in children.get(ni, []):
            pts.extend(node_points(ci))
        if ni in meshes_of:
            mi = meshes_of[ni]
            mn, mx = mesh_boxes[mi]
            pts.extend([(mn[0],mn[1],mn[2]),(mx[0],mn[1],mn[2]),(mn[0],mx[1],mn[2]),(mx[0],mx[1],mn[2]),
                        (mn[0],mn[1],mx[2]),(mx[0],mn[1],mx[2]),(mn[0],mx[1],mx[2]),(mx[0],mx[1],mx[2])])
        if not pts:
            pts = [(0,0,0)]
        return pts
    def node_box_recursive(ni):
        if ni in node_box:
            return node_box[ni]
        pts = node_points(ni)
        xs = [p[0] for p in pts]; ys = [p[1] for p in pts]; zs = [p[2] for p in pts]
        mn = (min(xs),min(ys),min(zs)); mx = (max(xs),max(ys),max(zs))
        node_box[ni] = (mn, mx)
        return node_box[ni]
    for i in range(len(nodes)):
        node_box_recursive(i)
    boxes = []
    for ri in root_idxs:
        mn, mx = node_box[ri]
        boxes.append((mn, mx))
    mn_all = tuple(min(b[0][k] for b in boxes) for k in range(3))
    mx_all = tuple(max(b[1][k] for b in boxes) for k in range(3))
    dx = mx_all[0]-mn_all[0]; dy = mx_all[1]-mn_all[1]; dz = mx_all[2]-mn_all[2]
    return {
        'size': len(raw),
        'version': version,
        'n_nodes': len(nodes),
        'n_meshes': len(meshes),
        'n_primitives': len(primitives),
        'root_names': [node_name(ri) for ri in root_idxs],
        'root_box': [round(v,3) for v in mn_all],
        'root_box_size': [round(dx,3), round(dy,3), round(dz,3)],
    }

# Collect all public asset paths and their shas
public_files = {}
for dirpath, dirnames, filenames in os.walk(PUBLIC):
    for fn in filenames:
        if fn.endswith('.glb'):
            p = os.path.join(dirpath, fn)
            rel = os.path.relpath(p, PUBLIC)
            public_files[rel] = (sha256_of(p), os.path.getsize(p))

# Walk handoff/ and build/submissions/, find glbs and dedup by absolute path
handoff = list_glbs(os.path.join(ROOT, 'handoff'))
submissions = list_glbs(os.path.join(ROOT, 'build/submissions'))

all_glbs = []
for p in handoff:
    all_glbs.append((p, 'handoff', os.path.relpath(p, ROOT)))
for p in submissions:
    all_glbs.append((p, 'build/submissions', os.path.relpath(p, ROOT)))

print(f"handoff glbs: {len(handoff)}, submissions glbs: {len(submissions)}, total: {len(all_glbs)}")

# Determine if each glb is already in public by name+hash
as_json = {
    'public_count': len(public_files),
    'files': []
}
for p, src, rel in all_glbs:
    h = sha256_of(p)
    size = os.path.getsize(p)
    in_public = public_files.get(rel)  # name match
    same_hash_as_public = False
    dup_public_name = None
    for pub_rel, (pub_h, pub_size) in public_files.items():
        if pub_h == h:
            same_hash_as_public = True
            dup_public_name = pub_rel
            break
    st = parse_glb_stats(p)
    entry = {
        'rel': rel,
        'src': src,
        'bytes': size,
        'hash': h,
        'in_public_by_name': in_public is not None,
        'hash_duplicates': same_hash_as_public,
        'public_dup_of': dup_public_name if same_hash_as_public else None,
        'n_nodes': st['n_nodes'],
        'n_meshes': st['n_meshes'],
        'n_primitives': st['n_primitives'],
        'root_names': st['root_names'],
        'root_box': st['root_box'],
        'root_box_size': st['root_box_size'],
    }
    as_json['files'].append(entry)

with open(os.path.join(ROOT, 'scratch', 'all-glbs.json'), 'w', encoding='utf-8') as fh:
    json.dump(as_json, fh, ensure_ascii=False, indent=1)

# Summary counts
published = [e for e in as_json['files'] if e['in_public_by_name']]
hash_dupes = [e for e in as_json['files'] if e['hash_duplicates']]
candidates_keep = [e for e in as_json['files'] if not e['hash_duplicates']]

print(f"in public by name: {len(published)}")
print(f"hash duplicates of public: {len(hash_dupes)}")
print(f"candidates (no sha match): {len(candidates_keep)}")
print(json.dumps(candidates_keep, ensure_ascii=False, indent=1))
