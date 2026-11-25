import bpy,math,json,hashlib
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
s=bpy.context.scene
old=next(o for o in s.objects if o.name.startswith('Original late-frame observation'))
im=old.data;bpy.data.objects.remove(old,do_unlink=True);bpy.data.images.remove(im,do_unlink=True)
s.name='Story 3-6 | late-phase right tube visitor, static visual approximant'
s['scope']='Single late phase right tube visitor. No dining, movement, world transforms, left rider or picnic.'
rig=next(o for o in s.objects if o.type=='ARMATURE')
assert len(rig.data.bones)==16 and not bpy.data.actions
root=next(o for o in s.objects if o.name.startswith('Late left tube visitor'))
root.name='Late right tube visitor | frontal quarter'
root.rotation_mode='XYZ';root.rotation_euler.z=math.radians(32)
def color(m,rgb):
 m.diffuse_color=(*rgb,1);m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(*rgb,1)
for m in bpy.data.materials:
 if m.name.startswith('Muted salmon'):color(m,(.145,.35,.064));m.name='Leaf-green torso, approximation'
 elif m.name.startswith('Sandy blond'):color(m,(.027,.031,.044));m.name='Blue-black hair, approximation'
 elif m.name.startswith('Skin'):color(m,(.43,.205,.105))
 elif m.name.startswith('Oxide red'):color(m,(.61,.095,.033));m.name='Red-orange ring panels'
 elif m.name.startswith('Light gray'):color(m,(.65,.63,.54));m.name='Warm off-white ring panels'
hair=next(o for o in s.objects if 'Hair_cap' in o.name)
verts=hair.data.vertices;mid=sum((v.co for v in verts),Vector())/len(verts)
for v in verts:
 delta=v.co-mid
 v.co=mid+Vector((1.17*delta.x,.97*delta.y,1.06*delta.z - (.009 if delta.x<-.03 else 0)))
for name,angles in {'head':(8,0,-3),'upper_arm.L':(2,-6,-9),'upper_arm.R':(-4,8,13),'forearm.L':(14,0,4),'forearm.R':(18,0,-3),'spine':(6,0,-2)}.items():
 b=rig.pose.bones[name];b.rotation_mode='XYZ';b.rotation_euler=[math.radians(a) for a in angles]
ring=next(o for o in s.objects if o.name.startswith('Segmented red-orange'))
ring.name='Segmented red-orange and off-white ring'
for f in ring.data.polygons:f.material_index=(f.index//20+4)//8%2
ref=bpy.data.images.load(str(p/'Original_PS4_01m59.png'));ref.pack()
o=bpy.data.objects.new('Original late-frame observation only',None);s.collection.objects.link(o);o.empty_display_type='IMAGE';o.data=ref;o.hide_render=True;o.hide_viewport=True;o['frame_pixel_xy']=[950,137]
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type in ('MESH','ARMATURE') or o==root:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Story_3-6_Late_Right_Tube_Visitor.glb'),export_format='GLB',use_selection=True,export_animations=False)
s.render.filepath=str(p/'Preview.png')
p.joinpath('scope.json').write_text(json.dumps({'native_dimensions':[1200,675],'frame_time_remaining':'01:59','score':170,'ring_pixel_xy':[950,137],'head_pixel_xy':[955,121],'root_rotation_degrees_model_only':32,'stage_placement':False,'donor_blend_sha256':'524b035a5f3748c9ea467881e099069044f87c0438c8b41c579b7fd4b3c1ca09'},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Story_3-6_Late_Right_Tube_Visitor.blend'))
bpy.ops.render.render(write_still=True)
