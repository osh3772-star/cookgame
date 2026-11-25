import bpy, math,json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='Story 3-5 | northwest floating visitor, static approximation'
s['scope']='one floating visitor + ring only; no diner, flight, swimming animation, original metrics, water, far tube, or picnic'
bpy.ops.import_scene.gltf(filepath=str(p/'inherited_seated_caramel.glb'))
rig=next(o for o in s.objects if o.type=='ARMATURE')
assert len(rig.data.bones)==16
for o in list(s.objects):
 if o.type=='MESH' and any(x in o.name for x in ('femur','shin','Shoe')):bpy.data.objects.remove(o,do_unlink=True)
for o in list(s.objects):o.animation_data_clear()
for ac in list(bpy.data.actions):bpy.data.actions.remove(ac)
def color(m,c):
 m.diffuse_color=(*c,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=.82
for material in bpy.data.materials:
 if material.name.startswith('Shirt'):color(material,(.36,.53,.055))
 elif material.name.startswith('Hair'):color(material,(.64,.208,.024))
for name,angles in {'head':(6,0,-8),'upper_arm.L':(8,-10,-12),'upper_arm.R':(-3,10,11),'forearm.L':(12,0,0),'forearm.R':(9,0,0),'spine':(4,0,-3)}.items():
 b=rig.pose.bones[name];b.rotation_mode='XYZ';b.rotation_euler=[math.radians(a) for a in angles]
bpy.context.view_layer.update()
root=next(o for o in s.objects if o.name=='Guest_Seated_4')
root.name='Static visitor (not seated dining)';
def bounds(o):
 dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg)
 return [e.matrix_world@Vector(v) for v in e.bound_box]
body=next(o for o in s.objects if 'Jacket' in o.name)
bb=bounds(body); low=min(v.z for v in bb); hi=max(v.z for v in bb); mid=Vector([(max(v[i] for v in bb)+min(v[i] for v in bb))/2 for i in range(3)])
root.location+=Vector((-mid.x,-mid.y,-low+.006));root.rotation_euler.z=math.radians(43)
bpy.context.view_layer.update()
# Retain original orange hair shape, but hide unsupported ground-contact lower meshes.
bb=bounds(body); bx=(max(v.x for v in bb)-min(v.x for v in bb))/2; by=(max(v.y for v in bb)-min(v.y for v in bb))/2
radius=max(bx,by)*1.40; tube=radius*.30
vs=[]; fs=[]; count=64; cross=20
for i in range(count):
 a=i*math.tau/count
 for j in range(cross):
  b=j*math.tau/cross; rr=radius+tube*math.cos(b)
  vs.append((rr*math.cos(a),rr*math.sin(a),.045+tube*.89*math.sin(b)))
for i in range(count):
 for j in range(cross):fs.append((i*cross+j,((i+1)%count)*cross+j,((i+1)%count)*cross+(j+1)%cross,i*cross+(j+1)%cross))
d=bpy.data.meshes.new('Flotation ring closed surface');d.from_pydata(vs,[],fs);d.update()
ring=bpy.data.objects.new('Red and light gray segmented flotation ring',d);s.collection.objects.link(ring)
for n,c in [('Oxide red flotation panel',(.50,.055,.045)),('Light gray flotation panel',(.60,.63,.58))]:
 m=bpy.data.materials.new(n);color(m,c);d.materials.append(m)
for f in d.polygons:f.material_index=(f.index//cross+5)//8%2;f.use_smooth=True
ref=bpy.data.images.load(str(p/'Solo_01m36_original.jpg'));ref.pack()
o=bpy.data.objects.new('Original evidence only: (574,86)',None);s.collection.objects.link(o);o.empty_display_type='IMAGE';o.data=ref;o.hide_render=True;o.hide_viewport=True;o['frame_pixel_xy']=[574,86]
select=[o for o in s.objects if o!=s.objects.get('Original evidence only: (574,86)')]
bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in select]
bpy.ops.export_scene.gltf(filepath=str(p/'Story_3-5_Flotation_Visitor.glb'),export_format='GLB',use_selection=True,export_animations=False,export_extras=True)
cam=bpy.data.cameras.new('Isolated review camera');co=bpy.data.objects.new(cam.name,cam);s.collection.objects.link(co)
t=Vector((0,0,hi-low+.10))*.60
co.location=t+Vector((.54,-1.6,1.36));co.rotation_euler=(t-co.location).to_track_quat('-Z','Y').to_euler();s.camera=co;cam.type='ORTHO';cam.ortho_scale=max(2*(radius+tube)*1.42,.64)
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True;s.display.shading.background_type='WORLD';s.world=bpy.data.worlds.new('Neutral teal review background');s.world.color=(.14,.28,.31)
s.render.resolution_x=640;s.render.resolution_y=640;s.render.resolution_percentage=100;s.render.filepath=str(p/'Preview.png');s.frame_end=1
(p/'geometry.json').write_text(json.dumps({'ring_major_BU':radius,'ring_minor_BU':tube,'frame_pixel_xy':[574,86],'dimensions':'model only'},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Story_3-5_Flotation_Visitor.blend'))
bpy.ops.render.render(write_still=True)
