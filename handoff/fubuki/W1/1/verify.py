import bpy,json,math,hashlib
from pathlib import Path
p=Path(__file__).parent;s=bpy.context.scene
assert s.name=='campfire-1-1' and s.frame_start==1 and s.frame_end==49
assert bpy.data.objects['PACKED_REFERENCE_NOT_WORLD_GEOMETRY'].data.packed_file
arms=[o for o in s.objects if o.type=='ARMATURE'];assert len(arms)==1 and len(arms[0].data.bones)==16
a=arms[0]; ancestor=a
while ancestor.parent: ancestor=ancestor.parent
assert ancestor.name=='dark_hair_log_seat' and not bpy.data.objects['orange_hair_partial'].children
head=next(b for b in a.pose.bones if 'head' in b.name.lower())
def pose(f):
 s.frame_set(f);return tuple(head.rotation_euler)
q=[pose(f) for f in (1,13,37,49)]
assert q[0]==q[-1] and max(abs(q[1][2]),abs(q[2][2]))>=math.radians(3.9)
assert hashlib.sha256((p/'seated_caramel.glb').read_bytes()).digest()==hashlib.sha256((p.parent/'v32/seated_caramel.glb').read_bytes()).digest()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'campfire-1-1_evidence_markers.glb'))
objs=sorted(bpy.context.scene.objects,key=lambda o:o.name)
assert [o.type for o in objs]==['EMPTY','EMPTY'] and len(bpy.data.meshes)==0
assert [o['status'] for o in objs]==['visible_log_support','partial_crop_marker_only']
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel.glb'))
arms=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];assert len(arms)==1 and len(arms[0].data.bones)==16
assert any(o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers) for o in bpy.context.scene.objects)
out=dict(reopened=True,source_reference_packed=True,fixture_rigs=1,bones=16,sampled_f1_13_37_49=[x[2] for x in q],marker_glb_reimport={'empty':2,'mesh':0},prefab_glb_reimport={'bones':16,'skinned':True},game_placement=False)
(p/'validation.json').write_text(json.dumps(out,indent=2)+'\n')
