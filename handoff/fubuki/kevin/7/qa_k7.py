import bpy,math,json,ast
from pathlib import Path
from mathutils import Vector
s=bpy.context.scene; P=Path(bpy.data.filepath).parent
assert len(bpy.data.scenes)==1 and len([o for o in s.objects if o.name.startswith('Stop::')])==1
assert set(bpy.data.texts.keys())=={'START_HERE.py','drive_core.py','pilot_collision.py'}
env={'__name__':'qa','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),env)
d=env['Session'](s); col=d.collision
assert any(o.type=='MESH' and not o.hide_render for o in d.car.children_recursive)
def sample_path(seq):
 d.active=None
 pos=tuple(seq[0]);g=col.ground(*pos[:2]);pos=(*pos[:2],g.z+.008)
 d.car.location=pos;d.refresh();seen=[d.active is not None];surfaces=set();maxerr=0.;steps=0
 for a,b in zip(seq,seq[1:]):
  m=math.ceil((b-a).length/.026)
  for i in range(1,m+1):
   q=a.lerp(b,i/m);r=col.move(pos,(q.x-pos[0],q.y-pos[1]));pos=r.position
   maxerr=max(maxerr, math.hypot(q.x-pos[0],q.y-pos[1]));assert maxerr<.08,(list(q),r,maxerr)
   d.car.location=pos;d.refresh();assert d.card.hide_viewport==(d.active is None)
   surfaces.add(r.ground.surface);steps+=1
   active=d.active is not None
   if active!=seen[-1]:seen.append(active)
 return dict(samples=steps,proximity_transitions=seen,collision_surfaces=sorted(surfaces),max_xy_model_error=maxerr)
seq=list(map(Vector,ast.literal_eval(s['local_candidate_path'])))
f,r=sample_path(seq),sample_path(seq[::-1])
for q in (f,r):assert len(q['collision_surfaces'])==3 and any('actual visible wooden plank ramp' in k for k in q['collision_surfaces']),q
assert f['proximity_transitions']==[False,True] and r['proximity_transitions']==[True,False]
assert all(col.ground(x,y) is None for x,y in [(0,-4.25),(4.12,-2.44),(-6,0),(8,1)])
assert all(bpy.data.images[n].packed_file for n in ['story-kevin-7-cou-pc.png','kevin7-local-proof.png'])
d.reset();start=d.car.location.copy()
for _ in range(30):d.sample({'UP_ARROW'},1/60)
assert d.car.location.y-start.y>.35
d.reset()
for _ in range(30):d.sample({'W'},1/60)
assert d.car.location.y-start.y>.35
d.reset()
for _ in range(30):d.sample({'W','UP_ARROW','S','DOWN_ARROW'},1/60)
assert (d.car.location-start).length<1e-7
d.car.location=tuple(seq[-1]);d.car.location.z=.351;d.refresh()
s.render.filepath=str(P/'Kevin7_편집_미리보기.png');bpy.ops.render.render(write_still=True)
(P/'검증.json').write_text(json.dumps(dict(one_scene=True,editable=True,method='Blender Headless BVH + embedded direction handlers',forward=f,reverse=r,blocked_pond_and_unbuilt_space=True,drive_digital_arrow_and_W=True,cancel_opposite_inputs=True,manual_GUI_drive=False,native_switch_trigger_timing=False,w5_connector=False,stage_start=False,packed_native_refs=2),ensure_ascii=False,indent=2)+'\n')
