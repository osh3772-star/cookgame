import bpy, math
from mathutils import Vector
scene=bpy.context.scene
floor=bpy.data.objects['RST_FloorPatch']; wall=bpy.data.objects['RST_WallPanel']; drain=bpy.data.objects['RST_Drain']
# Remove the coplanar grout/tile top visible in the blockout; keep game floor top exactly local Y=0.
bpy.data.objects['FloorGroutSlab'].location.z=-.08
# Presentation-only shifts: geometry stays local to semantic roots, loader removes root translation.
for o in [floor,wall,drain]: o.location.z += .14
ground=bpy.data.objects['PREVIEW_Ground']; ground.location.z=-.025
def pos(v): return (v[0],-v[2],v[1])
def box(name,parent,p,d,m):
    bpy.ops.mesh.primitive_cube_add(size=1); o=bpy.context.object; o.name=name; o.parent=parent; o.location=pos(p)
    o.dimensions=(d[0],d[2],d[1]); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.data.materials.append(m); b=o.modifiers.new('SmallBevel','BEVEL'); b.width=.004; b.segments=2
    o.modifiers.new('WeightedNormals','WEIGHTED_NORMAL'); return o
wood=bpy.data.materials['RST_HoneyWood']; dark=bpy.data.materials['RST_DarkRoof']; green=bpy.data.materials['RST_Foliage']
for x in [-.4,-.2,0,.2,.4]:
    box('WainscotSeam',wall,(x,.16,.113),(.008,.26,.006),dark)
for y in [.48,.74]:
    box('WallTileJoint',wall,(0,y,.087),(1.16,.008,.008),wood)
box('WallTileJoint',wall,(0,.65,.087),(.008,.70,.008),wood)
# Lanceolate leaves on the existing bamboo canes, low-poly and double-sided.
plant=bpy.data.objects['RST_BambooPot']
for stem,(x,z,h) in enumerate([(-.07,-.04,.87),(.07,.03,1.08),(0,.075,.73)]):
    for j in range(3):
        y=.3+h*(.53+j*.15)
        for side in [-1,1]:
            a=stem*1.9+j*1.1+(0 if side==1 else math.pi)
            length=.23+.025*j; width=.045
            origin=Vector(pos((x,y,z)))
            direction=Vector((math.cos(a),math.sin(a),.26)).normalized()
            cross=Vector((-math.sin(a),math.cos(a),0))
            vs=[origin,origin+direction*length*.42+cross*width,origin+direction*length*.55+Vector((0,0,.018)),origin+direction*length,origin+direction*length*.42-cross*width]
            mesh=bpy.data.meshes.new('BambooLeafMesh'); mesh.from_pydata([tuple(v) for v in vs],[],[(0,1,2),(1,3,2),(3,4,2),(4,0,2)])
            mesh.materials.append(green); o=bpy.data.objects.new('BambooLeaf',mesh); scene.collection.objects.link(o); o.parent=plant
# Pot lip adds a clear vessel silhouette.
bpy.ops.mesh.primitive_torus_add(major_radius=.181,minor_radius=.017,major_segments=24,minor_segments=8)
rim=bpy.context.object; rim.name='PotRim'; rim.parent=plant; rim.location=(0,0,.297); rim.data.materials.append(bpy.data.materials['RST_Terracotta'])
# Consolidate static meshes by material within each reusable semantic root.
roots=[o for o in bpy.data.objects if o.type=='EMPTY' and o.name.startswith('RST_')]
for root in roots:
    groups={}
    for obj in list(root.children_recursive):
        if obj.type!='MESH': continue
        bpy.context.view_layer.objects.active=obj
        for mod in list(obj.modifiers):
            bpy.ops.object.modifier_apply(modifier=mod.name)
        groups.setdefault(obj.data.materials[0].name if obj.data.materials else 'None',[]).append(obj)
    for key,objs in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for obj in objs: obj.select_set(True)
        bpy.context.view_layer.objects.active=objs[0]
        if len(objs)>1: bpy.ops.object.join()
        bpy.context.object.name=root.name+'__'+key
# Lightly lift fill so warm material colours remain readable on H255's small screen.
bpy.data.objects['LGT_fill'].data.energy=230
scene.eevee.taa_render_samples=32
target=artifacts.file(name='restaurant-kit-final.png',media_type='image/png')
scene.render.filepath=str(target.path); scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True); target.publish()
result={'roots':{r.name:len([o for o in r.children_recursive if o.type=='MESH']) for r in roots},'totalMeshParts':sum(len([o for o in r.children_recursive if o.type=='MESH']) for r in roots),'materials':len(bpy.data.materials),'note':'Runtime loader selects six RST roots, removes presentation translation, excludes PREVIEW_Ground/cameras/lights.'}
