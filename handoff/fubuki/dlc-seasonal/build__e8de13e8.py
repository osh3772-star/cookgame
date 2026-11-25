import bpy,math,json
from pathlib import Path
from mathutils import Vector
out=Path(__file__).resolve().parents[1]
refs = json.loads((out/'reference_placements.json').read_text())
spec={k:[(f'visible_seat_{ix+1:02}',x,y,'seated_caramel',a) for ix,(x,y,a) in enumerate(v[1])] for k,v in refs.items()}
bpy.ops.wm.read_factory_settings(use_empty=True)
first=bpy.context.scene
qa={}
for idx,(key,spots) in enumerate(spec.items()):
 sc=first if idx==0 else bpy.data.scenes.new(key)
 sc.name=key;bpy.context.window.scene=sc
 sc.render.fps=24;sc.frame_start=1;sc.frame_end=49
 img=bpy.data.images.load(str(out/'근거'/refs[key][0]));img.pack()
 guide=bpy.data.objects.new('REFERENCE_SCREENSHOT_not_game_geometry',None)
 sc.collection.objects.link(guide);guide.empty_display_type='IMAGE';guide.data=img;guide.empty_display_size=10.52;guide.location.z=-.015;guide.color[3]=.65
 guide.hide_render=True
 marker_collection=bpy.data.collections.new('OBSERVED_ZONE_MARKERS');sc.collection.children.link(marker_collection)
 markers=[];arms=[]
 for name,px,py,prefab,rot in spots:
  w,h=img.size; x=(px/w-.5)*10.52;y=(.5-py/h)*10.52*h/w
  m=bpy.data.objects.new(key+'__'+name,None);marker_collection.objects.link(m);m.location=(x,y,0);m.rotation_euler.z=math.radians(rot);m.empty_display_size=.35;m['scope']='source-screen-projected candidate; not game coordinates';m['image_px']=[px,py];markers.append(m)
  old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(out/'source'/f'{prefab}.glb'))
  added=set(bpy.data.objects)-old
  for o in added:
   if o.parent not in added:o.parent=m
   if o.type=='ARMATURE': arms.append(o)
  a=next(o for o in added if o.type=='ARMATURE')
  original=a.animation_data.action if a.animation_data else None
  if original: original.use_fake_user=True
  a.animation_data_clear()
  head=next((b for b in a.pose.bones if 'head' in b.name.lower()),None)
  assert head is not None, [b.name for b in a.pose.bones]
  head.rotation_mode='XYZ'
  peak=4 if len(arms)%2 else -5
  for f, angle in [(1,0),(13,peak),(25,0),(37,-peak),(49,0)]:
   head.rotation_euler=(0,0,math.radians(angle))
   head.keyframe_insert('rotation_euler',frame=f,group=head.name)
  action=a.animation_data.action;action.name=m.name+'__QA_idle'
  for fc in action.fcurves:fc.modifiers.new('CYCLES')
  m['standin']=prefab
 camdat=bpy.data.cameras.new(key+'__QA_camera');cam=bpy.data.objects.new(camdat.name,camdat);sc.collection.objects.link(cam)
 cam.location=(0,-8,15);cam.rotation_euler=(Vector((0,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();camdat.type='ORTHO';camdat.ortho_scale=12;sc.camera=cam
 bpy.ops.object.select_all(action='DESELECT')
 for m in markers:m.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(out/f'{key}_zone_markers.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
 assert len(arms)==len(spots) and all(len(a.data.bones)==16 for a in arms)
 sc.frame_set(1);p1=[(a.name,tuple(tuple(round(v,5) for v in row) for row in a.pose.bones[-1].matrix)) for a in arms]
 sc.frame_set(25);p2=[(a.name,tuple(tuple(round(v,5) for v in row) for row in a.pose.bones[-1].matrix)) for a in arms]
 sc.frame_set(49);p3=[(a.name,tuple(tuple(round(v,5) for v in row) for row in a.pose.bones[-1].matrix)) for a in arms]
 qa[key]={'observation_zones':len(spots),'bones_per_rig':[len(a.data.bones) for a in arms],'test_range':[1,49],'armature_actions':[a.animation_data.action.name if a.animation_data and a.animation_data.action else None for a in arms], 'sample_last_bone_1_49_equal':p1==p3,'sample_last_bone_1_25_differs':p1!=p2}
 sc.frame_set(1)
 for m in markers:m.select_set(False)
bpy.context.window.scene=first
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Overcooked2_Chinese_New_Year_Seated_Customer_Zones_v22.blend'))
(out/'검증.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2))
