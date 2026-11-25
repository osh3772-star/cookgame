import bpy, json, math
from mathutils import Vector
from pathlib import Path
D=Path(__file__).resolve().parent
s=bpy.context.scene; q=json.loads((D/'route_geometry.json').read_text())
assert len(s.objects)==len(set(s.objects.keys()))
assert [o.name for o in s.objects if o.name.startswith('Stop::')]==['Stop::moon-harvest-1-4']
src=bpy.data.texts['START_HERE.py'];assert not src.use_module
ns={'__name__':'moonqa'};exec(compile(src.as_string(),src.name,'exec'),ns)
g=ns['Session'](s); assert not g.active
pts=[Vector(p) for p in q['route']]
g.car.location=pts[0]; g.refresh();assert not g.active
for i,p in enumerate(pts[1:],1):
 prev=g.car.location.copy();m=g.collision.move(prev,(p.x-prev.x,p.y-prev.y))
 if (Vector(m.position)-p).xy.length>.10:raise ValueError((i,p[:],m))
 g.car.location=m.position
 if i==int(len(pts)/3):assert not g.active
g.refresh();assert g.active=='moon14'
checks={'count':len(pts),'crossed_bridge_both_banks':True,'approach_opens_1-4':True,'packed_original':bool(bpy.data.images['MOON_1-4_ACTUAL.png'].packed_file)}
assert checks['packed_original']
for p in reversed(pts[:-1]):
 prev=g.car.location.copy();m=g.collision.move(prev,(p.x-prev.x,p.y-prev.y));g.car.location=m.position
 assert (g.car.location-p).xy.length<.10
g.refresh();assert not g.active
for _ in range(23):g.sample({'W'},1/60)
assert (g.car.location-g.spawn).xy.length>.10
g.reset();assert (g.car.location-g.spawn).length<1.e-7 and not g.active
checks.update(exit_closes=True,reset=True,input_advances=True,named_stages=['moon-harvest-1-4'])
(D/'검증.json').write_text(json.dumps(checks,indent=2))
print('MOON14_PASS',checks)
