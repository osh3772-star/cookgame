import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='christmas-1-4';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/PS4_Christmas_Cracker_1-4_04m28.png')); image.pack()
scale=.012; cx,cy=1120,82
ref=bpy.data.objects.new('PS4_04m28_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('near_bench_dark_hair',[1095,61],(.24,.24,.27),(.74,.56,.11),(.075,.043,.028),False),('near_bench_orange_head',[1133,95],(.24,.29,.155),(.20,.32,.49),(.71,.36,.19),True)]
front=Vector((.667,.745,0)); along=Vector((.745,-.667,0)); angle=math.atan2(front.x,-front.y)
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);m.rotation_euler.z=angle;m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='near shared bench; 04:28 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('christmas-1-4_seat_markers.glb',markers)
def mat_for(name,col):
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*col,1);mat.use_nodes=True
 b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.78
 return mat

for idx,(m,row) in enumerate(zip(markers,rows)):
 ident,px,coat,collar,hair,bald=row
 colors={k:mat_for(ident+'_'+k,v) for k,v in [('coat',coat),('collar',collar),('head_color',hair)]}
 old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel_base.glb'));added=set(bpy.data.objects)-old
 a=next(o for o in added if o.type=='ARMATURE')
 assert len(a.data.bones)==16
 rig_root=a.parent;assert rig_root in added
 for o in list(added):
  q=o
  while q.parent:q=q.parent
  if q!=rig_root or (bald and 'Hair_cap' in o.name):
   added.remove(o);bpy.data.objects.remove(o,do_unlink=True)
 rig_root.parent=m;rig_root.scale*=.66
 for o in added:
  oldname=o.name
  o.name=ident+'__'+oldname.split('.')[0]
  if o.type=='MESH' and o.data.materials:
   k=None
   if any(x in oldname for x in ('sleeve','Jacket')):k='coat'
   if 'Collar' in oldname:k='collar'
   if 'Hair_cap' in oldname or (bald and 'Head' in oldname):k='head_color'
   if k:o.data.materials[0]=colors[k]
 a.animation_data_clear()
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());h.rotation_mode='XYZ'
 factor=-1 if idx else 1
 for f,degrees in [(1,0),(13,5*factor),(25,0),(37,-5*factor),(49,0)]:
  h.rotation_euler=(0,0,math.radians(degrees));h.keyframe_insert('rotation_euler',frame=f,group=h.name)
 for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
 a.animation_data.action.name=ident+'__QA_head_turn_not_source_motion'
 assets.extend(added)
s.frame_set(1);export('christmas-1-4_two_seated_diners.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
bench=mat_for('QA_support_warm_wood',(.42,.17,.049));dark=mat_for('QA_support_dark_wood',(.245,.077,.025));ice=mat_for('QA_preview_snow',(.22,.31,.45))
def box(name,loc,dims,material,yaw=0):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,yaw));o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.025;mod.segments=3
 o.data.materials.append(material);return o
yaw=math.atan2(along.y,along.x)
box('QA only | shared near bench',mid+Vector((0,0,.103)),(1.18,.32,.09),bench,yaw)
for x in (-.41,.41):
 box('QA only | bench foot',mid+x*along+Vector((0,0,.04)),(.10,.27,.10),dark,yaw)
for i,d in enumerate((.36,.49,.62)):
 box('QA only | table top',mid+d*front+Vector((0,0,.36)),(1.38,.128,.07),bench,yaw)
for x in (-.50,.50):
 box('QA only | table leg',mid+.5*front+x*along+Vector((0,0,.16)),(.09,.4,.34),dark,yaw)
box('QA only | snow display platform',mid+.27*front-Vector((0,0,.105)),(2.3,1.7,.16),ice,yaw)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+.23*front+Vector((0,0,.18));c.location=target-2.8*front+.38*along+Vector((0,0,4.6))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.35;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Christmas_Cracker_2018_1-4_Seated_Diners.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
