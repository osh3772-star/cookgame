import math
from mathutils import Vector
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.0
root=bpy.data.objects.new('HERO_KevinPlatform',None)
scene.collection.objects.link(root)
root['reference']='Fubuki W23 concept; authored development dimensions, not retail measurements'
root['platform_width_m']=4.4
root['platform_depth_m']=2.4
gray=bpy.data.materials.new('MAT_Blockout')
gray.diffuse_color=(0.42,0.47,0.50,1)
gray.use_nodes=True
gray.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(0.42,0.47,0.50,1)
gray.node_tree.nodes.get('Principled BSDF').inputs['Roughness'].default_value=.65
def box(name,loc,size,parent=root):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    obj=bpy.context.object
    obj.name=name
    obj.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    obj.parent=parent
    obj.data.materials.append(gray)
    bevel=obj.modifiers.new('Soft_game_edges','BEVEL');bevel.width=.025;bevel.segments=2
    return obj
box('PLATFORM_Deck',(0,0,-.11),(4.4,2.4,.22))
box('PLATFORM_Float_Left',(-1.55,0,-.30),(.35,2.35,.38))
box('PLATFORM_Float_Right',(1.55,0,-.30),(.35,2.35,.38))
box('SINK_Cabinet',(-1.45,0,.34),(1.0,1.18,.68))
box('SINK_Basin_Bottom',(-1.45,0,.66),(.96,1.12,.08))
for name,loc,dim in [
 ('Left',(-1.91,0,.78),(.08,1.2,.24)),
 ('Right',(-.99,0,.78),(.08,1.2,.24)),
 ('Front',(-1.45,-.56,.78),(.88,.08,.24)),
 ('Back',(-1.45,.56,.78),(.88,.08,.24))]:
    box('SINK_Rim_'+name,loc,dim)
box('BELT_North',(-.37,0,.72),(.62,1.86,.20))
box('BELT_South',(.37,0,.72),(.62,1.86,.20))
for side,y in [('North',.52),('South',-.52)]:
    box('BOARD_'+side+'_Cabinet',(1.43,y,.34),(1.03,.86,.68))
    box('BOARD_'+side+'_CuttingSurface',(1.43,y,.735),(1.0,.82,.11))
bpy.ops.object.camera_add(location=(6.2,-8.5,10.0))
cam=bpy.context.object;cam.name='CAM_main';cam.data.type='ORTHO';cam.data.ortho_scale=6.6
cam.rotation_euler=(Vector((0,0,.25))-cam.location).to_track_quat('-Z','Y').to_euler()
scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(-3,-4,8))
key=bpy.context.object;key.name='LGT_key';key.data.energy=2.3;key.data.angle=.35
key.rotation_euler=(Vector((0,0,0))-key.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.light_add(type='POINT',location=(4,1,6))
fill=bpy.context.object;fill.name='LGT_fill';fill.data.energy=480;fill.data.shadow_soft_size=3
if scene.world is None:
    scene.world=bpy.data.worlds.new('WORLD_Studio')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.12,.16,.20,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.5
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=768;scene.render.resolution_y=576;scene.render.resolution_percentage=100
scene.render.film_transparent=True
target=artifacts.file(name='kevin-platform-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path)
scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'parts':len(root.children),'deck_dimensions':list(bpy.data.objects['PLATFORM_Deck'].dimensions),'camera':cam.name}
