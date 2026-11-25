import bpy, json, math, struct, hashlib
from pathlib import Path
p=Path(__file__).resolve().parent
ms={'west_table_left_pale_blue':[876,53],'west_table_right_green':[954,56],'east_table_mustard':[1207,154]}
poses={}
def getroot(o):
 while o.parent:o=o.parent
 return o
def assert_markers(obs):
 assert set(o.name for o in obs)==set(ms)
 for o in obs:
  x,y=ms[o.name];assert list(o['pixel_xy'])==[x,y]
  assert abs(o.location.x-(x-1033)*.012)<1e-5 and abs(o.location.y-(101-y)*.012)<1e-5
def check_skin(sc):
 arms=[o for o in sc.objects if o.type=='ARMATURE']
 assert len(arms)==3 and all(len(a.data.bones)==16 for a in arms)
 mesh=[o for o in sc.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
 counts={m:sum(getroot(o).name==m for o in mesh) for m in ms}
 assert counts=={'west_table_left_pale_blue':20,'west_table_right_green':20,'east_table_mustard':20},counts
 return arms,counts
s=bpy.context.scene
assert (s.name,s.frame_start,s.frame_end,s.render.fps)==('story-4-5-north-red-table',1,49,24)
ref=bpy.data.objects['Solo_02m40_packed_reference__viewport_only'].data
assert ref.packed_file and tuple(ref.size)==(1280,720)
ref_bytes=bytes(ref.packed_file.data)
assert bytes(ref.packed_file.data)==(p/'evidence/Solo_02m40_original.jpg').read_bytes()
assert_markers([o for o in s.objects if o.name in ms])
arms,blend_skin_counts=check_skin(s)
for a in arms:
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());angles=[]
 for f in (1,13,37,49):s.frame_set(f);angles.append(round(math.degrees(h.rotation_euler.z),3))
 assert angles in ([0,5,-5,0],[0,-5,5,0]),angles
 poses[getroot(a).name]=angles
from mathutils import Vector
from mathutils.bvhtree import BVHTree
def geo(o,dg):
 q=o.evaluated_get(dg); me=q.to_mesh()
 v=[q.matrix_world @ x.co for x in me.vertices]; f=[tuple(p.vertices) for p in me.polygons]; q.to_mesh_clear()
 return v,f
support_qa={}
for name in ms:
 seat=bpy.data.objects['QA only | dedicated seat '+name];checks=[]
 for frame in (1,13,25,37,49):
  s.frame_set(frame);dg=bpy.context.evaluated_depsgraph_get()
  vs,fs=geo(seat,dg); surface=BVHTree.FromPolygons(vs,fs);dist=[]
  for ob in s.objects:
   if ob.type=='MESH' and getroot(ob).name==name and any(k in ob.name.lower() for k in ('jacket','pants','pelvis','thigh')):
    vs,_=geo(ob,dg)
    for v in vs:
     _,_,_,gap=surface.ray_cast(v+Vector((0,0,.24)),Vector((0,0,-1)),.45)
     if gap is not None:dist.append(abs(gap-.24))
  assert dist and min(dist)<.055,(name,frame,min(dist,default=-1))
  checks.append(round(min(dist),4))
 support_qa[name]=checks
for name in ('story-4-5-north-red-table_seat_markers.glb','story-4-5-north-red-table_three_north_table_visitors.glb'):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(p/name))
 obs=list(bpy.context.scene.objects)
 assert_markers([o for o in obs if o.name in ms])
 if 'markers' in name:assert len(obs)==3 and all(o.type=='EMPTY' for o in obs)
 else:
  arms,reimport_skin_counts=check_skin(bpy.context.scene)
  assert not any('QA only' in o.name for o in obs)
  with (p/name).open('rb') as f:
   f.seek(12);sz,_=struct.unpack('<II',f.read(8));raw=json.loads(f.read(sz))
  assert len(raw['skins'])==3 and {len(s['joints']) for s in raw['skins']}=={16}
  assert len(raw['animations'])==3 and all('not_source_motion' in a['name'] for a in raw['animations'])
  animations=[a['name'] for a in raw['animations']]
(p/'validation.json').write_text(json.dumps(dict(blend_reopened=True,preview_seat_proximity_BUs_at_1_13_25_37_49=support_qa,source_packed_byte_exact=True,scene='story-4-5-north-red-table',seat_count=3,rigs=3,bones_each=16,sampled_qa_deg=poses,blend_skinned_meshes=blend_skin_counts,roundtrip={'seat_markers_empty':3,'skinned_meshes':reimport_skin_counts,'animations':animations},source_sha256=hashlib.sha256(ref_bytes).hexdigest(),not_game_coordinates=True,game_applied=False),indent=2,ensure_ascii=False)+'\n')
