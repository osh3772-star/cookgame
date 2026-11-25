import bpy,json,math
from pathlib import Path
from mathutils import Vector, Euler
P=Path(__file__).resolve().parents[1]; spec=json.loads((P/'reference_placements.json').read_text())
results={}
assert {s.name for s in bpy.data.scenes}==set(spec)
for s in bpy.data.scenes:
 bpy.context.window.scene=s
 fn,spots,(w,h)=spec[s.name]
 arms=[o for o in s.objects if o.type=='ARMATURE']; hats=[o for o in s.objects if '__HAT_APPROX_REMOVABLE' in o.name]
 assert len(arms)==len(hats)==len(spots) and all(len(a.data.bones)==16 for a in arms)
 assert all(o.parent in arms and o.parent_bone=='head' for o in hats)
 assert any(o.type=='EMPTY' and getattr(o.data,'packed_file',None) for o in s.objects)
 def pose(frame):
  s.frame_set(frame); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
  return {o.name:tuple(i for row in o.evaluated_get(dg).matrix_world for i in row) for o in hats}
 f1,f13,f49=(pose(f) for f in (1,13,49))
 err=lambda a,b:max(abs(x-y) for x,y in zip(a,b))
 seam=max(err(f1[k],f49[k]) for k in f1); motion=min(err(f1[k],f13[k]) for k in f1)
 assert seam<1e-5 and motion>.001,(s.name,seam,motion)
 assert all((o.matrix_world.to_3x3() @ Vector((0,0,1))).z>.98 for o in hats)
 s.frame_set(1)
 results[s.name]=dict(seats=len(spots),rigs=len(arms),bones_per_rig=16,hat_objects=len(hats),packed_reference=True,loop_seam_max=seam,loop_hat_motion_min=motion)
 # Workbench 3D preview of the first seated dir variation under same data.
 if s.name=='story-3-1':
  a=arms[0];m=next(o for o in hats if o.parent==a)
  m0=m.matrix_world.translation.copy()
  s.camera.location=m0+Vector((1.5,-3.6,1.3));s.camera.rotation_euler=(m0-Vector((0,0,.15))-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.ortho_scale=1.6
  for o in s.objects:
   if o.type=='MESH' and o!=m and (o not in a.children_recursive):o.hide_render=True
  s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_shadows=True;s.display.shading.show_cavity=True
  s.render.resolution_x=720;s.render.resolution_y=600;s.render.resolution_percentage=100;s.render.filepath=str(P/'블렌더_분리형_모자.png');bpy.ops.render.render(write_still=True)
for key,(f,spots,(w,h)) in spec.items():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.import_scene.gltf(filepath=str(P/f'{key}_zone_markers.glb'))
 objs=bpy.context.scene.objects;assert len(objs)==len(spots) and all(o.type=='EMPTY' for o in objs)
 errs=[]
 for j,(x,y,a) in enumerate(spots,1):
  o=objs[f'{key}__visible_seat_{j:02}']; assert list(o['image_px'])==[x,y]
  p=Vector(((x/w-.5)*10.52,(.5-y/h)*10.52*h/w,0)); assert (p-o.location).length<1e-5
  e=Euler((0,0,math.radians(a))).to_quaternion().rotation_difference(o.matrix_world.to_quaternion()).angle
  assert min(e,abs(e-2*math.pi))<1e-3
  errs.append((p-o.location).length)
 results[key].update(glb_empty=len(objs),glb_mesh=0,glb_position_max_error=max(errs))
(P/'검증.json').write_text(json.dumps(results,indent=2)+'\n')
print('V29_REOPEN_HAT_ANIMATION_AND_GLB_PASS')
