import bpy, json, hashlib
from pathlib import Path
D=Path(__file__).resolve().parent
results={}
for n in ('tool','carry'):
 p=D/(n+'-probe.blend')
 bpy.ops.wm.open_mainfile(filepath=str(p));r=bpy.data.objects['ChefRig'];m=bpy.data.objects['ChefBaseMesh']
 assert len(r.pose.bones)==23 and r.pose.bones['forearm_R'].rotation_quaternion.angle>1e-3
 assert all(abs(abs(x)-1)<2e-6 for b in r.pose.bones for x in b.scale)
 assert sum(abs(x) for b in r.pose.bones for x in b.location)<2e-5
 assert m.modifiers[0].object==r
 assert any(o.name.startswith(('Practice blade','Tray handoff deck')) for o in bpy.context.scene.objects)
 results[n]={'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'number_of_bones':len(r.pose.bones),'bone_local_location_abs_sum_u':sum(abs(x) for b in r.pose.bones for x in b.location),'bound_mesh_reopened':True}
(D/'reopen-qa.json').write_text(json.dumps(results,indent=2)+'\n')
