import bpy, math, json
from pathlib import Path
from mathutils import Vector, Quaternion
p=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='surf-2-3-north-reclined-visitor';s.frame_end=2;s.render.fps=24
old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel_base.glb'));added=set(bpy.data.objects)-old
a=next(o for o in added if o.type=='ARMATURE');assert len(a.data.bones)==16
root=a.parent
for o in list(added):
 q=o
 while q.parent:q=q.parent
 if q!=root:added.remove(o);bpy.data.objects.remove(o,do_unlink=True)
a.animation_data_clear()
for act in list(bpy.data.actions):bpy.data.actions.remove(act)
def mat(name,col):
 m=bpy.data.materials.new(name);m.diffuse_color=(*col,1);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*col,1);return m
coat=mat('Yellow green patterned fabric approximation',(.38,.57,.074));trim=mat('Teal fabric trim',(.061,.24,.223));hair=mat('Ochre-brown hair silhouette',(.45,.223,.056))
for o in added:
 if o.type=='MESH' and o.data.materials:
  if any(k in o.name for k in ('Jacket','sleeve')):o.data.materials[0]=coat
  if 'Collar' in o.name:o.data.materials[0]=trim
  if 'Hair_cap' in o.name:o.data.materials[0]=hair
def rotate(name,degrees):
 b=a.pose.bones[name];axis=b.bone.matrix_local.to_3x3().inverted()@Vector((1,0,0));b.rotation_mode='QUATERNION';b.rotation_quaternion=Quaternion(axis,math.radians(degrees))
rotate('spine',-61);rotate('head',13)
for side in ('L','R'):
 rotate('thigh.'+side,-17);rotate('shin.'+side,-66);rotate('foot.'+side,87)
for bone in a.pose.bones:
 bone.rotation_mode='QUATERNION'
 for f in (1,2):bone.keyframe_insert('rotation_quaternion',frame=f,group=bone.name)
a.animation_data.action.name='Reclined_static_editable_pose_not_source_motion'
s.frame_set(1);bpy.context.view_layer.update()
def vertices(o):
 dg=bpy.context.evaluated_depsgraph_get();q=o.evaluated_get(dg);me=q.to_mesh()
 vv=[q.matrix_world@v.co for v in me.vertices];q.to_mesh_clear();return vv
jacket=next(o for o in added if 'Jacket' in o.name);hd=next(o for o in added if o.name.endswith('_Head'));hairmesh=next(o for o in added if 'Hair_cap' in o.name)
slope=math.tan(math.radians(24)); joint=.049; up=Vector((0,-slope,1)).normalized()
back=[v for v in vertices(jacket) if v.y>joint+.025 and abs(v.x)<.15]
head=[v for o in (hd,hairmesh) for v in vertices(o) if v.y>joint+.13 and abs(v.x)<.15]
assert back and head
back_low=min(v.z-slope*(v.y-joint) for v in back)
head_low=min(v.z-slope*(v.y-joint) for v in head)
hip=[v for v in vertices(jacket) if v.y<joint-.015 and abs(v.x)<.14]
hip_low=min(v.z for v in hip)
# Cushion heights are fit to this editable approximation, not extracted from a screen projection.
seat_top=hip_low-.013;back_offset=min(back_low,head_low)-.015
print('FIT', seat_top,back_low,head_low)
wood=mat('Warm tan wood frame',(.47,.272,.072));blue=mat('Bright yellow cushion',(.76,.46,.08));dark=mat('Yellow headrest seam',(.65,.355,.057));deck=mat('QA sand/deck stand',(.63,.49,.25))
def box(name,loc,ds,mat,r=0, bevel=.026):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(r,0,0));o=bpy.context.object;o.name=name;o.dimensions=ds
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 m=o.modifiers.new('Rounded seam','BEVEL');m.width=bevel;m.segments=4;o.data.materials.append(mat)
 return o
chair=[]
chair.append(box('Lounge | seat cushion',(0,-.26,seat_top-.031),(.63,.64,.062),blue))
chair.append(box('Lounge | seat wood',(0,-.26,seat_top-.091),(.69,.70,.07),wood))
y0=.086;y1=.65;yc=(y0+y1)/2;rr=math.atan(slope)
ct=Vector((0,yc,back_offset+slope*(yc-joint)))
chair.append(box('Lounge | tilted back cushion',ct-.032*up,(.61,(y1-y0)/math.cos(rr),.064),blue,rr))
chair.append(box('Lounge | back wood',ct-.094*up,(.67,(y1-y0)/math.cos(rr)+.04,.065),wood,rr))
hy0=.37;hy1=.64; hy=(hy0+hy1)/2
head_offset=head_low-.012
hc=Vector((0,hy,head_offset+slope*(hy-joint)))
chair.append(box('Lounge | integrated padded headrest',hc-.032*up,(.47,(hy1-hy0)/math.cos(rr),.064),dark,rr))
chair.append(box('Lounge | connecting wood hinge',(0,.057,seat_top-.035),(.62,.125,.067),wood,.35))
for x in (-.303,.303):
 chair.append(box('Lounge | wood side leg',(x,-.37,seat_top-.165),(.047,.047,.163),wood))
 chair.append(box('Lounge | rear support brace',(x,.32,seat_top-.039),(.047,.05,.40),wood,-.17))
refimg=bpy.data.images.load(str(p/'evidence/PS4_03m09_original.jpg'));refimg.pack()
ref=bpy.data.objects.new('PS4_03m09_packed_viewport_reference',None);s.collection.objects.link(ref);ref.empty_display_type='IMAGE';ref.data=refimg;ref.empty_display_size=3.1;ref.location=(1.75,0,0);ref.hide_render=True;ref.color[3]=.7
root['scope']='North stair-side yellow reclining visitor only. Empty yellow lounge and orange towel/cushion, gray upright visitor, NE chair and water tubes excluded.'
root['evidence_contact_px']=[816,46]
root['evidence_orientation']='head near north stairs; foot end toward south edge'
root['pixels_note']='No engine coordinates or exact angle asserted; approximate frame-local fixture only.'
root['artificial_back_angle_deg']=24
root['artificial_spine_from_upright_deg']=61
def export(f,obs,anim):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/f),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim,export_apply=True)
export('surf-2-3_north_reclined_actor.glb',added,True)
export('surf-2-3_north_yellow_lounger.glb',chair,False)
box('QA only | floor',(0,.023,seat_top-.259),(1.67,1.78,.06),deck)
c=bpy.data.objects.new('Side oblique QA',bpy.data.cameras.new('Side oblique'));s.collection.objects.link(c)
t=Vector((0,.035,.25));c.location=t+Vector((2.1,-1.9,1.58));c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler()
c.data.type='ORTHO';c.data.ortho_scale=2.41;s.camera=c;s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True;s.render.resolution_x=900;s.render.resolution_y=680;s.render.resolution_percentage=100;s.render.filepath=str(p/'fixture_preview.png')
(p/'support_reference.json').write_text(json.dumps(dict(joint_y=joint,seat_top=seat_top,back_offset=back_offset,back_angle_deg=24, head_offset=head_offset,spine_approx_deg=61,method='Editable prototype cushion surfaces fit to reposed mesh; not original angle'),indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Overcooked2_Surf_2-3_North_Yellow_Lounger.blend'))
bpy.ops.render.render(write_still=True)
