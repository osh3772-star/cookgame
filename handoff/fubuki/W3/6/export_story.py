import bpy
from pathlib import Path
s=bpy.context.scene
assert s.get('cloud_w1')
sel=[c for c in s.collection.children if c.name.startswith('MAP_') or c.name.startswith('WORLD 1 · new visible') or c.name.startswith('WORLD 1 · cloud') or c.name.startswith(('WORLD 2 ·','WORLD 3 ·','CASTLE ·','WORLD 4 ·','WORLD 5 ·','WORLD 6 ·'))]
objs={o for c in sel for o in c.all_objects if o.type=='MESH' and not o.hide_render}
for o in bpy.context.selected_objects:o.select_set(False)
for o in objs:o.select_set(True)
dest=Path(bpy.data.filepath).with_name('Story_W1_W6_Geometry_Only_v04_4.glb')
assert len(objs)>150,len(objs)
bpy.ops.export_scene.gltf(filepath=str(dest),export_format='GLB',use_selection=True,export_cameras=False,export_lights=False,export_animations=False,export_extras=False)
print('EXPORTED_SCENE_MESHES',len(objs))
