import bpy, math, json
from pathlib import Path
from mathutils import Vector, Matrix
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='story-5-4-north-picnic';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Solo_02m19_original.jpg')); image.pack()
scale=.012; cx,cy=583,44
ref=bpy.data.objects.new('Solo_02m19_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1280*scale
ref.location=((640-cx)*scale,(cy-360)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('north_west_gray_beard',[533,43],(.06,.13,.42),(.10,.16,.34),(.76,.63,.52),True),
 ('north_east_yellow_hair',[633,42],(.06,.13,.42),(.11,.16,.39),(.72,.49,.09),False)]
forward=[Vector((1,0,0)),Vector((-1,0,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='visible red wood side bench at north picnic table; solo 02:19';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('story-5-4-north-picnic_seat_markers.glb',markers)
def mat_for(name,col):
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*col,1);mat.use_nodes=True
 b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.78
 return mat

def material(name,color):
 m=bpy.data.materials.new(name);m.diffuse_color=color;m.use_nodes=True;m.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=color
 return m
blue=material('V29 silhouette | cobalt cloth APPROX',(.017,.075,.30,1))
band=material('V29 silhouette | dusky blue seam APPROX',(.055,.15,.47,1))
verts=[];faces=[];mats=[];N=32
rings=[(0,.30,.245,0),(.025,.32,.26,0),(.057,.301,.244,0),(.065,.215,.185,0),(.095,.194,.169,0),(.127,.18,.158,0),(.215,.135,.12,.014),(.306,.079,.077,.054),(.388,.036,.042,.106),(.413,.009,.009,.157)]
for z,rx,ry,x in rings:
 for i in range(N):
  a=2*math.pi*i/N;verts.append((x+rx*math.cos(a),ry*math.sin(a),z))
faces.append(tuple(reversed(range(N))));mats.append(0)
for j in range(len(rings)-1):
 for i in range(N):
  ni=(i+1)%N;faces.append((j*N+i,j*N+ni,(j+1)*N+ni,(j+1)*N+i));mats.append(1 if j in (3,4) else 0)
faces.append(tuple(range((len(rings)-1)*N,len(rings)*N)));mats.append(0)
hatmesh=bpy.data.meshes.new('V29_Pointed_Hat_APPROX_shared_mesh');hatmesh.from_pydata(verts,[],faces);hatmesh.materials.append(blue);hatmesh.materials.append(band)
for poly,mat in zip(hatmesh.polygons,mats): poly.material_index=mat;poly.use_smooth=True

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
   if "Hair_cap" in oldname:
    o.data=o.data.copy();center=sum((v.co for v in o.data.vertices),Vector())/len(o.data.vertices)
    for v in o.data.vertices:v.co=center+.84*(v.co-center)
 a.animation_data_clear()
 if bald:
  # This beard is a read of the visible pale silhouette, not an original mesh.
  h0=next(b for b in a.pose.bones if 'head' in b.name.lower())
  bpy.context.view_layer.update()
  bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=8,radius=1)
  beard=bpy.context.object;beard.name=ident+'__pale_beard'
  beard.parent=a;beard.location=(0,-.189,.684);beard.scale=(.125,.062,.110)
  beard.data.materials.append(mat_for('QA muted white beard',(.60,.66,.65)))
  g=beard.vertex_groups.new(name=h0.name);g.add(list(range(len(beard.data.vertices))),1,'REPLACE')
  bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
  mod=beard.modifiers.new('Head weighted beard','ARMATURE');mod.object=a
  assets.append(beard)
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());h.rotation_mode='XYZ'
 factor=-1 if idx else 1
 for f,degrees in [(1,0),(13,5*factor),(25,0),(37,-5*factor),(49,0)]:
  h.rotation_euler=(0,0,math.radians(degrees));h.keyframe_insert('rotation_euler',frame=f,group=h.name)
 for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
 a.animation_data.action.name=ident+'__QA_head_turn_not_source_motion'
 assets.extend(added)
 s.frame_set(1)
 hat=bpy.data.objects.new(ident+'__V29_HAT_REMOVABLE',hatmesh);s.collection.objects.link(hat)
 hat.parent=a;hat.parent_type='BONE';hat.parent_bone=h.name
 hat.matrix_basis=Matrix.Translation((0,.065,0)) @ Matrix.Rotation(-math.pi/2,4,'X')
 bpy.context.view_layer.update()
 if (hat.matrix_world.to_3x3()@Vector((0,0,1))).z<0: hat.matrix_basis=Matrix.Translation((0,.065,0)) @ Matrix.Rotation(math.pi/2,4,'X')
 assets.append(hat)
for act in list(bpy.data.actions):
 if not act.name.endswith('not_source_motion'):bpy.data.actions.remove(act)
s.frame_set(1);export('story-5-4-north-picnic_two_north_picnic_wizards.glb',markers+assets,True)

m0,m1=(m.location for m in markers);mid=(m0+m1)*.5
seat=mat_for('QA reddish bench timber',(.38,.135,.083));red=mat_for('QA red seat table strip',(.61,.09,.036));black=mat_for('QA reddish table timber',(.45,.148,.093));green=mat_for('QA small potted plant',(.12,.33,.12));floor=mat_for('QA castle mezzanine floor',(.20,.141,.18))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name='QA only | '+name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded preview corners','BEVEL');mod.width=.012;mod.segments=3
 o.data.materials.append(material);return o
for j,m in enumerate(markers):
 loc=m.location.copy();f=forward[j]
 box('dedicated seat '+m.name,loc+Vector((0,0,.134)),(.33,.72,.06),seat)
 for x in (-.125,.125):
  for y in (-.12,.12):box('chair foot',loc+Vector((x,y,.055)),(.04,.04,.115),seat)
for center,yaw in [(mid,0)]:
 box('separate black table',center+Vector((0,0,.330)),(.45,.49,.073),black,(0,0,yaw))
 white=mat_for('QA ceramics',(.67,.63,.68))
 for dx in (-.115,.115):
  bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.09,depth=.012,location=center+Vector((dx,0,.374)))
  plate=bpy.context.object;plate.name='QA only | white plate';plate.data.materials.append(white)
box('outdoor floor',mid-Vector((0,0,.055)),(2.25,1.39,.065),floor)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.82,-2.8,4.8))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.76;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=620;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Story_5-4_North_Picnic_Wizards.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
