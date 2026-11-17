import bpy, math
from mathutils import Vector
# Scene Passport: static editable raft shell kit, authored DEV metre units.
# Two semantic roots; no kitchen stations, water collision or actor logic.
# Prep 5.6 x 2.1; cook 6.3 x 2.8. Gameplay floor Y=0, origin at deck centre.
# Camera 1000x800 isometric, warm orange timber against a muted teal display plane.
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
def pos(v): return (v[0], -v[2], v[1])
def material(name, color, rough=.78):
    m=bpy.data.materials.new(name); m.diffuse_color=(*color,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1); p.inputs['Roughness'].default_value=rough
    return m
wood=[material('S21_Timber_%d'%i,c) for i,c in enumerate([(0.57,.25,.055),(.68,.32,.075),(.76,.39,.10),(.63,.28,.045)])]
endwood=material('S21_EndGrain',(.81,.51,.21))
rope=material('S21_HempRope',(.69,.49,.25))
water=material('PreviewWater',(.045,.30,.34),.56)
def root(name,display,w,d):
    o=bpy.data.objects.new(name,None); scene.collection.objects.link(o); o.location=pos(display)
    o['width_dev']=w; o['depth_dev']=d; o['floor_y']=0.0
    o['origin_contract']='Reset ONLY root presentation translation. Preserve authored children and Y-up export rotation.'
    o['role']='raft_shell_no_equipment'
    return o
def cylinder(name,parent,location,radius,length,mat,axis='z',vertices=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=length)
    o=bpy.context.object; o.name=name; o.parent=parent; o.location=pos(location)
    # Default Blender Z maps to game Y. Game-Z axis maps to Blender -Y.
    if axis=='z': o.rotation_euler[0]=math.pi/2
    elif axis=='x': o.rotation_euler[1]=math.pi/2
    o.data.materials.append(mat)
    bevel=o.modifiers.new('SoftCutEnds','BEVEL'); bevel.width=.016; bevel.segments=2
    o.modifiers.new('TimberNormals','WEIGHTED_NORMAL')
    return o
def box(name,location,size,mat):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=bpy.context.object; o.name=name; o.location=pos(location); o.dimensions=(size[0],size[2],size[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(mat)
    return o
rafts=[root('S21_PrepRaft',(0,0,-2.05),5.6,2.1),root('S21_CookRaft',(0,0,1.55),6.3,2.8)]
for deck in rafts:
    w=deck['width_dev']; d=deck['depth_dev']; n=round(w/.28); spacing=w/n; radius=spacing*.51
    for i in range(n):
        x=-w/2+spacing*(i+.5); length=d+.10+(.035 if i%3==0 else 0)
        cylinder(deck.name+'_Log_%02d'%i,deck,(x,-radius,0),radius,length,wood[i%4])
    for z in [-d*.31,d*.31]:
        cylinder(deck.name+'_UnderBinder',deck,(0,-.30,z),.105,w+.05,wood[0],'x',12)
    for x in [-w/2+.08,w/2-.08]:
        for z in [-d/2+.08,d/2-.08]:
            cylinder(deck.name+'_CornerPost',deck,(x,-.07,z),.105,.37,endwood,'y',12)
box('PREVIEW_Water',(0,-.38,0),(11,.045,9.5),water)
world=bpy.data.worlds.new('RiverDaylight'); scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.32,.43,.48,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.42
def aim(obj,target):
    obj.rotation_euler=(Vector(pos(target))-obj.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=pos((7.5,10.8,11.8)))
cam=bpy.context.object; cam.name='CAM_main'; cam.data.type='ORTHO'; cam.data.ortho_scale=10.8
aim(cam,(0,-.05,-.15)); scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=pos((-4,8,-5)))
sun=bpy.context.object; sun.name='LGT_key'; sun.data.energy=2.4; sun.data.angle=.22; aim(sun,(0,0,0))
bpy.ops.object.light_add(type='POINT',location=pos((4,6,2)))
fill=bpy.context.object; fill.name='LGT_fill'; fill.data.energy=700; fill.data.shadow_soft_size=4.0
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=1000; scene.render.resolution_y=800; scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
target=artifacts.file(name='raft-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path); bpy.ops.render.render(write_still=True); target.publish()
result={'roots':[o.name for o in rafts],'dimensions_dev':[[5.6,2.1],[6.3,2.8]],'floor_y':0,'equipment_included':False}

