import json, struct, glob, os, sys

def parse_glb_header(path):
    with open(path,'rb') as f:
        raw=f.read()
    if raw[:4]!=b'glTF':
        return None
    version, length = struct.unpack('<II', raw[4:12])
    off=12
    chunks=[]
    while off < len(raw):
        chunk_len, chunk_type = struct.unpack('<II', raw[off:off+8])
        chunk_data = raw[off+8:off+8+chunk_len]
        chunks.append((chunk_type, chunk_len, len(chunk_data)))
        off += 8+chunk_len
    info={'version':version,'length':length,'chunks':chunks}
    for ct,cl,cd in chunks:
        if ct==0x4E494D42:
            info['bin_size']=cl
    json_chunk=None
    for ct,cl,cd in chunks:
        if ct==0x4E494D42:
            continue
        json_chunk=cd
        break
    info['json']=json.loads(json_chunk)
    return info

def glb_summary(path):
    h=parse_glb_header(path)
    j=h['json']
    buffers=j.get('buffers',[])
    scenes=j.get('scenes',[])
    nodes=j.get('nodes',[])
    meshes=j.get('meshes',[])
    prims=sum(len(m.get('primitives',[])) for m in meshes)
    return {
        'name':os.path.basename(path),
        'size_bytes':os.path.getsize(path),
        'bin_size':h.get('bin_size'),
        'buffer_bytes':sum(b.get('byteLength',0) for b in buffers),
        'scenes':len(scenes),
        'nodes':len(nodes),
        'meshes':len(meshes),
        'primitives':prims,
    }

if __name__=='__main__':
    d=sys.argv[1] if len(sys.argv)>1 else 'public/assets'
    rows=[]
    for p in sorted(glob.glob(d+'/**/*.glb',recursive=True)):
        rows.append(glb_summary(p))
    rows.sort(key=lambda r:-r.get('primitives',0))
    for r in rows:
        print(json.dumps(r,ensure_ascii=False))
