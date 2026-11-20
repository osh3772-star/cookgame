import bpy, math
from mathutils import Vector
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
root=bpy.data.objects.new('S32_CastleLibraryBackdrop',None)
scene.collection.objects.link(root)
root['scope']='Static library walls and rear dining gallery only. No playable floors, bridges, portals or stations.'
root['coordinate_contract']='Blender (x,-gameZ,gameY), GLB Y-up. Runtime imports this root only, at origin.'
root['layout']='Outer islands x+-5.6 z-0.7 size2.8x4.2; center0,-0.35 size5.6x4.9; all playable topsY0.'
mats={}
def mat(n,c,rough=.76,metal=0,emit=0):
    m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
    b=m.node_tree.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal
    if emit:b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emit
    mats[n]=m
mat('M_Stone',(.19,.23,.36));mat('M_Block',(.28,.32,.46));mat('M_Cap',(.46,.48,.60))
mat('M_Mortar',(.075,.085,.15));mat('M_Timber',(.24,.13,.22));mat('M_Table',(.36,.16,.10))
mat('M_Iron',(.065,.07,.11),.45,.6);mat('M_Gold',(.56,.30,.08),.38,.6)
mat('M_MoonGlass',(.35,.55,.76),.42,0,.3);mat('M_Flame',(1,.31,.025),.45,0,2)
mat('M_Parchment',(.70,.61,.41));mat('M_Teal',(.04,.45,.47),.5,0,.5)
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
# Rear wall rises directly behind fixed outer islands; cyan portal apertures remain code-owned.
for cx in [-5.6,5.6]:
    box('ENV_OuterRearWalls','M_Mortar',cx,1.25,-3.02,2.8,2.5,.34)
    for row in range(5):
        for col in range(4):
            x=cx-1.05+col*.70
            if row>=2 and abs(x-(cx+(.35 if cx<0 else -.35)))<.65:continue
            box('ENV_OuterRearBlocks','M_Block',x,.25+row*.5,-2.80,.66,.45,.12)
    win=cx+(.35 if cx<0 else -.35)
    arch('ENV_ArchWindows','M_Cap',win,-2.77,1.30,1.20,2.23,.20)
    arch('ENV_ArchWindows','M_MoonGlass',win,-2.64,1.42,.94,2.20,.045)
    box('ENV_WindowBars','M_Iron',win,1.97,-2.60,.065,1.05,.06)
    box('ENV_WindowBars','M_Iron',win,2.12,-2.60,.94,.065,.06)
    box('ENV_WindowSills','M_Cap',win,1.32,-2.57,1.38,.12,.44)
# Raised non-playable dining gallery in the rear center, with a tall foundation wall.
box('ENV_GalleryFoundation','M_Mortar',0,-.2,-3.04,5.6,3.0,.46)
for row in range(6):
    for col in range(8):
        box('ENV_GalleryMasonry','M_Stone',-2.45+col*.7,-1.42+row*.48,-2.77,.66,.43,.12)
box('ENV_GalleryCoping','M_Cap',0,1.35,-3.03,5.65,.16,.5)
box('ENV_GalleryFloor','M_Timber',0,1.39,-4.0,5.6,.16,1.9)
for i in range(8):box('ENV_GalleryPlanks','M_Table',-2.45+i*.70,1.48,-4.0,.67,.025,1.9)
box('ENV_GalleryBack','M_Mortar',0,2.45,-5.12,5.8,2.2,.36)
for row in range(4):
    for col in range(8):box('ENV_GalleryBackBlocks','M_Block',-2.45+col*.70,1.7+row*.48,-4.90,.66,.43,.12)
# Outside side walls, columns and below-floor foundations; never close either bridge gap.
for sx in [-1,1]:
    xx=sx*7.20
    box('ENV_OuterSideWalls','M_Stone',xx,.55,-.7,.36,1.1,4.2)
    box('ENV_OuterSideCaps','M_Cap',xx,1.16,-.7,.46,.14,4.24)
    box('ENV_IslandFoundations','M_Stone',sx*5.6,-1.0,-.7,2.8,1.9,4.2)
    # Visible masonry is below floor level only; island top itself is provided by the game.
    for row in range(3):
        for col in range(4):
            box('ENV_FoundationFaces','M_Block',sx*5.6-1.05+col*.70,-.35-row*.48,1.43,.66,.42,.10)
    for zz in [-2.85,1.45]:
        box('ENV_CornerPiers','M_Block',sx*7.13,.02,zz,.48,2.3,.48)
        box('ENV_CornerPiers','M_Cap',sx*7.13,1.24,zz,.61,.16,.61)
    # Timber at the rear edges of the central span stands outside bridge corridors.
    px=sx*2.95
    box('ENV_TimberPosts','M_Timber',px,1.38,-3.06,.30,4.1,.38)
    for yy in [.12,1.60,2.65]:box('ENV_PostBands','M_Iron',px,yy,-3.04,.34,.11,.43)
    box('ENV_TimberPosts','M_Timber',sx*7.16,1.52,-3.02,.28,3.4,.35)
box('ENV_RearBeam','M_Timber',0,3.50,-5.00,5.9,.25,.35)
# Central island's visible masonry below its code-owned walk surface.
box('ENV_CentralFoundation','M_Stone',0,-1.0,-.35,5.6,1.9,4.9)
for col in range(8):
    box('ENV_CentralFrontBlocks','M_Block',-2.45+col*.70,-.40,2.13,.66,.50,.10)
# Table and paired benches anchored to raised decorative gallery.
box('PRP_Table','M_Table',0,2.16,-4.02,3.1,.15,.85)
for xx in [-1.15,1.15]:
    for zz in [-4.30,-3.74]:box('PRP_TableLegs','M_Timber',xx,1.82,zz,.15,.65,.15)
for zz in [-4.65,-3.40]:
    box('PRP_Benches','M_Table',0,1.79,zz,3.1,.13,.30)
    for xx in [-1.15,1.15]:box('PRP_BenchLegs','M_Timber',xx,1.62,zz,.15,.29,.24)
# Sconces at visible rear and exterior sides.
for xx,zz in [(-6.75,-2.65),(6.75,-2.65),(-2.95,-3.0),(2.95,-3.0),(-7.02,.7),(7.02,.7)]:
    box('PRP_Sconces','M_Iron',xx,1.10,zz,.18,.30,.18)
    cyl('PRP_TorchCups','M_Gold',xx,1.30,zz,.13,.11)
    cyl('PRP_Flames','M_Flame',xx,1.47,zz,.075,.25,7)
for x in [-.22,0,.22]:
    cyl('PRP_Candles','M_Gold',x,2.28,-4.02,.08,.06)
    cyl('PRP_Candles','M_Parchment',x,2.41,-4.02,.025,.22)
    cyl('PRP_Flames','M_Flame',x,2.55,-4.02,.025,.07,6)
for (part,m),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(part+'_'+m+'_Mesh');mesh.from_pydata(verts,[],faces);mesh.update()
    ob=bpy.data.objects.new(part+'_'+m,mesh);scene.collection.objects.link(ob);ob.parent=root;mesh.materials.append(mats[m])
    if m!='M_Flame':
        be=ob.modifiers.new('Soft bevel','BEVEL');be.width=.018;be.segments=1
# Reference-only gameplay floors are separate export roots, never imported at runtime.
for name,x,z,w,d in [('Left',-5.6,-.7,2.8,4.2),('Center',0,-.35,5.6,4.9),('Right',5.6,-.7,2.8,4.2)]:
    mesh=bpy.data.meshes.new('REF_'+name)
    mesh.from_pydata([(x-w/2,-z-d/2,.005),(x+w/2,-z-d/2,.005),(x+w/2,-z+d/2,.005),(x-w/2,-z+d/2,.005)],[],[(0,1,2,3)]);mesh.update()
    ob=bpy.data.objects.new('REF_'+name+'_Floor_EXCLUDE',mesh);scene.collection.objects.link(ob);mesh.materials.append(mats['M_Cap'])
world=bpy.data.worlds.new('World_LibraryDusk');scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.06,.08,.16,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.35
ld=bpy.data.lights.new('LGT_key','SUN');ob=bpy.data.objects.new('LGT_key',ld);scene.collection.objects.link(ob);ld.energy=2.2;ld.color=(.62,.76,1);ob.rotation_euler=(.52,-.42,-.6)
ld=bpy.data.lights.new('LGT_fill','POINT');ob=bpy.data.objects.new('LGT_fill',ld);scene.collection.objects.link(ob);ob.location=(0,-3.5,7);ld.energy=1400;ld.color=(.45,.88,1);ld.shadow_soft_size=4
ld=bpy.data.lights.new('LGT_gallery','POINT');ob=bpy.data.objects.new('LGT_gallery',ld);scene.collection.objects.link(ob);ob.location=(0,4,3);ld.energy=140;ld.color=(1,.51,.18);ld.shadow_soft_size=1.2
cd=bpy.data.cameras.new('CAM_main');cam=bpy.data.objects.new('CAM_main',cd);scene.collection.objects.link(cam);cam.location=(0,-14,15)
cam.rotation_euler=(Vector((0,1.1,.55))-Vector(cam.location)).to_track_quat('-Z','Y').to_euler();cd.type='ORTHO';cd.ortho_scale=17.0;scene.camera=cam
scene.render.engine='BLENDER_EEVEE';scene.eevee.taa_render_samples=16
scene.render.resolution_x=960;scene.render.resolution_y=640;scene.render.resolution_percentage=100;scene.view_settings.view_transform='AgX'
t=artifacts.file(name='library-blockout.png',media_type='image/png');scene.render.filepath=str(t.path);scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG';bpy.ops.render.render(write_still=True);t.publish()
result={'root':root.name,'semantic_material_groups':len(parts),'materials':len(mats),'scope':root['scope']}

