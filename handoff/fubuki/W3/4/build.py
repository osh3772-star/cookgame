import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='campfire-3-4-ne-raft';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Campfire_3-4_PS4_06m29_original.jpg')); image.pack()
scale=.018; cx,cy=1086,46
ref=bpy.data.objects.new('PS4_06m29_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[
 ('upper_table_single_blue',[1034,28],(.105,.22,.46),(.45,.43,.32),(.51,.43,.28),False),
 ('upper_table_pair_green',[1137,47],(.14,.34,.228),(.32,.45,.34),(.055,.084,.105),False),
 ('upper_table_pair_purple',[1116,67],(.34,.225,.473),(.45,.4,.43),(.63,.56,.38),True)]
forward=[Vector((.72,-.694,0)),Vector((-.72,.694,0)),Vector((-.72,.694,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='supported bench at upper NE raft picnic table; 06:29 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('campfire-3-4-ne-raft_seat_markers.glb',markers)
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
s.frame_set(1);export('campfire-3-4-ne-raft_three_NE_raft_diners.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
wood=mat_for('QA raft table timber',(.365,.43,.51)); trim=mat_for('QA raft timber underside',(.24,.29,.335)); deck=mat_for('QA cool gray-blue raft boards',(.30,.36,.405));gold=mat_for('QA lantern warm pane',(.64,.43,.12))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.012;mod.segments=3
 o.data.materials.append(material);return o
a,b,c=(m.location for m in markers)
along=(c-b).normalized();f=forward[0].normalized();yaw=math.atan2(along.y,along.x)
right=(b+c)/2
for loc, L in [(a,.64),(right,.96)]:
 box('QA only | picnic bench seat',loc+Vector((0,0,.123)),(L,.362,.068),wood,(0,0,yaw))
 for sign in (-1,1):
  box('QA only | paired bench support',loc+sign*(L*.30)*along+Vector((0,0,.051)),(.10,.28,.111),trim,(0,0,yaw))
table=(a+right)/2
for i in (-1,0,1):
 box('QA only | upper table slat',table+i*.133*f+Vector((0,0,.335)),(1.0,.129,.069),wood,(0,0,yaw))
for sign in (-1,1):
 box('QA only | upper table foot',table+sign*.33*along+Vector((0,0,.163)),(.113,.25,.316),trim,(0,0,yaw))
box('QA only | tabletop lantern',table+Vector((0,0,.427)),(.112,.102,.115),gold,(0,0,yaw))
box('QA only | lantern cap',table+Vector((0,0,.492)),(.130,.119,.032),trim,(0,0,yaw))
for i in range(8):
 box('QA only | local NE raft timber',table+(i-3.5)*.235*along-Vector((0,0,.062)),(.232,2.07,.078),deck,(0,0,yaw))
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.012,-2.2,6))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=3.38;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=620;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Campfire_3-4_NE_Raft_Picnic_Diners.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
