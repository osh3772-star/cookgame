import bpy,json,math,hashlib
from pathlib import Path
p=Path(__file__).parent;s=bpy.context.scene
spec=json.loads((p/'reference_placements.json').read_text())['observed']
assert s.name=='story-4-1' and s.frame_start==1 and s.frame_end==49
assert bpy.data.objects['PACKED_REFERENCE_NOT_WORLD_GEOMETRY'].data.packed_file
ms={x['id']:x for x in spec}; pose={}
arms=[o for o in s.objects if o.type=='ARMATURE'];assert len(arms)==5
for a in arms:
 assert len(a.data.bones)==16
 root=a
 while root.parent:root=root.parent
 assert root.name in ms and root.name not in pose
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());q=[]
 for f in (1,13,37,49):s.frame_set(f);q.append(h.rotation_euler.z)
 assert abs(q[0]-q[3])<1e-7 and math.degrees(q[1])>3.9 and math.degrees(q[2])<-3.9
 pose[root.name]=q
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'story-4-1_evidence_markers.glb'))
objs=list(bpy.context.scene.objects)
assert len(objs)==5 and all(o.type=='EMPTY' for o in objs) and len(bpy.data.meshes)==0
for o in objs:
 x,y=ms[o.name]['pixel_xy']; assert list(o['pixel_xy'])==[x,y] and abs(o.location.x-(x-600)*10.52/1200)<1e-5 and abs(o.location.y-(337.5-y)*10.52/1200)<1e-5
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel.glb'))
arms=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];assert len(arms)==1 and len(arms[0].data.bones)==16
assert any(o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers) for o in bpy.context.scene.objects)
assert (p/'seated_caramel.glb').read_bytes()==(p.parent/'v32/seated_caramel.glb').read_bytes()
(p/'validation.json').write_text(json.dumps(dict(reopened=True,rigs=5,bones_each=16,pose_frames=[1,13,37,49],observed_euler_rad=pose,marker_glb={'empty':5,'mesh':0},shared_prefab={'bones':16,'skin':True},game_applied=False),indent=2)+'\n')
