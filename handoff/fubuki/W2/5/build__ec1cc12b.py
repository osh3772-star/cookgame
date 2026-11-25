import bpy, math, hashlib
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent
A=P.parent/'story25_north_mining_table/artifact/Overcooked2_Story_2-5_North_Mining_Table.blend'
bpy.ops.wm.open_mainfile(filepath=str(A))
s=bpy.context.scene
s.name='Story 2-5 | green miner wood bench | alternative'
s.frame_set(1)
m=bpy.data.objects['north_near_green_miner']
def root(o):
 while o.parent:o=o.parent
 return o
for o in list(s.objects):
 if root(o)!=m or any(q in o.name for q in ('femur','shin','Shoe','_Eye','_Mouth','_Nose')):
  bpy.data.objects.remove(o,do_unlink=True)
for a in bpy.data.actions:bpy.data.actions.remove(a)
m.name='Variant_Near_Green_Miner_Only'
m.location=(0,0,0)
m['pixel_xy']=[745,116]
m['evidence']='Independent original Story 2-5 01:28/458, separate plain wood bench'
m['nonadditive']=True
m['coordinates']='visual proxy only, not game coordinates'
a=next(o for o in s.objects if o.type=='ARMATURE')
a.animation_data_clear()
assert len(a.data.bones)==16 and not a.animation_data
def mat(n,c):
 M=bpy.data.materials.new(n);M.diffuse_color=(*c,1);M.use_nodes=True
 b=M.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.82
 return M
wood=mat('Bench | warm dark wood',(.25,.089,.036))
edge=mat('Bench | visible dark front edge',(.105,.036,.016))
def box(n,loc,d,materials,w):
 yaw=math.radians(-23)
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=(0,0,yaw))
 o=bpy.context.object;o.name=n;o.dimensions=d
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 for mat_ in materials:o.data.materials.append(mat_)
 for f in o.data.polygons:f.material_index=(1 if len(materials)>1 and f.normal.z<.5 else 0)
 mod=o.modifiers.new('Soft observed border','BEVEL');mod.width=w;mod.segments=3
 return o
bpy.context.view_layer.update()
j=next(o for o in s.objects if o.name.endswith('_Jacket'))
def coords(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());t=e.to_mesh()
 out=[e.matrix_world@v.co for v in t.vertices];e.to_mesh_clear();return out
z=min(v.z for v in coords(j))
bench=box('Variant_Wood_Bench_visible_slab',(0,-.025,z-.038-.003),(.97,.30,.076),[wood,edge],.015)
bench['evidence_bounds_approx']=[708,104,783,141]
bench['underbody_joinery']='not modeled'
img=bpy.data.images.load(str(P/'evidence/Independent_01m28_variant_original.jpg'),check_existing=False);img.pack()
ref=bpy.data.objects.new('Original_01m28_Packed_Viewport_Only',None);s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=img;ref.empty_display_size=1280*.012
ref.location=((640-745)*.012,(116-360)*.012,-.025);ref.hide_render=True;ref.hide_viewport=True
# Remove unused older packed raster; the comparison image is delivered separately.
for i in list(bpy.data.images):
 if i!=img and i.users==0:bpy.data.images.remove(i)
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if root(o)==m or o==bench:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(P/'Story25_Green_Miner_Wood_Bench.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
floor=box('PREVIEW ONLY | mine-ground color backdrop',(0,0,-.105),(200,200,.04),[mat('Preview ochre mine ground',(.30,.16,.065))],0)
c=bpy.data.objects.new('Preview | rear 3/4',bpy.data.cameras.new('orthographic'));s.collection.objects.link(c)
t=Vector((.02,.035,.35));c.location=t+Vector((-.8,-2.15,4.1));c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=1.56;s.camera=c
from mathutils import Quaternion
c.rotation_euler=(c.rotation_euler.to_quaternion() @ Quaternion((0,0,1), math.radians(20))).to_euler()
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO'
s.display.shading.show_cavity=True;s.display.shading.cavity_type='BOTH'
s.render.resolution_x=900;s.render.resolution_y=650;s.render.resolution_percentage=100
s.render.filepath=str(P/'Preview.png');s.render.image_settings.file_format='PNG'
s.frame_end=1
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Story25_Green_Miner_Wood_Bench.blend'))
bpy.ops.render.render(write_still=True)
