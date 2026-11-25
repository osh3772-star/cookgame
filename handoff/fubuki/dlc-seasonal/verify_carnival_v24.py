import bpy,json
from pathlib import Path
p=Path(__file__).resolve().parents[1]/'검증.json';j=json.loads(p.read_text())
assert {s.name for s in bpy.data.scenes}==set(j)
for s in bpy.data.scenes:
 bpy.context.window.scene=s
 arms=[o for o in s.objects if o.type=='ARMATURE']; assert len(arms)==j[s.name]['observation_zones']
 def pose(f):
  s.frame_set(f); d=bpy.context.evaluated_depsgraph_get(); return [tuple(v for b in a.evaluated_get(d).pose.bones for v in b.rotation_euler) for a in arms]
 pi=pose(1);pf=pose(49)
 diff=lambda x,y: max(abs(a-b) for a,b in zip(x,y))
 j[s.name].update({'reopened':True,'loop_seam_max_pose_euler_abs_error_by_rig':[diff(a,b) for a,b in zip(pi,pf)],'loop_motion_max_pose_euler_abs_delta_by_rig':[max(diff(a,b) for b in samples) for a,samples in zip(pi,zip(*[pose(f) for f in range(2,49)]))],'packed_reference':any(o.type=='EMPTY' and getattr(o.data,'packed_file',None) for o in s.objects)})
 assert all(e<.0001 for e in j[s.name]['loop_seam_max_pose_euler_abs_error_by_rig'])
 assert all(e>.001 for e in j[s.name]['loop_motion_max_pose_euler_abs_delta_by_rig'])
 assert j[s.name]['packed_reference']
 for k in ('sample_last_bone_1_49_equal','sample_last_bone_1_25_differs'):j[s.name].pop(k,None)
p.write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n')

from math import radians
from mathutils import Vector, Euler
spec=json.loads((p.parent/'reference_placements.json').read_text())
for id,item in j.items():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 file=p.parent/f'{id}_zone_markers.glb'
 bpy.ops.import_scene.gltf(filepath=str(file))
 objs=list(bpy.context.scene.objects)
 expected=id+'__visible_seat_01'
 assert [(o.name,o.type) for o in objs]==[(expected,'EMPTY')],[(o.name,o.type) for o in objs]
 o=objs[0]
 x,y,a=spec[id][1][0];w,h=(1200,675)
 expects=Vector(((x/w-.5)*10.52,(.5-y/h)*10.52*h/w,0))
 err=(o.matrix_world.translation-expects).length
 target=Euler((0,0,radians(a))).to_quaternion()
 err_rot=o.matrix_world.to_quaternion().rotation_difference(target).angle
 assert err<1e-5 and min(err_rot,abs(6.283185307179586-err_rot))<.001
 assert list(o['image_px'])==[x,y]
 j[id]['glb_reimport']=dict(empty_markers=1,names=[o.name],mesh_nodes=0,position_error=err,rotation_error_rad=err_rot,verified_pixels=[x,y])
p.write_text(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
print('CARNIVAL_V24_REOPEN_OK')
