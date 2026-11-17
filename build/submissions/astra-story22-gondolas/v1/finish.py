import bpy, math
from mathutils import Vector
scene=bpy.context.scene
names=['S22_ServeDeck','S22_PrepDeck','S22_CookDeck']
roots=[bpy.data.objects[n] for n in names]
def pos(v): return (v[0],-v[2],v[1])
def mat(name,c,rough=.85):
    m=bpy.data.materials.new(name); m.diffuse_color=(*c,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF'); p.inputs['Base Color'].default_value=(*c,1); p.inputs['Roughness'].default_value=rough
    return m
weave=mat('S22_WickerWeave',(.58,.32,.09)); lightweave=mat('S22_WickerLight',(.67,.40,.14))
red=mat('S22_RedLifeRing',(.75,.065,.025)); white=mat('S22_CreamLifeRing',(.90,.84,.62)); cloth=mat('S22_FlagGreen',(.14,.34,.09))
hemp=bpy.data.materials['S22_Hemp']
class Tubes:
    def __init__(self): self.v=[]; self.f=[]; self.mi=[]
    def segment(self,a,b,r,mi=0,sides=6):
        a=Vector(a); b=Vector(b); axis=(b-a).normalized(); helper=Vector((0,1,0))
        if abs(axis.dot(helper))>.9: helper=Vector((1,0,0))
        u=axis.cross(helper).normalized()*r; v=axis.cross(u).normalized()*r; start=len(self.v)
        for p in [a,b]:
            for j in range(sides): self.v.append(pos(p+u*math.cos(j*math.tau/sides)+v*math.sin(j*math.tau/sides)))
        for j in range(sides): self.f.append((start+j,start+(j+1)%sides,start+sides+(j+1)%sides,start+sides+j)); self.mi.append(mi)
        self.f.extend([tuple(start+j for j in reversed(range(sides))),tuple(start+sides+j for j in range(sides))]); self.mi.extend([mi,mi])
    def path(self,points,r,mi=0,sides=6):
        for a,b in zip(points,points[1:]): self.segment(a,b,r,mi,sides)
    def object(self,name,parent,mats):
        mesh=bpy.data.meshes.new(name+'Mesh'); mesh.from_pydata(self.v,[],self.f); mesh.update()
        o=bpy.data.objects.new(name,mesh); scene.collection.objects.link(o); o.parent=parent
        for m in mats: mesh.materials.append(m)
        for poly,idx in zip(mesh.polygons,self.mi): poly.material_index=idx
        return o
def join_group(name,parent,objects):
    if not objects: return
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.join(); o=bpy.context.object; o.name=name; o.parent=parent
    return o
for root in roots:
    w=root['width_dev']; d=root['depth_dev']
    # Fix observed coplanar deck/base surfaces: base now ends below plank bottoms.
    bpy.data.objects[root.name+'_UnderDeck'].location.z=-.25
    planks=[o for o in root.children if '_Plank_' in o.name]
    join_group(root.name+'_DeckPlanks',root,planks)
    rims=[o for o in root.children if '_OuterRim' in o.name or '_HatchSideRim' in o.name]
    join_group(root.name+'_CreamRim',root,rims)
    ribs=Tubes()
    # Seven broad horizontal woven strands around the tapered basket wall.
    for row in range(7):
        y=-.20-row*.075; scale=1-.09*((-.14-y)/.63)
        wx=w*scale/2+.012; dz=d*scale/2+.012
        corners=[(-wx,y,-dz),(wx,y,-dz),(wx,y,dz),(-wx,y,dz),(-wx,y,-dz)]
        ribs.path(corners,.022,row%2,6)
    # Upright stakes alternate relief slightly; all are below the gameplay surface.
    for side in [-1,1]:
        for k in range(round(w/.18)+1):
            x=-w/2+k*w/round(w/.18)
            ribs.segment((x*.92,-.72,side*(d*.92/2+.025)),(x,-.17,side*(d/2+.025)),.012,0,5)
        for k in range(round(d/.18)+1):
            z=-d/2+k*d/round(d/.18)
            ribs.segment((side*(w*.92/2+.025),-.72,z*.92),(side*(w/2+.025),-.17,z),.012,0,5)
    ribs.object(root.name+'_WickerWeave',root,[weave,lightweave])
    bindings=Tubes()
    for edge in [-1,1]:
        for x0 in [-w*.35,w*.35]:
            for loop in range(4):
                x=x0+(loop-1.5)*.035
                pts=[(x,.035+.088*math.cos(i*math.tau/20),edge*d/2+.088*math.sin(i*math.tau/20)) for i in range(21)]
                bindings.path(pts,.014,0,5)
    # Slender under-floor corner bracing, visually joining rim and basket.
    for x in [-w*.43,w*.43]:
        for z in [-d*.43,d*.43]: bindings.segment((x,-.72,z),(x/ .92,-.07,z/.92),.025,0,6)
    bindings.object(root.name+'_RopeBindings',root,[hemp])
    if root.name!='S22_CookDeck':
        ring=Tubes(); rr=.21
        for i in range(32):
            a=i*math.tau/32; b=(i+1)*math.tau/32
            ring.segment((rr*math.cos(a),-.40+rr*math.sin(a),d/2+.045),(rr*math.cos(b),-.40+rr*math.sin(b),d/2+.045),.052,0 if (i//4)%2 else 1,8)
        ring.object(root.name+'_LifeRing',root,[red,white])
    else:
        # Small fabric pennants under the front rim, clear of walkable floor/gear.
        verts=[]; faces=[]
        for i in range(6):
            x=-w*.38+i*w*.15; k=len(verts)
            verts.extend([pos((x,-.13,d/2+.06)),pos((x+.48,-.13,d/2+.06)),pos((x+.24,-.56,d/2+.09))]); faces.append((k,k+2,k+1))
        mesh=bpy.data.meshes.new('S22_FrontPennantsMesh'); mesh.from_pydata(verts,[],faces); mesh.update()
        flags=bpy.data.objects.new('S22_CookDeck_FrontPennants',mesh); scene.collection.objects.link(flags); flags.parent=root
        for m in [red,cloth,white]: mesh.materials.append(m)
        for p in mesh.polygons: p.material_index=p.index%3
        mod=flags.modifiers.new('FabricThickness','SOLIDIFY'); mod.thickness=.007
ground=bpy.data.objects['PREVIEW_Sky']; ground.dimensions=(50,40,.05)
scene.render.resolution_x=1100; scene.render.resolution_y=760
target=artifacts.file(name='story22-gondola-shells-preview.png',media_type='image/png')
scene.render.filepath=str(target.path); scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
bpy.ops.render.render(write_still=True); target.publish()
result={'roots':names,'revisionIntent':'remove coplanar floor artifact; add wicker, bindings and rings','meshGroups':{r.name:len([o for o in r.children if o.type=='MESH']) for r in roots},'render':'CAM_main','gameplayQA':'not performed'}
