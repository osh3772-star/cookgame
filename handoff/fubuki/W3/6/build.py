import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
s=bpy.context.scene
old=next(o for o in s.objects if o.name.startswith('Original evidence only'))
im=old.data;bpy.data.objects.remove(old,do_unlink=True);bpy.data.images.remove(im,do_unlink=True)
s.name='Story 3-6 | late-phase left tube visitor, static visual approximant'
s['scope']='Single late phase left tube visitor. No dining, movement, world transforms, second rider or picnic.'
rig=next(o for o in s.objects if o.type=='ARMATURE')
assert len(rig.data.bones)==16 and not bpy.data.actions
root=next(o for o in s.objects if o.name.startswith('Static visitor'))
root.name='Late left tube visitor | facing shore'
root.rotation_mode='XYZ';root.rotation_euler.z=math.radians(167)
def color(m,rgb):
 m.diffuse_color=(*rgb,1);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
for m in bpy.data.materials:
 if m.name.startswith('Shirt'):color(m,(.72,.235,.195));m.name='Muted salmon torso, sample approximation'
 elif m.name.startswith('Hair'):color(m,(.70,.52,.155));m.name='Sandy blond hair, sample approximation'
 elif m.name.startswith('Oxide red'):color(m,(.61,.095,.033));m.name='Red-orange ring panels'
 elif m.name.startswith('Light gray'):color(m,(.65,.63,.54));m.name='Warm off-white ring panels'
hair=next(o for o in s.objects if 'Hair_cap' in o.name)
verts=hair.data.vertices;mid=sum((v.co for v in verts),Vector())/len(verts)
for v in verts:
 delta=v.co-mid
 v.co=mid+Vector((1.04*delta.x,.92*delta.y,1.10*delta.z))
for name,angles in {'head':(5,0,8),'upper_arm.L':(2,-6,-9),'upper_arm.R':(-4,8,13),'forearm.L':(8,0,0),'forearm.R':(11,0,0),'spine':(3,0,4)}.items():
 b=rig.pose.bones[name];b.rotation_mode='XYZ';b.rotation_euler=[math.radians(a) for a in angles]
ring=next(o for o in s.objects if o.name.startswith('Red and light gray'))
ring.name='Segmented red-orange and off-white ring'
for f in ring.data.polygons:f.material_index=(f.index//20+2)//8%2
ref=bpy.data.images.load(str(p/'Original_PS4_01m59.png'));ref.pack()
o=bpy.data.objects.new('Original late-frame observation only',None);s.collection.objects.link(o);o.empty_display_type='IMAGE';o.data=ref;o.hide_render=True;o.hide_viewport=True;o['frame_pixel_xy']=[860,128]
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type in ('MESH','ARMATURE') or o==root:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Story_3-6_Late_Left_Tube_Visitor.glb'),export_format='GLB',use_selection=True,export_animations=False)
s.render.filepath=str(p/'Preview.png')
p.joinpath('scope.json').write_text(json.dumps({'native_dimensions':[1200,675],'frame_time_remaining':'01:59','score':170,'ring_pixel_xy':[860,128],'head_pixel_xy':[868,108],'root_rotation_degrees_model_only':167,'stage_placement':False,'donor_blend_sha256':'70b769f034d97fb2a0f3064c04727b0317a6920b49167216aa936fde44d3a6ef'},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Story_3-6_Late_Left_Tube_Visitor.blend'))
bpy.ops.render.render(write_still=True)
