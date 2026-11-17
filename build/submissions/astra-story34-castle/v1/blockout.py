import bpy, math
from mathutils import Vector

scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1.0
root=bpy.data.objects.new('S34_CastleBackdrop',None)
scene.collection.objects.link(root)
root['owner']='Astra; decorative only; no gameplay geometry'
root['axes']='Blender (x,-gameZ,gameY); GLB Y-up once'
refs=bpy.data.objects.new('REF_GameplayContext_EXCLUDE',None)
scene.collection.objects.link(refs)

def mat(name,rgba,rough=.8,metal=0,emission=None):
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgba,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgba,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    if emission:
        p.inputs['Emission Color'].default_value=(*rgba,1)
        p.inputs['Emission Strength'].default_value=emission
    return m

stone=mat('S34_StoneDeep',(.11,.14,.22))
trim=mat('S34_StoneTrim',(.30,.36,.47))
wood=mat('S34_Walnut',(.18,.075,.044))
glass=mat('S34_FrostGlass',(.40,.69,.78),.4,emission=.22)
gold=mat('S34_AgedBrass',(.56,.35,.075),.45,.55)
context=mat('REF_Floor',(.25,.31,.40))
water=mat('REF_Chasm',(.015,.23,.28),.45)

def box(name,pos,size,material,parent=root,bevel=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(pos[0],-pos[2],pos[1]))
    o=bpy.context.object;o.name=name;o.dimensions=(size[0],size[2],size[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(material);o.parent=parent
    if bevel:
        mod=o.modifiers.new('Soft stone edge','BEVEL');mod.width=bevel;mod.segments=2
        mod.limit_method='ANGLE'
    return o

def arch(name,cx,y,z,w,h,depth,material):
    outline=[(-w/2,0),(w/2,0),(w/2,h-w/2)]
    for i in range(1,13):
        a=math.pi*i/12
        outline.append((math.cos(a)*w/2,h-w/2+math.sin(a)*w/2))
    vertices=[]
    for d in [depth/2,-depth/2]:
        for px,py in outline:vertices.append((cx+px,-z+d,y+py))
    n=len(outline)
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    mesh=bpy.data.meshes.new(name+'_mesh');mesh.from_pydata(vertices,[],faces);mesh.update()
    o=bpy.data.objects.new(name,mesh);scene.collection.objects.link(o)
    o.data.materials.append(material);o.parent=root
    return o

# Authoring units match shared Story34KitchenLayout. These reference floors are not exported by the runtime loader.
for name,x,y,z,w,d in [
 ('LeftNorth',-3.85,0,-.7,3.5,2.8),('LeftSouth',-3.15,0,2.1,4.9,2.8),
 ('Centre',0,.7,-1.05,4.2,3.5),('RightNorth',3.85,0,-.7,3.5,2.8),('RightSouth',3.15,0,2.1,4.9,2.8)]:
    box('REF_'+name,(x,y-.08,z),(w,.16,d),context,refs)
box('REF_Water',(0,-.65,0),(14,.04,10),water,refs)
for name,x,z,w,d in [('West',-2.1,-1.02,.12,3.56),('East',2.1,-1.02,.12,3.56),('South',0,.7,4.32,.12)]:
    box('REF_CentreWall_'+name,(x,.52,z),(w,1.04,d),trim,refs)
# North enclosure: outer bays step forward, centre bay is higher and farther north.
for name,x,width,z,base in [('Left',-3.85,3.5,-2.28,0),('Middle',0,4.2,-2.98,.7),('Right',3.85,3.5,-2.28,0)]:
    box('ENV_NorthWall_'+name,(x,base+1.3,z),(width+.06,2.7,.28),stone,bevel=.035)
    box('ENV_LowerCornice_'+name,(x,base+.23,z+.04),(width,.12,.36),trim,bevel=.025)
for side,label in [(-1,'Left'),(1,'Right')]:
    box('ENV_SideWall_'+label,(side*5.76,.69,.65),(.24,1.5,5.9),stone,bevel=.035)
    box('ENV_SideCap_'+label,(side*5.76,1.46,.65),(.30,.12,5.9),trim,bevel=.025)
    for x in [side*2.26,side*5.48]:
        box('ENV_Post_'+label+'_'+str(x),(x,1.3,-2.08),(.20,2.6,.22),wood,bevel=.025)
    box('ENV_Header_'+label,(side*3.85,2.57,-2.08),(3.35,.18,.24),wood,bevel=.025)
    arch('PRP_WindowFrame_'+label,side*3.65,1.0,-2.075,.9,1.45,.14,trim)
    arch('PRP_WindowGlass_'+label,side*3.65,1.04,-1.988,.72,1.27,.025,glass)
    box('PRP_WindowSill_'+label,(side*3.65,1,-1.96),(1.05,.12,.22),trim,bevel=.025)
    box('PRP_BookShelf_'+label,(side*3.18,.68,-1.98),(.9,.12,.28),wood,bevel=.025)

# Camera and a portable Sun/Point working rig; no Area lights.
camdata=bpy.data.cameras.new('CAM_main');cam=bpy.data.objects.new('CAM_main',camdata);scene.collection.objects.link(cam)
cam.location=(0,-12.5,11.7);target=Vector((0,.2,.55));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
camdata.type='ORTHO';camdata.ortho_scale=15.3;scene.camera=cam
sun_data=bpy.data.lights.new('LGT_key','SUN');sun_data.energy=2.3;sun_data.angle=.22
sun=bpy.data.objects.new('LGT_key',sun_data);scene.collection.objects.link(sun)
sun.rotation_euler=(math.radians(25),math.radians(-20),math.radians(-25))
fill_data=bpy.data.lights.new('LGT_fill','POINT');fill_data.energy=700;fill_data.shadow_soft_size=5
fill=bpy.data.objects.new('LGT_fill',fill_data);scene.collection.objects.link(fill);fill.location=(1,-4,6)
if scene.world is None: scene.world=bpy.data.worlds.new('S34_World')
scene.world.use_nodes=True
scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.16,.18,.24,1)
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.35
scene.render.engine='BLENDER_EEVEE'
scene.render.resolution_x=900;scene.render.resolution_y=650;scene.render.resolution_percentage=100
scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
scene.view_settings.view_transform='AgX'
target=artifacts.file(name='s34-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path);bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'meshCount':sum(o.type=='MESH' for o in root.children_recursive),'referenceRoot':refs.name,'camera':cam.name}

