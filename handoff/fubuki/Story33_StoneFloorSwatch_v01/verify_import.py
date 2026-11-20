import bpy
from mathutils import Vector
from pathlib import Path
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(Path(__file__).resolve().parent/'story33-floor-swatch.glb'))
root=bpy.data.objects['S33_StoneFloorSwatch']
assert len(root.children)==26 and all(o.type == 'MESH' for o in root.children)
bpy.context.view_layer.update()
vs=[o.matrix_world @ Vector(v) for o in root.children for v in o.bound_box]
bounds=[(round(min(v[a] for v in vs),4),round(max(v[a] for v in vs),4)) for a in range(3)]
assert bounds==[(-1.4,1.4),(-1.4,1.4),(-0.09,0.0)],bounds
print("STORY33_IMPORT_OK",len(root.children),bounds)
