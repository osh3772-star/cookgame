import bpy, math
from mathutils import Vector

# Scene Passport: static editable Story3-6 bamboo shells, authored DEV metres.
# S36_SupplyRaft, 4.2x2.8, playable deck topY0.
# Hero: warm orange longitudinal bamboo, no equipment/collision/animation.
# Presentation only: cyan water plane, orthographic camera, Sun key/Point fill.
# Root is at origin; loader zeros ONLY display translation and preserves rotation/scale.
# Reference: Voxel Voice Story3-6 READY frame02; small orange bamboo deck, open edges.
# Passport: static one-shell asset, 16 longitudinal poles, turquoise preview water,
# orthographic oblique delivery camera, Sun key and Point fill; no physics/equipment.
# Deliverable: GLB + blend +960x640 preview. Preserve source-observed open aisles.
scene=bpy.context.scene
scene.unit_settings.system='METRIC'

def p(v): return (v[0],-v[2],v[1])

def mat(name,color,rough=.78):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    return m

wood=[mat('S36_Bamboo_%d'%i,c) for i,c in enumerate([
    (.62,.22,.035),(.74,.30,.05),(.82,.37,.075),(.69,.265,.035)])]
end=mat('S36_CutBamboo',(.86,.52,.19))
rope=mat('S36_Hemp',(.72,.49,.23))
water=mat('S36_PreviewWater',(.035,.37,.47),.5)

def root(name,x):
    o=bpy.data.objects.new(name,None); scene.collection.objects.link(o)
    o.location=p((x,0,0))
    o['width_dev']=4.2; o['depth_dev']=2.8; o['floor_y']=0.
    o['role']='bamboo_shell_without_equipment'
    o['origin_contract']='Reset root display translation only. Preserve child transforms and glTF Y-up conversion.'
    return o

def cylinder(name,parent,loc,r,length,material,axis='z',vertices=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=length)
    o=bpy.context.object; o.name=name; o.parent=parent; o.location=p(loc)
    if axis=='z': o.rotation_euler[0]=math.pi/2
    elif axis=='x': o.rotation_euler[1]=math.pi/2
    o.data.materials.append(material)
    bevel=o.modifiers.new('SoftBambooEnds','BEVEL'); bevel.width=.012; bevel.segments=2
    o.modifiers.new('BambooNormals','WEIGHTED_NORMAL')
    return o

rafts=[root('S36_SupplyRaft',0)]
for deck in rafts:
    w=deck['width_dev']; d=deck['depth_dev']; n=16; spacing=w/n; radius=spacing*.49
    for i in range(n):
        x=-w/2+spacing*(i+.5)
        length=d-.055-(i%3)*.012
        cylinder(deck.name+'_Log_%02d'%i,deck,(x,-radius,0),radius,length,wood[i%4])
    for z in [-d*.30,d*.30]:
        cylinder(deck.name+'_UnderBinder',deck,(0,-.31,z),.095,w-.12,wood[0],'x')
    for z in [-d/2+.09,d/2-.09]:
        cylinder(deck.name+'_EndTieBeam',deck,(0,-.17,z),.075,w-.10,wood[1],'x')
    deck['log_count']=n; deck['log_radius']=radius

bpy.ops.mesh.primitive_cube_add(size=1)
plane=bpy.context.object; plane.name='PREVIEW_Water_EXCLUDE'
plane.location=p((0,-.43,0)); plane.dimensions=(10,8,.04)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
plane.data.materials.append(water)
world=bpy.data.worlds.new('S36_Daylight'); scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.30,.40,.45,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.38

def aim(o,target):
    o.rotation_euler=(Vector(p(target))-o.location).to_track_quat('-Z','Y').to_euler()

bpy.ops.object.camera_add(location=p((3.2,7.2,8.6)))
cam=bpy.context.object; cam.name='CAM_main'; cam.data.type='ORTHO'; cam.data.ortho_scale=7.4
aim(cam,(0,-.10,0)); scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=p((-5,9,-4)))
key=bpy.context.object; key.name='LGT_key'; key.data.energy=2.2; key.data.angle=.25; aim(key,(0,0,0))
bpy.ops.object.light_add(type='POINT',location=p((4,6,3)))
fill=bpy.context.object; fill.name='LGT_fill'; fill.data.energy=800; fill.data.shadow_soft_size=4
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=960; scene.render.resolution_y=640; scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
target=artifacts.file(name='story36-supply-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path); bpy.ops.render.render(write_still=True); target.publish()
result={'roots':[o.name for o in rafts],'dimensions_dev':[4.2,2.8], 'deck_top_y':0,'equipment':False}
