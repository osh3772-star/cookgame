import bpy, json, math, struct, hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
ms={'north_far_red_miner':[802,67],'north_near_green_miner':[744,111]}
poses={}
def getroot(o):
 while o.parent:o=o.parent
 return o
def assert_markers(obs):
 assert set(o.name for o in obs)==set(ms)
 for o in obs:
  x,y=ms[o.name];assert list(o['pixel_xy'])==[x,y]
  assert abs(o.location.x-(x-770)*.012)<1e-5 and abs(o.location.y-(89-y)*.012)<1e-5
def check_skin(sc):
 arms=[o for o in sc.objects if o.type=='ARMATURE']
 assert len(arms)==2 and all(len(a.data.bones)==16 for a in arms)
 mesh=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
 counts={m:sum(getroot(o).name==m for o in mesh) for m in ms}
 assert counts=={'north_far_red_miner':20,'north_near_green_miner':20},counts
 return arms,counts
s=bpy.context.scene
assert (s.name,s.frame_start,s.frame_end,s.render.fps)==('story-2-5-north-mining',1,49,24)
ref=bpy.data.objects['Solo_02m02_packed_reference__viewport_only'].data
assert ref.packed_file and tuple(ref.size)==(1280,720)
ref_bytes=bytes(ref.packed_file.data)
assert bytes(ref.packed_file.data)==(p/'evidence/OC2_Solo_02m02_original.jpg').read_bytes()
assert_markers([o for o in s.objects if o.name in ms])
arms,blend_skin_counts=check_skin(s)
for a in arms:
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());angles=[]
 for f in (1,13,37,49):s.frame_set(f);angles.append(round(math.degrees(h.rotation_euler.z),3))
 assert angles in ([0,5,-5,0],[0,-5,5,0]),angles
 poses[getroot(a).name]=angles
from mathutils.bvhtree import BVHTree
from mathutils import Vector
def evaluated_topology(obj, depsgraph):
 ob=obj.evaluated_get(depsgraph); mesh=ob.to_mesh()
 vertices=[ob.matrix_world @ v.co for v in mesh.vertices]
 faces=[tuple(p.vertices) for p in mesh.polygons]
 ob.to_mesh_clear()
 return vertices,faces
seat_pass={}
for key in ms:
 top=bpy.data.objects['QA only | red chair support '+key]
 checks=[]
 skin=[o for o in s.objects if o.type=='MESH' and getroot(o).name==key and any(m.type=='ARMATURE' for m in o.modifiers)]
 for frame in (1,13,25,37,49):
  s.frame_set(frame); dg=bpy.context.evaluated_depsgraph_get()
  tverts,tfaces=evaluated_topology(top,dg);t=BVHTree.FromPolygons(tverts,tfaces)
  support=[]
  for ob in skin:
   if any(x in ob.name.lower() for x in ('jacket','pants','pelvis','thigh')):
    verts,_=evaluated_topology(ob,dg)
    distances=[t.ray_cast(v+Vector((0,0,.25)),Vector((0,0,-1)),.4)[3] for v in verts]
    support.extend(abs(d-.25) for d in distances if d is not None)
  assert support and min(support)<.065,(frame,min(support,default=-1),'seat not close to top')
  checks.append(round(min(support),4))
 seat_pass[key]=checks
 hat=bpy.data.objects[key+'__yellow_mining_helmet']
 assert len(hat.data.vertices)==164 and len(hat.vertex_groups)==1
 assert min(g.weight for v in hat.data.vertices for g in v.groups)==1 and 'head' in hat.vertex_groups[0].name.lower()
for name in ('story-2-5-north-mining_seat_markers.glb','story-2-5-north-mining_two_miner_visitors.glb'):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p/name))
 obs=list(bpy.context.scene.objects)
 assert_markers([o for o in obs if o.name in ms])
 if 'markers' in name:assert len(obs)==2 and all(o.type=='EMPTY' for o in obs)
 else:
  arms,reimport_skin_counts=check_skin(bpy.context.scene)
  assert not any('QA only' in o.name for o in obs)
  hats=[o for o in obs if o.name.endswith('yellow_mining_helmet')]
  assert len(hats)==2 and all({hat.vertex_groups[g.group].name.lower() for v in hat.data.vertices for g in v.groups if g.weight>1e-6}=={'head'} for hat in hats)
  with (p/name).open('rb') as f:
   f.seek(12);sz,_=struct.unpack('<II',f.read(8));raw=json.loads(f.read(sz))
  assert len(raw['skins'])==2 and {len(s['joints']) for s in raw['skins']}=={16}
  assert len(raw['animations'])==2 and all('not_source_motion' in a['name'] for a in raw['animations'])
  animations=[a['name'] for a in raw['animations']]
(p/'validation.json').write_text(json.dumps(dict(blend_reopened=True,support_qa=seat_pass,source_packed_byte_exact=True,scene='story-2-5-north-mining',seat_count=2,rigs=2,bones_each=16,sampled_qa_deg=poses,blend_skinned_meshes=blend_skin_counts,roundtrip={'seat_markers_empty':2,'skinned_meshes':reimport_skin_counts,'animations':animations},source_sha256=hashlib.sha256(ref_bytes).hexdigest(),not_game_coordinates=True,game_applied=False),indent=2,ensure_ascii=False)+'\n')
