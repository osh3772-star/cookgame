import bpy,pathlib,csv,json,struct,hashlib,math,io,re,collections
from PIL import Image
P=pathlib.Path(__file__).resolve().parents[1];Q=P/'qa_rounds'
files=list(csv.DictReader((Q/'ROUND1-map-ledger.csv').open()))
def read_glb(f):
 raw=f.read_bytes();n,t=struct.unpack('<I4s',raw[12:20]);assert t==b'JSON'
 j=json.loads(raw[20:20+n]);bin=raw[28+n:] if len(raw)>28+n else b''
 return j,bin
def gltf_report(f):
 j,main=read_glb(f);mt=j.get('materials',[])
 valid={'OPAQUE','MASK','BLEND'}
 modes=collections.Counter(m.get('alphaMode','OPAQUE') for m in mt)
 assert not(set(modes)-valid)
 texkeys=('baseColorTexture','metallicRoughnessTexture','normalTexture','occlusionTexture','emissiveTexture')
 ids={i: [t for t in texkeys if t in m or t in m.get('pbrMetallicRoughness',{})] for i,m in enumerate(mt)}
 colors=[m.get('pbrMetallicRoughness',{}).get('baseColorFactor',[1,1,1,1]) for m in mt]
 assert all(all(isinstance(e,(int,float)) and 0<=e<=1 for e in c) for c in colors)
 issues=[]
 if any(m.get('alphaMode','OPAQUE')=='OPAQUE' and c[3]<.999 for m,c in zip(mt,colors)):issues+=['OPAQUE with non-unity alpha factor']
 missing_uv=[]; missing_mat=[]; textured_prims=0; normals=0
 for mi,m in enumerate(j.get('meshes',[])):
  for pi,p in enumerate(m.get('primitives',[])):
   mat=p.get('material')
   at=p.get('attributes',{})
   if 'NORMAL' in at:normals+=1
   if mat is None:missing_mat.append(f'{m.get("name",mi)}:{pi}');continue
   assert 0<=mat<len(mt)
   if ids[mat]:
    textured_prims+=1
    for key in ids[mat]:
     t=mt[mat].get(key) or mt[mat].get('pbrMetallicRoughness',{}).get(key)
     uv=t.get('extensions',{}).get('KHR_texture_transform',{}).get('texCoord',t.get('texCoord',0))
     if 'TEXCOORD_'+str(uv) not in at:missing_uv.append([m.get('name',mi),pi,key,uv])
 imgs=[]
 for im in j.get('images',[]):
  if 'bufferView' not in im:
   imgs.append({'image':im.get('name'),'storage':'uri'});continue
  bv=j['bufferViews'][im['bufferView']];a=bv.get('byteOffset',0);b=a+bv['byteLength'];assert b<=len(main)
  raw=main[a:b];info={'image':im.get('name'),'storage':'embedded','sha':hashlib.sha256(raw).hexdigest(),'mime':im.get('mimeType')}
  if im.get('mimeType') in ('image/png','image/jpeg','image/webp'):
   with Image.open(io.BytesIO(raw)) as pil:info['xy']=pil.size;pil.verify()
  imgs.append(info)
 return {'f':str(f.relative_to(P)),'alphaModes':dict(modes),'emissive':[m.get('name') for m in mt if any(e>0 for e in m.get('emissiveFactor',[0,0,0]))],'texPrimitives':textured_prims,'missingUV':missing_uv,'noAssignedMaterial':missing_mat,'embedded':imgs,'normals':normals,'flags':issues}
def blend_report(f):
 bpy.ops.wm.open_mainfile(filepath=str(f)); dyn=[]; tex=[]; uv_less=[]; unassigned=0
 for o in bpy.context.scene.objects:
  if o.type!='MESH' or o.name.upper().startswith(('REF_','PREVIEW_','CONTROL_','COMPARE_')):continue
  if not o.material_slots:unassigned+=1
  for slot in o.material_slots:
   m=slot.material
   if not m or not m.use_nodes:continue
   for node in m.node_tree.nodes:
    if node.type=='TEX_IMAGE' and node.image and any(out.is_linked for out in node.outputs):
     k=node.image
     if not o.data.uv_layers:uv_less.append([o.name,m.name,k.name])
     tex.append([m.name,k.name,k.source,tuple(k.size),bool(k.packed_file)])
    if node.type=='BSDF_PRINCIPLED':
     ec=node.inputs['Emission Color'];e=node.inputs['Emission Strength']
     if e.is_linked or ec.is_linked or (e.default_value>0 and any(x>0 for x in tuple(ec.default_value)[:3])):dyn.append(m.name)
 return {'f':str(f.relative_to(P)),'texturedBindings':[list(x) for x in sorted(set((a,b,c,d,e) for a,b,c,d,e in tex))],'texturedNoUVLayer':uv_less,'emissionMaterials':sorted(set(dyn)),'unassignedMeshObjects':unassigned}
geo={r['map']:[g['model'] for g in r['geom']] for r in json.loads((Q/'ROUND2-geometry.json').read_text())}
out=[]
for k in files:
 item={'map':k['map'],'decision':k['decision']}
 if k['decision']=='Blender partial':
  glbs=[P/z for z in k['model_proof'].split('; ') if z.endswith('.glb')]
  filtered={}
  for p in glbs:
   stub=re.sub(r'-v\d+(\.glb)$',r'\1',p.name);filtered[stub]=max(p,filtered[stub],key=lambda x:x.name) if stub in filtered else p
  item.update(glbs=[gltf_report(z) for z in filtered.values()],blends=[blend_report(P/f) for f in geo[k['map']]])
 else:item['reason']='Project matched layout unavailable: no material/UV approval on that map.'
 out.append(item)
assert len(out)==78
(Q/'ROUND3-materials.json').write_text(json.dumps(out,indent=2,ensure_ascii=False)+'\n')
print('MAPS',len(out),'BLENDS',sum(len(x.get('blends',[])) for x in out),'GLBS',sum(len(x.get('glbs',[])) for x in out),'GLB missing UV',[[x['map'],z['f'],z['missingUV']] for x in out for z in x.get('glbs',[]) if z['missingUV']])
print('BLEND missing UV',[[x['map'],z['f'],len(z['texturedNoUVLayer'])] for x in out for z in x.get('blends',[]) if z['texturedNoUVLayer']])
