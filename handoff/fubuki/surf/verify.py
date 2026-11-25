import bpy, math, json, hashlib, struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).parent
spec=json.loads((p/'support_reference.json').read_text())
def geo(o):
 dg=bpy.context.evaluated_depsgraph_get();q=o.evaluated_get(dg);me=q.to_mesh()
 out=[q.matrix_world@v.co for v in me.vertices],[tuple(f.vertices) for f in me.polygons];q.to_mesh_clear();return out
def pose_summary():
 a=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
 assert len(a.data.bones)==16 and a.animation_data and a.animation_data.action
 bpy.context.scene.frame_set(1);bpy.context.view_layer.update()
 b=a.pose.bones['spine'];u=a.pose.bones['head'].head-b.head
 rear=math.degrees(math.atan2(u.y,u.z))
 assert 47<rear<57,rear
 for side in ('L','R'):
  f=a.pose.bones['foot.'+side].head;h=a.pose.bones['thigh.'+side].head
  assert f.y<h.y-.31,(side,list(f),list(h))
 meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
 assert len(meshes)==20
 return round(rear,3)
scene=bpy.context.scene
initial=pose_summary()
ref=bpy.data.objects['OC2_03m08_packed_viewport_reference'].data
raw=(p/'evidence/OC2_Solo_03m08_original.jpg').read_bytes()
assert bytes(ref.packed_file.data)==raw and list(ref.size)==[640,480]
def separation(piece,body,select):
 v,f=geo(bpy.data.objects[piece]); tree=BVHTree.FromPolygons(v,f); samples=[]
 for o in bpy.context.scene.objects:
  if o.type!='MESH' or not any(n in o.name for n in body):continue
  for q in geo(o)[0]:
   if not select(q): continue
   hit,_,_,dist=tree.ray_cast(q+Vector((0,0,.2)),Vector((0,0,-1)),.4)
   if hit is not None: samples.append(dist-.2)
 assert samples and min(samples)>-.035 and abs(min(samples))<.046,(piece,min(samples,default=None))
 return {'closest_signed_vertical_BU':round(min(samples),4),'sample_count':len(samples)}
contacts={}
for frame in (1,2):
 scene.frame_set(frame)
 contacts[str(frame)]={
 'seat_hip':separation('Lounge | seat cushion',('Jacket',),lambda q:q.y<.034 and abs(q.x)<.14),
 'back_upper':separation('Lounge | tilted back cushion',('Jacket',),lambda q:q.y>.08 and abs(q.x)<.15),
 'headrest':separation('Lounge | integrated padded headrest',('_Head','Hair_cap'),lambda q:q.y>.34 and abs(q.x)<.15),
 }
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'surf-1-1_center_reclined_actor.glb'))
after=pose_summary();assert abs(initial-after)<.025
g=(p/'surf-1-1_center_reclined_actor.glb').read_bytes()
doc=json.loads(g[20:20+struct.unpack_from('<I',g,12)[0]])
assert len(doc['skins'])==1 and len(doc['skins'][0]['joints'])==16
assert len(doc['animations'])==1 and 'static_editable_pose_not_source_motion' in doc['animations'][0]['name']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'surf-1-1_center_lavender_lounger.glb'))
chair=[o for o in bpy.context.scene.objects if o.type=='MESH'];assert len(chair)==10,len(chair)
(p/'validation.json').write_text(json.dumps(dict(blend_reopened=True,source_byte_exact=True,source_sha256=hashlib.sha256(raw).hexdigest(),bones=16,posed_torso_from_vertical_deg=initial,glb_reimport_torso_from_vertical_deg=after,contacts_prototype_only=contacts,chair_meshes_reopened=len(chair),game_placement=False,source_motion=False),indent=2)+'\n')
