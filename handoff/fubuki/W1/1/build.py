import bpy,math,json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).parent
data=json.loads((p/'reference_placements.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='campfire-1-1';s.render.fps=24;s.frame_end=49
img=bpy.data.images.load(str(p/data['source']));img.pack()
r=bpy.data.objects.new('PACKED_REFERENCE_NOT_WORLD_GEOMETRY',None);s.collection.objects.link(r)
r.empty_display_type='IMAGE';r.data=img;r.empty_display_size=10.52;r.location.z=-.03;r.hide_render=True
markers=[]
for z in data['observed']:
 x,y=z['pixel_xy']; m=bpy.data.objects.new(z['id'],None);s.collection.objects.link(m)
 m.location=((x-960)*10.52/1920,(540-y)*10.52/1920,0);m.rotation_euler.z=math.radians(-25);m.empty_display_size=.15
 m['pixel_xy']=z['pixel_xy'];m['status']=z['status'];m['scope']='screen projection only'
 markers.append(m)
bpy.ops.object.select_all(action='DESELECT')
for m in markers:m.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'campfire-1-1_evidence_markers.glb'),export_format='GLB',use_selection=True,export_extras=True)
old=set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel.glb'))
added=set(bpy.data.objects)-old
for o in added:
 if o.parent not in added:o.parent=markers[0];o.scale*=.38
a=next(o for o in added if o.type=='ARMATURE')
assert len(a.data.bones)==16
a.animation_data_clear()
head=next(b for b in a.pose.bones if 'head' in b.name.lower())
head.rotation_mode='XYZ'
for f,ang in [(1,0),(13,4),(25,0),(37,-4),(49,0)]:
 head.rotation_euler=(0,0,math.radians(ang));head.keyframe_insert('rotation_euler',frame=f,group=head.name)
for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
a.animation_data.action.name='Campfire11_QA_Head_Motion_Not_Original'
c=bpy.data.objects.new('Fixture preview camera',bpy.data.cameras.new('Ortho'));s.collection.objects.link(c)
target=markers[0].location+Vector((0,0,.29));c.location=target+Vector((.9,-2,1.1));c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=.99;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=512;s.render.resolution_y=512;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png');s.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Overcooked2_Campfire11_Seated_Evidence_v34.blend'))
bpy.ops.render.render(write_still=True)
