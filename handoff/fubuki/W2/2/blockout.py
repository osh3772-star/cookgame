import bpy, math
from mathutils import Vector
# Scene Passport: static editable game shell kit, DEV metre scale, 1100x760.
# Hero three connected honey-wood wicker baskets; no stations/actors/collision.
# S22 roots own local floor Y=0 and centre origin; display-only root translation.
# Camera high 3/4; blue display ground only, warm daylight key, soft point fill.
# Serve/prep 2.8x2.8, cook4.9x4.9. Raised rails only at outer edges, no seam walls.
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
def pos(v): return (v[0],-v[2],v[1])
def mat(name,c,rough=.8):
    m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=rough
    return m
wood=[mat('S22_DeckHoney_%d'%i,c) for i,c in enumerate([(.66,.37,.12),(.76,.46,.17),(.82,.54,.24),(.72,.40,.11)])]
wicker=mat('S22_WickerOchre',(.43,.22,.065)); trim=mat('S22_BambooCream',(.78,.60,.31)); rope=mat('S22_Hemp',(.61,.42,.19))
sky=mat('PreviewSky',(.16,.44,.65),1)
def box(name,parent,p,d,m):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o=bpy.context.object; o.name=name; o.parent=parent; o.location=pos(p); o.dimensions=(d[0],d[2],d[1])
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m)
    return o
def cylinder(name,parent,p,r,length,m,axis='y'):
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=r,depth=length)
    o=bpy.context.object; o.name=name; o.parent=parent; o.location=pos(p)
    if axis=='x': o.rotation_euler[1]=math.pi/2
    elif axis=='z': o.rotation_euler[0]=math.pi/2
    o.data.materials.append(m); return o
def basket(name,w,d,display,outer_left,outer_right):
    root=bpy.data.objects.new(name,None); scene.collection.objects.link(root); root.location=pos(display)
    root['width_dev']=w; root['depth_dev']=d; root['floor_y']=0.0
    root['origin_contract']='Reset root translation only; preserve rotations/scale/children and glTF Y-up conversion.'
    root['role']='basket_shell_no_stations_no_collision'
    box(name+'_UnderDeck',root,(0,-.14,0),(w,.28,d),wicker)
    # True 4-sided tapered basket, hollow internal cavity excluded beneath the deck.
    verts=[]
    for y,s in [(-.77,.91),(-.14,1.0)]:
        for x,z in [(-w/2,-d/2),(w/2,-d/2),(w/2,d/2),(-w/2,d/2)]: verts.append(pos((x*s,y,z*s)))
    faces=[(0,3,2,1),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    mesh=bpy.data.meshes.new(name+'_BasketBodyMesh'); mesh.from_pydata(verts,[],faces); mesh.update()
    body=bpy.data.objects.new(name+'_BasketBody',mesh); scene.collection.objects.link(body); body.parent=root; body.data.materials.append(wicker)
    # Wide planks divided at staggered joins. All plank tops exactly game Y=0.
    rows=round(d/.35); step=d/rows
    for row in range(rows):
        z=-d/2+step*(row+.5); cut=(-.18 if row%2 else .18)*w
        for col,(a,b) in enumerate([(-w/2,cut),(cut,w/2)]):
            o=box(name+'_Plank_%02d_%d'%(row,col),root,((a+b)/2,-.055,z),(b-a-.014,.11,step-.012),wood[(row+col)%4])
            bevel=o.modifiers.new('RoundedPlankEdge','BEVEL'); bevel.width=.012; bevel.segments=1
            o.modifiers.new('PlankNormals','WEIGHTED_NORMAL')
    for z in [-d/2,d/2]: cylinder(name+'_OuterRim',root,(0,.035,z),.075,w+.08,trim,'x')
    if outer_left:
        # Outer serving side retains a central hatch opening.
        for z in [-d*.37,d*.37]: cylinder(name+'_HatchSideRim',root,(-w/2,.035,z),.075,d*.24,trim,'z')
    if outer_right: cylinder(name+'_OuterRimEast',root,(w/2,.035,0),.075,d+.08,trim,'z')
    return root
roots=[basket('S22_ServeDeck',2.8,2.8,(-4.2,0,.7),True,False),basket('S22_PrepDeck',2.8,2.8,(-1.4,0,.7),False,False),basket('S22_CookDeck',4.9,4.9,(2.45,0,-.35),False,True)]
box('PREVIEW_Sky',None,(0,-1.25,0),(16,.05,12),sky)
world=bpy.data.worlds.new('S22_Daylight'); scene.world=world; world.use_nodes=True
world.node_tree.nodes['Background'].inputs['Color'].default_value=(.43,.57,.70,1)
world.node_tree.nodes['Background'].inputs['Strength'].default_value=.45
def aim(o,target): o.rotation_euler=(Vector(pos(target))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=pos((6.8,12.5,14)))
cam=bpy.context.object; cam.name='CAM_main'; cam.data.type='ORTHO'; cam.data.ortho_scale=12.5; aim(cam,(-.35,-.1,-.1)); scene.camera=cam
bpy.ops.object.light_add(type='SUN',location=pos((-4,8,-5)))
key=bpy.context.object; key.name='LGT_key'; key.data.energy=2.2; key.data.angle=.25; aim(key,(0,0,0))
bpy.ops.object.light_add(type='POINT',location=pos((3,7,5)))
fill=bpy.context.object; fill.name='LGT_fill'; fill.data.energy=800; fill.data.shadow_soft_size=4
scene.render.engine='BLENDER_EEVEE'; scene.render.resolution_x=1100; scene.render.resolution_y=760; scene.render.resolution_percentage=100
scene.view_settings.view_transform='AgX'
target=artifacts.file(name='s22-shell-blockout.png',media_type='image/png')
scene.render.filepath=str(target.path); scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True); target.publish()
result={'roots':[o.name for o in roots],'objects':len(bpy.data.objects),'contract':'static shell, Y0, dev scale, no gameplay stations'}
