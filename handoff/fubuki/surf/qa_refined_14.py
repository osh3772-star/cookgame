import bpy,json,math
from mathutils import Vector
from pathlib import Path
p=Path(bpy.data.filepath).parent
s=bpy.context.scene
assert len(bpy.data.scenes)==1
assert {'1-2.jpg','1-3.jpg','1-4.jpg'}<={i.name for i in bpy.data.images if i.packed_file}
ns={'__name__':'qa_surf_12','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['SURF_START.py'].as_string(),'SURF_START.py','exec'),ns)
d=ns['Drive'](s);assert set(d.stops)=={'1-2','1-3','1-4'}
assert not any(o.name.startswith(('W4 ','Castle','Stop::story','Carnival')) for o in s.objects)
path=[Vector(v) for v in json.loads(s['surf_local_path'])]
d.reset();pre=d.truck.location.copy()
for i in range(40):d.advance(1/60,1,0,False)
assert (d.truck.location-pre).length>.14
def walk(points):
 d.active=None;wet=0;modes=[]
 a,b=points[0],points[1];points=[a.lerp(b,.58)]+points[1:]
 a,b=points[-2],points[-1];points[-1]=a.lerp(b,.52)
 q=points[0]
 g=d.collision.ground(q.x,q.y);assert g is not None
 pos=(q.x,q.y,g.z+.008);total=0;err=0.;seen=[];surfs=set()
 for i,(a,b) in enumerate(zip(points,points[1:])):
  n=max(1,math.ceil((a-b).length/.038))
  for j in range(1,n+1):
   q=a.lerp(b,j/n);mv=d.collision.move(pos,(q.x-pos[0],q.y-pos[1]));pos=mv.position
   e=math.hypot(q.x-pos[0],q.y-pos[1]);err=max(err,e)
   assert e<.12,(i,j,list(q),mv)
   assert mv.ground is not None
   d.truck.location=pos;d.refresh()
   assert d.floating==mv.ground.surface.startswith("Surf west water cruise")
   wet+=int(d.floating);nmode="wet" if d.floating else "dry"
   if not modes or modes[-1]!=nmode:modes.append(nmode)
   if d.active and (not seen or seen[-1]!=d.active):seen.append(d.active)
   surfs.add(mv.ground.surface);total+=1
 return {'samples':total,'stop_order':seen,'float_samples':wet,'modes':modes,'surfaces':sorted(surfs),'max_xy':err}
base=walk(path)
assert base['stop_order']==['1-2','1-3'] and base['samples']==946
ext=[Vector(v) for v in json.loads(s['surf_13_14_extension_path'])]
assert (path[-1]-ext[0]).length<.00001
path=path+ext[1:]
a,b=walk(path),walk(path[::-1])
assert a['stop_order']==['1-2','1-3','1-4'] and b['stop_order']==a['stop_order'][::-1],(a,b)
assert a['modes']==['wet','dry'] and b['modes']==['dry','wet']
for take in (a,b):
 assert all(n in take['surfaces'] for n in ['Surf 1-3 matched south tan descending boardwalk','Surf 1-4 actual visible sandy S approach','Surf 1-4 Kevin-angle witnessed amber arrival'])
assert d.collision.ground(7,-18) is None and d.collision.ground(18,-27) is None
(p/'QA_Surf_14_Witness.json').write_text(json.dumps({'one_edit_scene':True,'original_12_13':base,'fwd':a,'rev':b,'next_region_or_story_built':False,'alternate_native_Kevin_frame_confirms_road':True,'minor_physical_shop_occlusion':True,'manual_gui_tested':False},ensure_ascii=False,indent=2)+'\n')
d.truck.location=d.stops['1-4'].location.copy();d.truck.rotation_euler.z=-1.32;d.refresh()
cam=s.camera
s.render.filepath=str(p/'Surf_1-2_1-4_Direct_Overview.png');bpy.ops.render.render(write_still=True)
cam.location+=Vector((6.7,-7.15,0));cam.data.ortho_scale=23
s.render.filepath=str(p/'Surf_1-4_Observed_Shore_Approach.png');bpy.ops.render.render(write_still=True)
