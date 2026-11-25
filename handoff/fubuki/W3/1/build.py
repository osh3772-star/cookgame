import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='campfire-3-1-north-hearth';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Campfire_3-1_PS4_04m30_original.jpg')); image.pack()
scale=.012; cx,cy=868,43
ref=bpy.data.objects.new('PS4_04m30_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('campfire_west_pale_blue',[813,39],(.090,.192,.40),(.224,.423,.342),(.83,.647,.405),True),('campfire_southeast_dark_purple',[923,55],(.361,.151,.261),(.238,.383,.30),(.057,.076,.146),False)]
forward=[Vector((.98,.20,0)),Vector((-.81,.58,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='split-log bench at upper hearth; 04:30 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('campfire-3-1-north-hearth_seat_markers.glb',markers)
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
s.frame_set(1);export('campfire-3-1-north-hearth_campfire_visitors.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
bark=mat_for('QA dark log bark',(.26,.10,.056)); endwood=mat_for('QA log cutting',(.57,.35,.22)); snow=mat_for('QA campsite ground',(.346,.228,.185)); stone=mat_for('QA pale fire ring stones',(.36,.32,.27)); embers=mat_for('QA static hearth base',(.54,.18,.046))
def cylinder(name,loc,r,depth,mat):
 bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=r,depth=depth,location=loc);o=bpy.context.object;o.name='QA only | '+name;o.data.materials.append(mat)
 mod=o.modifiers.new('round edge','BEVEL');mod.width=.013;mod.segments=3;return o
for idx,m in enumerate(markers):
 p0=m.location.copy(); ax=Vector((.045,.999,0)) if idx==0 else Vector((.615,.788,0))
 yaw=math.atan2(ax.y,ax.x)
 def beam(name,loc,dim,mat):
  bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,yaw));o=bpy.context.object;o.name='QA only | '+name;o.dimensions=dim
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
  mod=o.modifiers.new('rounded timber silhouette','BEVEL');mod.width=.033;mod.segments=4;o.data.materials.append(mat)
 seat=p0-ax*.16
 beam('split-log rounded bark shell',seat+Vector((0,0,.082)),(.79,.39,.14),bark)
 beam('pale exposed split-log bench top',seat+Vector((0,0,.147)),(.73,.309,.035),endwood)
 for z in (-.27,.27):
  beam('bench end resting support',seat+z*ax+Vector((0,0,.032)),(.10,.32,.076),bark)

h=mid+Vector((.014,.37,0))
cylinder('cold static campfire footprint',h+Vector((0,0,.008)),.248,.018,embers)
for i in range(10):
 ang=2*math.pi*i/10
 q=h+Vector((.25*math.cos(ang),.25*math.sin(ang),.052))
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=.073,location=q);o=bpy.context.object;o.name='QA only | uneven hearth stone';o.scale=(1,.86,.62);o.data.materials.append(stone)
for i,rot in enumerate((.43,-.54)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=h+Vector((0,0,.036+i*.03)),rotation=(0,0,rot))
 o=bpy.context.object;o.name='QA only | fixed firewood';o.scale=(.31,.061,.034);o.data.materials.append(bark)
bpy.ops.mesh.primitive_cylinder_add(vertices=56,radius=1.28,depth=.06,location=mid+Vector((0,.11,-.063)));o=bpy.context.object;o.name='QA only | earth bearing';o.scale.y=.78;o.data.materials.append(snow)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.07,-2.2,5))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=3.02;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Campfire_3-1_North_Hearth_Visitors.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
