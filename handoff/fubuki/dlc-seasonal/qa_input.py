from pathlib import Path
import bpy,math,json
from mathutils import Vector
D=Path(__file__).resolve().parent;s=bpy.context.scene
exec((D/'port_moon.py').read_text().split("p=D/'START_HERE.py'")[0])
assert fingerprint(s)==json.loads((D/'mesh_fingerprint.json').read_text())['unchanged_baseline_mesh_fingerprint']
t=bpy.data.texts['START_HERE.py'];assert t.as_string()==(D/t.name).read_text() and not t.use_module
ns={'__name__':'audit_moon'};exec(compile(t.as_string(),t.name,'exec'),ns)
a=ns['Session'](s); key=ns['direction_keys']; results={}
cases=[('W',(0,1)),('UP_ARROW',(0,1)),('S',(0,-1)),('DOWN_ARROW',(0,-1)),('A',(-1,0)),('LEFT_ARROW',(-1,0)),('D',(1,0)),('RIGHT_ARROW',(1,0)),('WA',(-1,1)),('WD',(1,1)),('SA',(-1,-1)),('SD',(1,-1))]
assert key({'W','UP_ARROW'})==(0,1) and key({'W','DOWN_ARROW'})==(0,0)
for q in [a.spawn,*[Vector(v) for v in json.loads((D/'route_geometry.json').read_text())['route']]]:
 if all((Vector(a.collision.move(q,(i*.07,j*.07)).position)-q).xy.length>.06 for i,j in [(1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,1),(1,-1),(-1,-1)]):break
else:raise ValueError('no flat input site')
for k,axis in cases:
 pressed=set(k) if len(k)==2 else {k}
 assert key(pressed)==axis
 a.car.location=q
 a.sample(pressed,.025)
 diff=(a.car.location-q).xy
 assert abs(diff.length-.05625)<.002 and diff.dot(Vector(axis))>0,(k,list(diff))
 results[k]=list(diff)
 end=a.car.location.copy()
 a.sample(pressed|{'SPACE'},.025);assert (a.car.location-end).length<1e-7 and a.v==0
 a.sample(set(),.025);assert (a.car.location-end).length<1e-7 and a.v==0
a.reset();assert not a.active and (a.car.location-a.spawn).length<1e-7
(D/'Direction_QA.json').write_text(json.dumps({'input':results,'same_baseline_mesh':True,'space_exact_stop_and_key_release':True,'manual_gui':False},indent=2)+'\n')
print('DIRECTION_FINGERPRINT_PASS',len(results))
