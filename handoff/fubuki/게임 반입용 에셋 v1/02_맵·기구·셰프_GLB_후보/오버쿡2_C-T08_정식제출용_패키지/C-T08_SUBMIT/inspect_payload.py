"""Inspect exact submitted GLB bytes, not an official rest-trs-v1 implementation."""
from pathlib import Path
import hashlib,json,struct
D=Path(__file__).resolve().parent
def sha(b): return hashlib.sha256(b).hexdigest()
def cjson(x): return json.dumps(x,sort_keys=True,ensure_ascii=False,separators=(',',':')).encode('utf-8')
GLB=(D/'base'/'chef-base.glb').read_bytes()
assert GLB[:4]==b'glTF'
ver,total,jl=struct.unpack_from('<III',GLB,4)
assert ver==2 and total==len(GLB) and GLB[16:20]==b'JSON'
g=json.loads(GLB[20:20+jl]); start=28+jl
assert GLB[start-4:start]==b'BIN\0'
ns=g['nodes']; parent={i:n['name'] for n in ns for i in n.get('children',[])}
names={n['name']:i for i,n in enumerate(ns)}
assert len(names)==len(ns)
def row(name):
 i=names[name]; n=ns[i]
 assert 'matrix' not in n
 return {'name':name,'parent':parent.get(i),'translation':n.get('translation',[0,0,0]),'rotation':n.get('rotation',[0,0,0,1]),'scale':n.get('scale',[1,1,1])}
sizes={5120:1,5121:1,5122:2,5123:2,5125:4,5126:4}
counts={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def accessor(idx):
 a=g['accessors'][idx];v=g['bufferViews'][a['bufferView']];assert v.get('buffer',0)==0 and 'sparse' not in a
 bl=sizes[a['componentType']]*counts[a['type']];off=start+v.get('byteOffset',0)+a.get('byteOffset',0); step=v.get('byteStride',bl)
 b=b''.join(GLB[off+i*step:off+i*step+bl] for i in range(a['count']))
 assert len(b)==a['count']*bl
 return {'sha256':sha(b),**{p:a[p] for p in ('componentType','count','type')},'normalized':a.get('normalized',False),'size_bytes':len(b)}
c=json.loads((D/'base'/'contract.json').read_text())
socket_order=tuple(c['sockets_gltf_parent_local'])
rig_rows=[row(n) for n in ('ChefRig',*c['joints_gltf_parent_local'],*socket_order)]
sockets=[row(n) for n in socket_order]
assert set(c['joints_gltf_parent_local']) <= {ns[i]['name'] for i in g['skins'][0]['joints']}
ps=[]; geometry=[]
assert len(g['meshes'])==1
for p in g['meshes'][0]['primitives']:
 a={'attributes':{key:accessor(idx) for key,idx in p['attributes'].items()},'indices':accessor(p['indices']),'material_name':g['materials'][p['material']]['name'],'mode':p.get('mode',4)}
 ps.append(a)
 geometry.append({'positions':a['attributes']['POSITION'],'indices':a['indices'],'mode':a['mode']})
out={'glb_sha256':sha(GLB),'scope':'Scanned unrounded exact decoded GLB; audit digests are not official rest-trs-v1/socket signatures.',
 'format':'t08-exact-glb-payload-audit-v1','signature_definition':'SHA-256 sorted compact UTF-8 JSON of named rows/descriptors, or packed accessor elements from original GLB (no buffer-view padding). Primitive order is as in original GLB. Geometry-only hashes POSITION and index accessors and mode; independent of material, weights, and animation payload bytes; not invariant to mesh reorder.',
 'geometry_only_sha256':sha(cjson(geometry)),
 'geometry_only_primitives':geometry,'weighted_primitive_payload_sha256':sha(cjson(ps)),'all_primitives':ps,
 'rig_exact_rows_sha256':sha(cjson(rig_rows)),'rig_exact_rows':rig_rows,
 'sockets_exact_ordered_rows_sha256':sha(cjson(sockets)),'sockets_exact_ordered_rows':sockets,
 'skin_joints_glb_order':[ns[i]['name'] for i in g['skins'][0]['joints']],
 'skin_inverse_bind_accessor':accessor(g['skins'][0]['inverseBindMatrices'])}
(D/'payload-audit.json').write_text(json.dumps(out,indent=2)+'\n')
print({k:v for k,v in out.items() if k.endswith('sha256')})
