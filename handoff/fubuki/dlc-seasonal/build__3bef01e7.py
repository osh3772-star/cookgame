import bpy, math, json, runpy
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent;s=bpy.context.scene
snap=runpy.run_path(str(p/'lineage.py'))['snapshot'];before=snap()
seat=s.objects['Bleacher | seat'];blue=s.objects['west_second_blue_scarf_spectator']
side=(seat.matrix_world.to_quaternion()@Vector((0,1,0))).normalized()
front=(seat.matrix_world.to_quaternion()@Vector((1,0,0))).normalized()
delta=Vector((-.252,-.66,0))
step=delta.dot(side)+.077  # keep the second jacket on the finite shared donor plank
g=bpy.data.collections.new('Winter west second tier | other green spectator');s.collection.children.link(g)
m=bpy.data.objects.new('west_second_tier_green_spectator',None);g.objects.link(m);m.empty_display_size=.14
m.location=blue.location+side*step+front*.021;m.rotation_euler.z=blue.rotation_euler.z+math.radians(11);m['head_pixel_xy']=[26,296];m['pixel_xy']=[39,322];m['coordinates']='observed screen pixel only, relative visual projection on same plank'
old=set(s.objects)
bpy.ops.import_scene.gltf(filepath=str(p/'../winter11_front_green_spectator/artifact/seated_caramel_base.glb'))
added=set(s.objects)-old
arm=next(o for o in added if o.type=='ARMATURE');root=arm.parent
root.parent=m;root.scale*=.63
for o in list(added):
 if o!=root and o not in root.children_recursive:added.remove(o);continue
 if o.type=='MESH' and any(x in o.name for x in ('femur','shin','Shoe')): bpy.data.objects.remove(o,do_unlink=True);added.remove(o)
for o in added:
 for c in list(o.users_collection):c.objects.unlink(o)
 g.objects.link(o)
 o.name='second_tier_green__'+o.name
def color(n,c):
 mat=bpy.data.materials.new(n);mat.diffuse_color=(*c,1);mat.use_nodes=True
 bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=.8;return mat
coat=color('Second tier green | moss coat',(.165,.287,.083)); collar=color('Second tier green | dark green collar',(.158,.226,.079)); hair=color('Second tier green | dark hair',(.032,.028,.038));skin=color('Second tier green | warm skin',(.49,.285,.182))
for o in added:
 if o.type!='MESH' or not o.data.materials:continue
 n=o.name
 if any(k in n for k in ('sleeve','Jacket')):o.data.materials[0]=coat
 elif 'Collar' in n:o.data.materials[0]=collar
 elif 'Hair_cap' in n:o.data.materials[0]=hair
 elif o.data.materials[0].name.startswith('Skin'):o.data.materials[0]=skin
for name,angles in {'head':(9,0,-12),'spine':(3,0,-5),'upper_arm.L':(8,-6,3),'upper_arm.R':(1,5,-10),'forearm.L':(7,0,10),'forearm.R':(12,0,-5)}.items():
 b=arm.pose.bones[name];b.rotation_mode='XYZ';b.rotation_euler=[math.radians(a) for a in angles]
arm.animation_data_clear()
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
bpy.context.view_layer.update();assert snap()==before
s.name='Winter 2019 1-1 | second tier observable pair';s['scope']='Two independently detected upper-body spectators on a single borrowed approximate pale support; no legs, dining, animation or world placements.'
c=s.camera;t=.5*(blue.location+m.location)+Vector((0,0,.20));c.location=t+front*1.63-side*.57+Vector((0,0,1.63));c.rotation_euler=(t-c.location).to_track_quat('-Z','Y').to_euler();c.data.ortho_scale=1.69
s.render.filepath=str(p/'Preview.png');s.render.resolution_x=1120;s.render.resolution_y=850
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type in ('ARMATURE','MESH') or (o.type=='EMPTY' and o.empty_display_type!='IMAGE'):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Winter_1-1_Second_Tier_Pair.glb'),export_format='GLB',use_selection=True,export_extras=True,export_animations=False)
(p/'lineage_expected.json').write_text(json.dumps(before,indent=2)+'\n')
(p/'scope.json').write_text(json.dumps({'head_px':[26,296],'contact_px':[39,322],'blue_reference_px':[60,267],'excluded_front_green_px':[87,394],'relative_along_plank_BU':step,'supports':1,'donor_blend_sha256':'43ca45398c568fdc25ec5e1153803eed2c0e239e89a9cbb5c4b1815516dea2ad'},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Winter_1-1_Second_Tier_Pair.blend'))
bpy.ops.render.render(write_still=True)
