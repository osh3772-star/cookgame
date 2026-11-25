from pathlib import Path
import bpy,json,math,struct,hashlib
from bpy_extras.object_utils import world_to_camera_view
D=Path(__file__).resolve().parent
F=D/'Overcooked2_Alien_Diner_Approximation_v33.blend'
bpy.ops.wm.open_mainfile(filepath=str(F),load_ui=False)
src=json.loads((D/'seats.json').read_text())['maps'];qa={}
for s in bpy.data.scenes:
 bpy.context.window.scene=s
 r=sorted([o for o in s.objects if o.type=='ARMATURE'],key=lambda o:o.name)
 assert all(set(o.data.bones.keys())=={'root','body','head','wrist_L','wrist_R'} for o in r)
 assert all(any(m.type=='ARMATURE' and m.object==o.parent for m in o.modifiers) and all(len(v.groups)==1 and abs(v.groups[0].weight-1)<1e-6 for v in o.data.vertices) for o in s.objects if o.type=='MESH' and o.parent in r)
 def coords(f):
  s.frame_set(f);ds=bpy.context.evaluated_depsgraph_get()
  return [[v for b in o.evaluated_get(ds).pose.bones for row in b.matrix for v in row] for o in r]
 p0=coords(1);pp=coords(13);p1=coords(49)
 cmp=lambda a,b:max(abs(x-y) for x,y in zip(a,b))
 ends=[cmp(a,b) for a,b in zip(p0,p1)];deltas=[cmp(a,b) for a,b in zip(p0,pp)]
 assert max(ends)==0 and min(deltas)>.001
 err=[]
 if s.name in src:
  bpy.context.view_layer.update()
  img=next(o.data for o in s.objects if o.name.endswith('source frame'))
  assert bytes(img.packed_file.data)==(D/'evidence'/f'{s.name}.png').read_bytes()
  w,h=img.size
  m=sorted([o for o in s.objects if '_ref_seat_' in o.name],key=lambda o:o.name)
  assert len(m)==len(src[s.name])==len(r)
  for o,t in zip(m,src[s.name]):
   assert list(o['evidence_pixel_xy'])==t[:2] and o['observed_head_tone']==t[2]
   uv=world_to_camera_view(s,s.camera,o.location)
   err.append(max(abs(uv.x*w-t[0]),abs((1-uv.y)*h-t[1])))
  assert max(err)<.0001,(s.name,err,[(list(o.location),list(o.location)) for o in m],list(s.camera.location))
 qa[s.name]={'rigs':len(r),'bones_per_rig':5,'seam_pose_error':ends,'motion_delta_mid_pose':deltas,'v30_marker_projected_px_max_error':max(err) if err else None}
glbs={}
for p in sorted(D.glob('*.glb')):
 b=p.read_bytes(); j=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]])
 bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p))
 rigs=[o for o in bpy.context.scene.objects if o.type=='ARMATURE'];meshes=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name!='Icosphere']
 if '-diner-' in p.name:
  assert len(rigs)==1 and len(rigs[0].data.bones)==5 and j['skins'] and not j.get('animations')
  assert len(meshes)==len(j['meshes'])==23
 else:assert not rigs and len(meshes)==8
 glbs[p.name]={'reimported':True,'mesh_count':len(meshes),'rig_count':len(rigs),'animations':len(j.get('animations',[])),'sha256':hashlib.sha256(b).hexdigest()}
(D/'validation.json').write_text(json.dumps({'blender':bpy.app.version_string,'stage_mapping':'v30 frame-local pixels only','scenes':qa,'glb':glbs,'game_applied':False},indent=2)+'\n')
print('ALIEN_V33_VERIFY_PASS')
