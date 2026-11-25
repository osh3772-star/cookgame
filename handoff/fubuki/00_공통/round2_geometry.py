import bpy, math,pathlib,csv,json,hashlib,re,statistics
from mathutils import Vector
from mathutils.bvhtree import BVHTree
P=pathlib.Path(__file__).resolve().parents[1]; Q=P/'qa_rounds'
ledger=list(csv.DictReader((Q/'ROUND1-map-ledger.csv').open()))
assert len(ledger)==78
results=[]
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def type_mesh(o):return o.type=='MESH' and not o.name.upper().startswith(('REF_','PREVIEW_','CONTROL_','COMPARE_'))
def box(o,deps):
 ob=o.evaluated_get(deps);mesh=ob.to_mesh()
 try:
  v=[o.matrix_world@x.co for x in mesh.vertices]
  v0=[float(m) for row in o.matrix_world for m in row]
  assert len(v) and all(math.isfinite(i) for i in v0) and all(math.isfinite(i) for vec in v for i in vec),o.name
  return ([fun(h[i] for h in v) for fun in (min,max) for i in range(3)],len(v),len(mesh.polygons))
 finally:ob.to_mesh_clear()
def intersects(a,b,margin=.001):
 return all(min(a[i+3],b[i+3])-max(a[i],b[i])>margin for i in range(3))
def extent(d):
 return [max(v[i+3] for v in d.values())-min(v[i] for v in d.values()) for i in range(3)]
for row in ledger:
 subtotal=[]
 if row['decision']=='Blender partial':
  paths=[P/q for q in row['model_proof'].split('; ') if q.endswith('.blend')]
  # Keep superseded revisions outside model QA; do not treat multiple still-active variants as duplicates.
  by={}
  for p in paths:
   key=re.sub(r'-v\d+(\.blend)$',r'\1',p.name)
   by[key]=max(p,by[key],key=lambda o:o.name) if key in by else p
  for p in by.values():
   bpy.ops.wm.open_mainfile(filepath=str(p));scene=bpy.context.scene;deps=bpy.context.evaluated_depsgraph_get()
   mesh=[o for o in scene.objects if type_mesh(o)]
   a={ob.name:box(ob,deps) for ob in mesh}
   aab={k:v[0] for k,v in a.items()};dim=extent(aab)
   assert len(aab)>0 and max(dim)<60 and max(dim)>.02,(p.name,dim)
   vert=[int(x[1]) for x in a.values()]; collapsed=[k for k,(b,v,f) in a.items() if max(b[i+3]-b[i] for i in range(3))<1e-6 or f==0]
   crossings={}
   for i,(k,v) in enumerate(aab.items()):
    overlaps=sum(intersects(v,w) for j,w in enumerate(aab.values()) if j>i)
    if overlaps:crossings[k]=overlaps
   # BVH from art meshes only: preview floors and occlusion helpers may otherwise steal first hits.
   vertices=[];polygons=[];owners=[]
   for raw in mesh:
    ob=raw.evaluated_get(deps);mm=ob.to_mesh();start=len(vertices)
    vertices.extend(raw.matrix_world @ v.co for v in mm.vertices)
    for poly in mm.polygons:
     if len(poly.vertices)>=3: polygons.append(tuple(start+i for i in poly.vertices));owners.append(raw.name)
    ob.to_mesh_clear()
   art_bvh=BVHTree.FromPolygons(vertices,polygons,all_triangles=False)
   # Check five deterministic downward rays around bounds center without calling the center itself a floor.
   floors=[]
   lo=[min(v[i] for v in aab.values()) for i in range(3)];hi=[max(v[i+3] for v in aab.values()) for i in range(3)]
   for fx,fy in ((.50,.50),(.28,.28),(.72,.28),(.28,.72),(.72,.72)):
    ray=Vector((lo[0]+fx*dim[0],lo[1]+fy*dim[1],hi[2]+1))
    pos,normal,ix,dist=art_bvh.ray_cast(ray,Vector((0,0,-1)))
    floors.append([round(fx,2),round(fy,2),owners[ix] if pos is not None else None,round(pos.z,6) if pos is not None else None,pos is not None])
   subtotal.append({'model':str(p.relative_to(P)),'sha':sha(p),'mesh_objects':len(aab),'bounds_dev_m':list(map(lambda t:round(t,6),dim)),'min_z_dev_m':round(lo[2],6),'evaluated_vertices':sum(vert),'empty_or_collapsed':collapsed,'positive_volume_aabb_pairs_1mm':sum(crossings.values()),'aabb_top_5':sorted(crossings.items(),key=lambda x:x[1],reverse=True)[:5],'art_only_probe_rays':floors})
 results.append({'map':row['map'],'decision':row['decision'],'geom':subtotal,'note':'asset geometry/scene study only; AABB overlap flags review, not observed collision' if subtotal else 'Project evidence missing; no asset contact/collision pass'})
assert len(results)==78 and sum(bool(x['geom']) for x in results)==29
(Q/'ROUND2-geometry.json').write_text(json.dumps(results,ensure_ascii=False,indent=2)+'\n')
print('MAPS',len(results),'MODELED',sum(bool(x['geom']) for x in results),'BLENDS',sum(len(x['geom']) for x in results),'COLLAPSED',[(x['map'],k['model'],k['empty_or_collapsed']) for x in results for k in x['geom'] if k['empty_or_collapsed']])
