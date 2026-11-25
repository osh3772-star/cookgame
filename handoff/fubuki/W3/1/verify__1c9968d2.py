import bpy, json, math, struct, hashlib
from mathutils import Vector
from pathlib import Path
p=Path(__file__).resolve().parent
ms={'nw_upper_bench_wizard':[27,188]}
poses={}
def getroot(o):
 while o.parent:o=o.parent
 return o
def assert_markers(obs):
 assert set(o.name for o in obs)==set(ms)
 for o in obs:
  x,y=ms[o.name];assert list(o['pixel_xy'])==[x,y]
  assert abs(o.location.z-0)<1e-5
  assert (o.matrix_world.to_3x3().normalized()@Vector((0,-1,0))).dot(Vector((-.97,.243,0)).normalized())>.999
  assert abs(o.location.x-(x-27)*.012)<1e-5 and abs(o.location.y-(188-y)*.012)<1e-5
def check_skin(sc):
 arms=[o for o in sc.objects if o.type=='ARMATURE']
 assert len(arms)==1 and all(len(a.data.bones)==16 for a in arms)
 mesh=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
 counts={m:sum(getroot(o).name==m for o in mesh) for m in ms}
 assert counts=={'nw_upper_bench_wizard':20},counts
 return arms,counts
s=bpy.context.scene
assert (s.name,s.frame_start,s.frame_end,s.render.fps)==('story-3-1-nw-bench',1,49,24)
ref=bpy.data.objects['PS4_03m30_packed_reference__viewport_only'].data
assert ref.packed_file and tuple(ref.size)==(1200,675)
ref_bytes=bytes(ref.packed_file.data)
assert bytes(ref.packed_file.data)==(p/'evidence/PS4_03m30_original.png').read_bytes()
assert_markers([o for o in s.objects if o.name in ms])
marker=s.objects['nw_upper_bench_wizard']
bench=s.objects['NWBench | continuous seat']
ledge=s.objects['QA only | stone bird ledge']
assert ledge.location.x>bench.location.x
forward=(marker.rotation_euler.to_matrix()@Vector((0,-1,0))).normalized()
to_ledge=ledge.location-bench.location;to_ledge.z=0
assert forward.dot(to_ledge.normalized())<-.999
arms,blend_skin_counts=check_skin(s)
assert all(not a.animation_data for a in arms)
hats=[o for o in s.objects if 'HAT_REMOVABLE' in o.name]
assert len(hats)==1 and all(o.parent_type=='BONE' and 'head' in o.parent_bone.lower() for o in hats)
chair_names={o.name for o in s.objects if o.name.startswith('NWBench |')}
assert len(chair_names)==3
from mathutils.bvhtree import BVHTree
from mathutils import Vector
def evaluated_topology(obj, depsgraph):
 ob=obj.evaluated_get(depsgraph); mesh=ob.to_mesh()
 vertices=[ob.matrix_world @ v.co for v in mesh.vertices]
 faces=[tuple(p.vertices) for p in mesh.polygons]
 ob.to_mesh_clear()
 return vertices,faces
seat_pass=[]
for ident,level in zip(ms,('upper','lower')):
 top=bpy.data.objects['NWBench | continuous seat']
 assert abs(top.location.z-.135)<1e-5
 dg=bpy.context.evaluated_depsgraph_get()
 tv,tf=evaluated_topology(top,dg);t=BVHTree.FromPolygons(tv,tf)
 support=[]
 for ob in s.objects:
  if not (ob.type=='MESH' and ob.name.startswith(ident) and any(x in ob.name.lower() for x in ('jacket','pants','pelvis','thigh'))):continue
  vs,_=evaluated_topology(ob,dg)
  distances=[t.ray_cast(v+Vector((0,0,.25)),Vector((0,0,-1)),.4)[3] for v in vs]
  support.extend(abs(d-.25) for d in distances if d is not None)
 assert support and min(support)<.035,(level,min(support,default=-1))
 seat_pass.append(dict(spectator=ident,bench="NW niche bench",seat_delta_BU=round(min(support),4)))
for name in ('story-3-1-nw-bench_seat_markers.glb','story-3-1-nw-bench_one_bench_wizard.glb'):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p/name))
 obs=list(bpy.context.scene.objects)
 assert_markers([o for o in obs if o.name in ms])
 if 'markers' in name:assert len(obs)==1 and all(o.type=='EMPTY' for o in obs)
 else:
  arms,reimport_skin_counts=check_skin(bpy.context.scene)
  assert not any('QA only' in o.name for o in obs)
  with (p/name).open('rb') as f:
   f.seek(12);sz,_=struct.unpack('<II',f.read(8));raw=json.loads(f.read(sz))
  assert len(raw['skins'])==1 and {len(s['joints']) for s in raw['skins']}=={16}
  assert not raw.get('animations')
  assert sum('HAT_REMOVABLE' in o.name and o.type=='MESH' for o in obs)==1
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'story-3-1-nw-bench_bench_support.glb'))
assert {o.name for o in bpy.context.scene.objects}==chair_names
assert all(o.type=='MESH' for o in bpy.context.scene.objects)
(p/'validation.json').write_text(json.dumps(dict(blend_reopened=True,support_qa=seat_pass,source_packed_byte_exact=True,seat_count=1,rigs=1,bones_each=16,removable_bone_parented_hats=1,blend_skinned_meshes=blend_skin_counts,roundtrip={'seat_markers_empty':1,'skinned_meshes':reimport_skin_counts,'bench_meshes':len(chair_names),'animations':0},source_sha256=hashlib.sha256(ref_bytes).hexdigest(),viewer_side="northwest of kitchen",facing_approximation="away from stone bird ledge",not_game_coordinates=True,game_applied=False),indent=2,ensure_ascii=False)+'\n')
