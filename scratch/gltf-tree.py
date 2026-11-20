import json, sys, os

def load(path):
    import importlib.util
    spec = importlib.util.spec_from_file_location("gltf_parse", "scratch/gltf_parse.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod.parse_glb(path)

def tree(d):
    for f in sorted(os.listdir(d)):
        if not f.endswith('.glb'):
            continue
        p = os.path.join(d, f)
        r = load(p)
        print("=" * 72)
        print("FILE:", f)
        print(" bytes:", r['bytes'])
        print(" root_names:", r['root_names'])
        print(" nodes:", r['n_nodes'], "meshes:", r['n_meshes'], "primitives:", r['n_primitives'])
        mn_all = tuple(min(r['node_box'][ri][0][k] for ri in r['root_idxs']) for k in range(3))
        mx_all = tuple(max(r['node_box'][ri][1][k] for ri in r['root_idxs']) for k in range(3))
        dx = mx_all[0]-mn_all[0]; dy = mx_all[1]-mn_all[1]; dz = mx_all[2]-mn_all[2]
        print(" root_box:", mn_all, mx_all, "size:", round(dx,3), round(dy,3), round(dz,3))
        print(" mesh_nodes:")
        for ni in sorted(r['meshes_of'].keys()):
            mi = r['meshes_of'][ni]
            mn, mx = r['mesh_boxes'][mi]
            dx = mx[0]-mn[0]; dy = mx[1]-mn[1]; dz = mx[2]-mn[2]
            print(f"   node {ni} '{r['node_name'](ni)}': box={tuple(round(v,3) for v in mn)}-{tuple(round(v,3) for v in mx)} size=({dx:.3f},{dy:.3f},{dz:.3f})")
        print(" node_tree:")
        out = []
        for ri in r['root_idxs']:
            walk(r, ri, 0, "", out, names={i: r['node_name'](i) for i in range(len(r['nodes']))})
        for depth, line in out:
            if depth <= 3:
                print("  " * depth + line)

def walk(r, ni, depth, prefix, out, names):
    nm = names[ni]
    out.append((depth, prefix + nm))
    for ci in r['children'].get(ni, []):
        walk(r, ci, depth+1, prefix + nm + ' > ', out, names)

if __name__ == '__main__':
    tree(sys.argv[1])
