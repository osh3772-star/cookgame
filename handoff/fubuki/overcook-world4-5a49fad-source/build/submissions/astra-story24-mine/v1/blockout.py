import bpy, math, random
from mathutils import Vector
random.seed(24)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.0
root=bpy.data.objects.new('S24_MineEnvironment',None)
scene.collection.objects.link(root)
def mat(name,color,rough=.85,metal=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    return m
sand=mat('MAT_Floor_Ochre',(.48,.27,.09)); rock=mat('MAT_Cliff_Umber',(.24,.105,.035)); wood=mat('MAT_Timber_Walnut',(.27,.105,.035)); plank=mat('MAT_Bridge_Oak',(.44,.20,.07)); iron=mat('MAT_Rail_Iron',(.10,.105,.11),.55,.65); dark=mat('MAT_Abyss',(.008,.006,.005))
def cube(name,loc,dim,material,parent=root):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dim
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material);o.parent=parent
    return o
for label,x in [('Left',-2.8),('Right',2.8)]:
    cube('GEO_'+label+'Floor',(x,0,-.10),(3.5,6.3,.20),sand)
    cube('GEO_'+label+'Cliff',(x,0,-.71),(3.5,6.3,1.22),rock)
# Eight narrow planks preserve the exact bridge footprint and top height.
for i in range(8):
    cube('GEO_BridgePlank_%02d'%i,(-1.05+(i+.5)*2.1/8,-2.8,-.075),(2.1/8-.012,.7,.15),plank)
for y in [-2.57,-3.03]:cube('GEO_BridgeStringer',(0,y,-.23),(2.3,.12,.20),wood)
# Non-walkable scenic support beyond the gameplay rectangle.
cube('GEO_Abyss',(0,0,-2.2),(13,10,.15),dark)
for label,x in [('Left',-5.0),('Right',5.0)]:
    cube('GEO_'+label+'OuterRock',(x,.2,-.32),(.7,7.2,1.45),rock)
    for y in [-1.8,1.5,3.35]:
        cube('GEO_'+label+'Post',(x,y,.8),(.22,.24,2.1),wood)
    cube('GEO_'+label+'Beam',(x,.75,1.65),(.28,5.5,.25),wood)
# A rear mine railway is scenery, visibly raised and detached from playable ledges.
cube('GEO_BackRailBed',(0,3.7,.45),(11.1,.95,.2),wood)
for x in [i*.46-5.2 for i in range(24)]:
    cube('GEO_RailSleeper',(x,3.7,.59),(.17,1.02,.12),plank)
for y in [3.42,3.98]:cube('GEO_RailMetal',(0,y,.70),(11.1,.07,.09),iron)
cube('GEO_LeftDiningSupport',(-5.8,.2,.06),(1.0,6.0,.7),rock)
# Working light rig and delivery view, outside runtime asset root.
world=bpy.data.worlds.new('World_Mine') if scene.world is None else scene.world
scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs[0].default_value=(.10,.065,.035,1)
world.node_tree.nodes['Background'].inputs[1].default_value=.35
def light(name,typ,loc,energy,color,size):
    d=bpy.data.lights.new(name,typ);o=bpy.data.objects.new(name,d);scene.collection.objects.link(o);o.location=loc;d.energy=energy;d.color=color
    if typ=='POINT':d.shadow_soft_size=size
    return o
key=light('LGT_key','SUN',(0,0,8),2.0,(1,.72,.41),1);key.rotation_euler=(.35,-.4,-.3);key.data.angle=.25
light('LGT_fill','POINT',(0,-4,6),650,(.66,.73,1),4)
d=bpy.data.cameras.new('CAM_main');c=bpy.data.objects.new('CAM_main',d);scene.collection.objects.link(c)
c.location=(8,-13,16);c.rotation_euler=(Vector((0,.25,-.2))-c.location).to_track_quat('-Z','Y').to_euler();d.type='ORTHO';d.ortho_scale=15.2;scene.camera=c
scene.render.engine='BLENDER_EEVEE';scene.render.resolution_x=1100;scene.render.resolution_y=880;scene.render.resolution_percentage=100
scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
target=artifacts.file(name='mine-blockout.png',media_type='image/png');scene.render.filepath=str(target.path);bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'floorTops':0,'left':[-2.8,0,3.5,6.3],'right':[2.8,0,3.5,6.3],'bridge':[0,-2.8,2.1,.7],'objects':len(bpy.data.objects)}

