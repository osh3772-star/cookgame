import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='versus-moreish-mines-east-extra';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Moreish_Mines_original_gameplay_crop.png')); image.pack()
scale=.012; cx,cy=888,163
ref=bpy.data.objects.new('Versus_02m49_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=950*scale
ref.location=((475-cx)*scale,(cy-267.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('east_middle_across_beam',[848,164],(.35,.24,.095),(.48,.32,.14),(.068,.045,.024),False),('far_right_green_table',[933,166],(.24,.28,.095),(.47,.48,.14),(.046,.03,.019),False)]
forward=[Vector((.46,-.89,0)),Vector((.34,-.94,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='red-backed chair at green table; 02:49 Versus';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('versus-moreish-mines-east-extra_seat_markers.glb',markers)
def mat_for(name,col):
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*col,1);mat.use_nodes=True
 b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.78
 return mat

helmet_gold=mat_for('New QA helmet safety yellow',(.71,.44,.025))
helmet_brim=mat_for('New QA helmet brim',(.52,.27,.012))
def hard_hat(m, rig, head):
 n=20; verts=[]; faces=[]
 for rad,z in [(1,.846),(.96,.865),(.86,.893),(.75,.952),(.52,.994),(.13,1.025)]:
  for k in range(n):
   t=2*math.pi*k/n;verts.append((.246*rad*math.cos(t),-.035+.228*rad*math.sin(t),z))
 for k in range(5):
  for i in range(n):
   ni=(i+1)%n; faces.append((k*n+i,k*n+ni,(k+1)*n+ni,(k+1)*n+i))
 faces.extend((tuple(reversed(range(n))),tuple(range(5*n,6*n))))
 mesh=bpy.data.meshes.new(m.name+'__hat_mesh');mesh.from_pydata(verts,[],faces);mesh.update()
 for f in mesh.polygons:f.use_smooth=f.index not in (100,101);f.material_index=(1 if f.index<20 else 0)
 mesh.materials.append(helmet_gold);mesh.materials.append(helmet_brim)
 o=bpy.data.objects.new(m.name+'__yellow_mining_helmet',mesh);s.collection.objects.link(o);o.parent=rig
 g=o.vertex_groups.new(name=head.name);g.add(list(range(len(verts))),1,'REPLACE')
 mod=o.modifiers.new('Reuse exact head-bone skin','ARMATURE');mod.object=rig
 return o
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
 assets.extend(added);assets.append(hard_hat(m,a,h))
s.frame_set(1);export('versus-moreish-mines-east-extra_two_extra_diners.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
red=mat_for('QA chair curved red',(.55,.085,.035));wood=mat_for('QA support mining timber',(.30,.15,.071));green=mat_for('QA green runner',(.28,.47,.026));earth=mat_for('QA cave floor',(.245,.13,.060))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.018;mod.segments=3
 o.data.materials.append(material);return o
for m,front in zip(markers,forward):
 front=front.normalized(); along=Vector((-front.y,front.x,0)); yaw=math.atan2(along.y,along.x);xy=m.location.copy()
 box('QA only | red chair seat',xy+Vector((0,0,.125)),(.41,.36,.061),red,(0,0,yaw))
 box('QA only | red chair back proxy',xy-.175*front+Vector((0,0,.255)),(.42,.07,.315),red,(-.14,0,yaw))
 for x in (-.15,.15):
  for y in (-.13,.13):
   box('QA only | chair foot',xy+x*along+y*front+Vector((0,0,.042)),(.046,.05,.095),wood,(0,0,yaw))
 table=xy+.44*front
 box('QA only | distinct green table edge',table+Vector((0,0,.28)),(.52,.46,.06),green,(0,0,yaw))
 box('QA only | table foot',table+Vector((0,0,.13)),(.20,.21,.22),wood,(0,0,yaw))
box('QA only | cave floor',mid+Vector((0,-.18,-.063)),(2.54,1.72,.09),earth)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.28,-2.7,5))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.66;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Versus_Moreish_Mines_East_Diners_Addendum.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
