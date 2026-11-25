import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='suns-out-1-5';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/PS4_Suns_Out_1-5_03m58.png')); image.pack()
scale=.012; cx,cy=172,158
ref=bpy.data.objects.new('PS4_03m58_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('northwest_left_bald',[143,158],(.45,.15,.32),(.65,.22,.43),(.72,.36,.09),True),('northwest_right_brown_hair',[201,155],(.25,.28,.23),(.39,.42,.29),(.395,.155,.017),False)]
forward=[Vector((.39,-.92,0)),Vector((-.94,-.342,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='individual blue exterior seat; 03:58 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('suns-out-1-5_seat_markers.glb',markers)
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
s.frame_set(1);export('suns-out-1-5_two_seated_visitors.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
blue=mat_for('QA support canvas blue',(.02,.17,.56));blue_edge=mat_for('QA support blue piping',(.035,.29,.74));frame=mat_for('QA support dark frame',(.043,.059,.075));wood=mat_for('QA support deck wood',(.39,.21,.10))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.012;mod.segments=3
 o.data.materials.append(material);return o
for m,front in zip(markers,forward):
 front.normalize(); along=Vector((-front.y,front.x,0)); yaw=math.atan2(along.y,along.x)
 xy=m.location.copy()
 # Pads separately support the original seated hip height; all chair geometry is approximate and QA-only.
 box('QA only | blue chair seat '+m.name,xy+.025*front+Vector((0,0,.125)),(.41,.36,.060),blue,(0,0,yaw))
 box('QA only | blue chair back '+m.name,xy-.175*front+Vector((0,0,.25)),(.42,.06,.31),blue_edge,(-.23,0,yaw))
 for x in (-.21,.21):
  box('QA only | side piping',xy+x*along+Vector((0,0,.145)),(.03,.34,.035),blue_edge,(0,0,yaw))
 for x in (-.15,.15):
  for y in (-.13,.13):
   box('QA only | chair foot',xy+x*along+y*front+Vector((0,0,.04)),(.046,.05,.095),frame,(0,0,yaw))
for i in range(8):
 box('QA only | deck board',mid+Vector(((i-3.5)*.23,0,-.061)),(.224,2.15,.075),wood)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.28,-2.7,5))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.08;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Suns_Out_2020_1-5_Seated_Visitors.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
