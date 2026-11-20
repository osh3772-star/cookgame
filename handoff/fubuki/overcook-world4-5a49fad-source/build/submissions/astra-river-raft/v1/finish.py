import bpy, math
from mathutils import Vector
scene=bpy.context.scene
def pos(v): return (v[0],-v[2],v[1])
rope=bpy.data.materials['S21_HempRope']; endwood=bpy.data.materials['S21_EndGrain']
for i,c in enumerate([(.63,.205,.025),(.77,.29,.035),(.85,.37,.055),(.69,.24,.025)]):
    m=bpy.data.materials['S21_Timber_%d'%i]; m.diffuse_color=(*c,1)
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*c,1)
def mesh_part(name,parent,verts,faces,mat):
    mesh=bpy.data.meshes.new(name+'Mesh'); mesh.from_pydata([pos(p) for p in verts],[],faces); mesh.update()
    o=bpy.data.objects.new(name,mesh); scene.collection.objects.link(o); o.parent=parent; mesh.materials.append(mat)
    return o
def tube_append(verts,faces,points,radius,sides=6):
    start=len(verts)
    for j,p in enumerate(points):
        p=Vector(p)
        t=Vector(points[min(j+1,len(points)-1)])-Vector(points[max(j-1,0)])
        if t.length < 1e-8: t=Vector((1,0,0))
        t.normalize(); seed=Vector((0,1,0))
        if abs(t.dot(seed))>.95: seed=Vector((0,0,1))
        u=t.cross(seed).normalized(); v=t.cross(u).normalized()
        for k in range(sides):
            a=2*math.pi*k/sides
            verts.append(tuple(p+radius*(u*math.cos(a)+v*math.sin(a))))
    for j in range(len(points)-1):
        for k in range(sides):
            a=start+j*sides+k; b=start+j*sides+(k+1)%sides
            faces.append((a,b,b+sides,a+sides))
def join_role(deck,children,name):
    if not children: return
    bpy.ops.object.select_all(action='DESELECT')
    for o in children:
        bpy.context.view_layer.objects.active=o
        for modifier in list(o.modifiers):
            bpy.ops.object.modifier_apply(modifier=modifier.name)
        o.select_set(True)
    bpy.context.view_layer.objects.active=children[0]; bpy.ops.object.join()
    merged=bpy.context.object; merged.name=name; merged.parent=deck
for deck in [bpy.data.objects['S21_PrepRaft'],bpy.data.objects['S21_CookRaft']]:
    w=deck['width_dev']; d=deck['depth_dev']; n=round(w/.28); spacing=w/n; radius=spacing*.51
    rv=[]; rf=[]; cv=[]; cf=[]
    # Two braided lashings follow the upper log surface, not a floating straight board.
    for zbase in [-d*.31,d*.31]:
        for braid in [-.018,.018]:
            points=[]
            count=max(12,int(w/.035))
            for j in range(count+1):
                x=-w/2+spacing*.06+(w-spacing*.12)*j/count
                idx=min(n-1,max(0,int((x+w/2)/spacing)))
                center=-w/2+spacing*(idx+.5); dx=x-center
                height=-radius+math.sqrt(max(.00001,radius*radius-dx*dx))+.022
                points.append((x,height,zbase+braid))
            tube_append(rv,rf,points,.014,6)
    # Low rope perimeter. It stays below the working surface and belongs to the shell.
    for yy in [.035,.075]:
        points=[(-w/2+.08,yy,-d/2+.08),(w/2-.08,yy,-d/2+.08),(w/2-.08,yy,d/2-.08),(-w/2+.08,yy,d/2-.08),(-w/2+.08,yy,-d/2+.08)]
        tube_append(rv,rf,points,.025,8)
    # Tied corner posts; finite loops and rope ends give visible construction.
    for x in [-w/2+.08,w/2-.08]:
        for z in [-d/2+.08,d/2-.08]:
            for yy in [.012,.052,.092]:
                points=[(x+.112*math.cos(j*math.pi/12),yy,z+.112*math.sin(j*math.pi/12)) for j in range(25)]
                tube_append(rv,rf,points,.018,6)
            tube_append(rv,rf,[(x-.10,.1,z),(x-.16,.045,z+.04),(x-.18,-.02,z+.08)],.018,6)
    # Lighter cut ends and shallow growth-ring geometry on the exposed log ends.
    for i in range(n):
        x=-w/2+spacing*(i+.5); length=d+.10+(.035 if i%3==0 else 0)
        for sign in [-1,1]:
            zz=sign*(length/2+.001)
            start=len(cv); cv.append((x,-radius,zz))
            for k in range(12):
                a=2*math.pi*k/12; rr=radius*.86
                cv.append((x+rr*math.cos(a),-radius+rr*math.sin(a),zz))
            for k in range(12):
                face=(start,start+1+k,start+1+(k+1)%12)
                cf.append(face if sign<0 else tuple(reversed(face)))
            pts=[(x+radius*.52*math.cos(j*math.pi/9),-radius+radius*.52*math.sin(j*math.pi/9),zz+sign*.002) for j in range(19)]
            tube_append(rv,rf,pts,.006,5)
    mesh_part(deck.name+'_RopeLashings',deck,rv,rf,rope)
    mesh_part(deck.name+'_CutEnds',deck,cv,cf,endwood)
    # Preserve semantic edit groups while reducing repeated draw objects for the game.
    join_role(deck,[o for o in list(deck.children) if '_Log_' in o.name],deck.name+'_TimberDeck')
    join_role(deck,[o for o in list(deck.children) if '_UnderBinder' in o.name],deck.name+'_UnderBinders')
    join_role(deck,[o for o in list(deck.children) if '_CornerPost' in o.name],deck.name+'_CornerPosts')
    deck['shell_revision']='v1 rope/cut-end finish'
scene.render.image_settings.media_type='IMAGE'; scene.render.image_settings.file_format='PNG'
target=artifacts.file(name='river-raft-preview.png',media_type='image/png')
scene.render.filepath=str(target.path); bpy.ops.render.render(write_still=True); target.publish()
result={'roots':[{'name':n,'mesh_parts':len(bpy.data.objects[n].children),'floor_y':0} for n in ['S21_PrepRaft','S21_CookRaft']],
        'presentation_only':['PREVIEW_Water','CAM_main','LGT_key','LGT_fill'],
        'collision_and_gameplay_qa':'pending Fubuki','dimensions_policy':'authored DEV'}

