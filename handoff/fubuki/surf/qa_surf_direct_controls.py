import bpy,json,hashlib
from pathlib import Path
from mathutils import Vector
p=Path(bpy.data.filepath).parent;s=bpy.context.scene
ns={'__name__':'qa_surf_direct','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['SURF_START.py'].as_string(),'SURF_START.py','exec'),ns)
d=ns['Drive'](s);axes=ns['pressed_axes']
expected=[('W','UP_ARROW',(0,1)),('S','DOWN_ARROW',(0,-1)),('A','LEFT_ARROW',(-1,0)),('D','RIGHT_ARROW',(1,0))]
assert all(axes({wd})==axes({arrow})==want for wd,arrow,want in expected)
assert axes({'D','LEFT_ARROW','W','S'})==(0,0)
test=(0.0,-1.65)
g=d.collision.ground(*test);assert g,test
center=Vector((*test,g.z+.008))
result={}
def drive(keys,brake=False):
 d.truck.location=center.copy();d.yaw=2.35;d.truck.rotation_euler.z=2.35
 dx,dy=axes(keys);d.advance(1/60,dx,dy,brake)
 return d.truck.location-center
for wd,arrow,a in expected:
 ds,dt=drive({wd}),drive({arrow})
 assert (ds-dt).length<.00001
 assert abs(ds.x-a[0]*3.25/60)<.002 and abs(ds.y-a[1]*3.25/60)<.002,(wd,ds)
 result[wd+'/'+arrow]=list(ds[:2])
di=drive({'UP_ARROW','D'})
assert abs(Vector(di[:2]).length-3.25/60)<.002 and abs(di.x-di.y)<.00001
assert drive(set()).length<.00001 and drive({'W'},True).length<.00001
d.truck.location=center.copy();d.advance(1/60,1,0,False);after=d.truck.location.copy();d.advance(1/60,0,0,False);assert (d.truck.location-after).length<.00001
(p/'DIRECT_Controls_QA.json').write_text(json.dumps({'control_input_axes_and_actual_position':result,'diagonal_normalized':True,'release_no_drift':True,'space_brake':True,'manual_GUI_tested':False},indent=2)+'\n')
