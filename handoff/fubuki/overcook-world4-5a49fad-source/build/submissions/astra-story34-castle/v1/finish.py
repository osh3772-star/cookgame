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

