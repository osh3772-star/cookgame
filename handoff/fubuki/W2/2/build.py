import bpy,math,json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene
bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel_base.glb'))
a=next(o for o in s.objects if o.type=='ARMATURE');root=a.parent;root.scale*=.66
for o in list(s.objects):
 if o.type=='MESH' and (o not in root.children_recursive or any(k in o.name for k in ('femur','shin','Shoe','Eye','Mouth','Nose'))):bpy.data.objects.remove(o,do_unlink=True);continue
 if o.type in ('ARMATURE','MESH','EMPTY'):o.animation_data_clear()
for ac in list(bpy.data.actions):bpy.data.actions.remove(ac)
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=.78
 return m
rust=mat('Observed orange-brown head surface',(.42,.156,.04));red=mat('Muted red outer garment',(.42,.072,.05));green=mat('Observed olive garment edge',(.135,.23,.084));seatred=mat('Chair red upholstered face',(.42,.066,.041));gold=mat('Warm chair rim',(.40,.199,.058));tan=mat('Observed warm visible hand and skin',(.60,.315,.143))
for o in s.objects:
 if o.type!='MESH' or not o.data.materials:continue
 if 'Hair_cap' in o.name:o.data.materials[0]=rust
 elif 'Jacket' in o.name or 'sleeve' in o.name:o.data.materials[0]=red
 elif 'Collar' in o.name:o.data.materials[0]=green
 elif o.data.materials[0].name.startswith('Skin'):o.data.materials[0]=tan
for n,angles in {'head':(5,5,-9),'spine':(5,0,4),'upper_arm.L':(4,4,-8),'upper_arm.R':(2,-4,6),'forearm.L':(8,0,6),'forearm.R':(8,0,-4)}.items():
 b=a.pose.bones[n];b.rotation_mode='XYZ';b.rotation_euler=[math.radians(i) for i in angles]
marker=bpy.data.objects.new('Story22 port_lower_outer observation only',None);s.collection.objects.link(marker);root.parent=marker;marker['Coop_head_pixel_xy']=[43,295];marker['Coop_chair_pixel_xy']=[62,315];marker['PS4_head_pixel_xy']=[40,285];marker['PS4_chair_pixel_xy']=[60,300]
def ellipse(n,loc,radii,axis,m):
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=1,depth=1,location=loc)
 o=bpy.context.object;o.name=n;o.dimensions=radii
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.rotation_euler=axis;o.data.materials.append(m)
 b=o.modifiers.new('Round upholstery edge','BEVEL');b.width=.022;b.segments=3
 for f in o.data.polygons:f.use_smooth=len(f.vertices)<8
 return o
ellipse('Round red seat | verified support',(0,0,.136),(.38,.37,.066),(0,0,0),seatred)
ellipse('Warm rim below red seat',(0,0,.103),(.397,.386,.033),(0,0,0),gold)
ellipse('Rounded warm chair back surround',(0,.153,.275),(.37,.243,.072),(math.radians(77),0,0),gold)
ellipse('Red rounded backrest insert',(0,.188,.271),(.317,.198,.038),(math.radians(77),0,0),seatred)
for fn in ('Coop_02m15.jpg','PS4_03m30.png'):
 im=bpy.data.images.load(str(p/fn));im.pack()
 o=bpy.data.objects.new('Native reference only | '+fn,None);s.collection.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_render=True;o.hide_viewport=True
s.name='Story 2-2 | southwest lower outside supplemental seated diner';s.frame_end=1;s['delta']='Standalone fourth observation only. Existing v16 unchanged; no timing, eating, unseen face features or world placement.'
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type in ('MESH','ARMATURE') or (o.type=='EMPTY' and o.empty_display_type!='IMAGE' and (o is marker or marker in [o.parent])):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Story22_SW_Lower_Outer_Chair.glb'),export_format='GLB',use_selection=True,export_animations=False,export_extras=True)
cam=bpy.data.cameras.new('Original-like rear three-quarter QA');co=bpy.data.objects.new(cam.name,cam);s.collection.objects.link(co)
t=Vector((0,0,.33));co.location=t+Vector((-.63,1.65,1.4));co.rotation_euler=(t-co.location).to_track_quat('-Z','Y').to_euler();cam.type='ORTHO';cam.ortho_scale=1.12;s.camera=co
s.world=bpy.data.worlds.new('Neutral exterior deck reference backdrop');s.world.color=(.28,.25,.24)
s.render.engine='BLENDER_WORKBENCH';s.display.shading.light='STUDIO';s.display.shading.color_type='MATERIAL';s.display.shading.background_type='WORLD';s.display.shading.show_cavity=True
s.render.resolution_x=760;s.render.resolution_y=760;s.render.resolution_percentage=100
(p/'slot.json').write_text(json.dumps({'slot':'southwest lower table outer side','v16_present_fixture_ids':['port_upper_left','port_upper_right','port_lower_inner'],'primary_HUD':['02:15',252],'primary_head':[43,295],'primary_support':[62,315],'secondary_HUD':['03:30',0],'secondary_support':[60,300]},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Story22_SW_Lower_Outer_Chair.blend'))
s.render.filepath=str(p/'Preview.png');bpy.ops.render.render(write_still=True)
