import bpy, math, json
from pathlib import Path
from mathutils import Vector, Matrix
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='story-3-4-east-annex';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Solo_02m05_original.jpg')); image.pack()
scale=.012; cx,cy=1205,496
ref=bpy.data.objects.new('Solo_02m05_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1280*scale
ref.location=((640-cx)*scale,(cy-360)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('east_bench_upper_wizard',[1191,461],(.034,.072,.35),(.063,.12,.38),(.057,.037,.026),False),
 ('east_bench_lower_wizard',[1221,532],(.035,.095,.37),(.055,.13,.41),(.51,.32,.085),False)]
forward=[Vector((.921,.389,0)),Vector((.921,.389,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='two visible torso bases on one continuous outer-eastern wood bench; solo 02:05';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('story-3-4-east-annex_seat_markers.glb',markers)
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
 h=next(b for b in a.pose.bones if 'head' in b.name.lower())
 assets.extend(added)
 s.frame_set(1)
 hat=bpy.data.objects.new(ident+'__V29_HAT_REMOVABLE',hatmesh);s.collection.objects.link(hat)
 hat.parent=a;hat.parent_type='BONE';hat.parent_bone=h.name
 hat.matrix_basis=Matrix.Translation((0,.065,0)) @ Matrix.Rotation(-math.pi/2,4,'X')
 bpy.context.view_layer.update()
 if (hat.matrix_world.to_3x3()@Vector((0,0,1))).z<0: hat.matrix_basis=Matrix.Translation((0,.065,0)) @ Matrix.Rotation(math.pi/2,4,'X')
 assets.append(hat)
s.frame_set(1);export('story-3-4-east-annex_two_bench_wizards.glb',markers+assets)
m0,m1=(m.location for m in markers);mid=(m0+m1)*.5
seat=mat_for('Red wooden bench',(.32,.116,.077));dark=mat_for('dark trestle',(.165,.059,.041));tablemat=mat_for('QA reddish table timber',(.30,.131,.078));floor=mat_for('QA castle mezzanine floor',(.18,.146,.19));white=mat_for('QA ceramic',(.65,.65,.73))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded corners','BEVEL');mod.width=.015;mod.segments=3;o.data.materials.append(material);return o
f=forward[0];d=(m1-m0).normalized();yaw=math.atan2(f.y,f.x);rot=(0,0,yaw)
bench=[box('EastBench | continuous seat',mid+Vector((0,0,.135)),(.34,1.30,.06),seat,rot)]
for w in (-.48,.48):bench.append(box('EastBench | trestle',mid+d*w+Vector((0,0,.055)),(.27,.085,.11),dark,rot))
export('story-3-4-east-annex_bench_support.glb',bench)
t=mid+f*.52
box('QA only | plank floor',mid+f*.17-Vector((0,0,.054)),(1.75,1.72,.06),floor,rot)
box('QA only | separate table',t+Vector((0,0,.307)),(.46,1.33,.073),tablemat,rot)
for w in (-.51,.51):box('QA only | table trestle',t+d*w+Vector((0,0,.137)),(.36,.092,.272),dark,rot)
for m in markers:
 bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.087,depth=.015,location=m.location+f*.45+Vector((0,0,.359)))
 plate=bpy.context.object;plate.name='QA only | pale plate';plate.data.materials.append(white)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((.14,0,.29));c.location=target+Vector((2.6,-1.15,4.1))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.44;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=620;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Story_3-4_East_Bench_Wizards.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
