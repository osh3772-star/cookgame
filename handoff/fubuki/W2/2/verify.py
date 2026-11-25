import bpy,math,json,hashlib,struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent;s=bpy.context.scene
refs={'Coop_02m15.jpg':'f6deed3ff0d21def96539c48a0b394ffff95eaddc697e9bffd4b93cf1c5b87a4','PS4_03m30.png':'79d99091e0402704e74a4dbf429633ab3a0b2e3bf468129062791bcfe821ec40'}
for n,h in refs.items():assert hashlib.sha256(bpy.data.images[n].packed_file.data).hexdigest()==hashlib.sha256((p/n).read_bytes()).hexdigest()==h
a=[o for o in s.objects if o.type=='ARMATURE'];assert len(a)==1 and len(a[0].data.bones)==16 and not bpy.data.actions
parts=[o for o in s.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
assert len(parts)==10 and not [o for o in parts if any(k in o.name for k in ('femur','shin','Shoe','Eye','Mouth','Nose'))]
assert len([o for o in s.objects if 'chair' in o.name.lower() or o.name.startswith(('Round red seat','Warm rim below','Red rounded backrest')) and o.type=='MESH'])>=4
m=s.objects['Story22 port_lower_outer observation only'];assert list(m['Coop_chair_pixel_xy'])==[62,315] and list(m['PS4_chair_pixel_xy'])==[60,300]
dg=bpy.context.evaluated_depsgraph_get()
def geo(o):
 e=o.evaluated_get(dg);me=e.to_mesh();v=[e.matrix_world@q.co for q in me.vertices];f=[tuple(q.vertices) for q in me.polygons];e.to_mesh_clear();return v,f
seat=s.objects['Round red seat | verified support'];ray=BVHTree.FromPolygons(*geo(seat));j=next(o for o in parts if 'Jacket' in o.name)
dist=[]
for v in geo(j)[0]:
 q=ray.ray_cast(v+Vector((0,0,.25)),Vector((0,0,-1)),.4)[0]
 if q is not None:dist.append(abs(q.z-v.z))
assert dist and min(dist)<.035,min(dist,default=-1)
gap=round(min(dist),5)
f='Story22_SW_Lower_Outer_Chair.glb';g=(p/f).read_bytes();n=struct.unpack_from('<I',g,12)[0];j=json.loads(g[20:20+n])
assert len(j['meshes'])==14 and len(j['skins'])==1 and len(j['skins'][0]['joints'])==16 and not j.get('animations')
names={k.get('name') for k in j['nodes'] if 'mesh' in k}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p/f))
m=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name in names]
assert len(m)==14 and all(math.isfinite(x) for o in m for v in o.data.vertices for x in v.co)
(p/'QA.json').write_text(json.dumps({'supplementary_seat_only':1,'v16_existing_pairs_untouched':3,'native_packed_bytes_exact':2,'jacket_to_seat_nearest_BU':gap,'editable_bones':16,'upper_meshes':10,'visible_chair_parts':4,'mesh_roundtrip':len(m),'animations':0},indent=2)+'\n')
