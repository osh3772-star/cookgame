import bpy,json
from pathlib import Path
out=Path.cwd()/'v28'; f=out/'검증.json'
qa=json.loads(f.read_text())
for key,status in qa.items():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(out/f'{key}_zone_markers.glb'))
 markers=[o for o in bpy.context.scene.objects if o.type=='EMPTY' and o.get('image_px') is not None]
 assert len(markers)==status['observation_zones'], (key,len(markers))
 assert set(o.name for o in markers)=={f'{key}__visible_seat_{i+1:02}' for i in range(len(markers))}
 status['glb_reimport_markers']=len(markers)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(out/'seated_caramel.glb'))
arms=[o for o in bpy.context.scene.objects if o.type=='ARMATURE']
assert len(arms)==1 and len(arms[0].data.bones)==16
assert any(o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers) for o in bpy.context.scene.objects)
f.write_text(json.dumps({'scenes':qa,'prefab_glb_reimport':{'bones':16,'skinned_mesh':True}},ensure_ascii=False,indent=2)+'\n')
