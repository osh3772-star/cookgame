import bpy
from pathlib import Path
p=Path.cwd()
bpy.ops.wm.open_mainfile(filepath=str(p/'story45-sushi-neon-v01.blend'))
root=bpy.data.objects['S45_NejiSushi_Neon']
bpy.ops.object.select_all(action='DESELECT')
for o in [root,*root.children]:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'export-qa'/'story45-sushi-neon-v02.glb'),export_format='GLB',use_selection=True,export_apply=True,export_cameras=False,export_lights=False,export_texcoords=False)
