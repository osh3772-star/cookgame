import bpy,json
from pathlib import Path
p=Path.cwd()/'v28'/'검증.json';j=json.loads(p.read_text())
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
