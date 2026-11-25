import bpy,json,math
from mathutils import Vector
from pathlib import Path
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='versus-gourmet-galaxy';s.render.fps=24;s.frame_start=1;s.frame_end=49
spec=[('north_table_purple',(163,31),'purple',(-.07,-.998)),('north_table_green',(166,64),'green',(.08,.997)),('west_table_east_purple',(144,93),'purple',(-.99,.14))]
cx,cy,pxscale=149,63,.022
refimg=bpy.data.images.load(str(D/'evidence/Gourmet_Galaxy_gameplay_crop.png'));refimg.pack()
ref=bpy.data.objects.new('Packed source HUD 03m27',None);s.collection.objects.link(ref)
ref.name='Packed source HUD 03m27';ref.empty_display_type='IMAGE';ref.data=refimg;ref.empty_display_size=950*pxscale
ref.location=((475-cx)*pxscale,(cy-267.5)*pxscale,-.025);ref.hide_render=True
marks=[];diner_objects=[];qa_chairs=[]
def imp(path):
 old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(D/'reuse'/path))
 return set(bpy.data.objects)-old
def empty(name,parent=None):
 o=bpy.data.objects.new(name,None);s.collection.objects.link(o);o.parent=parent;return o
for i,(name,(x,y),tone,(dx,dy)) in enumerate(spec):
 m=empty(name);m.location=((x-cx)*pxscale,(cy-y)*pxscale,0);m.empty_display_size=.10
 m['pixel_xy']=[x,y];m['tone']=tone;m['scope']='approximate visible torso/chair alignment, not engine seat anchor'
 marks.append(m)
 ang=math.atan2(dx,-dy)
 added=imp(f'alien-diner-{tone}-v33.glb')
 rig=next(o for o in added if o.type=='ARMATURE')
 rig.name=name+'__v33_rig';rig.parent=m;rig.rotation_mode='XYZ';rig.rotation_euler.z=ang;rig.scale=(.80,)*3
 assert len(rig.data.bones)==5
 meshes=[o for o in added if o.type=='MESH' and o.parent==rig and any(md.type=='ARMATURE' and md.object==rig for md in o.modifiers)]
 assert len(meshes)==23
 for o in added-{rig,*meshes}:bpy.data.objects.remove(o,do_unlink=True)
 for o in meshes:o.name=name+'__'+o.name
 diner_objects.extend([rig,*meshes])
 h=rig.pose.bones['head'];h.rotation_mode='XYZ'
 for fr,a in ((1,0),(13,4*(-1 if i%2 else 1)),(25,0),(37,-4*(-1 if i%2 else 1)),(49,0)):
  h.rotation_euler.z=math.radians(a);h.keyframe_insert(data_path='rotation_euler',frame=fr,group='head')
 act=rig.animation_data.action;act.name=name+'__QA_head_not_source_motion'
 chair_meshes=imp('alien-chair-approx-v33.glb')
 chair=empty(name+'__QA_chair',m);chair.scale=(.80,)*3;chair.rotation_euler.z=ang
 assert len(chair_meshes)==8 and all(o.type=='MESH' for o in chair_meshes)
 for o in chair_meshes:
  o.parent=chair;o.name=name+'__QA_'+o.name;qa_chairs.append(o)
def export(n,objects,anim):
 bpy.ops.object.select_all(action='DESELECT')
 for o in objects:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(D/n),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)
s.frame_set(1)
export('versus-gourmet-galaxy_northwest_markers.glb',marks,False)
export('versus-gourmet-galaxy_northwest_diners.glb',marks+diner_objects,True)
def material(n,rgb):
 m=bpy.data.materials.new(n);m.diffuse_color=(*rgb,1);return m
cloth=material('QA only ivory drape',(.78,.74,.68));plate=material('QA only plate',(.88,.85,.78));surface=material('QA only red island base',(.46,.065,.089));body=material('QA only dark support',(.30,.23,.26))
def cube(n,p,d,m,w=.02):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.name='QA only | '+n;o.dimensions=d
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('Edge soften','BEVEL');mod.width=w;mod.segments=3;o.data.materials.append(m);return o
def table(n,p,d):
 x,y=p
 cube(n+' table', (x,y,.315), (*d,.08),cloth)
 cube(n+' table plinth', (x,y,.13), (d[0]*.62,d[1]*.62,.25),body)
 bpy.ops.mesh.primitive_cylinder_add(vertices=28,radius=.055,depth=.012,location=(x,y,.363))
 o=bpy.context.object;o.name='QA only | '+n+' plate';o.data.materials.append(plate)
 w,l=d
 for sg in (-1,1):
  cube(n+' drape edge',(x+sg*(w/2-.01),y,.251),(.027,l,.135),cloth,.012)
A,B,C=(m.location for m in marks)
table('NW back',((A.x+B.x)/2,(A.y+B.y)/2),(.48,.32))
table('NW front',(C.x-.34,C.y+.045),(.42,.36))
cube('red ground plane',(-.07,.02,-.07),(1.9,2.2,.11),surface,.10)
cam=bpy.data.objects.new('QA overview camera',bpy.data.cameras.new('QA overhead'));s.collection.objects.link(cam)
focus=Vector((-.04,.03,.19));cam.location=focus+Vector((.70,-2.7,5))
cam.rotation_euler=(focus-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=3.53;s.camera=cam
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=630;s.render.resolution_percentage=100
s.render.filepath=str(D/'fixture_preview.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Overcooked2_Versus_Gourmet_Galaxy_Northwest_Alien_Diners.blend'),compress=True)
bpy.ops.render.render(write_still=True)
