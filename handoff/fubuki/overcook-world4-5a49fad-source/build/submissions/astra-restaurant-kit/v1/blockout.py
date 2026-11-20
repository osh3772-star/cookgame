import bpy, math
from mathutils import Vector

# Scene Passport: static metre-scale restaurant prop kit, six named reusable roots.
# Original Story 1-1 reference informs material/layout vocabulary, not exact dimensions.
# Camera: isometric 900x650, floor+wall primary, furniture/plant secondary.
# Warm beige tile, dark roof, warm wood, red seating, restrained jade foliage.
# No station/chef/collider/animation ownership; game derives placement separately.
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
def pos(v): return (v[0],-v[2],v[1])
def mat(name,c,rough=.75,metal=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1)
    p.inputs['Roughness'].default_value=rough; p.inputs['Metallic'].default_value=metal
    return m
tileA=mat('RST_StoneWarm',(0.47,.44,.32))
tileB=mat('RST_StoneLight',(.58,.55,.42))
tileC=mat('RST_StoneGrey',(.39,.41,.34))
grout=mat('RST_Grout',(.16,.18,.14))
wood=mat('RST_HoneyWood',(.43,.23,.085))
dark=mat('RST_DarkRoof',(.055,.065,.057))
cream=mat('RST_Plaster',(.72,.66,.48))
red=mat('RST_RedLacquer',(.5,.055,.025),.42)
iron=mat('RST_DrainIron',(.16,.19,.18),.4,.6)
green=mat('RST_Foliage',(.10,.29,.105))
bamboo=mat('RST_Bamboo',(.32,.42,.12))
terracotta=mat('RST_Terracotta',(.45,.18,.065))
def root(name,display):
    o=bpy.data.objects.new(name,None); scene.collection.objects.link(o); o.location=pos(display)
    o['origin_contract']='Clone this root, reset transform, then position in game X/Y/Z.'
    return o
def box(name,parent,p,d,m,bevel=.015):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=bpy.context.object; o.name=name; o.parent=parent; o.location=pos(p); o.dimensions=(d[0],d[2],d[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bevel:
        b=o.modifiers.new('EdgeSoftness','BEVEL'); b.width=bevel; b.segments=2
        o.modifiers.new('WeightedCornerNormals','WEIGHTED_NORMAL')
    return o
def cyl(name,parent,p,r,depth,m,vertices=20):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=r,depth=depth)
    o=bpy.context.object; o.name=name; o.parent=parent; o.location=pos(p); o.data.materials.append(m)
    b=o.modifiers.new('RoundedRim','BEVEL'); b.width=.012; b.segments=2
    o.modifiers.new('WeightedCornerNormals','WEIGHTED_NORMAL')
    return o
floor=root('RST_FloorPatch',(-1.5,0,0))
box('FloorGroutSlab',floor,(0,-.055,0),(2.64,.11,2.64),grout)
for ix in range(4):
    for iz in range(4):
        box('Tile_%d_%d'%(ix,iz),floor,((ix-1.5)*.66,-.012,(iz-1.5)*.66),(.646,.024,.646),[tileA,tileB,tileC][(ix*3+iz*2)%3],.008)
wall=root('RST_WallPanel',(-1.5,0,-1.14))
box('WallPlaster',wall,(0,.52,0),(1.32,1.04,.16),cream)
box('WallBase',wall,(0,.16,.015),(1.32,.32,.19),wood)
for x in [-.62,.62]:
    box('WallPost',wall,(x,.58,.04),(.08,1.16,.24),wood)
box('WallLintel',wall,(0,1.04,.03),(1.38,.12,.26),wood)
box('RoofCap',wall,(0,1.17,.015),(1.48,.16,.42),dark)
drain=root('RST_Drain',(-1.5,.005,.46))
box('DrainRecess',drain,(0,-.007,0),(.43,.014,.43),dark,.008)
for x in [-.206,.206]: box('DrainFrame',drain,(x,.004,0),(.018,.016,.43),iron,.003)
for z in [-.206,.206]: box('DrainFrame',drain,(0,.004,z),(.40,.016,.018),iron,.003)
for j in range(9): box('DrainBar',drain,((j-4)*.042,.004,0),(.015,.016,.39),iron,.002)
table=root('RST_DiningSet',(1.2,0,.6))
cyl('TableTop',table,(0,.59,0),.39,.10,wood,32)
cyl('TableStem',table,(0,.29,0),.095,.49,dark)
cyl('TableBase',table,(0,.04,0),.235,.08,dark)
for i in range(4):
    a=i*math.pi/2; x=.64*math.cos(a); z=.64*math.sin(a)
    cyl('StoolSeat_%d'%i,table,(x,.32,z),.17,.08,red,24)
    for dx,dz in [(-.09,-.09),(-.09,.09),(.09,-.09),(.09,.09)]:
        box('StoolLeg',table,(x+dx,.14,z+dz),(.04,.28,.04),wood,.006)
plant=root('RST_BambooPot',(1.5,0,-1.3))
cyl('Pot',plant,(0,.15,0),.19,.3,terracotta,24)
cyl('Soil',plant,(0,.30,0),.16,.015,dark,24)
for i,(x,z,h) in enumerate([(-.07,-.04,.87),(.07,.03,1.08),(0,.075,.73)]):
    cyl('BambooStalk_%d'%i,plant,(x,.3+h/2,z),.025,h,bamboo,10)
    for j in range(1,4):
        cyl('BambooNode',plant,(x,.3+h*j/4,z),.03,.025,bamboo,10)
# Short open wooden railing, inspired by restaurant boundary details. No collision contract.
rail=root('RST_LowRail',(.6,0,-1.3))
for x in [-.45,.45]: box('RailPost',rail,(x,.24,0),(.07,.48,.07),wood)
box('RailCap',rail,(0,.47,0),(.98,.065,.10),wood)
box('RailBase',rail,(0,.08,0),(.92,.06,.07),wood)
for x in [-.3,-.15,0,.15,.3]: box('RailSpindle',rail,(x,.27,0),(.035,.36,.035),dark,.005)
# Neutral display floor is NOT a reusable game root.
box('PREVIEW_Ground',None,(0,-.14,0),(7,.05,4.5),mat('PreviewBackground',(.19,.23,.22)),.01)
world=bpy.data.worlds.new('RestaurantStudioWorld'); scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.30,.34,.32,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.35
bpy.ops.object.light_add(type='SUN',location=(3,-4,7)); key=bpy.context.object; key.name='LGT_key'; key.data.energy=2.1; key.data.angle=.35
key.rotation_euler=(.45,-.45,-.5)
bpy.ops.object.light_add(type='POINT',location=(-3,-3,4)); fill=bpy.context.object; fill.name='LGT_fill'; fill.data.energy=180; fill.data.shadow_soft_size=2.0
bpy.ops.object.camera_add(location=(5,-8,7)); cam=bpy.context.object; cam.name='CAM_main'
cam.rotation_euler=(Vector((0,0,.35))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'; cam.data.ortho_scale=7.4; scene.camera=cam
scene.render.engine='BLENDER_EEVEE'; scene.eevee.taa_render_samples=16
scene.render.resolution_x=900; scene.render.resolution_y=650; scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
out=artifacts.file(name='restaurant-kit-blockout.png',media_type='image/png')
scene.render.filepath=str(out.path); scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True); out.publish()
result={'roots':[x.name for x in [floor,wall,drain,table,plant,rail]],'units':'metres; game up is glTF Y','floorPatchSide':2.64,'wallWidth':1.32,'wallHeight':1.25,'displayGround':'PREVIEW_Ground, exclude at runtime'}
