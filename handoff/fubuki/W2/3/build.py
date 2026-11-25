import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='campfire-2-3';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Campfire_2-3_PS4_03m59_original.jpg')); image.pack()
scale=.015; cx,cy=690,90
ref=bpy.data.objects.new('PS4_03m59_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[
 ('west_bench_orange',[505,75],(.43,.135,.182),(.59,.35,.24),(.64,.235,.071),False),
 ('west_bench_dark',[488,111],(.202,.31,.135),(.485,.48,.26),(.052,.047,.055),False),
 ('east_bench_light',[861,68],(.285,.35,.13),(.435,.49,.19),(.65,.38,.20),True),
 ('east_bench_dark',[889,108],(.46,.13,.086),(.41,.49,.18),(.065,.046,.046),False)]
forward=[Vector((-.905,.426,0)),Vector((-.905,.426,0)),Vector((.819,.573,0)),Vector((.819,.573,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='wooden picnic bench; 03:59 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('campfire-2-3_seat_markers.glb',markers)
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
s.frame_set(1);export('campfire-2-3_four_north_picnic_diners.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
wood=mat_for('QA picnic timber',(.32,.166,.087)); trim=mat_for('QA picnic timber underside',(.24,.116,.051)); earth=mat_for('QA mossy clearing',(.16,.24,.13));gold=mat_for('QA lantern warm pane',(.64,.42,.118))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.012;mod.segments=3
 o.data.materials.append(material);return o
for pair in (0,2):
 a,b=(m.location for m in markers[pair:pair+2])
 along=(b-a).normalized(); lateral=forward[pair].normalized(); cen=(a+b)/2; yaw=math.atan2(along.y,along.x)
 box('QA only | common bench seat',cen+Vector((0,0,.124)),(1.02,.365,.066),wood,(0,0,yaw))
 for sgn in (-1,1):
  box('QA only | shared wooden bench foot',cen+sgn*.35*along+Vector((0,0,.052)),(.113,.274,.113),trim,(0,0,yaw))
 table=cen+.44*lateral
 for k in (-1,0,1):
  box('QA only | separate picnic table slat',table+k*.112*lateral+Vector((0,0,.336)),(.97,.108,.069),wood,(0,0,yaw))
 for sgn in (-1,1):
  box('QA only | picnic table pedestal',table+sgn*.32*along+Vector((0,0,.164)),(.113,.28,.316),trim,(0,0,yaw))
 box('QA only | table lantern',table+Vector((0,0,.439)),(.104,.104,.14),gold,(0,0,yaw))
 box('QA only | mossy ground',cen+.19*lateral-Vector((0,0,.062)),(1.61,1.45,.077),earth,(0,0,yaw))
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.012,-2.2,6))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=7.9;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=1220;s.render.resolution_y=420;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Campfire_2-3_North_Picnic_Diners.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
