import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='campfire-3-3-far-north';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/PS4_03m58_original.jpg')); image.pack()
scale=.012; cx,cy=366,97
ref=bpy.data.objects.new('PS4_03m58_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('far_north_near_green_visitor',[366,97],(.12,.27,.16),(.20,.31,.22),(.76,.56,.49),True)]
forward=[Vector((-.42,.907,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='visible body-to-wood bench contact at far north table; 03:58 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('campfire-3-3-far-north_seat_markers.glb',markers)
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
  if q!=rig_root or ('Hair_cap' in o.name):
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
 for act in list(bpy.data.actions):bpy.data.actions.remove(act)
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());h.rotation_mode='XYZ'
 factor=-1 if idx else 1
 for f,degrees in [(1,0),(13,5*factor),(25,0),(37,-5*factor),(49,0)]:
  h.rotation_euler=(0,0,math.radians(degrees));h.keyframe_insert('rotation_euler',frame=f,group=h.name)
 for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
 a.animation_data.action.name=ident+'__QA_head_turn_not_source_motion'
 assets.extend(added)
s.frame_set(1);export('campfire-3-3-far-north_bench_visitor.glb',markers+assets,True)

mid=markers[0].location.copy()
red=mat_for('QA weathered timber',(.31,.16,.107));dark=mat_for('QA timber foot',(.20,.10,.064));green=mat_for('QA plank tabletop',(.36,.212,.136)); floor=mat_for('QA forest ground',(.20,.255,.18));white=mat_for('QA lantern glow',(.71,.522,.178))
def box(name,loc,dims,rot,mat,width=.034):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,rot));o=bpy.context.object;o.name='QA only | '+name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded edge','BEVEL');mod.width=width;mod.segments=4;o.data.materials.append(mat)
f=forward[0].normalized();yaw=math.atan2(f.y,f.x)
box('near split wood bench',mid+Vector((0,0,.128)),(.35,.95,.071),yaw,red)
for dx in (-.31,.31):
 seat_along=Vector((-f.y,f.x,0));box('bench timber support',mid+dx*seat_along+Vector((0,0,.052)),(.26,.09,.105),yaw,dark)
table=mid+f*.49
box('far north plank table',table+Vector((0,0,.315)),(.46,.94,.065),yaw,green)
box('floor',mid+f*.15-Vector((0,0,.058)),(1.75,1.35,.06),0,floor)
bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.069,depth=.127,location=table+Vector((-.10,0,.411)))
plate=bpy.context.object;plate.name='QA only | lantern';plate.data.materials.append(white)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.07,-2.2,5))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.62;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Campfire_3-3_Far_North_Bench_Visitor.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
