import bpy, math
from mathutils import Vector
scene=bpy.context.scene
root=bpy.data.objects['S32_CastleLibraryBackdrop']
mats={m.name:m for m in bpy.data.materials}
def newmat(name,c,emit=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=.72
    if emit:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emit
    mats[name]=m
newmat('M_BookGreen',(.06,.21,.16))
newmat('M_BookPlum',(.25,.08,.19))
newmat('M_Teal',(.025,.52,.56),.8)
parts={}

def geom(part,material,verts,faces):
    v,f=parts.setdefault((part,material),([],[]));k=len(v)
    v.extend([(x,-z,y) for x,y,z in verts]);f.extend([tuple(k+i for i in q) for q in faces])
def box(part,m,x,y,z,w,h,d):
    v=[(x+a*w/2,y+b*h/2,z+c*d/2) for a,b,c in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    geom(part,m,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)])
def cyl(part,m,x,y,z,r,h,n=10):
    v=[(x+r*math.cos(i*math.tau/n),yy,z+r*math.sin(i*math.tau/n)) for yy in [y-h/2,y+h/2] for i in range(n)]
    geom(part,m,v,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
def arch(part,m,cx,z,bottom,width,spring,depth):
    r=width/2;poly=[(cx-r,bottom),(cx+r,bottom),(cx+r,spring)]+[(cx+r*math.cos(i*math.pi/12),spring+r*math.sin(i*math.pi/12)) for i in range(1,13)]
    n=len(poly);v=[(x,y,z+dz) for dz in [-depth/2,depth/2] for x,y in poly]
    geom(part,m,v,[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])

def book(part,x,y,z,w,h,d,cover):
    box(part,'M_Parchment',x,y,z,w*.82,h*.86,d*.90)
    box(part,cover,x-w*.46,y,z,w*.08,h,d)
    box(part,cover,x+w*.46,y,z,w*.08,h,d)
    box(part,cover,x,y,z+d*.46,w,h,d*.08)
    box(part,'M_Gold',x,y+h*.26,z+d*.505,w*.85,.022,.012)
    box(part,'M_Gold',x,y-h*.26,z+d*.505,w*.85,.022,.012)
def flatbook(part,x,y,z,w,d,h,cover):
    box(part,'M_Parchment',x,y,z,w*.92,h*.65,d*.91)
    box(part,cover,x,y-h*.43,z,w,h*.14,d)
    box(part,cover,x,y+h*.43,z,w,h*.14,d)
    box(part,cover,x-w*.47,y,z,w*.06,h,d)
# Two full bookcases on the decorative gallery back wall.
for k,cx in enumerate([-2.13,2.13]):
    part='PRP_GalleryBookcase_'+str(k)
    box(part,'M_Timber',cx,2.15,-4.77,.75,1.40,.24)
    for yy in [1.50,1.96,2.42,2.88]:box(part,'M_Table',cx,yy,-4.60,.90,.07,.46)
    for side in [-1,1]:box(part,'M_Table',cx+side*.40,2.18,-4.58,.08,1.46,.47)
    for row in range(3):
        for col in range(5):
            ht=.24+((col+2*row)%3)*.045
            book('PRP_Books',cx-.28+col*.14,1.54+row*.46+ht*.5,-4.47,.115,ht,.22,'M_BookGreen' if (col+row)%2 else 'M_BookPlum')
# Wall shelves and hovering closed books next to each arched window; all behind playable boundary.
for sign in [-1,1]:
    cx=sign*6.52
    for row in range(2):
        yy=1.30+row*.76
        box('PRP_WallShelves','M_Table',cx,yy,-2.57,.56,.055,.30)
        for i in range(3):book('PRP_WallBooks',cx-.15+i*.15,yy+.20,-2.52,.115,.33,.20,'M_BookGreen' if i%2 else 'M_BookPlum')
    flatbook('PRP_FloatingBooks',sign*4.50,1.48,-2.69,.44,.28,.11,'M_BookGreen')
    flatbook('PRP_FloatingBooks',sign*4.54,1.64,-2.67,.36,.25,.11,'M_BookPlum')
    # Potion bottle near shelf, tiny cyan luminous liquid.
    cyl('PRP_PotionBottles','M_Teal',sign*6.13,1.36,-2.58,.065,.16,10)
    cyl('PRP_PotionBottles','M_Gold',sign*6.13,1.47,-2.58,.035,.07,8)
    # Framed onion-like relief on outside wall; face points into room.
    xx=sign*6.986;zz=-.60
    box('PRP_PortraitFrames','M_Gold',xx,.79,zz,.075,.68,.98)
    box('PRP_PortraitPanels','M_BookPlum',xx-sign*.045,.79,zz,.03,.54,.83)
    box('PRP_PortraitEmblems','M_Parchment',xx-sign*.07,.76,zz,.03,.28,.37)
    box('PRP_PortraitEmblems','M_BookGreen',xx-sign*.08,.96,zz,.03,.14,.12)
    # Piles of bound books on the front exterior pier, outside walking floor.
    for j in range(3):
        flatbook('PRP_PierBooks',sign*7.13,1.35+j*.10,1.45,.32,.30,.10,'M_BookGreen' if j%2 else 'M_BookPlum')
# Decorative table settings. No diners or playable ingredient objects.
for xx in [-.95,0,.95]:
    for zz in [-3.79,-4.25]:
        cyl('PRP_DiningPlates','M_Parchment',xx,2.255,zz,.13,.026,14)
        cyl('PRP_Goblets','M_Gold',xx+.19,2.29,zz,.032,.08,8)
# Upright braces at rear do not enter playable or bridge corridor.
for sign in [-1,1]:
    a=Vector((sign*2.95,3.16,2.50));b=Vector((sign*1.65,4.80,3.48))
    # Build beam along Blender Z then orient its local axis with a quaternion.
    bpy.ops.mesh.primitive_cube_add(size=1,location=(a+b)*.5)
    ob=bpy.context.object;ob.name='ENV_DiagonalBrace_'+str(sign);ob.dimensions=(.16,.18,(b-a).length);ob.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);ob.parent=root;ob.data.materials.append(mats['M_Timber'])
# Emit generated details.
for (part,m),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(part+'_'+m+'_Mesh');mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(part+'_'+m,mesh);scene.collection.objects.link(ob);ob.parent=root;mesh.materials.append(mats[m])
    if m not in ['M_Flame','M_Teal']:
        be=ob.modifiers.new('Detail edge bevel','BEVEL');be.width=.008;be.segments=1
# Consolidate static root by material, preserving each semantic section as an editable vertex group.
groups={}
for ob in list(root.children):
    if ob.type!='MESH':continue
    bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
    for mod in list(ob.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
    vg=ob.vertex_groups.new(name=ob.name);vg.add(list(range(len(ob.data.vertices))),1.0,'REPLACE')
    key=ob.data.materials[0].name;groups.setdefault(key,[]).append(ob)
for key,objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for ob in objects:ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:bpy.ops.object.join()
    ob=bpy.context.view_layer.objects.active;ob.name='ENV_Batch_'+key;ob.parent=root
# Two restrained cyan practical fills are preview-only and excluded from game import.
for sign in [-1,1]:
    ld=bpy.data.lights.new('LGT_portal_preview_'+str(sign),'POINT');ob=bpy.data.objects.new(ld.name,ld);scene.collection.objects.link(ob)
    ob.location=(sign*5.25,2.48,.75);ld.energy=35;ld.color=(.06,1,.88);ld.shadow_soft_size=.65
scene.render.resolution_x=1120;scene.render.resolution_y=746;scene.eevee.taa_render_samples=24
t=artifacts.file(name='library-final.png',media_type='image/png');scene.render.filepath=str(t.path);scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG';bpy.ops.render.render(write_still=True);t.publish()
result={'root':root.name,'material_batches':len(groups),'semantic_groups':sum(len(ob.vertex_groups) for ob in root.children if ob.type=='MESH'),'scope':root['scope'],'exclude':'REF_* and CAM_* and LGT_* roots'}

