import bpy
# Rebuild only this task's five inspected roots; no external scene entities exist.
for root_name in ['S34_CastleBackdrop','REF_GameplayContext_EXCLUDE','CAM_main','LGT_key','LGT_fill']:
    old=bpy.data.objects.get(root_name)
    if old:
        for child in list(old.children_recursive):bpy.data.objects.remove(child,do_unlink=True)
        bpy.data.objects.remove(old,do_unlink=True)
for collection in [bpy.data.meshes,bpy.data.curves]:
    for data in list(collection):
        if data.users==0:collection.remove(data)
for material in list(bpy.data.materials):
    if material.users==0 and (material.name.startswith('S34_') or material.name.startswith('REF_')):
        bpy.data.materials.remove(material)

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

import bpy, math
from mathutils import Vector
scene=bpy.context.scene
root=bpy.data.objects['S34_CastleBackdrop']
stone=bpy.data.materials['S34_StoneDeep'];trim=bpy.data.materials['S34_StoneTrim']
wood=bpy.data.materials['S34_Walnut'];gold=bpy.data.materials['S34_AgedBrass']
glass=bpy.data.materials['S34_FrostGlass']

def mat(name,rgb,rough=.8,metal=0,emission=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*rgb,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*rgb,1);p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if emission:
        p.inputs['Emission Color'].default_value=(*rgb,1);p.inputs['Emission Strength'].default_value=emission
    return m
stone_alt=mat('S34_StoneBlue',(.16,.21,.31))
stone_light=mat('S34_StoneLavender',(.23,.27,.38))
pages=mat('S34_BookPages',(.62,.57,.39))
teal=mat('S34_BookTeal',(.025,.33,.31),.6)
red=mat('S34_BookRed',(.29,.055,.07),.6)
ochre=mat('S34_BookOchre',(.41,.27,.04),.6)
silver=mat('S34_WindowLead',(.15,.23,.30),.55,.2)
flame=mat('S34_CandleFlame',(.95,.38,.045),.3,emission=1.7)
wax=mat('S34_CandleWax',(.86,.72,.41),.6)
paint=mat('S34_PaintingGround',(.035,.075,.13))
food=mat('S34_PaintingOchre',(.70,.28,.045))
green=mat('S34_PaintingGreen',(.065,.25,.07))
mesh_cache={}

def box(name,pos,size,material,bevel=.015):
    key=tuple(size)+(bevel,)
    mesh=mesh_cache.get(key)
    if mesh is None:
        bpy.ops.mesh.primitive_cube_add(size=1)
        temp=bpy.context.object;temp.dimensions=(size[0],size[2],size[1])
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        if bevel:
            b=temp.modifiers.new('Soft edge','BEVEL');b.width=bevel;b.segments=2
            bpy.ops.object.modifier_apply(modifier=b.name)
        mesh=temp.data;mesh.materials.append(material);mesh_cache[key]=mesh
        bpy.data.objects.remove(temp,do_unlink=True)
    obj=bpy.data.objects.new(name,mesh);scene.collection.objects.link(obj)
    obj.location=(pos[0],-pos[2],pos[1]);obj.parent=root
    obj.material_slots[0].link='OBJECT';obj.material_slots[0].material=material
    return obj

def line(name,points,radius,material):
    data=bpy.data.curves.new(name+'_curve','CURVE');data.dimensions='3D';data.resolution_u=1
    data.bevel_depth=radius;data.bevel_resolution=2;data.resolution_u=2
    spline=data.splines.new('POLY');spline.points.add(len(points)-1)
    for p,co in zip(spline.points,points):p.co=(co[0],-co[2],co[1],1)
    obj=bpy.data.objects.new(name,data);scene.collection.objects.link(obj);obj.parent=root
    obj.data.materials.append(material)
    return obj

def beam(name,a,b,material):
    pa=Vector((a[0],-a[2],a[1]));pb=Vector((b[0],-b[2],b[1]))
    mid=(pa+pb)/2;delta=pb-pa
    obj=box(name,(mid.x,mid.z,-mid.y),(delta.length,.14,.17),material)
    obj.rotation_euler=delta.to_track_quat('X','Z').to_euler()
    return obj

# Shallow coursed masonry follows each backing wall rather than creating random floating blocks.
for label,x,width,z,base in [('L',-3.85,3.5,-2.28,0),('C',0,4.2,-2.98,.7),('R',3.85,3.5,-2.28,0)]:
    for row in range(8):
        shift=-.35 if row%2 else 0
        for col in range(int(math.ceil(width/.7))+1):
            left=max(x-width/2,x-width/2+col*.7+shift)
            right=min(x+width/2,x-width/2+(col+1)*.7+shift)
            if right-left<.03:continue
            material=[stone_alt,stone_light,stone_alt,stone][(row+col)%4]
            box('ENV_Brick_'+label+'_'+str(row)+'_'+str(col),
                ((left+right)/2,base+.12+row*.33,z+.154),(right-left-.018,.308,.045),material,.012)
for side,label in [(-1,'Left'),(1,'Right')]:
    # Gable bracing and contact plates.
    beam('ENV_Gable_'+label+'_outer',(side*5.43,1.85,-1.94),(side*4.58,2.51,-1.94),wood)
    beam('ENV_Gable_'+label+'_inner',(side*2.30,1.85,-1.94),(side*3.05,2.51,-1.94),wood)
    for x in [side*2.26,side*5.48]:
        box('PRP_BrassStrap_'+label+str(x),(x,.74,-1.95),(.23,.10,.028),gold,.009)
        box('PRP_BrassStrapTop_'+label+str(x),(x,2.29,-1.95),(.23,.10,.028),gold,.009)
    # Leaded glass fork motif: silhouette in front of the frosted arch, no external texture.
    wx=side*3.65
    line('PRP_WindowForkStem_'+label,[(wx,1.12,-1.965),(wx,1.62,-1.965)],.034,silver)
    line('PRP_WindowForkCup_'+label,[(wx-.15,1.91,-1.965),(wx-.15,1.68,-1.965),(wx,1.58,-1.965),(wx+.15,1.68,-1.965),(wx+.15,1.91,-1.965)],.025,silver)
    line('PRP_WindowForkTine_'+label,[(wx,1.91,-1.965),(wx,1.64,-1.965)],.025,silver)
    # Four bound books on the existing wall shelf, with visible pages and spines.
    for i in range(4):
        bx=side*3.18-.29+i*.18;h=.29+(i%2)*.07
        cover=[teal,ochre,red,teal][i]
        book=box('PRP_Book_'+label+'_'+str(i),(bx,.75+h/2,-1.98),(.14,h,.20),cover,.018)
        box('PRP_BookPages_'+label+'_'+str(i),(bx,.76+h/2,-1.865),(.104,h-.046,.019),pages,.003)
        for bandy in [.81,.75+h-.06]:
            box('PRP_BookBand_'+label+'_'+str(i)+'_'+str(bandy),(bx,bandy,-1.85),(.12,.025,.016),gold,.003)
    # Wall sconces on either side of each window, with source-motivated warm flames.
    for index,tx in enumerate([side*2.6,side*4.95]):
        box('PRP_SconcePlate_'+label+str(index),(tx,1.35,-2.10),(.18,.40,.06),gold,.035)
        line('PRP_SconceArm_'+label+str(index),[(tx,1.28,-2.06),(tx,1.22,-1.86),(tx,1.51,-1.80)],.035,gold)
        box('PRP_CandleCup_'+label+str(index),(tx,1.51,-1.80),(.22,.07,.20),gold,.025)
        box('PRP_Candle_'+label+str(index),(tx,1.62,-1.80),(.075,.17,.075),wax,.02)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,location=(tx,1.80,1.82))
        f=bpy.context.object;f.name='PRP_Flame_'+label+str(index);f.scale=(.055,.055,.14)
        f.data.materials.append(flame);f.parent=root
        f.rotation_euler[1]=side*.14
    # Framed relief panels on inward-facing upper flank walls.
    sx=side*5.60
    box('PRP_ArtFrame_'+label,(sx,.98,-.65),(.08,.91,.95),gold,.035)
    box('PRP_ArtInset_'+label,(sx-side*.05,.98,-.65),(.025,.77,.81),paint,.015)
    box('PRP_ArtBread_'+label,(sx-side*.078,1.08,-.65),(.022,.18,.52),food,.065)
    box('PRP_ArtLettuce_'+label,(sx-side*.082,.93,-.65),(.025,.07,.55),green,.025)
    box('PRP_ArtLowerBread_'+label,(sx-side*.078,.83,-.65),(.022,.13,.50),food,.045)

# Central candelabrum above, not inside, the serving station.
line('PRP_CentreSconceStem',[(0,2.25,-2.77),(0,2.85,-2.77)],.035,gold)
line('PRP_CentreSconceArms',[(-.28,2.82,-2.77),(-.28,2.65,-2.77),(0,2.53,-2.77),(.28,2.65,-2.77),(.28,2.82,-2.77)],.035,gold)
for i,x in enumerate([-.28,0,.28]):
    cy=2.88 if x else 3.03
    box('PRP_CentreCandle_'+str(i),(x,cy,-2.77),(.07,.18,.07),wax,.02)
    box('PRP_CentreFlame_'+str(i),(x,cy+.16,-2.77),(.045,.12,.045),flame,.02)

# Bake decorative curves/modifiers, retain every semantic part as a vertex group, then batch by material.
objects=list(root.children_recursive)
for obj in objects:
    if obj.type not in {'MESH','CURVE'}:continue
    bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
    if obj.type=='CURVE':bpy.ops.object.convert(target='MESH');obj=bpy.context.object
    elif obj.data.users>1:obj.data=obj.data.copy()
    for modifier in list(obj.modifiers):bpy.ops.object.modifier_apply(modifier=modifier.name)
    group=obj.vertex_groups.new(name=obj.name)
    group.add(list(range(len(obj.data.vertices))),1.0,'REPLACE')
groups={}
for obj in list(root.children_recursive):
    if obj.type=='MESH':groups.setdefault(obj.active_material.name,[]).append(obj)
for material_name,parts in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:obj.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    batch=bpy.context.object;batch.name='S34_MAT_'+material_name;batch.parent=root

root['semantic_parts']='Named vertex groups retained in material batches'
root['runtime_excludes']='REF_GameplayContext_EXCLUDE, CAM_*, LGT_*'
scene.render.resolution_x=1120;scene.render.resolution_y=808
scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
target=artifacts.file(name='s34-final.png',media_type='image/png')
scene.render.filepath=str(target.path);bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'materialBatches':sum(o.type=='MESH' for o in root.children_recursive),'semanticGroups':sum(len(o.vertex_groups) for o in root.children_recursive if o.type=='MESH'),'camera':scene.camera.name,'referenceRoot':'REF_GameplayContext_EXCLUDE'}

