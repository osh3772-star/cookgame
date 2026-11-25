import bpy, ast, math, json
from pathlib import Path
from mathutils import Vector
s=bpy.context.scene;p=Path(bpy.data.filepath).parent
assert len(bpy.data.scenes)==1 and s['cloud_w1'] and s['w2_patch']
assert len([im for im in bpy.data.images if im.name.startswith('story-') and im.packed_file])>=30
ns={'__name__':'validated_embedded_driver','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),ns)
d=ns['Session'](s); targets={f'story-1-{i}' for i in range(1,7)}|{f'story-2-{i}' for i in range(1,7)}|{f'story-3-{i}' for i in range(1,5)}
assert set(d.targetpoints)>=targets|{'story-3-5','story-3-6','castle-outside','story-4-1','story-4-2','story-4-3','story-5-1','story-5-2','story-5-3','story-5-4','story-5-5','story-5-6'}
assert d.preview_w2() and d.follow
assert not d.sync_flotation()
spawn=d.truck.location.copy()
for i in range(40): d.advance(1/60,1,0)
assert (d.truck.location-spawn).length>.12
reef=Vector((-26+(1039-1200)*.022,-6-(561-445)*.024))
assert d.collision.ground(*reef) is None
ps=[Vector(p) for p in ast.literal_eval(s['w2_path_model'])]
def traversal(path):
 start=path[0].lerp(path[1],.30)
 path=[start]+path[1:]
 axes=tuple(start[:2]); start.z=d.collision.ground(*axes).z+.008
 pos=tuple(start); visited=set(); cards=[]; worst=0; count=0; buoy_steps=0
 for i,(a,b) in enumerate(zip(path,path[1:])):
  m=max(1,math.ceil((a-b).length/.040))
  for j in range(1,m+1):
   q=a.lerp(b,j/m); r=d.collision.move(pos,(q.x-pos[0],q.y-pos[1]));pos=r.position
   err=math.hypot(q.x-pos[0],q.y-pos[1])
   assert err<.13,(i,j,list(q),pos,r.blocked,r.ground)
   count+=1;worst=max(worst,err);visited.add(r.ground.surface)
   d.truck.location=pos;d.refresh_card()
   enabled=d.sync_flotation()
   assert enabled==r.ground.surface.startswith('W2 water cruise lane')
   buoy_steps+=int(enabled)
   if d.active and (not cards or d.active!=cards[-1]):cards.append(d.active)
   if d.active:assert not d.card.collection.hide_viewport
 return {'cards':cards,'steps':count,'float_steps':buoy_steps,'worst_model_track_error':worst,'surfaces':sorted(visited)}
assert s.get('w5_early') and d.preview_w5() and d.follow
assert "event.type=='F9'" in bpy.data.texts['START_HERE.py'].as_string()
q0=d.truck.location.copy()
for _ in range(40):d.advance(1/60,1,0)
assert (d.truck.location-q0).length>.12
path=[Vector(w) for w in ast.literal_eval(s['w5_early_path_model'])]
path += [Vector(w) for w in ast.literal_eval(s['w5_tail_path_model'])][1:]
assert s.get('w5_tail') and len(bpy.data.scenes)==1
f,r=traversal(path),traversal(path[::-1])
cards=[f'story-5-{i}' for i in range(1,7)]
assert f['cards']==cards and r['cards']==cards[::-1],(f,r)
for n in ['W5 purple lower grass-to-cloud ramp','W5 purple upper cloud-to-mine ramp','W5 shared wooden 5-3 to 5-4 approach','W5 purple plank rising into 5-4 grass','W5 matching grass-to-cloud wooden ramp','W5 matching cloud-to-red wooden ramp','W5 rainbow cloud road between both wood ramps','W5 PROVISIONAL final 5-6 card occlusion','W5 PROVISIONAL first card occlusion','W5 PROVISIONAL 5-2 exit behind HUD','W5 PROVISIONAL mine centerline behind 5-3 HUD']:
 assert n in f['surfaces'] and n in r['surfaces'],(n,f,r)
assert f['float_steps']==r['float_steps']==0
assert all(im.packed_file for im in bpy.data.images if im.name.startswith(tuple('story-5-'+str(i) for i in range(1,7))))
x,y=s['w5_origin'];assert d.collision.ground(x-3,y) is None
assert d.collision.ground(x-8,y-5) is None
assert d.collision.ground(x-5,y+18) is None
d.truck.location=d.targetpoints['story-5-5'].copy();d.refresh_card()
for o in d.card.collection.all_objects:o.hide_render=True
for o in bpy.data.objects:
 if o.name.startswith(('Hint base','Hint body','Hint sub')):o.hide_render=True
pivot=Vector((x+5.8,y+7.5,.50)); cd=bpy.data.cameras.new('W5 isolated QA photo'); cam=bpy.data.objects.new(cd.name,cd); s.collection.objects.link(cam); cam.location=pivot+Vector((0,-15,27)); cam.rotation_euler=(pivot-cam.location).to_track_quat('-Z','Y').to_euler(); cd.type='ORTHO';cd.ortho_scale=42; s.camera=cam
s.render.filepath=str(p/'W5_Complete_Preview.png')
bpy.ops.render.render(write_still=True)
pivot=Vector((x+5.6,y+15.5,.50)); cam.location=pivot+Vector((0,-15,27)); cam.rotation_euler=(pivot-cam.location).to_track_quat('-Z','Y').to_euler(); cd.ortho_scale=28
s.render.filepath=str(p/'W5_Tail_Detail.png')
bpy.ops.render.render(write_still=True)
(p/'W5_전체검증.json').write_text(json.dumps(dict(fwd=f,reverse=r,QA_F9_handler=True,physical_castle_join=False,red_void_blocked=True,blank_gap_blocked=True,non_lane_water_blocked=True,controller_tap_verified=True,full_keyboard_pass=False,origin=[x,y],route_verified_only_through='5-6'),ensure_ascii=False,indent=2)+'\n')
