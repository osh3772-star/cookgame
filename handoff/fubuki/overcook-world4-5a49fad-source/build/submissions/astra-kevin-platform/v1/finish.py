import math
from mathutils import Vector
scene=bpy.context.scene
root=bpy.data.objects['HERO_KevinPlatform']
def material(name,color,rough=.65,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*color,1)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(*color,1)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    return m
wood=material('MAT_Deck_Teak',(.39,.17,.055))
woodlight=material('MAT_Deck_Honey',(.53,.28,.10))
wooddark=material('MAT_Frame_DarkWood',(.19,.075,.026))
boardmat=material('MAT_CuttingBoard',(.67,.36,.105),.5)
silver=material('MAT_Brushed_Steel',(.5,.59,.63),.34,.72)
rubber=material('MAT_Conveyor_Rubber',(.035,.043,.051),.85)
tread=material('MAT_Conveyor_Tread',(.075,.088,.095),.8)
white=material('MAT_Direction_White',(.82,.84,.76),.6)
rope=material('MAT_Rope',(.56,.37,.15),.9)
drainmat=material('MAT_Drain_Dark',(.018,.024,.028),.6)
def setmat(obj,mat):
    obj.data.materials.clear();obj.data.materials.append(mat)
def box(name,loc,size,mat,bevel=.018):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.parent=root;setmat(o,mat)
    if bevel:
        b=o.modifiers.new('Soft_edges','BEVEL');b.width=bevel;b.segments=2
    return o
def cyl(name,loc,radius,depth,mat,rotation=None):
    bpy.ops.mesh.primitive_cylinder_add(vertices=12,radius=radius,depth=depth,location=loc)
    o=bpy.context.object;o.name=name;o.parent=root;setmat(o,mat)
    if rotation:o.rotation_euler=rotation
    b=o.modifiers.new('Edge_bevel','BEVEL');b.width=.008;b.segments=2
    return o
for o in list(root.children):
    if o.name.startswith('PLATFORM_'):setmat(o,wooddark)
    elif 'CuttingSurface' in o.name:setmat(o,boardmat);o.modifiers['Soft_game_edges'].width=.045
    elif 'Cabinet' in o.name:setmat(o,wood)
    elif o.name.startswith('SINK_'):setmat(o,silver)
    elif o.name.startswith('BELT_'):setmat(o,rubber)
deck=bpy.data.objects['PLATFORM_Deck'];deck.dimensions.z=.14;deck.location.z=-.14
bpy.context.view_layer.objects.active=deck;deck.select_set(True)
bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);deck.select_set(False)
for i in range(8):
    box('PLATFORM_Plank_%02d'%i,(0,-1.03+i*.294,-.035),(4.2,.282,.07),wood if i%3 else woodlight,.008)
for side,x in [('Left',-2.13),('Right',2.13)]:
    box('PLATFORM_Rim_'+side,(x,0,-.025),(.14,2.4,.11),woodlight)
for side,y in [('North',1.14),('South',-1.14)]:
    box('PLATFORM_Rim_'+side,(0,y,-.025),(4.15,.12,.11),woodlight)
for x in [-2.03,2.03]:
    for y in [-1.03,1.03]:
        suffix=('%s_%s'%('L' if x<0 else 'R','S' if y<0 else 'N'))
        cyl('PLATFORM_Post_'+suffix,(x,y,.12),.085,.32,wooddark)
        for z in [.13,.175]:
            bpy.ops.mesh.primitive_torus_add(major_radius=.087,minor_radius=.014,major_segments=12,minor_segments=6,location=(x,y,z))
            o=bpy.context.object;o.name='PLATFORM_Rope_'+suffix+'_'+str(z);o.parent=root;setmat(o,rope)
for name in ['SINK_Cabinet','BOARD_North_Cabinet','BOARD_South_Cabinet']:
    o=bpy.data.objects[name];x,y,z=o.location;dx,dy,dz=o.dimensions
    box(name+'_Foot',(x,y,.075),(dx+.04,dy+.04,.15),wooddark)
    for p in [-.3,.3]:
        box(name+'_FrontSeam_'+str(p),(x+p,y-dy/2-.006,.38),(.012,.008,.43),wooddark,.002)
for lane,x,direction in [('North',-.37,1),('South',.37,-1)]:
    for y in [-.70,.70]:
        for side in [-1,1]:
            box('BELT_'+lane+'_Leg_'+str(y)+'_'+str(side),(x+side*.23,y,.32),(.09,.12,.64),silver,.01)
    for side in [-1,1]:
        box('BELT_'+lane+'_Rail_'+str(side),(x+side*.325,0,.78),(.055,1.96,.20),silver,.012)
    for y in [-.86,.86]:
        cyl('BELT_'+lane+'_Roller_'+str(y),(x,y,.77),.105,.69,silver,(0,math.pi/2,0))
    for j in range(9):
        y=-.72+j*.18
        box('BELT_'+lane+'_Tread_%02d'%j,(x,y,.823),(.56,.028,.012),tread,.002)
    for j,y in enumerate([-.53,0,.53]):
        verts=[(x+dx,y+direction*dy,.839) for dx,dy in [(-.19,-.08),(0,.10),(.19,-.08),(.19,-.15),(0,.03),(-.19,-.15)]]
        mesh=bpy.data.meshes.new('ArrowMesh_'+lane+'_'+str(j));mesh.from_pydata(verts,[],[(0,1,2,3,4,5)]);mesh.update()
        o=bpy.data.objects.new('BELT_'+lane+'_Arrow_'+str(j),mesh);scene.collection.objects.link(o);o.parent=root;setmat(o,white)
        sol=o.modifiers.new('Arrow_thickness','SOLIDIFY');sol.thickness=.006
# Faucet: continuous low-poly tube, with a semicircular gooseneck.
points=[Vector((-1.45,.45,.87)),Vector((-1.45,.45,1.17))]
for k in range(1,13):
    a=math.pi*k/12;points.append(Vector((-1.45,.23+.22*math.cos(a),1.17+.22*math.sin(a))))
points.append(Vector((-1.45,.01,1.09)))
verts=[];faces=[];sides=10
for i,p in enumerate(points):
    tangent=(points[min(i+1,len(points)-1)]-points[max(0,i-1)]).normalized()
    u=Vector((1,0,0));v=tangent.cross(u).normalized()
    for k in range(sides):
        a=2*math.pi*k/sides;verts.append(tuple(p+.037*(math.cos(a)*u+math.sin(a)*v)))
for i in range(len(points)-1):
    for k in range(sides):
        a=i*sides+k;b=i*sides+(k+1)%sides;c=(i+1)*sides+(k+1)%sides;d=(i+1)*sides+k
        faces.append((a,b,c,d))
faces.append(tuple(reversed(range(sides))));faces.append(tuple((len(points)-1)*sides+k for k in range(sides)))
mesh=bpy.data.meshes.new('FaucetTubeMesh');mesh.from_pydata(verts,[],faces);mesh.update()
o=bpy.data.objects.new('SINK_Faucet',mesh);scene.collection.objects.link(o);o.parent=root;setmat(o,silver)
for p in mesh.polygons:p.use_smooth=True
cyl('SINK_Faucet_Base',(-1.45,.45,.9),.076,.035,silver)
cyl('SINK_Tap',(-1.12,.40,.94),.048,.10,silver)
box('SINK_Tap_Handle',(-1.12,.40,1.0),(.17,.035,.03),silver,.008)
cyl('SINK_Drain',(-1.45,-.13,.707),.07,.014,drainmat)
bpy.ops.mesh.primitive_torus_add(major_radius=.073,minor_radius=.012,major_segments=16,minor_segments=6,location=(-1.45,-.13,.715))
o=bpy.context.object;o.name='SINK_Drain_Rim';o.parent=root;setmat(o,silver)
root['asset_status']='development candidate; Fubuki review pending; no game contact validation'
root['equipment_layout']='sink left; opposite belts centre; two chopping boards right'
root['game_import']='extract HERO_KevinPlatform only; discard scene camera and lights'
scene.eevee.taa_render_samples=16
scene.render.resolution_x=640;scene.render.resolution_y=480
scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
target=artifacts.file(name='kevin-platform-candidate.png',media_type='image/png')
scene.render.filepath=str(target.path)
scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'parts':len(root.children),'material_roles':10,'status':'candidate_for_fubuki','dimensions_m':[4.4,2.4],'animated':False}
