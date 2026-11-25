import bpy,json,math
from mathutils import Vector
from pathlib import Path
p=Path(bpy.data.filepath).parent
s=bpy.context.scene
assert len(bpy.data.scenes)==1
assert {'story-1-1-1.jpg','story-1-2-1.jpg','story-1-3-1.jpg'}<={i.name for i in bpy.data.images if i.packed_file}
ns={'__name__':'qa_carnival','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['CARNIVAL_START.py'].as_string(),'CARNIVAL_START.py','exec'),ns)
d=ns['Drive'](s);assert set(d.stops)=={'Home','1-1','1-2'}
assert not any(o.name.startswith(('W4 ','Castle','Stop::story','Surf')) for o in s.objects)
path=[Vector(v) for v in json.loads(s['carnival_path'])]
d.reset();pre=d.truck.location.copy()
for i in range(40):d.advance(1/60,1,0,False)
assert (d.truck.location-pre).length>.14
def walk(points):
 d.active=None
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
   assert not d.floating
   if d.active and (not seen or seen[-1]!=d.active):seen.append(d.active)
   surfs.add(mv.ground.surface);total+=1
 return {'samples':total,'stop_order':seen,'float_samples':0,'surfaces':sorted(surfs),'max_xy':err}
a,b=walk(path),walk(path[::-1])
assert a['stop_order']==['Home','1-1','1-2'] and b['stop_order']==a['stop_order'][::-1],(a,b)
assert d.collision.ground(2,-12) is None and d.collision.ground(22,-3) is None
(p/'QA_Carnival.json').write_text(json.dumps({'one_edit_scene':True,'fwd':a,'rev':b,'native_story_or_1_3_connector_built':False,'manual_gui_tested':False,'cloud_visual_only':True},ensure_ascii=False,indent=2)+'\n')
d.truck.location=d.stops['1-1'].location.copy();d.truck.rotation_euler.z=-1.4;d.refresh()
s.render.filepath=str(p/'Carnival_Home_1-1_1-2_Preview.png');bpy.ops.render.render(write_still=True)
d.truck.location=d.stops['1-2'].location.copy();d.truck.rotation_euler.z=0.;d.refresh()
s.camera.location.x+=10.1;s.camera.location.y-=1.2;s.camera.data.ortho_scale=23.8
s.render.filepath=str(p/'Carnival_U_Bend_Preview.png');bpy.ops.render.render(write_still=True)
