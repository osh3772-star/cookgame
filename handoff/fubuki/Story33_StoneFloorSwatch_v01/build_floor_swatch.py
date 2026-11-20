"""Story 3-3 DEV material swatch, not a replacement gameplay floor."""
import bpy, math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
def material(name,srgb):
    def linear(v): return ((v+.055)/1.055)**2.4 if v>.04045 else v/12.92
    m=bpy.data.materials.new(name)
    m.diffuse_color=(*map(linear,srgb),1)
    m.use_nodes=True
    p=m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value=m.diffuse_color
    p.inputs["Roughness"].default_value=.88
    return m
mats=[material(n,c) for n,c in [
 ("Blue slate 1",(.32,.40,.51)),("Blue slate 2",(.36,.43,.54)),("Blue slate 3",(.40,.47,.57)),
 ("Diamond inlay",(.41,.48,.57)),("Dark grout",(.21,.27,.35))]]
parent=bpy.data.objects.new("S33_StoneFloorSwatch",None)
bpy.context.collection.objects.link(parent)
def prism(name,poly,center,material,top,bottom,bevel):
    n=len(poly);cx,cy=center
    vv=[(x+cx,y+cy,z) for z in (bottom,top) for x,y in poly]
    faces=[tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(vv,[],faces);mesh.update()
    ob=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(ob);ob.parent=parent
    ob.data.materials.append(material)
    if bevel:
        mod=ob.modifiers.new("Stone edge bevel","BEVEL");mod.width=bevel;mod.segments=1
    return ob
p=.70; a=.344;c=.108;q=.092
octagon=[(-a+c,-a),(a-c,-a),(a,-a+c),(a,a-c),(a-c,a),(-a+c,a),(-a,a-c),(-a,-a+c)]
diamond=[(0,-q),(q,0),(0,q),(-q,0)]
lim=p*2
prism("Grout reference base",[(-lim,-lim),(lim,-lim),(lim,lim),(-lim,lim)],(0,0),mats[4],-.043,-.09,0)
for j in range(4):
    for i in range(4):
        prism(f"Slate {i+1}-{j+1}",octagon,((i-1.5)*p,(j-1.5)*p),mats[(i+2*j)%3],0,-.052,.009)
for j in range(3):
    for i in range(3):
        prism(f"Inlay {i+1}-{j+1}",diamond,((i-1)*p,(j-1)*p),mats[3],-.006,-.052,.004)
bpy.ops.object.select_all(action="DESELECT");parent.select_set(True)
for ob in parent.children:ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(root/"story33-floor-swatch.glb"),use_selection=True,export_format="GLB",export_apply=True)
scene=bpy.context.scene
def aim(ob,target):ob.rotation_euler=(Vector(target)-ob.location).to_track_quat("-Z","Y").to_euler()
bpy.ops.object.camera_add(location=(3.4,-4.4,6.9))
cam=bpy.context.object;aim(cam,(0,0,0));cam.data.type="ORTHO";cam.data.ortho_scale=4.1;scene.camera=cam
for loc,power,size,color in [((0,-3,6),650,5,(.74,.85,1)),((2,3,5),235,3,(1,.72,.48))]:
    bpy.ops.object.light_add(type="AREA",location=loc);o=bpy.context.object;aim(o,(0,0,0));o.data.energy=power;o.data.shape="DISK";o.data.size=size;o.data.color=color
scene.world.color=(.17,.17,.17)
scene.render.engine="CYCLES";scene.cycles.samples=48;scene.cycles.use_denoising=False
scene.render.resolution_x=720;scene.render.resolution_y=720;scene.render.resolution_percentage=100
scene.render.filepath=str(root/"story33-floor-preview.png")
bpy.ops.wm.save_as_mainfile(filepath=str(root/"story33-floor-swatch.blend"));bpy.ops.render.render(write_still=True)
