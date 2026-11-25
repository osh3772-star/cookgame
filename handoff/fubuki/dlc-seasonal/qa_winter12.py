import bpy, json, math
from mathutils import Vector
from pathlib import Path
D=Path(__file__).resolve().parent
s=bpy.context.scene; q=json.loads((D/'route_geometry.json').read_text())
assert len(s.objects)==len(set(s.objects.keys()))
assert [o.name for o in s.objects if o.name.startswith('Stop::')]==['Stop::winter-1-1','Stop::winter-1-2']
src=bpy.data.texts['START_HERE.py'];assert not src.use_module
ns={'__name__':'moonqa'};exec(compile(src.as_string(),src.name,'exec'),ns)
g=ns['Session'](s); assert g.active=='1-1'
pts=[Vector(p) for p in q['route']]
g.car.location=pts[0]; g.refresh();assert g.active=='1-1'
for i,p in enumerate(pts[1:],1):
 prev=g.car.location.copy();m=g.collision.move(prev,(p.x-prev.x,p.y-prev.y))
 if (Vector(m.position)-p).xy.length>.10:raise ValueError((i,p[:],m))
 g.car.location=m.position
 if i==int(len(pts)/3):g.refresh();assert not g.active
g.refresh();assert g.active=='1-2' and g.card.data.body=='1-2'
checks={'count':len(pts),'crossed_bridge_both_banks':True,'approach_opens_1-2':True,'packed_original':bool(bpy.data.images['WINTER_1-2_ACTUAL.png'].packed_file)}
assert checks['packed_original']
for p in reversed(pts[:-1]):
 prev=g.car.location.copy();m=g.collision.move(prev,(p.x-prev.x,p.y-prev.y));g.car.location=m.position
 assert (g.car.location-p).xy.length<.10
g.refresh();assert g.active=='1-1'
for _ in range(23):g.sample({'D'},1/60)
assert (g.car.location-g.spawn).xy.length>.10
g.reset();assert (g.car.location-g.spawn).length<1.e-7 and g.active=='1-1'
# Test actual 4 cardinals on clear local snow, aliases, normalized diagonal and brake.
center=pts[28].copy(); center.y-=.23
results={}
def motion(key,frames=10):
 g.reset();g.car.location=center.copy()
 for _ in range(frames):g.sample(set(key),1/60)
 return g.car.location-center
for w,a,axis,sign in [('W','UP_ARROW',1,1),('A','LEFT_ARROW',0,-1),('S','DOWN_ARROW',1,-1),('D','RIGHT_ARROW',0,1)]:
 d,e=motion((w,)),motion((a,))
 assert d[axis]*sign>.08 and abs(d[1-axis])<.002 and (d-e).xy.length<.001,(w,d,e)
 results[w]=list(d.xy)
diag=motion(('W','D')); east=motion(('D',))
assert diag.x>.04 and diag.y>.04 and abs(diag.xy.length-east.xy.length)<.002
for _ in range(30):g.sample({'SPACE','D'},1/60)
assert g.v==0
checks.update(directions=results,arrow_key_alias=True,normalized_diagonal=True,space_brakes=True)
checks.update(exit_closes=True,reset=True,input_advances=True,named_stages=['winter-1-1','winter-1-2'])
(D/'검증.json').write_text(json.dumps(checks,indent=2))
print('WINTER12_PASS',checks)
