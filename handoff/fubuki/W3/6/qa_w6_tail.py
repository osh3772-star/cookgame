import ast,bpy,math,json
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;s=bpy.context.scene
assert s.get('w6_core') and s.get('w6_tail') and len(bpy.data.scenes)==1
assert all(bpy.data.images[f'story-6-{i}-ps4-packed'].packed_file for i in range(1,7))
ns={'__name__':'validated_embedded_driver','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),ns)
d=ns['Session'](s)
assert {f'story-6-{i}' for i in range(1,7)}<set(d.targetpoints)
assert d.preview_w6_core() and d.follow and not d.sync_flotation()
p0=d.truck.location.copy()
for _ in range(40): d.advance(1/60,1,0)
assert (d.truck.location-p0).length>.12
def run(route):
 route=list(map(Vector,route));pos=tuple(route[0]);z=d.collision.ground(*pos[:2]);assert z
 pos=(*pos[:2],z.z+.008);d.active=None
 visited=set();cards=[];floats=0;steps=0;worst=0.
 for i,(a,b) in enumerate(zip(route,route[1:])):
  n=math.ceil((a-b).length/.035)
  for j in range(1,n+1):
   q=a.lerp(b,j/n);rr=d.collision.move(pos,(q.x-pos[0],q.y-pos[1]));pos=rr.position
   error=math.hypot(q.x-pos[0],q.y-pos[1])
   assert error<.147,(i,j,q,rr)
   visited.add(rr.ground.surface);steps+=1;worst=max(error,worst)
   d.truck.location=pos;d.refresh_card()
   on=d.sync_flotation()
   assert on==rr.ground.surface.startswith(('W2 water cruise lane','W3 3-5 water cruise lane','W4 water cruise lane','W6 water cruise lane'))
   floats+=int(on)
   if d.active and (not cards or cards[-1]!=d.active):cards.append(d.active)
 return {'samples':steps,'max_xy':worst,'cards':cards,'float_samples':floats,'surfaces':sorted(visited)}

core=json.loads(s['w6_path']); tail=json.loads(s['w6_tail_path'])
assert (Vector(core[-1])-Vector(tail[0])).length<1e-6
route=core+tail[1:]
route[0]=list(Vector(route[0]).lerp(Vector(route[1]),.40))
# The authored lane includes runoff; avoid the support footprint beyond final crop.
route=route[:-1]
fwd,back=run(route),run(route[::-1])
assert fwd['cards']==[f'story-6-{x}' for x in range(1,7)] and back['cards']==fwd['cards'][::-1],(fwd,back)
assert fwd['float_samples']==back['float_samples']==358,(fwd['float_samples'],back['float_samples'])
for key in ['red ramp 6-3 to clouds','6-4 opposite red ramp','6-5 red plateau entry ramp','PROVISIONAL short 6-5 card occlusion','6-6 golden plateau elbow']:
 assert 'W6 tail '+key in fwd['surfaces'] and 'W6 tail '+key in back['surfaces']
ox,oy=s['w6_origin']
for x,y in [(-5,-6),(-3,0),(4,1),(4.65,5.45),(10,7.7),(8,10.15),(-14,-4),(0,8),(4.7,12.9),(14.2,17.5)]:
 assert d.collision.ground(ox+1.75*x,oy+1.75*y) is None,(x,y)
w2=run(ast.literal_eval(s['w2_path_model']));w4=run(json.loads(s['w4_path']))
assert w2['cards']==['story-2-1','story-2-2'] and w4['cards']==['story-4-1','story-4-2','story-4-3']
assert w2['float_samples']>120 and w4['float_samples']>115
d.reset();d.restore_camera()
assert (d.truck.location-d.spawn).length<1e-4
p0=d.truck.location.copy()
for _ in range(40):d.advance(1/60,1,0)
assert (d.truck.location-p0).length>.12 and not d.sync_flotation()
stats={'forward':fwd,'reverse':back,'previous_region_w2':w2,'previous_region_w4':w4,'W1_walk_resume':True,'invalid_spots':10,'F10_qa_entry':True,'F10_gui_key_tested':False,'Castle_W6_join':False,'original_flight':False}
(P/'w6_tail_validation.json').write_text(json.dumps(stats,indent=2)+'\n')
if '--render' in __import__('sys').argv:
 for o in s.objects:
  if o.name.startswith(('Hint base','Hint body','Hint sub')):o.hide_render=True
 for o in d.card.collection.all_objects:o.hide_render=True
 d.truck.location=d.targetpoints['story-6-5'];d.sync_flotation()
 cam=s.camera;cam.location=cam.location+Vector((ox+1.75*7.0,oy+1.75*9.8,0))-Vector((-5,-10,0));cam.data.ortho_scale=38
 s.render.filepath=str(P/'W6_Tail_Preview.png');bpy.ops.render.render(write_still=True)
