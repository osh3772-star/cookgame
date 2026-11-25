import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent;s=bpy.context.scene
marker=s.objects['west_front_green_spectator'];marker.name='west_second_blue_scarf_spectator'
marker['pixel_xy']=[60,267];marker['head_pixel_xy']=[50,235];marker['evidence']='second pale NE/SW timber, PS4 03:30 and independent 03:00';marker['coordinates']='screen only, local origin unchanged'
marker.rotation_euler.z+=math.radians(-11)
for o in list(s.objects):
 if o.name.startswith('QA only') or (o.type=='EMPTY' and o.empty_display_type=='IMAGE') or (o.type=='MESH' and any(x in o.name for x in ('femur','shin','Shoe','Hair_cap'))):
  bpy.data.objects.remove(o,do_unlink=True)
for im in list(bpy.data.images):bpy.data.images.remove(im,do_unlink=True)
for o in list(s.objects):
 if o.name.startswith('west_front_green_spectator__'):o.name=o.name.replace('west_front_green_spectator','west_second_blue_scarf_spectator')
def color(m,n,c):
 m.name=n;m.diffuse_color=(*c,1);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*c,1)
for m in bpy.data.materials:
 if m.name=='west_front_green_spectator_coat':color(m,'Maroon winter coat',(.33,.084,.114))
 elif m.name=='west_front_green_spectator_collar':color(m,'Winter cobalt scarf',(.058,.158,.43))
 elif m.name.startswith('Skin'):color(m,'Tan, hairless visible scalp and skin',(.48,.281,.179))
rig=next(o for o in s.objects if o.type=='ARMATURE')
for name,angles in {'head':(5,0,-10),'spine':(-2,0,6),'upper_arm.L':(2,-6,3),'upper_arm.R':(-5,3,-7),'forearm.L':(5,0,10),'forearm.R':(8,0,-6)}.items():
 b=rig.pose.bones[name];b.rotation_mode='XYZ';b.rotation_euler=[math.radians(a) for a in angles]
bpy.context.view_layer.update()
collar=next(o for o in s.objects if 'Seated_4_Collar' in o.name)
dg=bpy.context.evaluated_depsgraph_get();ev=collar.evaluated_get(dg)
pts=[ev.matrix_world@Vector(c) for c in ev.bound_box];center=sum(pts,Vector())/len(pts)
forward=(marker.matrix_world.to_quaternion() @ Vector((0,-1,0))).normalized();side=Vector((-forward.y,forward.x,0))
blue=bpy.data.materials['Winter cobalt scarf']
for j,(d,z) in enumerate([(-.029,.113),(.033,.090)]):
 x=center+forward*.083+side*d+Vector((0,0,+.006-z/2))
 bpy.ops.mesh.primitive_cube_add(size=1,location=x)
 ob=bpy.context.object;ob.name='Blue hanging scarf panel '+str(j+1);ob.dimensions=(.045,.028,z)
 ob.rotation_euler.z=math.atan2(side.y,side.x)+.17*(-1)**j;ob.rotation_euler.y=.12*(-1)**j
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 bevel=ob.modifiers.new('Rounded scarf corners','BEVEL');bevel.width=.014;bevel.segments=3
 ob.data.materials.append(blue)
 bpy.context.view_layer.update();mw=ob.matrix_world.copy()
 ob.parent=rig;ob.parent_type='BONE';ob.parent_bone='spine';bpy.context.view_layer.update();ob.matrix_world=mw
for f in ('PS4_03m30_original.png','Independent_03m00_original.jpg'):
 im=bpy.data.images.load(str(p/f));im.pack()
 o=bpy.data.objects.new('Packed evidence only | '+f,None);s.collection.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_viewport=True;o.hide_render=True
s.name='Winter 2019 1-1 | second blue scarf spectator';s.frame_end=1;s['scope']='one second row spectator on pale support, marked local fictional orientation; no legs, action or game placement'
c=s.camera;t=Vector((0,0,.25));c.location=t+forward*1.65-side*.77+Vector((0,0,1.55));c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=1.45
s.world=bpy.data.worlds.new('Neutral icy backdrop');s.world.color=(.24,.28,.38);s.display.shading.background_type='WORLD'
s.render.filepath=str(p/'Preview.png');s.render.resolution_x=900;s.render.resolution_y=760
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type in ('ARMATURE','MESH') or (o.type=='EMPTY' and o.empty_display_type!='IMAGE'):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Winter_1-1_Second_Blue_Scarf_Spectator.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
(p/'scope.json').write_text(json.dumps({'screen_head':[50,235],'screen_contact':[60,267],'excluded_front':[87,394],'donor_blend_sha256':'52aa795814ded2c6b4fc04b47a8e94acef8e26bffd8b2a1b0933ce45b9446c54','game_placement':False},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Winter_1-1_Second_Blue_Scarf_Spectator.blend'))
bpy.ops.render.render(write_still=True)
