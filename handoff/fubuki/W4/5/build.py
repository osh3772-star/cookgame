import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='story-4-5-north-red-table';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Solo_02m40_original.jpg')); image.pack()
scale=.012; cx,cy=1033,101
ref=bpy.data.objects.new('Solo_02m40_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1280*scale
ref.location=((640-cx)*scale,(cy-360)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('west_table_left_pale_blue',[876,53],(.29,.32,.43),(.37,.36,.39),(.14,.08,.046),False),
 ('west_table_right_green',[954,56],(.27,.47,.16),(.29,.42,.21),(.038,.061,.086),False),
 ('east_table_mustard',[1207,154],(.63,.33,.08),(.49,.27,.09),(.10,.113,.128),False)]
forward=[Vector((1,0,0)),Vector((-1,0,0)),Vector((-.24,.97,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='individual dark seat beside red-top table; solo 02:40';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('story-4-5-north-red-table_seat_markers.glb',markers)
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
for act in list(bpy.data.actions):
 if not act.name.endswith('not_source_motion'):bpy.data.actions.remove(act)
s.frame_set(1);export('story-4-5-north-red-table_three_north_table_visitors.glb',markers+assets,True)

m0,m1,m2=(m.location for m in markers);mid=(m0+m2)*.5
seat=mat_for('QA black seating',(.072,.073,.084));red=mat_for('QA red seat table strip',(.61,.09,.036));black=mat_for('QA charcoal tabletop',(.046,.048,.054));green=mat_for('QA small potted plant',(.12,.33,.12));floor=mat_for('QA exterior floor',(.14,.127,.143))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name='QA only | '+name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.012;mod.segments=3
 o.data.materials.append(material);return o
for j,m in enumerate(markers):
 loc=m.location.copy();f=forward[j]
 box('dedicated seat '+m.name,loc+Vector((0,0,.134)),(.35,.34,.06),seat)
 box('chair back',loc-f*.145+Vector((0,0,.211)),(.075,.34,.25) if j<2 else (.34,.075,.25),seat)
 for x in (-.125,.125):
  for y in (-.12,.12):box('chair foot',loc+Vector((x,y,.055)),(.04,.04,.115),seat)
for center,yaw in [((m0+m1)*.5,math.pi/2),(m2+forward[2]*.40,0)]:
 box('separate black table',center+Vector((0,0,.330)),(.56,.23,.073),black,(0,0,yaw))
 box('red table strip',center+Vector((0,0,.373)),(.52,.118,.019),red,(0,0,yaw))
 box('table base',center+Vector((0,0,.151)),(.17,.15,.30),black)
 box('tiny table prop',center+Vector((0,0,.425)),(.053,.048,.087),green)
box('outdoor floor',mid-Vector((0,0,.055)),(5.0,2.12,.065),floor)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.012,-2.2,6))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=5.13;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=620;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Story_4-5_North_Table_Visitors.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
