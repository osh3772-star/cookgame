import bpy,json,math
from mathutils import Vector
from pathlib import Path
P=Path(__file__).resolve().parent;s=bpy.context.scene
ns={'__name__':'validation'}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),ns)
ns['register']();assert hasattr(bpy.ops.view3d,'campfire_direct_drive')
sess=ns['Session'](s)
d=json.loads((P/'route_geometry.json').read_text());r=list(map(Vector,d['samples_world']))
r[0]=r[0].lerp(r[1],.52);r[-1]=r[-1].lerp(r[-2],.53)
assert list(sess.stages)==['campfire-home','campfire-1-1','campfire-1-2','campfire-1-3','campfire-1-4']
assert len([im for im in bpy.data.images if im.packed_file])==4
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
 assert visits==expected and gaps>20 and len(names)==5,(visits,gaps,names)
 return {'samples':samples,'stages':visits,'indicator_hidden_outside_samples':gaps,'max_xy_error':err,'contact_surfaces':sorted(names)}
k=list(sess.stages)
fwd=run(r,k);back=run(r[::-1],k[::-1])
axis=ns['axes']
assert axis({'W','UP_ARROW','D','RIGHT_ARROW'})==(1,1)
assert axis({'A','LEFT_ARROW','D','RIGHT_ARROW','W','S'})==(0,0)
assert axis({'UP_ARROW'})==(0,1) and axis({'RIGHT_ARROW'})==(1,0)
assert axis({'DOWN_ARROW','LEFT_ARROW'})==(-1,-1)
op=ns['CAMPFIRE_OT_drive']
assert {'W','A','S','D','UP_ARROW','DOWN_ARROW','LEFT_ARROW','RIGHT_ARROW','SPACE','R','ESC'}==op.keys_supported
# Capture projected real movement on a stretch with continuous clearance.
sess.reset(); p=sess.truck.location.copy();assert sess.active==k[0]
seen=[]
for keys in [{'A'},{'LEFT_ARROW'}]:
 sess.reset()
 for _ in range(14):sess.advance(1/60,*axis(keys))
 seen.append(sess.truck.location.copy())
assert seen[0].x<p.x-.15 and (seen[0]-seen[1]).length<1e-6
for _ in range(13):sess.advance(1/60,*axis({'A'}),True)
assert sess.speed<.1
# Test normalized diagonal speed independently of clipping against edges.
old=sess.move_delta
from types import SimpleNamespace
sess.move_delta=lambda dx,dy:SimpleNamespace(blocked=False)
max_speeds=[]
for keys in [{'W'},{'W','D'}]:
 sess.reset()
 for _ in range(65):sess.advance(1/60,*axis(keys))
 max_speeds.append(sess.speed)
 if len(keys)==2:assert abs(sess.velocity.x-sess.velocity.y)<1e-6
assert abs(max_speeds[0]-max_speeds[1])<1e-6 and abs(max_speeds[0]-2.85)<1e-5
sess.move_delta=old
sess.reset();assert (sess.truck.location-p).length<1e-6 and sess.active==k[0]
# Perpendicular exit probes cannot leave the verified ribbon.
a,b=r[12:14];mid=a.lerp(b,.5);sess.truck.location=mid+Vector((0,0,.025))
u=(b-a).normalized();n=Vector((-u.y,u.x,0));blocked=0
for _ in range(50):
 z=sess.move_delta(n.x*.1,n.y*.1);blocked+=z.blocked
assert blocked>20 and (sess.truck.location-mid).length<1.2
(P/'Direct_Drive_QA.json').write_text(json.dumps({'forward':fwd,'reverse':back,'operator_supported_keys_and_aliases':sorted(op.keys_supported),'wasd_and_arrow_same_displacement':True,'directional_speed_cardinal_diagonal':max_speeds,'brake_reset_verified':True,'offroad_blocked_samples':blocked,'modal_operator_registers':True,'manual_GUI_key_tested':False},indent=2)+'\n')
