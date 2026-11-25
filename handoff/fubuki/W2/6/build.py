import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='story-2-6-ne-ledges';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/OC2_Solo_02m57_original.jpg')); image.pack()
scale=.012; cx,cy=1106,62
ref=bpy.data.objects.new('Solo_02m57_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1280*scale
ref.location=((640-cx)*scale,(cy-360)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('west_table_blue_miner',[1012,49],(.215,.230,.32),(.17,.27,.31),(.23,.105,.058),False),('east_table_red_miner',[1203,72],(.43,.106,.108),(.36,.12,.11),(.16,.10,.059),False)]
forward=[Vector((-.98,.20,0)),Vector((.985,-.17,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='individual red upholstered chair at one of two NE ledge tables; original 02:57 solo';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('story-2-6-ne-ledges_seat_markers.glb',markers)
def mat_for(name,col):
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*col,1);mat.use_nodes=True
 b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.78
 return mat

helmet_gold=mat_for('New QA helmet safety yellow',(.82,.57,.055))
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
 # Front-to-back central ridge, independently readable in the close original.
 for k in range(11):
  y=-.185+k*.032
  z=.891+.14*math.sqrt(max(0,1-((y+.035)/.18)**2))
  verts.extend([(-.013,y,z-.008),(.013,y,z-.008),(.010,y,z+.010),(-.010,y,z+.010)])
 base=6*n
 for k in range(10):
  for v in range(4):
   w=(v+1)%4;j=base+4*k
   faces.append((j+v,j+w,j+4+w,j+4+v))
 faces.extend((tuple(range(base+3,base-1,-1)),tuple(range(base+40,base+44))))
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
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());h.rotation_mode='XYZ'
 factor=-1 if idx else 1
 for f,degrees in [(1,0),(13,5*factor),(25,0),(37,-5*factor),(49,0)]:
  h.rotation_euler=(0,0,math.radians(degrees));h.keyframe_insert('rotation_euler',frame=f,group=h.name)
 for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
 a.animation_data.action.name=ident+'__QA_head_turn_not_source_motion'
 assets.extend(added);assets.append(hard_hat(m,a,h))
for act in list(bpy.data.actions):
 if not act.name.endswith('not_source_motion'):bpy.data.actions.remove(act)
s.frame_set(1);export('story-2-6-ne-ledges_two_miner_visitors.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
red=mat_for('QA upholstered muted red',(.51,.075,.053));dark=mat_for('QA dark curved chair back',(.23,.056,.037));green=mat_for('QA green table cover',(.32,.57,.095)); floor=mat_for('QA ochre mine floor',(.42,.28,.134));white=mat_for('QA ceramic',(.78,.76,.67))
def box(name,loc,dims,rot,mat,width=.034):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,rot));o=bpy.context.object;o.name='QA only | '+name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded edge','BEVEL');mod.width=width;mod.segments=4;o.data.materials.append(mat)
f=forward[0].normalized();yaw=math.atan2(f.y,f.x)
for m,fw in zip(markers,forward):
 f2=fw.normalized(); loc=m.location.copy()
 box('red chair support '+m.name,loc+Vector((0,0,.128)),(.38,.38,.071),yaw,red)
 box('curved upholstered chair back',loc-f2*.16+Vector((0,0,.208)),(.079,.35,.25),yaw,dark)
for m,fw in zip(markers,forward):
 center=m.location+fw.normalized()*.49
 box('green ledge table '+m.name,center+Vector((0,0,.315)),(.45,.49,.065),yaw,green)
 box('separate ledge preview '+m.name,m.location+fw.normalized()*.19-Vector((0,0,.058)),(1.48,1.08,.06),0,floor)
 box('small table lantern '+m.name,center+Vector((0,0,.406)),(.115,.09,.116),yaw,white)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.07,-2.2,5))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=4.48;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Story_2-6_NE_Ledge_Miners.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
