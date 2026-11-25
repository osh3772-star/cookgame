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
original=checked(route)
assert original['modes']==['float','land','float'] and original['card_samples']==66
ext=[Vector(t) for t in json.loads(s['surf_east_extension_path'])]
assert (route[-1]-ext[0]).length<.00001
new_path=route+ext[1:]
a,b=checked(new_path),checked(new_path[::-1])
physical={'Surf east water cruise native visible 2-3 to 2-2 approach','Surf 2-2 north shore visible wet-to-dry cut','Surf 2-2 visible land crop before obscured continuation'}
assert a['modes']==['float','land','float','land'] and b['modes']==a['modes'][::-1],(a,b)
assert all(physical<=set(v['tags']) for v in (a,b)),(a,b)
assert a['card_samples']==b['card_samples']==66
assert d.collision.ground(13,-18.8) is None
assert d.collision.ground(8,-18) is None
assert not s.objects.get('Stop::Surf-2-2')
(p/'QA_Surf_East_Shore.json').write_text(json.dumps({'extension_is_visible_only':True,'2_2_stop_physically_connected':False,'base_original_route':original,'forward':a,'reverse':b,'GUI_tested':False},ensure_ascii=False,indent=2)+'\n')
d.truck.location=ext[-7];d.truck.location.z+=.008;d.truck.rotation_euler.z=-2.04;d.refresh()
cam=s.camera;cam.location+=Vector((4.9,-7.8,0));cam.data.ortho_scale=35
s.render.filepath=str(p/'Surf_East_Ramp_and_Shore_Preview.png');bpy.ops.render.render(write_still=True)
cam.location+=Vector((7.15,-6.8,0));cam.data.ortho_scale=20
s.render.filepath=str(p/'Surf_2-2_North_Shore_Visible_Preview.png');bpy.ops.render.render(write_still=True)
