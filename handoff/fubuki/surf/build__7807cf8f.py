import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='surf-1-3-sw-aqua';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/OC2_Coop_01m39_original.jpg')); image.pack()
scale=.012; cx,cy=195,372
ref=bpy.data.objects.new('OC2_Coop_01m39_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=640*scale
ref.location=((320-cx)*scale,(cy-240)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('sw_table_west_orange_hair',[156,373],(.22,.54,.51),(.48,.69,.64),(.61,.29,.055),False),
 ('sw_table_east_purple',[234,368],(.33,.16,.39),(.39,.24,.48),(.13,.071,.044),False),
 ('sw_table_south_lime',[189,395],(.45,.61,.09),(.52,.71,.15),(.045,.078,.098),False)]
forward=[Vector((1,0,0)),Vector((-1,0,0)),Vector((.11,.994,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='individual aqua chair beside SW table; original 01:39';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('surf-1-3-sw-aqua_seat_markers.glb',markers)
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
s.frame_set(1);export('surf-1-3-sw-aqua_three_sw_aqua_visitors.glb',markers+assets,True)

m0,m1,m2=(m.location for m in markers);mid=(m0+m1)*.5+Vector((0,.09,0))
seat=mat_for('QA aqua seat',(.12,.48,.65));red=mat_for('QA red seat table strip',(.61,.09,.036));black=mat_for('QA blue table',(.12,.53,.67));green=mat_for('QA small potted plant',(.12,.33,.12));floor=mat_for('QA deck floor',(.60,.52,.35))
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
box('aqua picnic table',mid+Vector((0,0,.330)),(.49,.54,.076),black)
box('table base',mid+Vector((0,0,.151)),(.18,.19,.30),black)
cyan=mat_for('QA small plate',(.21,.47,.66));juice=mat_for('QA red cup',(.71,.13,.081));yellow=mat_for('QA tabletop yellow graphic',(.79,.61,.12))
for j,off in enumerate(((-.12,.12,.392),(.13,.10,.389),(.015,-.12,.386))):
 bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.064 if j else .039,depth=.025,location=mid+Vector(off))
 q=bpy.context.object;q.name='QA only | tabletop color prop';q.data.materials.append([juice,cyan,yellow][j])
box('outdoor floor',mid-Vector((0,0,.055)),(1.83,1.56,.065),floor)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.012,-2.2,6))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.49;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=620;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Surf_1-3_SW_Aqua_Table_Visitors.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
