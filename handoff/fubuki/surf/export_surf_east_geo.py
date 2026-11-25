import bpy
from pathlib import Path
s=bpy.context.scene
p=Path(bpy.data.filepath).parent
meshes={o for c in s.collection.children if c.name.startswith(('MAP_','SURF 2-3')) for o in c.all_objects if o.type=='MESH'}
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:o.select_set(True)
assert len(meshes)>100
bpy.ops.export_scene.gltf(filepath=str(p/'Surf_2-3_East_Lane_2-2_Shore_Geometry_Only.glb'),export_format='GLB',use_selection=True,export_cameras=False,export_animations=False,export_extras=False)
