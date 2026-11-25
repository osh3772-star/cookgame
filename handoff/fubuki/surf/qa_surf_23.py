import bpy,math,json
from pathlib import Path
from mathutils import Vector
p=Path(bpy.data.filepath).parent;s=bpy.context.scene
ns={'__name__':'validated_surf_runtime','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['SURF_START.py'].as_string(),'SURF_START.py','exec'),ns)
d=ns['Drive'](s)
assert len(bpy.data.scenes)==1 and all(i.packed_file for i in bpy.data.images if i.name in {'2-2.jpg','2-3.jpg','2-4.jpg'})
assert sorted(o.name for o in s.objects if o.name.startswith('Stop::'))==['Stop::Surf-2-3']
assert not any(o.name.startswith(('Castle','W4 ','Stop::story')) for o in s.objects)
d.reset();assert d.floating and not d.active
bo=d.truck.location.copy()
for i in range(40):d.advance(1/60,1,0,False)
assert (d.truck.location-bo).length>.11
route=[Vector(t) for t in json.loads(s['surf_local_path'])]
def checked(seq):
 a,b=seq[0],seq[1]; seq=[a.lerp(b,.58)]+seq[1:]
 # Stop before the end of the evidenced route; do not mistake a crop cutoff for a drivable center.
 a,b=seq[-2],seq[-1]; seq[-1]=a.lerp(b,.42)
 pos=tuple(seq[0]);g=d.collision.ground(*pos[:2]);assert g,pos
 pos=(*pos[:2],g.z+.008)
 d.active=False
 active=floats=samples=0; tags=set();modes=[];maxdev=0.
 for i,(a,b) in enumerate(zip(seq,seq[1:])):
  n=max(1,math.ceil((a-b).length/.038))
  for j in range(1,n+1):
   q=a.lerp(b,j/n); g=d.collision.move(pos,(q.x-pos[0],q.y-pos[1])); pos=g.position
   xy=math.hypot(pos[0]-q.x,pos[1]-q.y);maxdev=max(xy,maxdev)
   assert xy<.127,(i,j,list(q),g)
   d.truck.location=pos;k,f=d.refresh()
   act=g.ground.surface;tags.add(act)
   assert f==act.startswith(('Surf west water cruise','Surf east water cruise'))
   samples+=1;active+=int(k);floats+=int(f)
   status='float' if f else 'land'
   if not modes or status!=modes[-1]:modes.append(status)
 return {'samples':samples,'float_samples':floats,'card_samples':active,'modes':modes,'tags':sorted(tags),'max_xy':maxdev}
a,b=checked(route),checked(route[::-1])
for o in (a,b):
 assert o['card_samples']>40 and o['modes']==['float','land','float'],o
 assert all(s in o['tags'] for s in ('Surf west native red ramp','Surf east native red ramp','Surf 2-3 observed hill bend')),o
assert d.collision.ground(13,0) is None
assert d.collision.ground(-9,-10.3) is None
(p/'QA_Surf_23.json').write_text(json.dumps({'southern_two_sea_ends_with_same_island':True,'gaps_to_Surf_2_2_and_2_4_unbuilt':True,'links_to_base_story':False,'native_water_everywhere_imitated':False,'manual_keyboard_full_test':False,'forward':a,'reverse':b},ensure_ascii=False,indent=2)+'\n')
d.truck.location=d.stop.location;d.truck.rotation_euler.z=2.91;d.refresh()
s.render.filepath=str(p/'Surf_2-3_Ramps_Preview.png')
bpy.ops.render.render(write_still=True)
