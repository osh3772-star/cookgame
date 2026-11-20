import json, os, sys

sys.path.insert(0, 'scratch')
from gltf_parse import parse_glb  # noqa

def summarize(d):
    out = []
    for f in sorted(os.listdir(d)):
        if not f.endswith('.glb'):
            continue
        p = os.path.join(d, f)
        r = parse_glb(p)
        root_idxs = r['root_idxs']
        mn_all = tuple(min(r['node_box'][ri][0][k] for ri in root_idxs) for k in range(3))
        mx_all = tuple(max(r['node_box'][ri][1][k] for ri in root_idxs) for k in range(3))
        dx = mx_all[0]-mn_all[0]; dy = mx_all[1]-mn_all[1]; dz = mx_all[2]-mn_all[2]
        # node path tree up to depth 3
        tree_paths = []
        names = {i: r['node_name'](i) for i in range(len(r['nodes']))}
        def walk(ni, depth, prefix):
            tree_paths.append((depth, prefix + names[ni]))
            for ci in r['children'].get(ni, []):
                walk(ci, depth+1, prefix + names[ni] + ' > ')
        for ri in r['root_idxs']:
            walk(ri, 0, '')
        # mesh node boxes
        mesh_nodes = []
        for ni in sorted(r['meshes_of'].keys()):
            mi = r['meshes_of'][ni]
            mn, mx = r['mesh_boxes'][mi]
            dxm = mx[0]-mn[0]; dym = mx[1]-mn[1]; dzm = mx[2]-mn[2]
            mesh_nodes.append({
                'node': ni, 'name': names[ni],
                'box': [round(v,4) for v in mn], 'size': [round(v,4) for v in (dxm,dym,dzm)]
            })
        out.append({
            'file': f, 'bytes': r['bytes'], 'version': r['version'],
            'root_names': r['root_names'],
            'n_nodes': r['n_nodes'], 'n_meshes': r['n_meshes'], 'n_primitives': r['n_primitives'],
            'root_box': [round(v,4) for v in mn_all], 'root_box_size': [round(dx,4), round(dy,4), round(dz,4)],
            'tree': tree_paths,
            'mesh_nodes': mesh_nodes,
        })
    return out

if __name__ == '__main__':
    with open(sys.argv[2], 'w') as fh:
        json.dump(summarize(sys.argv[1]), fh, indent=1, ensure_ascii=False)
    print("wrote", sys.argv[2], "entries:", len(summarize(sys.argv[1])))
