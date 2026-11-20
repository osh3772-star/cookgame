import hashlib, json, os, struct

ROOT = os.getcwd()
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
        'size': len(raw), 'version': version,
        'n_nodes': len(nodes), 'n_meshes': len(meshes),
        'n_primitives': len(primitives),
        'root_names': [node_name(ri) for ri in root_idxs],
        'root_box': [round(v,3) for v in mn_all],
        'root_box_size': [round(dx,3), round(dy,3), round(dz,3)],
    }

public_files = {}
for dirpath, dirnames, filenames in os.walk(PUBLIC):
    for fn in filenames:
        if fn.endswith('.glb'):
            p = os.path.join(dirpath, fn)
            rel = os.path.relpath(p, PUBLIC)
            public_files[fn] = (rel, sha256_of(p), os.path.getsize(p))

def gather():
    for base in ('handoff', 'build/submissions'):
        for p in list_glbs(os.path.join(ROOT, base)):
            rel = os.path.relpath(p, ROOT)
            yield p, rel

all_glbs = list(gather())
print(f"total GLB files under handoff + build/submissions: {len(all_glbs)}")

# Strict exclusion: same basename AND sha as a public asset
name_sha = {}
for fn, (rel, h, sz) in public_files.items():
    name_sha.setdefault(fn, set()).add((h, sz))

def strict_dup(p, rel):
    fn = os.path.basename(rel)
    return fn in name_sha and (sha256_of(p), os.path.getsize(p)) in name_sha[fn]

# Content dup: sha matches any public file
public_shas = set(h for _, h, _ in public_files.values())

cands = []
excluded = []
for p, rel in all_glbs:
    h = sha256_of(p)
    sz = os.path.getsize(p)
    strict = strict_dup(p, rel)
    content_dup = h in public_shas
    st = parse_glb_stats(p)
    cands.append({
        'rel': rel, 'bytes': sz, 'h': h, 'strict': strict,
        'content_dup': content_dup, 'public_ref': next((rel for fn,(rel2,h2,_) in public_files.items() if h2 == h), None),
        **st,
    })
    if strict or content_dup:
        excluded.append({'rel': rel, 'bytes': sz, 'h': h, 'strict': strict, 'content_dup': content_dup, 'public_ref': cands[-1]['public_ref']})

json.dump(cands, open(os.path.join(ROOT, 'scratch', 'final-candidates.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
json.dump({'total': len(all_glbs), 'strict': sum(1 for e in excluded if e['strict']), 'content_dup': sum(1 for e in excluded if e['content_dup'] and not e['strict']), 'candidates': len(cands)}, open(os.path.join(ROOT,'scratch','counts.json'),'w',encoding='utf-8'))
print(f"strict-excluded: {sum(1 for e in excluded if e['strict'])}")
print(f"content-dup (same sha, different name): {sum(1 for e in excluded if e['content_dup'] and not e['strict'])}")
print(f"candidates (neither): {len(cands)}")
