import hashlib, json, struct, os

NATIVE = r"C:/Users/eric5/OneDrive/Desktop"   # native Windows root (no MSYS translation)

B_SOURCES = {
    "w12_salad_props.glb": os.path.join(NATIVE, "OneDrive", "Desktop", r"오버쿡\handoff\fubuki\게임 반입용 에셋 v1\02_맵·기구·셰프_GLB_후보\오버쿡2_12차_샐러드_소품_GLB_v1\w12_salad_props.glb"),
    "equipment.glb": os.path.join(NATIVE, "OneDrive", "Desktop", r"오버쿡\handoff\fubuki\overcook-world4-5a49fad-source\build\submissions\kitchen34\1\equipment.glb"),
    "appliances.glb": os.path.join(NATIVE, "OneDrive", "Desktop", r"오버쿡\handoff\fubuki\overcook-world4-5a49fad-source\build\submissions\kitchen-dlc\1\appliances.glb"),
}

def parse_glb(path):
    raw = open(path, 'rb').read()
    ver, length = struct.unpack('<II', raw[4:12])
    off = 12; json_bytes = b''; bin_size = 0
    while off < len(raw):
        cl, ct = struct.unpack('<II', raw[off:off+8])
        cd = raw[off+8:off+8+cl]
        if ct == 0x004E494D: bin_size = cl
        elif ct == 0x4E4F534A: json_bytes = cd
        off += 8 + cl
    j = json.loads(json_bytes)
    n = sum(len(m.get('primitives', [])) for m in j.get('meshes', []))
    return {'name': os.path.basename(path), 'bytes': len(raw),
            'bucket_bytes': sum(b.get('byteLength', 0) for b in j.get('buffers', [])),
            'nodes': len(j.get('nodes', [])), 'meshes': len(j.get('meshes', [])), 'primitives': n}

for name, p in B_SOURCES.items():
    h = hashlib.sha256(open(p, 'rb').read()).hexdigest()
    s = parse_glb(p)
    print(f"{s['name']}: bytes={s['bytes']:>9} bucket={s['bucket_bytes']} nodes={s['nodes']} meshes={s['meshes']} prims={s['primitives']} sha256={h}")
