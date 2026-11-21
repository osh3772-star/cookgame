import bpy,json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
source=bpy.data.objects['S33_StoneFloorSwatch']
variant=[]
for n in ['Slate 1-1','Slate 2-1','Slate 3-1']:
 ob=bpy.data.objects[n]; mesh=ob.data.copy()
 center=Vector([(max(v.co[i] for v in mesh.vertices)+min(v.co[i] for v in mesh.vertices))/2 for i in (0,1)]+[0])
 for v in mesh.vertices:v.co-=center
 variant.append((ob,mesh))
inlay=bpy.data.objects['Inlay 2-2']
dest=bpy.data.objects.new('S33_MainFloor_Fit_DEV_15x8',None);bpy.context.collection.objects.link(dest)
def instance(src, mesh, name, x,y):
 o=src.copy();o.data=mesh;o.name=name;bpy.context.collection.objects.link(o);o.parent=dest;o.location=(x,y,0)
 return o
for j in range(8):
 for i in range(15):
  ob,m=variant[(i+j*2)%3];instance(ob,m,f'Slate_{i+1:02}_{j+1:02}',(i-7)*.7,(j-3.5)*.7)
for j in range(7):
 for i in range(14):
  instance(inlay,inlay.data,f'Inlay_{i+1:02}_{j+1:02}',(i-6.5)*.7,(j-3)*.7)
base=next(o for o in source.children if o.name.startswith('Grout'))
base.parent=dest;base.scale=(3.75,2,1)
for o in list(source.children):bpy.data.objects.remove(o,do_unlink=True)
bpy.data.objects.remove(source,do_unlink=True)
bpy.context.view_layer.update()
assert len(dest.children)==219
vs=[o.matrix_world@v.co for o in dest.children for v in o.data.vertices]
bb=[[round(op(v[i] for v in vs),4) for i in range(3)] for op in (min,max)]
assert bb==[[-5.25,-2.8,-.09],[5.25,2.8,0.0]]
(p/'fit.json').write_text(json.dumps({'scope':'main floor fit only, no gameplay','pitch':.7,'boundsBlender':bb,'stoneTiles':120,'inlays':98,'base':1,'orbitRingVerticalClearanceVsStoneTop':[.008,.009]},indent=2)+'\n')
s=bpy.context.scene;s.camera.location=(6.1,-8,13);s.camera.rotation_euler=(-s.camera.location).to_track_quat('-Z','Y').to_euler();s.camera.data.ortho_scale=12.8
s.cycles.samples=12;s.render.resolution_x=840;s.render.resolution_y=490;s.render.filepath=str(p/'main-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'main-floor-fit.blend'))
bpy.ops.render.render(write_still=True)
