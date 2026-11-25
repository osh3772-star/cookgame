import bpy, json, math, hashlib
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='Story 6-5 | north-rear purple alien only';s.frame_start=s.frame_end=1
img=bpy.data.images.load(str(p/'evidence/6-5-3.png'));img.pack()
assert tuple(img.size)==(1920,1080)
def empty(name,parent=None):
 o=bpy.data.objects.new(name,None);s.collection.objects.link(o);o.parent=parent;return o
ref=empty('Team17_03m56_Packed_Original');ref.empty_display_type='IMAGE';ref.data=img;ref.empty_display_size=1920*.013
ref.location=((960-1078)*.013,(83-540)*.013,-.05);ref.hide_render=True;ref.hide_viewport=True
def imp(path):
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(p/'reuse'/path))
 return set(bpy.data.objects)-before
def verts(obj):
 o=obj.evaluated_get(bpy.context.evaluated_depsgraph_get());m=o.to_mesh()
 a=[o.matrix_world@v.co for v in m.vertices];o.to_mesh_clear();return a
export=[]
for ident,(x,y),(hx,hy),tone in (
 ('North_Rear_Purple',(1078,83),(1067,46),'purple'),):
 m=empty(ident);m.location=((x-1078)*.013,(83-y)*.013,0);m.empty_display_size=.10
 m['source_chair_xy']=[x,y];m['source_head_xy']=[hx,hy];m['source_HUD']='03:56'
 m['fixture_only_not_game_coordinates']=True
 m['support_left_contour_px']=[1057,86]
 m['nonadditive_local_only']=True
 m['color_confidence']='green large visible patch' if tone=='green' else 'magenta/purple visible rear head; clothing mostly occluded and v33 lime fabric is a reused approximation'
 angle=math.atan2(hx-x, hy-y)
 a=imp(f'alien-diner-{tone}-v33.glb')
 rig=next(o for o in a if o.type=='ARMATURE')
 meshes=[o for o in a if o.type=='MESH' and o.parent==rig and any(md.type=='ARMATURE' and md.object==rig for md in o.modifiers)]
 assert len(meshes)==23 and len(rig.data.bones)==5
 for o in a-{rig,*meshes}:bpy.data.objects.remove(o,do_unlink=True)
 rig.name=ident+'__v33_FK';rig.parent=m;rig.rotation_mode="XYZ";rig.rotation_euler.z=angle;rig.animation_data_clear()
 for o in list(meshes):
  if o.name.startswith(('Small upper arm R','Small hand R','Rounded hand contour inner R','Rounded hand contour outer R','Eye ','Small soft nose','Subtle mouth inset')):
   meshes.remove(o);bpy.data.objects.remove(o,do_unlink=True)
  else:o.name=ident+'__'+o.name
 assert len(meshes)==15 and len(rig.data.bones)==5
 left=rig.pose.bones['wrist_L'];left['scope']='static approximated visible silhouette, no movement/food'
 bpy.context.view_layer.update()
 shift=rig.matrix_world.to_3x3()@Vector((.018,-.015,.056))
 for part in meshes:
  if any(k in part.name for k in ('Small hand L','Rounded hand contour inner L','Rounded hand contour outer L')):
   local=part.matrix_world.to_3x3().inverted()@shift
   for v in part.data.vertices:v.co+=local
   part.data.update()


 chair=empty(ident+'__Chair',m);chair.rotation_euler.z=angle
 parts=imp('alien-chair-approx-v33.glb')
 assert len(parts)==8 and all(o.type=='MESH' for o in parts)
 for o in list(parts):
  if 'short chair leg' in o.name.lower() and sum(v.y for v in verts(o))/len(o.data.vertices)<.01:
   parts.remove(o);bpy.data.objects.remove(o,do_unlink=True)
  else:
   o.parent=chair;o.name=ident+'__'+o.name
 assert len(parts)==6

 orig_u=next(o for o in parts if 'navy upholstery' in o.name.lower())
 rear=orig_u.copy();rear.data=orig_u.data.copy();s.collection.objects.link(rear)
 rear.name=ident+'__Source_visible_navy_rear_insert'
 rear.parent=chair;rear.location.y+=.043;parts.add(rear)
 pad=next(o for o in parts if 'seat pad' in o.name.lower())
 torso=next(o for o in meshes if 'compact round tunic' in o.name.lower())
 bpy.context.view_layer.update()
 actor_low=min(v.z for o in meshes for v in verts(o))
 cushion_top=max(v.z for v in verts(pad))
 rig.location.z+=cushion_top-actor_low+.003
 bpy.context.view_layer.update()
 export.extend([m,rig,*meshes,chair,*parts])
bpy.ops.object.select_all(action='DESELECT')
for o in export:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Story65_North_Rear_Purple_Alien.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);return m
floor=mat('Preview only red island',(.35,.075,.097))
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.014));bpy.context.object.name='PREVIEW ONLY island backdrop';bpy.context.object.data.materials.append(floor)
cam=bpy.data.objects.new('Rear elevated preview',bpy.data.cameras.new('Rear elevated orthographic'));s.collection.objects.link(cam)
target=Vector((0,0,.37));cam.location=target+Vector((.68,-3,4.1))
cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.type='ORTHO';cam.data.ortho_scale=1.48;s.camera=cam
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=680;s.render.resolution_percentage=100
s.render.filepath=str(p/'Preview.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Story65_North_Rear_Purple_Alien.blend'),compress=True)
bpy.ops.render.render(write_still=True)
