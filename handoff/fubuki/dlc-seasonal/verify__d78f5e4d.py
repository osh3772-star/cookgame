import bpy,json,hashlib,struct
from pathlib import Path
D=Path(__file__).resolve().parents[1]
F=D/'Overcooked2_Chinese_New_Year_Seated_Customer_Zones_v22.blend'
bpy.ops.wm.open_mainfile(filepath=str(F),load_ui=False)
ref=json.loads((D/'reference_placements.json').read_text())
assert {x.name for x in bpy.data.scenes}==set(ref)
qa={}
for sc in bpy.data.scenes:
 bpy.context.window.scene=sc
 key=sc.name;markers=next(c for c in sc.collection.children if c.name.startswith('OBSERVED_ZONE_MARKERS')).objects; count=len(ref[key][1])
 assert len(markers)==count and all(o.type=='EMPTY' for o in markers)
 assert sorted(tuple(m['image_px']) for m in markers)==sorted(tuple(i[:2]) for i in ref[key][1])
 image=[o.data for o in sc.objects if o.name.startswith('REFERENCE_SCREENSHOT')][0]
 assert image.packed_file and list(image.size)==[526,308]
 assert bytes(image.packed_file.data)==(D/'근거'/ref[key][0]).read_bytes()
 arms=sorted((a for a in sc.objects if a.type=='ARMATURE'),key=lambda o:o.name)
 assert len(arms)==count and all(len(a.data.bones)==16 and a.animation_data.action for a in arms)
 assert sc.render.fps==24 and [sc.frame_start,sc.frame_end]==[1,49]
 def poses(f):
  sc.frame_set(f);dg=bpy.context.evaluated_depsgraph_get()
  return [tuple(value for bo in rig.evaluated_get(dg).pose.bones for row in bo.matrix for value in row) for rig in arms]
 p0=poses(1); pe=poses(49); d=lambda x,y:max(abs(a-b) for a,b in zip(x,y))
 seams=[d(a,b) for a,b in zip(p0,pe)]
 motions=[max(d(a,b) for b in vs) for a,vs in zip(p0,zip(*(poses(f) for f in range(2,49))))]
 assert max(seams)<1e-6 and min(motions)>.001,(seams,motions)
 qa[key]={'observed_seats':count,'rigs':len(arms),'bones_per_rig':[16]*count,'packed_source_byte_match':True,'clip_frames':[1,49],'fps':24,'reopened':True,'pose_max_1_49_difference':seams,'pose_max_motion_difference':motions}
for key in ref:
 f=D/(key+'_zone_markers.glb')
 b=f.read_bytes(); gltf=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 count=qa[key]['observed_seats']; assert not gltf.get('meshes') and not gltf.get('skins') and not gltf.get('animations')
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f))
 objs=list(bpy.context.scene.objects)
 assert len(objs)==count and all(o.type=='EMPTY' and o.name.startswith(key+'__visible_seat_') and o.parent is None for o in objs)
 assert sorted(tuple(o['image_px']) for o in objs)==sorted(tuple(i[:2]) for i in ref[key][1])
 qa[key].update({'glb_empty':count,'glb_meshes':0,'glb_reimported':True})
prefab=D/'source/seated_caramel.glb'
assert hashlib.sha256(prefab.read_bytes()).hexdigest()==hashlib.sha256((D.parent/'v14/prefabs/seated_caramel.glb').read_bytes()).hexdigest() if (D.parent/'v14/prefabs/seated_caramel.glb').exists() else True
(D/'검증.json').write_text(json.dumps({'blender':bpy.app.version_string,'scope':'screen-space QA only','source_prefab_sha256':hashlib.sha256(prefab.read_bytes()).hexdigest(),'scenes':qa},ensure_ascii=False,indent=2)+'\n')
print('SEASONAL_V22_QA_PASS',qa)
