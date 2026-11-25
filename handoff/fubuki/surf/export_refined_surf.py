import bpy
from pathlib import Path
s=bpy.context.scene
p=Path(bpy.data.filepath).parent
meshes={o for c in s.collection.children if c.name.startswith(('MAP_','SURF 1-2→1-3 · scenic','SURF 1-3 to')) for o in c.all_objects if o.type=='MESH'}
bpy.ops.object.select_all(action='DESELECT')
for o in meshes:o.select_set(True)
assert len(meshes)>100
bpy.ops.export_scene.gltf(filepath=str(p/'Surf_1-2_1-4_Kevin_Witness_Geometry.glb'),export_format='GLB',use_selection=True,export_cameras=False,export_animations=False,export_extras=False)
