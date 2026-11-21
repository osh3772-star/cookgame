import bpy, math
scene=bpy.context.scene
root=bpy.data.objects['S31_CastleBackdrop']
# Unused cloth materials were omitted from the persisted blockout; create them now.
for material_name,color in [('M_ClothGreen',(.045,.14,.09)),('M_ClothBurgundy',(.22,.04,.045))]:
    if material_name not in bpy.data.materials:
        material=bpy.data.materials.new(material_name)
        material.use_nodes=True
        material.diffuse_color=(*color,1)
        shader=material.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value=(*color,1)
        shader.inputs['Roughness'].default_value=.8
# Move the right dining front wall to the true north edge of the oven row: gameZ=.52.
for name in ['ENV_DiningParapet_M_Slate','ENV_DiningParapet_M_StoneCap']:
    bpy.data.objects[name].location.y-=1.07
# Expand dining floor to meet that wall while preserving back wall boundary.
for name in ['ENV_DiningFloor_M_Walnut','ENV_DiningFloorPlanks_M_WoodTop']:
    obj=bpy.data.objects[name]
    for v in obj.data.vertices:
        if v.co.y<2.55:v.co.y=-.70
    obj.data.update()
# Extend the divider to the new front wall, without intruding into the stairs x<=0.
for name in ['ENV_DiningDivider_M_Slate','ENV_DiningDivider_M_StoneCap']:
    obj=bpy.data.objects[name]
    for v in obj.data.vertices:
        if v.co.y<2.85:v.co.y=-.52
    obj.data.update()
parts={}
def geo(part,material,verts,faces):
    vs,fs=parts.setdefault((part,material),([],[]));n=len(vs)
    vs.extend([(x,-z,y) for x,y,z in verts]);fs.extend([tuple(n+i for i in f) for f in faces])
def box(part,material,x,y,z,w,h,d):
    v=[(x+sx*w/2,y+sy*h/2,z+sz*d/2) for sx,sy,sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    geo(part,material,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)])
def cone(part,material,x,y,z,r,h,n=9):
    v=[(x+r*math.cos(i*2*math.pi/n),y-h/2,z+r*math.sin(i*2*math.pi/n)) for i in range(n)]+[(x+.03,y+h/2,z)]
    geo(part,material,v,[tuple(reversed(range(n)))]+[(i,(i+1)%n,n) for i in range(n)])
# Heraldic green banners with warm brass hem and a simple vegetable emblem.
for cx in [-4.45,-1.2,1.2,4.45]:
    box('PRP_Banners','M_ClothGreen',cx,2.28,-3.94,.68,1.22,.05)
    box('PRP_Banners','M_Brass',cx,2.92,-3.92,.80,.08,.10)
    for dx in [-.26,0,.26]:box('PRP_BannerTrim','M_Brass',cx+dx,1.63,-3.90,.15,.12,.05)
    cone('PRP_VegetableCrests','M_Amber',cx,2.30,-3.87,.16,.42,6)
    box('PRP_VegetableCrests','M_ClothGreen',cx,2.58,-3.85,.27,.14,.08)
# Books are placed on parapets and shelves, away from all cooking interactions.
for i,(x,y,z) in enumerate([(-4.55,1.40,-1.10),(-3.8,1.42,-1.1),(-1.7,1.40,-1.1),(1.1,1.65,.52),(4.8,1.65,.52)]):
    color='M_ClothBurgundy' if i%2==0 else 'M_ClothGreen'
    box('PRP_Books',color,x,y,z,.38,.10,.28)
    box('PRP_BookPages','M_Parchment',x,y,z,.34,.065,.25)
    box('PRP_Books',color,x,y+.06,z,.38,.025,.28)
for cx in [-.55,.55]:
    box('PRP_WallShelf','M_Walnut',cx,2.02,-3.89,.55,.10,.32)
    for i in range(3):
        box('PRP_UprightBooks','M_ClothBurgundy' if i%2 else 'M_ClothGreen',cx-.18+i*.15,2.28,-3.89,.11,.40+.06*(i%2),.25)
# Side paintings sit behind the work area, with slim gilded frames.
for x in [-5.62,5.62]:
    for z in [-.5,2.1]:
        box('PRP_Portraits','M_Walnut',x,1.12,z,.10,.90,.70)
        box('PRP_Portraits','M_ClothGreen' if z<0 else 'M_ClothBurgundy',x+(.065 if x<0 else -.065),1.12,z,.025,.74,.55)
        for yy in [.66,1.58]:box('PRP_PictureFrames','M_Brass',x,yy,z,.16,.065,.80)
        for zz in [z-.4,z+.4]:box('PRP_PictureFrames','M_Brass',x,1.12,zz,.16,.98,.065)
# Flames have a pointed contour rather than reading as candle cylinders.
for x in [-5.62,5.62]:
    for z in [-2.5,2.4]:
        cone('PRP_FlameTips','M_Amber',x,1.91,z,.105,.42,7)
for (name,material),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(name+'_'+material+'_Mesh');mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name+'_'+material,mesh);scene.collection.objects.link(obj);obj.parent=root;obj.data.materials.append(bpy.data.materials[material])
    if 'Flame' not in name:
        mod=obj.modifiers.new('Soft trim edges','BEVEL');mod.width=.012;mod.segments=1
# Reduce GLB object overhead by merging only static parts sharing a material.
# Semantic vertex groups preserve editable element membership in the Blender source.
for material in list(bpy.data.materials):
    objs=[o for o in root.children if o.type=='MESH' and len(o.data.materials)==1 and o.data.materials[0]==material]
    if len(objs)<2:continue
    for obj in bpy.context.selected_objects:obj.select_set(False)
    for obj in objs:
        vg=obj.vertex_groups.new(name=obj.name)
        vg.add(list(range(len(obj.data.vertices))),1.0,'REPLACE')
        obj.select_set(True)
        bpy.context.view_layer.objects.active=obj
        for modifier in list(obj.modifiers):bpy.ops.object.modifier_apply(modifier=modifier.name)
    bpy.context.view_layer.objects.active=objs[0]
    bpy.ops.object.join()
    merged=bpy.context.object;merged.name='S31_Backdrop_'+material.name
# Reference floor is deliberately outside the import root.
root['runtime_meshes']=sum(1 for o in root.children if o.type=='MESH')
root['do_not_import']='REF_PlayArea_EXCLUDE, CAM_main, LGT_key, LGT_fill'
scene.eevee.taa_render_samples=16
target=artifacts.file(name='castle-final.png',media_type='image/png')
scene.render.filepath=str(target.path);scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'mesh_count':root['runtime_meshes'],'dining_north_edge_gameZ':.7,'export_root_only':True}

