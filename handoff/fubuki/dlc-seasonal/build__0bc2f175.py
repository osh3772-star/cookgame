import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='moon-harvest-1-1';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/1-1_20201114175203.png')); image.pack()
scale=.012; cx,cy=319,59
ref=bpy.data.objects.new('PS4_03m30_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('north_navy_hair',[319,59],(.28,.20,.075),(.45,.31,.078),(.044,.053,.10),False)]
forward=[Vector((.48,.876,0)).normalized()]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='north fence red-backed chair; 03:30 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('moon-harvest-1-1_seat_markers.glb',markers)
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
for action in list(bpy.data.actions):
 if 'not_source_motion' not in action.name:bpy.data.actions.remove(action)
s.frame_set(1);export('moon-harvest-1-1_north_seated_diner.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
red=mat_for('QA support chair red',(.46,.085,.052)); gold=mat_for('QA support ochre wood',(.43,.225,.065)); floor=mat_for('QA courtyard tile',(.28,.17,.133)); cloth=mat_for('QA table runner red',(.46,.11,.054))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.016;mod.segments=3
 o.data.materials.append(material);return o
for m,front in zip(markers,forward):
 along=Vector((-front.y,front.x,0));yaw=math.atan2(along.y,along.x);xy=m.location.copy()
 box('QA only | red seat',xy+Vector((0,0,.125)),(.39,.34,.055),red,(0,0,yaw))
 box('QA only | curved-back proxy',xy-.16*front+Vector((0,0,.26)),(.37,.053,.31),red,(-.16,0,yaw))
 for x in (-.14,.14):
  for y in (-.113,.113):
   box('QA only | chair foot',xy+x*along+y*front+Vector((0,0,.043)),(.045,.05,.102),gold,(0,0,yaw))
for ix,jx in [(0,None)]:
 a=markers[ix].location;f=forward[ix]; yaw=math.atan2(f.y,f.x)
 center=(a+markers[jx].location)/2 if jx else a+.37*f
 box('QA only | table',center+Vector((0,0,.28)),(.36,.48,.06),gold,(0,0,yaw))
 box('QA only | table runner',center+Vector((0,0,.317)),(.39,.21,.016),cloth,(0,0,yaw))
 box('QA only | table support',center+Vector((0,0,.135)),(.16,.20,.27),gold,(0,0,yaw))
for x in range(5):
 for y in range(5):
  box('QA only | courtyard tile',mid+Vector(((x-2)*.41,(y-2)*.40,-.066)),(.398,.388,.08),floor)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,.06,.18));c.location=target+Vector((.04,-2,6))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=1.88;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Moon_Harvest_2020_1-1_North_Seated_Diner.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
