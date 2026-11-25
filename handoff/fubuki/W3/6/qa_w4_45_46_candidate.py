import bpy,math,json
from pathlib import Path
from mathutils import Vector
s=bpy.context.scene
p=Path(__file__).resolve().parent
assert len(bpy.data.scenes)==1 and s.get('w4_core') and s.get('w4_extension')
assert all((im:=bpy.data.images.get(f'story-4-{i}-ps4-packed')) and im.packed_file for i in range(1,7))
ns={'__name__':'validated_embedded_driver','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),ns)
d=ns['Session'](s)
def routed(key):
 return [Vector(v) for v in json.loads(s[key])]
assert d.preview_w4_core() and d.follow and not d.sync_flotation()
assert d.preview_w4_local46() and d.follow and not d.sync_flotation()
q0=d.truck.location.copy()
for i in range(36): d.advance(1/60,1,0)
assert (d.truck.location-q0).length>.11
base=routed('w4_path');extension=routed('w4_extension_path')
assert (base[-1]-extension[0]).length<1e-6
join=base+extension[1:]
isolated=routed('w4_isolated_46_path')
def check(seq):
 pos=tuple(seq[0]); first=d.collision.ground(*pos[:2]);assert first,pos
 pos=(pos[0],pos[1],first.z+.008)
 d.active=None
 samples=floats=0; cards=[]; tracks=set(); worst=0.
 for i,(a,b) in enumerate(zip(seq,seq[1:])):
  n=max(1,math.ceil((a-b).length/.037))
  for j in range(1,n+1):
   q=a.lerp(b,j/n)
   r=d.collision.move(pos,(q.x-pos[0],q.y-pos[1]));pos=r.position
   delta=math.hypot(q.x-pos[0],q.y-pos[1])
   assert delta<.15,(i,j,tuple(q),r)
   tracks.add(r.ground.surface);samples+=1;worst=max(worst,delta)
   d.truck.location=pos;d.refresh_card()
   on=d.sync_flotation()
   assert on==r.ground.surface.startswith(('W2 water cruise lane','W3 3-5 water cruise lane','W4 water cruise lane'))
   floats+=int(on)
   if d.active and (not cards or cards[-1]!=d.active):cards.append(d.active)
 return {'samples':samples,'float_samples':floats,'cards':cards,'surfaces':sorted(tracks),'max_xy':worst}
assert s['w4_45_46_provisional']
assert 1.40 < s['w4_45_46_candidate_length']<1.50
seam=routed('w4_45_46_candidate_path')
assert (join[-1]-seam[0]).length<1e-5 and (seam[-1]-isolated[0]).length<1e-5
whole=join+seam[1:]+isolated[1:]
f=check(whole);r=check(whole[::-1])
keys=[f'story-4-{i}' for i in range(1,7)]
assert f['cards']==keys and r['cards']==keys[::-1],(f,r)
for tape in [f,r]:
 assert 118<=tape['float_samples']<=125,tape
 assert 'W4 PROVISIONAL short 4-5 to 4-6 under-card tarmac' in tape['surfaces'],tape
 assert 'W4 4-6 observed short wood boundary' in tape['surfaces'],tape
 assert 'W4 short tan plank from green bank to marsh' in tape['surfaces'],tape
assert not s.get('castle_w4_spoke'), 'Unexpected scope'
d.reset();d.restore_camera()
for o in d.card.collection.all_objects:o.hide_render=True
p_mid=seam[0].lerp(seam[-1],.5);d.truck.location=p_mid.copy();d.truck.location.z+=.008
d.truck.rotation_euler.z=-.50;d.sync_flotation()
cam=s.camera;cam.location=cam.location+p_mid-Vector((-5,-10,.138));cam.data.ortho_scale=19
s.render.filepath=str(p/'W4_45_46_Provisional_Seam_Preview.png')
(p/'w4_45_46_validation.json').write_text(json.dumps({'provisional_only':True,'visible_in_game_exact_centerline':False,'candidate_length_blender_units':s['w4_45_46_candidate_length'],'rigid_shift_of_local_4_6':list(s['w4_45_46_shift']),'fwd':f,'rev':r,'castle_to_4_1_built':False,'live_gui_tested':False},ensure_ascii=False,indent=2)+'\n')
bpy.ops.render.render(write_still=True)
