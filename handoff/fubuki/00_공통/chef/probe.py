import bpy, math, hashlib, json
from pathlib import Path
from mathutils import Vector, Matrix
D=Path(__file__).resolve().parent
F=D.parent/'base'
B=F/'chef-base.blend'
G=F/'chef-base.glb'
H='650788628f1c0a6731e71736cd6407310a4137ebf5648ba2d045cc9994b82e8d'
assert hashlib.sha256(G.read_bytes()).hexdigest()==H
assert hashlib.sha256(B.read_bytes()).hexdigest()=='e340eda809d59bbbd6e91cc0a51b18760072bc32b6706e549a22dffdfb94f3e1'
def xyz(p): return Vector((p[0],-p[2],p[1]))
def gl(p): return [p.x,p.z,-p.y]
def mat(name,c):
 m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
 m.diffuse_color=(*c,1);m.use_nodes=True;m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(*c,1);return m
def box(name,p,size,c):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p)
 o=bpy.context.object;o.name=name;o.dimensions=size
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 m=o.modifiers.new('Rounded witness','BEVEL');m.width=.007;m.segments=2
 o.data.materials.append(mat(name,c));return o
def path(name,pts,r,c):
 for a,b in zip(pts,pts[1:]):
  v=b-a
  bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=r,depth=v.length,location=(a+b)*.5)
  o=bpy.context.object;o.name=name;o.rotation_euler=v.to_track_quat('Z','Y').to_euler();o.data.materials.append(mat(name,c))
def solve(rig,side,target):
 p=rig.pose.bones; u=p['upper_arm_'+side]; l=p['forearm_'+side]; h=p['hand_'+side]
 a=u.head.copy();la=(l.head-a).length;lb=(h.head-l.head).length
 d=target-a;length=d.length;n=d.normalized();k=min(la+lb-1e-6,max(abs(la-lb)+1e-6,length))
 pole=Vector((1 if side=='L' else -1,.13,-.65));pole=(pole-n*n.dot(pole)).normalized()
 m=(k*k+la*la-lb*lb)/(2*k);q=a+n*m+pole*math.sqrt(max(0,la*la-m*m))
 u.matrix=Matrix.LocRotScale(a,(l.head-a).rotation_difference(q-a)@u.matrix.to_quaternion(),Vector((1,1,1)))
 bpy.context.view_layer.update()
 j=l.head.copy()
 l.matrix=Matrix.LocRotScale(j,(h.head-j).rotation_difference(a+n*k-j)@l.matrix.to_quaternion(),Vector((1,1,1)))
 bpy.context.view_layer.update()
 h.matrix=Matrix.LocRotScale(h.head.copy(),h.bone.matrix_local.to_quaternion(),Vector((1,1,1)))
 bpy.context.view_layer.update()
 return {'bones_reach_u':la+lb,'distance_to_requested_hand_joint_u':length,'hand_joint_residual_u':(h.head-target).length}
def render(s,focus,views):
 s.render.threads=2;s.cycles.samples=10;s.render.resolution_x=730;s.render.resolution_y=640
 for name,dx,dy in views:
  p=s.camera;p.location=focus+Vector((dx,dy,.24))
  p.rotation_euler=(focus-p.location).to_track_quat('-Z','Y').to_euler();p.data.ortho_scale=1.56
  s.render.filepath=str(D/(name+'.png'));bpy.ops.render.render(write_still=True)
def base(world):
 bpy.ops.wm.open_mainfile(filepath=str(B));s=bpy.context.scene
 r=bpy.data.objects['ChefRig'];r.location=xyz(world)
 # Lighting from rest studio follows the probe's world displacement.
 for o in s.objects:
  if o.type=='LIGHT':o.location+=r.location
 bpy.context.view_layer.update()
 return s,r
def position(r,b):
 return r.matrix_world@r.pose.bones[b].head
def e(a,b):return round((a-b).length,9)
def zbound(obj, fn):
 dg=bpy.context.evaluated_depsgraph_get();ob=obj.evaluated_get(dg);return fn((ob.matrix_world@v.co).z for v in ob.data.vertices)
def floor():
 obj=bpy.data.objects['ChefBaseMesh'];dg=bpy.context.evaluated_depsgraph_get();ob=obj.evaluated_get(dg);return min((ob.matrix_world@v.co).z for v in ob.data.vertices)
def save(name):
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(D/(name+'.blend')))
checks={}
chop=xyz((-1.5,.84,-.42))
s,r=base((-1.31,0,-.769))
# Unmodified socket keeps authored frame. Short, offset-up practice blade carrier, NOT production knife.
grip=chop+xyz((0,-.179,-.104))
hand_goal=r.matrix_world.inverted()@grip-xyz((0,-.02,.06))
native_goal=r.matrix_world.inverted()@(chop+xyz((0,.045,-.095)))-xyz((0,-.02,.06))
upper=r.pose.bones['upper_arm_R'].head.copy()
restreach=sum((r.pose.bones[a].head-r.pose.bones[b].head).length for a,b in (('forearm_R','upper_arm_R'),('hand_R','forearm_R')))
k=solve(r,'R',hand_goal)
actual=position(r,'hand_r_socket')
# Marker path starts at fixed grip; contact is at lower edge of fixed practice blade.
path('Practice tool handle and riser',[grip,grip+xyz((0,.225,0)),chop+xyz((0,.045,-.018))],.012,(.65,.24,.05))
blade=box('Practice blade',chop+xyz((0,.024,0)),(.022,.033,.048),(.49,.57,.64))
board=box('T07 board witness',chop+xyz((0,-.022,.06)),(.51,.30,.044),(.10,.39,.23))
checks['one_hand']={'signed_chop_gltf':gl(chop),'tool_mode':'offset-up proxy; not a production knife','requested_grip_gltf':gl(grip),'observed_socket_gltf':gl(actual),
'actual_socket_to_proxy_grip_u':e(actual,grip),'proxy_blade_lower_edge_to_board_y_u':zbound(blade,min)-zbound(board,max),'native_illustrative_knife_grip_min_fixed_orientation_shortfall_u':max(0,(native_goal-upper).length-restreach),
'illustrative_absolute_vertical_shortfall_any_hand_orientation_u':max(0, .885-(upper.z+restreach+xyz((0,-.02,.06)).length)), 'pose_solve':k,'sole_floor_u':floor()}
save('tool-probe');render(s,chop+xyz((.10,-.16,-.14)),[('tool-front',.76,-3),('tool-side',-3,-.40)])
put=xyz((1.50,.80,-.50))
s,r=base((1.50,0,-.758))
for side,sign in [('L',1),('R',-1)]:
 # Relative to tray underside fixed raised-surface beam. Contact on palm/grip below deck.
 joint=put+xyz((sign*.23,-.145,-.09))
 k=solve(r,side,r.matrix_world.inverted()@joint)
 hand=position(r,'hand_'+side)
 chosen=joint+xyz((0,-.01,.027))
 goalcenter=hand+xyz((0,-.01,.027))
 top=chosen+xyz((0,.158,.079))
 path('Tray underside handle '+side,[chosen,chosen+xyz((0,.105,0)),top],.013,(.28,.13,.06))
 checks.setdefault('two_hand',{})[side]={'requested_palm_marker_gltf':gl(chosen),'pose_derived_palm_marker_gltf':gl(goalcenter),'marker_to_grip_center_u':e(chosen,goalcenter),'pose_solve':k}
deck=box('Tray handoff deck',put+xyz((0,.018,.072)),(.52,.20,.036),(.56,.32,.14))
# Open-front witness underneath; thin slab shows the edge clearance separately from full production counter.
counter=box('T07 counter top witness',put+xyz((0,-.026,.105)),(.64,.21,.052),(.19,.26,.31))
carry=position(r,'carry_socket')
checks['two_hand'].update({'signed_putdown_gltf':gl(put),'deck_bottom_to_counter_y_u':zbound(deck,min)-zbound(counter,max),
 'carry_socket_actual_gltf':gl(carry),'unmodified_carry_socket_to_signed_putdown_u':e(carry,put),
 'proxy_location_note':'Tray fixed to target independently of carry_socket; gap is a blocker for socket-driven contact, no production tray attachment tested.',
 'sole_floor_u':floor()})
save('carry-probe');render(s,put+xyz((0,-.15,-.1)),[('carry-front',.64,-3),('carry-side',3,-.38)])
out={'source_glb_sha256':hashlib.sha256(G.read_bytes()).hexdigest(),'status':'ISOLATED PROXY ONLY; NO PRODUCTION PASS/NO T08 ACCEPTANCE',
 'provisional_contact_reference_tolerance_u':.002,'methods':'analytic FK rotational pose; no base bone translation/scale; character may stand in new world positions. Grip marker is a pose-derived reference point, not a skin/socket or collision claim. Target XYZ from T07; board and counter dimensions visually simplified and not part of signed geometry.',
 'measurements':checks}
(D/'contact-evidence.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps(out,indent=2))
