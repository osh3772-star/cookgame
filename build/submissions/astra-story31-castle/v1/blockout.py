import bpy, math
from mathutils import Vector
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.unit_settings.scale_length=1
root=bpy.data.objects.new('S31_CastleBackdrop',None)
scene.collection.objects.link(root)
root['scope']='Background only; no playable floor, stairs, game stations or moving board.'
root['coordinate_contract']='Blender (x,-gameZ,gameY); GLB Y-up. Runtime load this named root only.'
root['layout']='Story31 main x[-5.6,5.6] z[0,4.2] y0; service x[-4.9,0] z[-4.2,-1.4] y0.7; stairs x[-1.4,0] z[-1.4,0]'
mats={}
def mat(name,color,rough=.75,metal=0,emit=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*color,1)
    bs.inputs['Roughness'].default_value=rough
    bs.inputs['Metallic'].default_value=metal
    if emit:
        bs.inputs['Emission Color'].default_value=(*color,1);bs.inputs['Emission Strength'].default_value=emit
    mats[name]=m
    return name
mat('M_Slate',(0.19,.24,.30))
mat('M_StoneFace',(.37,.41,.43))
mat('M_StoneCap',(.49,.51,.48))
mat('M_DarkMortar',(.095,.12,.16))
mat('M_Walnut',(.22,.095,.048))
mat('M_WoodTop',(.38,.18,.08))
mat('M_Iron',(.055,.065,.075),.45,.65)
mat('M_Brass',(.48,.25,.07),.4,.65)
mat('M_WindowMoon',(.26,.49,.65),.4,0,.3)
mat('M_Amber',(.95,.28,.025),.45,0,2)
mat('M_ClothGreen',(.045,.14,.09))
mat('M_ClothBurgundy',(.22,.04,.045))
mat('M_Parchment',(.62,.49,.29))
parts={}
def appendgeom(part,material,verts,faces):
    key=(part,material);vs,fs=parts.setdefault(key,([],[]));n=len(vs)
    vs.extend([(x,-z,y) for x,y,z in verts])
    fs.extend([tuple(n+i for i in f) for f in faces])
def box(part,material,x,y,z,w,h,d):
    v=[(x+sx*w/2,y+sy*h/2,z+sz*d/2) for sx,sy,sz in [(-1,-1,-1),(1,-1,-1),(1,1,-1),(-1,1,-1),(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]]
    appendgeom(part,material,v,[(0,3,2,1),(4,5,6,7),(0,1,5,4),(3,7,6,2),(0,4,7,3),(1,2,6,5)])
def cyl(part,material,x,y,z,r,h,n=12):
    v=[]
    for yy in [y-h/2,y+h/2]:
        v.extend([(x+r*math.cos(2*math.pi*i/n),yy,z+r*math.sin(2*math.pi*i/n)) for i in range(n)])
    f=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    f.extend([(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    appendgeom(part,material,v,f)
def arch(part,material,cx,z,bottom,width,spring,depth):
    r=width/2
    poly=[(cx-r,bottom),(cx+r,bottom),(cx+r,spring)]
    poly.extend([(cx+r*math.cos(i*math.pi/12),spring+r*math.sin(i*math.pi/12)) for i in range(1,13)])
    v=[(x,y,z+dz) for dz in [-depth/2,depth/2] for x,y in poly]
    n=len(poly);f=[tuple(reversed(range(n))),tuple(range(n,2*n))]
    f.extend([(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)])
    appendgeom(part,material,v,f)
# Rear wall has real openings between piers, with recessed arched blue panes.
box('ENV_BackWall','M_DarkMortar',0,.93,-4.42,11.8,.7,.38)
for a,b in [(-5.9,-3.6),(-2,-.18),(.18,2),(3.6,5.9)]:
    box('ENV_BackWall','M_Slate',(a+b)/2,2.2,-4.42,b-a,2.5,.38)
box('ENV_BackWall','M_Slate',0,3.61,-4.42,11.8,.32,.38)
for cx in [-2.8,2.8]:
    arch('ENV_ArchWindows','M_StoneCap',cx,-4.40,1.18,1.7,2.58,.42)
    arch('ENV_ArchWindows','M_WindowMoon',cx,-4.13,1.31,1.33,2.55,.06)
    box('ENV_ArchWindows','M_Iron',cx,2.05,-4.06,.075,1.55,.07)
    box('ENV_ArchWindows','M_Iron',cx,2.45,-4.06,1.30,.075,.07)
    box('ENV_ArchWindows','M_StoneCap',cx,1.20,-4.08,1.9,.15,.6)
# Editable coursed masonry relief; leave window apertures readable.
for row in range(5):
    yy=.91+row*.48
    for col in range(16):
        xx=-5.55+col*.71+(row%2)*.34
        if xx>5.55:continue
        if yy>1.25 and (abs(xx+2.8)<.94 or abs(xx-2.8)<.94):continue
        box('ENV_BackStoneBlocks','M_StoneFace',xx,yy,-4.17,.665,.43,.16)
# Timber posts and slightly protruding side walls frame the playing space.
for xx in [-5.7,-.12,5.7]:
    box('ENV_TimberFrame','M_Walnut',xx,2.15,-4.02,.24,3.45,.38)
    box('ENV_TimberFrame','M_Brass',xx,.85,-3.99,.32,.12,.43)
box('ENV_TimberFrame','M_Walnut',0,3.72,-4.05,11.8,.22,.38)
for xx in [-5.95,5.95]:
    box('ENV_SideWalls','M_Slate',xx,.72,.15,.48,1.44,8.7)
    box('ENV_SideWalls','M_StoneCap',xx,1.50,.15,.62,.18,8.8)
    for i in range(12):
        zz=-3.9+i*.70
        box('ENV_SideStoneBlocks','M_StoneFace',xx+(.25 if xx<0 else -.25),.65,zz,.14,.58,.65)
# Service/dining divider and north edge parapet; no geometry in actual stair opening.
box('ENV_DiningDivider','M_Slate',.22,1.27,-2.85,.38,1.15,2.9)
box('ENV_DiningDivider','M_StoneCap',.22,1.88,-2.85,.51,.16,2.98)
box('ENV_DiningParapet','M_Slate',3.0,.91,-.55,5.6,1.0,.36)
box('ENV_DiningParapet','M_StoneCap',3.0,1.48,-.55,5.7,.16,.48)
box('ENV_ServiceParapet','M_Slate',-3.22,.95,-1.12,3.44,.5,.42)
box('ENV_ServiceParapet','M_StoneCap',-3.22,1.25,-1.12,3.54,.14,.52)
# Dining set in the non-playable upper-right room.
box('ENV_DiningFloor','M_Walnut',3.1,.61,-2.55,5.5,.18,3.65)
for i in range(11):
    box('ENV_DiningFloorPlanks','M_WoodTop',.55+i*.5,.715,-2.55,.47,.025,3.60)
box('PRP_DiningTable','M_WoodTop',3.1,1.47,-2.75,2.9,.18,1.35)
for xx in [2.0,4.2]:
    for zz in [-3.16,-2.34]:
        box('PRP_DiningTable','M_Walnut',xx,1.06,zz,.17,.72,.17)
for zz in [-3.7,-1.8]:
    box('PRP_Benches','M_WoodTop',3.1,1.04,zz,3.0,.14,.4)
    for xx in [2.0,4.2]:box('PRP_Benches','M_Walnut',xx,.85,zz,.16,.29,.28)
# Motivated torches, iron sconces and warm emissive stylized flames.
for xx in [-5.62,5.62]:
    for zz in [-2.5,2.4]:
        box('PRP_Sconces','M_Iron',xx,1.15,zz,.22,.38,.28)
        cyl('PRP_Sconces','M_Brass',xx,1.40,zz,.14,.12,10)
        cyl('PRP_Flames','M_Amber',xx,1.63,zz,.10,.34,7)
for xx in [2.65,3.1,3.55]:
    cyl('PRP_Candles','M_Brass',xx,1.61,-2.75,.14,.06)
    cyl('PRP_Candles','M_Parchment',xx,1.77,-2.75,.045,.28)
    cyl('PRP_Flames','M_Amber',xx,1.97,-2.75,.045,.12,6)
# Batch by semantic group and material; roots remain individually editable.
for (name,material),(verts,faces) in parts.items():
    mesh=bpy.data.meshes.new(name+'_'+material+'_Mesh');mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name+'_'+material,mesh);scene.collection.objects.link(obj);obj.parent=root;obj.data.materials.append(mats[material])
    if 'Flame' not in name:
        bevel=obj.modifiers.new('Soft stone and wood edges','BEVEL');bevel.width=.025;bevel.segments=1
# Reference-only floor outside export root, useful for judging the open game space.
mesh=bpy.data.meshes.new('REF_PlayArea_Mesh')
mesh.from_pydata([(-5.6,-4.2,-.025),(5.6,-4.2,-.025),(5.6,0,-.025),(-5.6,0,-.025)],[],[(0,1,2,3)]);mesh.update()
ref=bpy.data.objects.new('REF_PlayArea_EXCLUDE',mesh);scene.collection.objects.link(ref);ref.data.materials.append(mats['M_DarkMortar'])
world=bpy.data.worlds.new('World_CastleDusk');scene.world=world;world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.065,.09,.15,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.4
ld=bpy.data.lights.new('LGT_key','SUN');lo=bpy.data.objects.new('LGT_key',ld);scene.collection.objects.link(lo)
ld.energy=2;ld.color=(.67,.8,1);lo.rotation_euler=(.6,-.45,-.4)
ld=bpy.data.lights.new('LGT_fill','POINT');lo=bpy.data.objects.new('LGT_fill',ld);scene.collection.objects.link(lo)
lo.location=(0,-4.0,7.5);ld.energy=1500;ld.color=(1,.72,.43);ld.shadow_soft_size=4
cd=bpy.data.cameras.new('CAM_main');cam=bpy.data.objects.new('CAM_main',cd);scene.collection.objects.link(cam)
cam.location=(7,-13.5,13.8);target=Vector((0,.3,1.15));cam.rotation_euler=(target-Vector(cam.location)).to_track_quat('-Z','Y').to_euler()
cd.type='ORTHO';cd.ortho_scale=17.8;scene.camera=cam
scene.render.engine='BLENDER_EEVEE';scene.eevee.taa_render_samples=16
scene.render.resolution_x=900;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
target=artifacts.file(name='castle-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path);scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'groups':len(parts),'materials':len(mats),'scope':'Backdrop only; exclude REF_PlayArea_EXCLUDE and all cameras/lights on runtime import'}

