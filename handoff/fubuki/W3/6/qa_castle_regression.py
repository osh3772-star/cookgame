import bpy, ast, math, json
from pathlib import Path
from mathutils import Vector
s=bpy.context.scene;p=Path(bpy.data.filepath).parent
assert len(bpy.data.scenes)==1 and s['cloud_w1'] and s['w2_patch']
assert len([im for im in bpy.data.images if im.name.startswith('story-') and im.packed_file])==39
ns={'__name__':'validated_embedded_driver','__file__':bpy.data.filepath}
exec(compile(bpy.data.texts['START_HERE.py'].as_string(),'START_HERE.py','exec'),ns)
d=ns['Session'](s); targets={f'story-1-{i}' for i in range(1,7)}|{f'story-2-{i}' for i in range(1,7)}|{f'story-3-{i}' for i in range(1,5)}
assert set(d.targetpoints)==targets|{'story-3-5','story-3-6','castle-outside','story-4-1','story-4-2','story-4-3','story-4-4','story-4-5','story-4-6','story-5-1','story-5-2','story-5-3','story-6-1','story-6-2','story-6-3','story-5-4','story-5-5','story-5-6','story-6-4','story-6-5','story-6-6'}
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
up=traversal(ps);down=traversal(ps[::-1])
assert up['cards']==['story-2-1','story-2-2'] and down['cards']==up['cards'][::-1]
assert 'W2 green water to sky ramp' in up['surfaces'] and 'W2 green water to sky ramp' in down['surfaces']
assert up['float_steps']>130 and down['float_steps']>130
ep=[Vector(p) for p in ast.literal_eval(s['w2_extra_path_model'])]
joining=ps+ep
full=traversal(joining);back=traversal(joining[::-1])
w2keys=[f'story-2-{i}' for i in range(1,5)]
assert full['cards']==w2keys and back['cards']==w2keys[::-1],(full,back)
for label in ['W2 second green ramp sky to desert','W2 first wood plank ramp to 2-4','W2 pale 2-2 to 2-3 sweeping cloud arc']:
 assert label in full['surfaces'] and label in back['surfaces'],label
assert full['float_steps']==up['float_steps'] and back['float_steps']==down['float_steps']
mp=[Vector(p) for p in ast.literal_eval(s['w2_mine_path_model'])]
extended=joining+mp[1:]
full6=traversal(extended);back6=traversal(extended[::-1])
keys6=[f'story-2-{i}' for i in range(1,7)]
assert full6['cards']==keys6 and back6['cards']==keys6[::-1],(full6,back6)
for surface in ['W2 shared wooden ramp between 2-4 and 2-5','W2 PROVISIONAL short road behind 2-5 HUD','W2 wood ramp from 2-5 toward 2-6','W2 2-6 crystal-mine U-turn']:
 assert surface in full6['surfaces'] and surface in back6['surfaces'],(surface,full6,back6)
d.reset();d.restore_camera()
a=d.truck.location.copy()
for i in range(40):d.advance(1/60,1,0)
assert (d.truck.location-a).length>.12 and not d.sync_flotation()
assert s['w3_patch'] and d.preview_w3() and d.follow
q0=d.truck.location.copy()
for i in range(40):d.advance(1/60,1,0)
assert (d.truck.location-q0).length>.12
route3=[Vector(w) for w in ast.literal_eval(s['w3_path_model'])]
fwd3=traversal(route3);back3=traversal(route3[::-1])
cards3=[f'story-3-{i}' for i in range(1,5)]
assert fwd3['cards']==cards3 and back3['cards']==cards3[::-1],(fwd3,back3)
for n in ['W3 blue grade into 3-1','W3 short blue crossing surface form not proven','W3 tan plank grade toward 3-4']:
 assert n in fwd3['surfaces'] and n in back3['surfaces'],n
assert fwd3['float_steps']==0==back3['float_steps']
assert d.collision.ground(39-13.25,23-990*.024) is None
d.reset();d.restore_camera()
assert (d.truck.location-d.spawn).length<.0001
import json
def check_sector(key,path_key):
 assert d.preview_w3_tail(key) and d.follow
 q0=d.truck.location.copy()
 for i in range(25):d.advance(1/60,1,0)
 assert (d.truck.location-q0).length>.05,(key,d.truck.location,q0)
 route=[Vector(w) for w in json.loads(s[path_key])]
 def run(route):
  pos=tuple(route[0]); n=0; modes=set(); cards=[]; floated=0; worst=0
  for k,(a,b) in enumerate(zip(route,route[1:])):
   steps=max(1,math.ceil((a-b).length/.035))
   for j in range(1,steps+1):
    q=a.lerp(b,j/steps);r=d.collision.move(pos,(q.x-pos[0],q.y-pos[1]));pos=r.position
    err=math.hypot(q.x-pos[0],q.y-pos[1]);assert err<.14,(key,k,j,list(q),pos,r)
    n+=1;worst=max(worst,err);modes.add(r.ground.surface)
    d.truck.location=pos;d.refresh_card();fl=d.sync_flotation()
    assert fl==r.ground.surface.startswith('W3 3-5 water cruise lane')
    for obj in d.truck.children_recursive:
     if obj.name.startswith('W2 truck flotation pontoon'): assert obj.hide_render!=fl and obj.hide_viewport!=fl
    floated+=int(fl)
    if d.active and (not cards or cards[-1]!=d.active):cards.append(d.active)
  return {'samples':n,'worst_xy':worst,'surfaces':sorted(modes),'cards':cards,'floated':floated}
 fwd,rev=run(route),run(route[::-1])
 assert fwd['cards']==rev['cards']==['story-'+key],(key,fwd,rev)
 return {'forward':fwd,'reverse':rev}
res35=check_sector('3-5','w3_35_path')
res36=check_sector('3-6','w3_36_path')
assert all(v['floated']>30 and v['floated']<v['samples']-30 for v in res35.values())
assert all(v['floated']==0 and 'W3 3-6 blue ramp to mustard shelf' in v['surfaces'] for v in res36.values())
def ground35(x,y):return 36.1246-13.25+(x-187)*.0275,11.75-(y-331)*.0182
def ground36(x,y):return 41.107-13.25+(x-598)*.023,15.478-(y-453)*.019
assert d.collision.ground(*ground35(712,290)) is None
assert d.collision.ground(*ground36(700,420)) is None
# Two independent boundary cutoffs atop local, bounded staging branches.
p35=[Vector(w) for w in json.loads(s['w3_35_path'])]
p36=[Vector(w) for w in json.loads(s['w3_36_path'])]
def exit_blocked(path):
 a,b=path[1],path[0];start=tuple(b)
 u=(b-a).normalized()
 hits=[]
 for j in range(32):
  r=d.collision.move(start,(u.x*.12,u.y*.12));start=r.position
  hits.append(r.blocked)
 return sum(hits)>=4
assert exit_blocked(p35) and exit_blocked(p36)
# Use old west-branch mesh centers in their original order, not a QA hop.
o=s.objects['West branch'];verts=o.data.vertices
west=[o.matrix_world@((verts[i].co+verts[i+1].co)/2) for i in range(0,len(verts)-1,2)]
target=d.targetpoints['story-1-1']
sp=[Vector(p) for p in ast.literal_eval(s['castle_east_path'])]
nearest=min(range(len(west)), key=lambda i:(west[i]-sp[0]).length)
sp[0]=west[nearest].copy()
to_castle=[target.copy()]+west
three=[Vector(p) for p in ast.literal_eval(s['w3_path_model'])]
t31=min(range(len(three)),key=lambda i:(three[i]-d.targetpoints['story-3-1']).length)
route=to_castle+west[nearest:-1][::-1]+sp[1:]+three[1:t31+1]
forward=traversal(route); reverse=traversal(route[::-1])
assert forward['cards']==['story-1-1','castle-outside','story-3-1'],forward
assert reverse['cards']==forward['cards'][::-1],reverse
assert any('Castle east gray road' in k for k in forward['surfaces'])
assert any('W3 blue grade' in k for k in forward['surfaces'])
assert forward['float_steps']==reverse['float_steps']==0
wcase=[Vector(w) for w in ast.literal_eval(s['castle_west_path_model'])]
wcase[0]=west[-1].copy()
full2=to_castle+wcase[1:]+extended[1:]
connect2=traversal(full2);reverse2=traversal(full2[::-1])
names2=['story-1-1','castle-outside']+[f'story-2-{i}' for i in range(1,7)]
assert connect2['cards']==names2 and reverse2['cards']==names2[::-1],(connect2,reverse2)
for surface in ['Castle W2 court exit PROVISIONAL short occlusion','Castle W2 west grass shoreline observed S asphalt','W2 east S curve approach','W2 water cruise lane']:
 assert any(surface in v for v in connect2['surfaces']) and any(surface in v for v in reverse2['surfaces'])
assert connect2['float_steps']==full6['float_steps']==reverse2['float_steps']
cross=extended[::-1]+wcase[-2::-1]+west[nearest:-1][::-1]+sp[1:]+three[1:]
west_east=traversal(cross);east_west=traversal(cross[::-1])
multi=[f'story-2-{i}' for i in range(6,0,-1)]+['castle-outside']+[f'story-3-{i}' for i in range(1,5)]
assert west_east['cards']==multi and east_west['cards']==multi[::-1],(west_east,east_west)
summary={'one_edit_scene':True,'no_jump_in_castle_regressions':True,'w1_to_castle_to_w2':connect2,'w2_to_castle_to_w1':reverse2,'w1_to_castle_to_w3':forward,'w3_to_castle_to_w1':reverse,
'w2_short_castle_hud_occlusion_provisional':True,'w3_1_4_regression':fwd3,'w3_3_5_regression':res35,'w3_3_6_regression':res36,'original_unlock_rules_implemented':False,'w2_6_via_castle_to_w3_4':west_east,'w3_4_via_castle_to_w2_6':east_west,'manual_full_test':False,'castle_to_w4_built':False}
(p/'검증.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
d.reset(); d.restore_camera()
d.truck.location=Vector((-16.50,.28,.043));d.truck.rotation_euler.z=2.10
d.refresh_card()
for o in d.card.collection.all_objects:o.hide_render=True
cam=s.camera;cam.location=cam.location+(Vector((-18,-5.0,0))-Vector((-5,-10,0)));cam.data.ortho_scale=42
s.render.filepath=str(p/'성_양쪽_경로_회귀.png')
bpy.ops.render.render(write_still=True)
