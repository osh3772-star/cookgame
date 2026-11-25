import bpy,json,math
from mathutils import Vector
from pathlib import Path
P=Path(__file__).resolve().parent;s=bpy.context.scene
ns={'__name__':'validation'}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),ns)
ns['register']();assert hasattr(bpy.ops.view3d,'horde_direct_drive')
sess=ns['Session'](s)
d=json.loads((P/'route_geometry.json').read_text());r=list(map(Vector,d['samples_world']))
r[0]=r[0].lerp(r[1],.52);r[-1]=r[-1].lerp(r[-2],.53)
assert list(sess.stages)==['horde-1-1','horde-1-2','horde-1-3']
assert len([im for im in bpy.data.images if im.packed_file])==3
def run(route,expected):
 sess.truck.location=route[0]+Vector((0,0,.025));sess.active=None;sess.refresh()
 visits=[];gaps=0;err=0;samples=0;names=set()
 def read():
  a=sess.active;on=[o.name[8:] for o in s.objects if o.name.startswith('Nearby::') and not o.hide_get() and not o.hide_render]
  assert on==([a] if a else []),(a,on)
  if a and (not visits or visits[-1]!=a):visits.append(a)
  return not a
 read()
 for i,(a,b) in enumerate(zip(route,route[1:])):
  n=math.ceil((a-b).length/.035)
  for j in range(1,n+1):
   q=a.lerp(b,j/n);x,y,z=sess.truck.location;v=sess.move_delta(q.x-x,q.y-y)
   assert v.ground,(i,j)
   diff=math.hypot(v.position[0]-q.x,v.position[1]-q.y)
   assert diff<.12,(i,j,diff,q,v)
   err=max(err,diff);samples+=1;names.add(v.ground.surface);gaps+=read()
 assert visits==expected and gaps>20 and len(names)==3,(visits,gaps,names)
 return {'samples':samples,'stages':visits,'indicator_hidden_outside_samples':gaps,'max_xy_error':err,'contact_surfaces':sorted(names)}
k=list(sess.stages)
fwd=run(r,k);back=run(r[::-1],k[::-1])
sess.reset(); p=sess.truck.location.copy();assert sess.active==k[0]
for _ in range(29):sess.advance(1/60,1,0)
assert (p-sess.truck.location).length>.23 and sess.speed>0
p0=sess.speed
for _ in range(15):sess.advance(1/60,1,0,True)
assert sess.speed<p0*.3
yaw=sess.yaw;sess.advance(.02,0,1);assert sess.yaw-yaw>.005
for _ in range(20):sess.advance(1/60,-1,0)
assert sess.speed<0
sess.reset();assert (sess.truck.location-p).length<1e-6 and sess.active==k[0]
# Perpendicular exit probes cannot leave the verified ribbon.
a,b=r[12:14];mid=a.lerp(b,.5);sess.truck.location=mid+Vector((0,0,.025))
u=(b-a).normalized();n=Vector((-u.y,u.x,0));blocked=0
for _ in range(50):
 z=sess.move_delta(n.x*.1,n.y*.1);blocked+=z.blocked
assert blocked>20 and (sess.truck.location-mid).length<1.2
(P/'Direct_Drive_QA.json').write_text(json.dumps({'forward':fwd,'reverse':back,'keyboard_model_forward_reverse_brake_steer_reset':True,'offroad_blocked_samples':blocked,'modal_operator_registers':True,'manual_GUI_key_tested':False},indent=2)+'\n')
