import bpy, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
src=bpy.data.objects['S33_StoneFloorSwatch']
dst=bpy.data.objects.new('S33_StoneFloor_Swatch_8x4',None);bpy.context.collection.objects.link(dst)
master=bpy.data.objects['Inlay 2-2']
for ob in list(src.children):
 if ob.name.startswith('Grout'):
  ob.parent=dst; ob.scale.x=2
  continue
 for sign,key in [(-1,'West'),(1,'East')]:
  o=ob.copy();bpy.context.collection.objects.link(o);o.name=f'{key} {ob.name}';o.parent=dst;o.location.x=1.4*sign
for j,y in enumerate([-.7,0,.7]):
 o=master.copy();bpy.context.collection.objects.link(o);o.name=f'Seam Inlay {j+1}';o.parent=dst;o.location.y=y
for ob in list(src.children):bpy.data.objects.remove(ob,do_unlink=True)
bpy.data.objects.remove(src,do_unlink=True)
bpy.context.view_layer.update()
assert len(dst.children)==54
tiles=[q for q in dst.children if ' Slate ' in q.name]; inlays=[q for q in dst.children if ' Inlay ' in q.name]
assert len(tiles)==32 and len(inlays)==21
pts=[o.matrix_world @ v.co for o in dst.children for v in o.data.vertices]
bounds=[[round(fn(v[i] for v in pts),5) for i in range(3)] for fn in (min,max)]
assert bounds==[[-2.8,-1.4,-.09],[2.8,1.4,0]]
bpy.ops.object.select_all(action='DESELECT');dst.select_set(True)
for o in dst.children:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'story33-floor-seam-8x4.glb'),use_selection=True,export_format='GLB',export_apply=True)
scene=bpy.context.scene;scene.camera.data.ortho_scale=7
scene.cycles.samples=16;scene.render.resolution_x=760;scene.render.resolution_y=520;scene.render.filepath=str(p/'preview.png')
(p/'fixture.json').write_text(json.dumps({'boundsBlender':bounds,'tileCount':len(tiles),'inlayCount':len(inlays),'seamInlayCenters':[[0,y] for y in [-.7,0,.7]],'scope':'8x4 Blender swatch only'},indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story33-floor-seam-8x4.blend'))
bpy.ops.render.render(write_still=True)
