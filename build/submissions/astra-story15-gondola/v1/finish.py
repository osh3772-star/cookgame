import math
from mathutils import Vector
scene=bpy.context.scene
main=bpy.data.objects['S15_MainDeck']
serving=bpy.data.objects['S15_ServingDeck']
prep=bpy.data.objects['S15_PrepBench']
def mat(name,rgb,rough=.8,metal=0):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*rgb,1)
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*rgb,1)
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    return m
honey=bpy.data.materials['MAT_Honey_Planks']
dark=bpy.data.materials['MAT_Basket_Dark']
rope=bpy.data.materials['MAT_Rope_Tan']
light=mat('MAT_Wood_Golden',(.64,.38,.16))
mid=mat('MAT_Wood_Mid',(.43,.21,.075))
red=mat('MAT_Canvas_Red',(.52,.025,.018),.9)
redlight=mat('MAT_Canvas_RedLight',(.68,.055,.025),.9)
steel=mat('MAT_Track_Iron',(.11,.13,.14),.48,.5)
brass=mat('MAT_Antique_Brass',(.39,.25,.08),.4,.58)
def box(name,parent,loc,size,material,bevel=.012):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
    o=bpy.context.object;o.name=name;o.dimensions=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.parent=parent;o.data.materials.append(material)
    if bevel:
        b=o.modifiers.new('Soft_Edges','BEVEL');b.width=bevel;b.segments=2
    return o
def tube(name,parent,a,b,r,material,sides=10):
    a=Vector(a);b=Vector(b);delta=b-a
    bpy.ops.mesh.primitive_cylinder_add(vertices=sides,radius=r,depth=delta.length,location=(a+b)*.5)
    o=bpy.context.object;o.name=name;o.parent=parent;o.data.materials.append(material)
    o.rotation_euler=delta.to_track_quat('Z','Y').to_euler()
    return o
def ring(name,parent,loc,rotation,r=.075):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.012,major_segments=12,minor_segments=5,location=loc,rotation=rotation)
    o=bpy.context.object;o.name=name;o.parent=parent;o.data.materials.append(rope)
    return o
def basket(root,minx,maxx,depth,open_side):
    width=maxx-minx;cx=(minx+maxx)*.5;half=depth*.5
    deck=bpy.data.objects[root.name+'_Deck'];deck.location.z=-.10;deck.dimensions.z=.13
    bpy.context.view_layer.objects.active=deck;deck.select_set(True)
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);deck.select_set(False)
    # Individually chamfered staggered boards; geometry/material colors export without textures.
    rows=round(depth/.43);step=depth/rows
    for row in range(rows):
        cuts=[minx+.055,maxx-.055]
        if width>3: cuts.insert(1,cx+(.38 if row%2 else -.38))
        for j in range(len(cuts)-1):
            x0=cuts[j];x1=cuts[j+1];y=-half+step*(row+.5)
            material=[honey,light,mid,honey][(row+j)%4]
            box(root.name+'_Plank_%02d_%d'%(row,j),root,((x0+x1)*.5,y,-.016),(x1-x0-.012,step-.014,.032),material,.006)
    # Low flush rim where the baskets meet, higher ropes only on the three closed sides.
    for y in [-half+.045,half-.045]:
        box(root.name+'_Rim_Y_'+str(y),root,(cx,y,-.025),(width,.09,.10),light,.018)
        tube(root.name+'_Rope_Y_'+str(y),root,(minx+.05,y,.17),(maxx-.05,y,.17),.052,rope)
        for k in range(max(3,round(width/.7))):
            x=minx+.28+k*(width-.56)/max(1,round(width/.7)-1)
            ring(root.name+'_RailWrap',root,(x,y,.17),(0,math.pi/2,0),.056)
    for side,x in [('west',minx+.045),('east',maxx-.045)]:
        box(root.name+'_Rim_'+side,root,(x,0,-.02),(.09,depth,.10 if side!=open_side else .045),light,.012)
        if side!=open_side:
            tube(root.name+'_Rope_'+side,root,(x,-half+.05,.17),(x,half-.05,.17),.052,rope)
            for k in range(max(3,round(depth/.7))):
                y=-half+.28+k*(depth-.56)/max(1,round(depth/.7)-1)
                ring(root.name+'_RailWrap',root,(x,y,.17),(math.pi/2,0,0),.056)
    # Woven hull strips and ribs stay below the walk plane.
    for z in [-.19,-.31,-.43]:
        for y in [-half+.025,half-.025]:
            box(root.name+'_Weave_Y',root,(cx,y,z),(width-.08,.045,.075),mid,.008)
        for x in [minx+.025,maxx-.025]:
            box(root.name+'_Weave_X',root,(x,0,z),(.045,depth-.08,.075),mid,.008)
    for k in range(round(width/.45)+1):
        x=minx+.1+(width-.2)*k/max(1,round(width/.45))
        for y in [-half+.008,half-.008]:
            box(root.name+'_HullBinding',root,(x,y,-.31),(.035,.045,.40),rope,.004)
    for k in range(round(depth/.45)+1):
        y=-half+.1+(depth-.2)*k/max(1,round(depth/.45))
        for x in [minx+.008,maxx-.008]:
            box(root.name+'_HullBinding',root,(x,y,-.31),(.045,.035,.40),rope,.004)
    # Posts with rope knots and short suspension cables, outside working lanes.
    for x in [minx+.10,maxx-.10]:
        for y in [-half+.10,half-.10]:
            tube(root.name+'_CornerPost',root,(x,y,-.08),(x,y,.32),.07,dark)
            for z in [.10,.145,.19]:
                ring(root.name+'_PostKnot',root,(x,y,z),(0,0,0),.076)
            outward=-.16 if x<cx else .16
            tube(root.name+'_Suspension',root,(x,y,.25),(x+outward,y+(.12 if y>0 else -.12),1.38),.024,rope,8)
    # Modest canvas pennants at outer corners, below any food/chef silhouette.
    x=minx+.08 if open_side=='east' else maxx-.08
    for y in [-half+.10,half-.10]:
        tube(root.name+'_FlagPole',root,(x,y,.12),(x,y,.78),.022,dark,8)
        sign=1 if open_side=='east' else -1
        verts=[(x,y,.72),(x+sign*.28,y,.65),(x+sign*.19,y,.59),(x,y,.57)]
        mesh=bpy.data.meshes.new('CanvasPennant');mesh.from_pydata(verts,[],[(0,1,2,3)]);mesh.update()
        o=bpy.data.objects.new(root.name+'_Pennant',mesh);scene.collection.objects.link(o);o.parent=root;o.data.materials.append(red)
        s=o.modifiers.new('CanvasThickness','SOLIDIFY');s.thickness=.006
basket(main,-3.9,1.05,6.8,'east')
basket(serving,1.15,3.85,3.16,'west')
# Two inlaid runners line up with the runtime prep carrier.
for x in [-3.35,-1.93]:
    box('PREP_Runner',main,(x,0,-.001),(.055,5.65,.01),steel,.002)
# Cabinet face seams/feet fit entirely in the registered prep rectangle.
for x in [-3.45,-2.91,-2.37,-1.83]:
    for y in [-.267,.267]:
        box('PREP_Panel',prep,(x,y,.39),(.49,.008,.46),mid,.006)
        tube('PREP_Handle',prep,(x-.075,y+(-.014 if y<0 else .014),.54),(x+.075,y+(-.014 if y<0 else .014),.54),.013,brass,8)
    for y in [-.19,.19]:
        box('PREP_Foot',prep,(x,y,.055),(.08,.10,.11),dark,.008)
# Decorative red windmill attached to the large basket's lower front wall, no runtime collider.
hub=Vector((-1.42,-3.43,-.30))
tube('MAIN_RotorHub',main,hub+Vector((0,-.10,0)),hub+Vector((0,.03,0)),.12,brass,12)
for i in range(4):
    angle=i*math.pi*.5+.35
    center=hub+Vector((math.sin(angle)*.37,-.08,math.cos(angle)*.37))
    blade=box('MAIN_RotorBlade',main,center,(.20,.035,.56),red if i%2 else redlight,.02)
    blade.rotation_euler.y=angle
# Apply bevels and group mesh islands by material within each semantic root for low draw-call cost.
# Blender source stays editable by loose mesh islands; functional motion roots remain separate.
for root in [main,serving,prep]:
    bymat={}
    for o in list(root.children):
        if o.type!='MESH':continue
        bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
        for mod in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mod.name)
        key=o.data.materials[0].name
        bymat.setdefault(key,[]).append(o)
    for material,objects in bymat.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0];bpy.ops.object.join()
        o=bpy.context.object;o.name=root.name+'_'+material.replace('MAT_','');o.parent=root
        o['semantic_parts']='Editable mesh islands; grouped by material for runtime rendering.'
    root['candidate_status']='Authored visual candidate from original footage; dimensions/timings/contact not measured.'
    root['runtime_motion']='main fixed' if root==main else 'host changes parent Z only'
bpy.ops.object.select_all(action='DESELECT')
scene.eevee.taa_render_samples=24
target=artifacts.file(name='story15-gondola-preview.png',media_type='image/png')
scene.render.filepath=str(target.path);scene.render.image_settings.media_type='IMAGE';scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True);target.publish()
result={'roots':[{ 'name':o.name,'mesh_count':len(o.children),'origin':list(o.location)} for o in [main,serving,prep]],'materials':len(bpy.data.materials),'contains_equipment':False}

