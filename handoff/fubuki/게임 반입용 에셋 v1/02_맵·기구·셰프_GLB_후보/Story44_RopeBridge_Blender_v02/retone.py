import bpy
from pathlib import Path
p=Path(__file__).resolve().parent
colors=[(.105,.058,.027),(.081,.041,.019),(.136,.078,.034)]
for i,c in enumerate(colors):
 m=bpy.data.materials['S44 timber '+str(i)]
 b=m.node_tree.nodes.get('Principled BSDF')
 m.diffuse_color=(*c,1);b.inputs['Base Color'].default_value=m.diffuse_color;b.inputs['Roughness'].default_value=.91
for n,c in [('S44 dry endgrain',(.155,.090,.041)),('S44 hemp',(.23,.145,.067))]:
 m=bpy.data.materials[n];m.diffuse_color=(*c,1);b=m.node_tree.nodes.get('Principled BSDF')
 b.inputs['Base Color'].default_value=m.diffuse_color;b.inputs['Roughness'].default_value=.91
root=bpy.data.objects['S44_RopeBridge']
bpy.ops.object.select_all(action='DESELECT')
root.select_set(True)
for o in root.children:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'story44-rope-bridge-v02.glb'),export_format='GLB',use_selection=True,export_apply=True)
s=bpy.context.scene;s.cycles.samples=16;s.render.resolution_percentage=80;s.render.filepath=str(p/'story44-rope-bridge-v02.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story44-rope-bridge-v02.blend'))
bpy.ops.render.render(write_still=True)
