import math
from mathutils import Vector
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.0
scene.render.engine='BLENDER_EEVEE'
scene.eevee.taa_render_samples=16
scene.render.resolution_x=800
scene.render.resolution_y=600
scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('ENV_Story15_Sky')
scene.world.use_nodes=True
scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.19,.33,.48,1)
scene.world.node_tree.nodes['Background'].inputs[1].default_value=.45
scene.render.film_transparent=False
def mat(name,rgb):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*rgb,1)
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Roughness'].default_value=.8
    return m
wood=mat('MAT_Honey_Planks',(.52,.29,.11))
hull=mat('MAT_Basket_Dark',(.23,.105,.035))
rope=mat('MAT_Rope_Tan',(.65,.45,.23))
def group(name):
    o=bpy.data.objects.new(name,None);scene.collection.objects.link(o);o.empty_display_type='PLAIN_AXES';return o
main=group('S15_MainDeck');serving=group('S15_ServingDeck');prep=group('S15_PrepBench')
for o in [main,serving,prep]:
    o['origin_contract']='identity; Three X=Blender X, Three Z=-Blender Y; floor Y=0'
def box(name,parent,loc,size,material):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.parent=parent;o.data.materials.append(material)
    b=o.modifiers.new('Soft_Edges','BEVEL');b.width=.025;b.segments=2
    return o
for root,minx,maxx,depth in [(main,-3.9,1.05,6.8),(serving,1.15,3.85,3.16)]:
    x=(minx+maxx)/2;w=maxx-minx
    box(root.name+'_Deck',root,(x,0,-.08),(w,depth,.16),wood)
    box(root.name+'_Hull',root,(x,0,-.35),(w-.12,depth-.12,.42),hull)
box('PREP_Carrier',prep,(-2.64,0,.35),(2.16,.54,.70),hull)
box('PREP_Top',prep,(-2.64,0,.705),(2.16,.54,.03),wood)
bpy.ops.object.camera_add(location=(7,-11,13))
cam=bpy.context.object;cam.name='CAM_delivery';cam.data.type='ORTHO';cam.data.ortho_scale=12
cam.rotation_euler=(Vector((-.2,0,0))-cam.location).to_track_quat('-Z','Y').to_euler();scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=(-5,-4,10));key=bpy.context.object;key.name='LGT_key';key.data.energy=2.2;key.rotation_euler=(.45,-.4,-.5);key.data.angle=.18
bpy.ops.object.light_add(type='POINT',location=(4,1,7));fill=bpy.context.object;fill.name='LGT_fill';fill.data.energy=800;fill.data.shadow_soft_size=4
target=artifacts.file(name='story15-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path);scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True);target.publish()
result={'groups':[o.name for o in [main,serving,prep]],'floor_top':0,'main_size':[4.95,6.8],'serving_size':[2.7,3.16],'prep_top':.72}

