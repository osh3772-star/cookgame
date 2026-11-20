"""Fubuki Story 4-1 roadside signal: editable Blender reference candidate."""
import bpy,math
from pathlib import Path
from mathutils import Vector
rootdir=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(name,c,rough=.66,metal=0,glow=0):
    m=bpy.data.materials.new(name);m.diffuse_color=(*c,1);m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
    p.inputs['Emission Color'].default_value=m.diffuse_color;p.inputs['Emission Strength'].default_value=glow
    return m
slate=mat('S41 blue gray enamel',(.061,.073,.093),.57,.22)
shaded=mat('S41 dark hood',(.026,.035,.047),.68,.18)
steel=mat('S41 base hardware',(.15,.17,.21),.52,.5)
glass={k:mat('S41 lens '+k,c,.26,.04,.02) for k,c in {'red':(.86,.052,.028),'amber':(.84,.36,.028),'green':(.042,.54,.123)}.items()}
root=bpy.data.objects.new('S41_TrafficSignal',None);bpy.context.collection.objects.link(root)
def bond(name,m):
    o=bpy.context.object;o.name=name;o.parent=root;o.data.materials.append(m);return o
def bevel(o,w,seg=2):
    bpy.context.view_layer.objects.active=o
    b=o.modifiers.new('soft molded edges','BEVEL');b.width=w;b.segments=seg
    o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
def box(name,dim,pos,m,w=.008):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bond(name,m);o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    bevel(o,w);return o
def cylinder(name,r,d,loc,m,face=False):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20,radius=r,depth=d,location=loc,rotation=(math.pi/2 if face else 0,0,0))
    o=bond(name,m);bevel(o,.003,1)
    for f in o.data.polygons:
        if len(f.vertices)==4:f.use_smooth=True
    return o
box('S41_Foot',(0.19,.19,.085),(0,0,.0425),slate,.019)
for x in (-.064,.064):
    for y in (-.064,.064): cylinder('S41_FootBolt',.013,.009,(x,y,.079),steel)
cylinder('S41_Pole',.049,1.24,(0,0,.695),slate)
cylinder('S41_Collar',.063,.12,(0,0,.122),steel)
box('S41_Housing',(.305,.205,.715),(0,.006,1.525),slate,.023)
box('S41_FacePlate',(.274,.029,.669),(0,-.107,1.525),shaded,.012)
def hood(name,z):
    # Front of the GLB is +Z; in Blender the nose extends toward -Y.
    n=15; verts=[]; faces=[]
    for i in range(n):
        t=math.radians(-15+210*i/(n-1));c,s=math.cos(t),math.sin(t)
        for radius in (.083,.097):
            verts.extend([(c*radius,-.132,z+s*radius),(c*radius,-(.158+.055*max(0,s)),z+s*radius)])
    for i in range(n-1):
        a=i*4;b=a+4
        faces.extend([(a,b,b+1,a+1),(a+2,a+3,b+3,b+2),(a,a+2,b+2,b),(a+1,b+1,b+3,a+3)])
    faces.extend([(0,1,3,2),(4*(n-1),4*(n-1)+2,4*(n-1)+3,4*(n-1)+1)])
    m=bpy.data.meshes.new(name);m.from_pydata(verts,[],faces);m.update();o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o);o.parent=root;o.data.materials.append(shaded);bevel(o,.0025,1)
    bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.normals_make_consistent(inside=False);bpy.ops.object.mode_set(mode='OBJECT')
for k,z in [('red',1.737),('amber',1.525),('green',1.313)]:
    cylinder('S41_Bezel_'+k,.087,.018,(0,-.129,z),steel,True)
    cylinder('S41_Lens_'+k,.067,.023,(0,-.146,z),glass[k],True)
    hood('S41_Visor_'+k,z)
bpy.ops.object.select_all(action='DESELECT');root.select_set(True)
for o in root.children:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(rootdir/'story41-traffic-signal.glb'),export_format='GLB',use_selection=True,export_apply=True)
scene=bpy.context.scene
def aim(o,t):o.rotation_euler=(Vector(t)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.5,-4.2,2.85))
cam=bpy.context.object;aim(cam,(0,0,.94));cam.data.type='ORTHO';cam.data.ortho_scale=2.35;scene.camera=cam
for loc,power,color in [((1,-3,4),300,(.72,.83,1)),((-3,1,3),200,(1,.78,.53))]:
    bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;aim(o,(0,0,1));o.data.energy=power;o.data.shape='DISK';o.data.size=3;o.data.color=color
scene.world.color=(.15,.15,.15);scene.render.engine='CYCLES';scene.cycles.samples=32;scene.cycles.use_denoising=False
scene.render.resolution_x=560;scene.render.resolution_y=700;scene.render.resolution_percentage=100;scene.render.filepath=str(rootdir/'story41-traffic-signal-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(rootdir/'story41-traffic-signal.blend'))
glass['red'].node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value=1.0
bpy.ops.render.render(write_still=True)
