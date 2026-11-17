import bpy, math
from mathutils import Vector
scene=bpy.context.scene

def ensure_mat(name,color):
    m=bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes=True; m.diffuse_color=(*color,1)
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=(*color,1); bs.inputs['Roughness'].default_value=.78
    return m
ensure_mat('S36_Hemp',(.72,.49,.23))
ensure_mat('S36_CutBamboo',(.86,.52,.19))

for i,color in enumerate([(.70,.18,.018),(.85,.265,.026),(.94,.33,.042),(.78,.225,.018)]):
    material=bpy.data.materials['S36_Bamboo_%d'%i]
    material.diffuse_color=(*color,1)
    material.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*color,1)

def p(v): return (v[0],-v[2],v[1])

def tube(verts,faces,points,r,sides=6):
    start=len(verts)
    for j,point in enumerate(points):
        center=Vector(point)
        tangent=Vector(points[min(j+1,len(points)-1)])-Vector(points[max(0,j-1)])
        if tangent.length<1e-8: tangent=Vector((1,0,0))
        tangent.normalize(); seed=Vector((0,1,0))
        if abs(tangent.dot(seed))>.95: seed=Vector((0,0,1))
        u=tangent.cross(seed).normalized(); v=tangent.cross(u).normalized()
        for k in range(sides):
            a=2*math.pi*k/sides
            verts.append(tuple(center+r*(u*math.cos(a)+v*math.sin(a))))
    for j in range(len(points)-1):
        for k in range(sides):
            a=start+j*sides+k; b=start+j*sides+(k+1)%sides
            faces.append((a,b,b+sides,a+sides))

def part(name,parent,verts,faces,material):
    m=bpy.data.meshes.new(name+'_Mesh'); m.from_pydata([p(v) for v in verts],[],faces); m.update()
    o=bpy.data.objects.new(name,m); scene.collection.objects.link(o); o.parent=parent
    m.materials.append(material); return o

def join_parts(root,children,name):
    if not children: return
    bpy.ops.object.select_all(action='DESELECT')
    for o in children:
        if o.data.users>1: o.data=o.data.copy()
        vg=o.vertex_groups.new(name=o.name); vg.add(list(range(len(o.data.vertices))),1,'REPLACE')
        bpy.context.view_layer.objects.active=o
        for mod in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=mod.name)
        o.select_set(True)
    bpy.context.view_layer.objects.active=children[0]; bpy.ops.object.join()
    merged=bpy.context.object; merged.name=name; merged.parent=root

for name in ['S36_SupplyRaft']:
    deck=bpy.data.objects[name]; w=deck['width_dev']; d=deck['depth_dev']
    n=deck['log_count']; radius=deck['log_radius']; spacing=w/n
    rv=[]; rf=[]; cv=[]; cf=[]; nv=[]; nf=[]
    # Shallow individual lashings follow log curvature, with no raised rails over aisles.
    for i in range(n):
        x=-w/2+spacing*(i+.5); length=d-.055-(i%3)*.012
        for sign in [-1,1]:
            z=sign*(length/2+.0008); start=len(cv)
            cv.append((x,-radius,z))
            for k in range(12):
                a=2*math.pi*k/12
                cv.append((x+radius*.86*math.cos(a),-radius+radius*.86*math.sin(a),z))
            for k in range(12):
                face=(start,start+1+k,start+1+(k+1)%12)
                cf.append(face if sign<0 else tuple(reversed(face)))
            ring=[(x+radius*.46*math.cos(k*math.pi/9),-radius+radius*.46*math.sin(k*math.pi/9),z+sign*.001) for k in range(19)]
            tube(nv,nf,ring,.006,5)
        for z in [-d*.29+(i%3)*.09,d*.29-(i%3)*.09]:
            if i%3!=1: continue
            for shift in [-.018,.018]:
                ring=[(x+(radius+.012)*math.cos(k*math.pi/10),-radius+(radius+.012)*math.sin(k*math.pi/10),z+shift) for k in range(21)]
                tube(rv,rf,ring,.012,6)
            tube(rv,rf,[(x-.05,.012,z),(x-.09,.035,z+.05),(x-.03,.045,z+.095),(x+.035,.01,z+.03)],.014,6)
    # Rope wraps sit below the working deck at the ends, leaving every walking opening clear.
    for z in [-d/2+.09,d/2-.09]:
        for x in [-w/2+.20,w/2-.20]:
            for shift in [-.04,0,.04]:
                ring=[(x+shift,-.17+.09*math.sin(k*math.pi/10),z+.09*math.cos(k*math.pi/10)) for k in range(21)]
                tube(rv,rf,ring,.015,6)
    part(name+'_HempLashings',deck,rv,rf,bpy.data.materials['S36_Hemp'])
    part(name+'_CutEnds',deck,cv,cf,bpy.data.materials['S36_CutBamboo'])
    part(name+'_EndRings',deck,nv,nf,bpy.data.materials['S36_Bamboo_0'])
    join_parts(deck,[o for o in list(deck.children) if '_Log_' in o.name],name+'_BambooDeck')
    join_parts(deck,[o for o in list(deck.children) if '_UnderBinder' in o.name or '_EndTieBeam' in o.name],name+'_UnderBindings')
    deck['shell_revision']='v1 separate semantic deck, lashings, cut ends and under-bindings'

scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
target=artifacts.file(name='story36-supply-preview.png',media_type='image/png')
scene.render.filepath=str(target.path); bpy.ops.render.render(write_still=True); target.publish()
result={'roots':[{'name':name,'mesh_parts':len(bpy.data.objects[name].children)} for name in ['S36_SupplyRaft']], 'dimensions_dev':[4.2,2.8], 'exclude':['PREVIEW_Water_EXCLUDE','CAM_main','LGT_key','LGT_fill'],'game_qa':'pending Fubuki'}
