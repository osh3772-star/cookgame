import bpy,math
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(n,c,r=.7,m=0):
 a=bpy.data.materials.new(n);a.diffuse_color=(*c,1);a.use_nodes=True;b=a.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=a.diffuse_color;b.inputs['Roughness'].default_value=r;b.inputs['Metallic'].default_value=m;return a
steel=mat('S43 blue-black frame',(.041,.058,.071),.57,.24)
blue=mat('S43 blue rubber',(.052,.121,.19),.88)
chev=mat('S43 understated arrow',(.093,.23,.35),.76)
bolt=mat('S43 dark rivet',(.17,.19,.20),.55,.55)
r=bpy.data.objects.new('S43_BeltTile',None);bpy.context.collection.objects.link(r)
def attach(o,n,m):
 o.name=n;o.parent=r;o.data.materials.append(m);return o
def bevel(o,radius):
 b=o.modifiers.new('rounded manufactured edges','BEVEL');b.width=radius;b.segments=2;o.modifiers.new('area weighted','WEIGHTED_NORMAL')
def box(n,dim,pos,m,b):
 bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=attach(bpy.context.object,n,m);o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);bevel(o,b);return o
box('S43_Frame',(.694,.694,.12),(0,0,-.083),steel,.021)
box('S43_Rubber',(.621,.621,.036),(0,0,-.018),blue,.011)
# Arrow points toward local +X and is flush with the walking surface.
for j,x in enumerate((-.16,.095)):
 poly=[(x-.1,-.158),(x-.033,-.158),(x+.137,0),(x-.033,.158),(x-.1,.158),(x+.064,0)]
 v=[(a,b,z) for z in (.0005,.003) for a,b in poly];n=len(poly)
 f=[tuple(range(n-1,-1,-1)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)]
 mesh=bpy.data.meshes.new('Chev');mesh.from_pydata(v,[],f);mesh.update();o=bpy.data.objects.new('S43_Chevron_'+str(j+1),mesh);bpy.context.collection.objects.link(o);attach(o,o.name,chev)
for x in (-.314,.314):
 for y in (-.314,.314):
  bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.015,depth=.009,location=(x,y,-.021));o=attach(bpy.context.object,'S43_Rivet',bolt);bevel(o,.002)
bpy.ops.object.select_all(action='DESELECT');r.select_set(True)
for o in r.children:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'story43-belt-tile.glb'),export_format='GLB',use_selection=True,export_apply=True)
s=bpy.context.scene
def aim(o):o.rotation_euler=(Vector((0,0,-.02))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(.9,-1.15,1.66));cam=bpy.context.object;aim(cam);cam.data.type='ORTHO';cam.data.ortho_scale=1.21;s.camera=cam
for loc,e,c in [((0,-2,3),155,(.79,.90,1)),((2,1,3),98,(1,.78,.55))]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;aim(o);o.data.energy=e;o.data.shape='DISK';o.data.size=2;o.data.color=c
s.world.color=(.17,.17,.17);s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=False;s.render.resolution_x=640;s.render.resolution_y=640;s.render.resolution_percentage=100;s.render.filepath=str(p/'story43-belt-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story43-belt-tile.blend'));bpy.ops.render.render(write_still=True)
