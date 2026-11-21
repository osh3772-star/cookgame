import bpy,json
from pathlib import Path
p=Path(__file__).resolve().parent
main=bpy.data.objects['S33_MainFloor_Fit_DEV_15x8']
stone=bpy.data.objects['Slate_01_01']
base=next(o for o in main.children if o.name.startswith('Grout'))
for sign,side in [(-1,'Left'),(1,'Right')]:
 root=bpy.data.objects.new(side+'_Oven_Return',None);bpy.context.collection.objects.link(root)
 o=base.copy();bpy.context.collection.objects.link(o);o.name=side+'_Exposed_Grout';o.parent=root;o.location=(sign*5.775,-2.10,0);o.scale=(.375,.5,1)
 for i,y in enumerate([-2.45,-1.75]):
  o=stone.copy();bpy.context.collection.objects.link(o);o.name=f'{side}_Return_Stone_{i+1}';o.parent=root;o.location=(sign*5.95,y,0)
bpy.context.view_layer.update()
assert bpy.data.objects['Left_Exposed_Grout'].location.x< -5.25 and bpy.data.objects['Right_Exposed_Grout'].location.x>5.25
data=json.loads((p/'fit.json').read_text())
data['exposedOvenStripBoundsBlender']={'left':[-6.30,-5.25,-2.80,-1.40],'right':[5.25,6.30,-2.80,-1.40]}
data['ovenVisualTileColumns']=[-5.95,5.95]
data['scope']='offline floor and exposed alcove fit; full alcove DEV footprints overlap the center, only exposed strips rendered'
(p/'fit.json').write_text(json.dumps(data,indent=2)+'\n')
s=bpy.context.scene;s.camera.data.ortho_scale=17.4
s.render.filepath=str(p/'fit-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story33-floor-fit-15x8.blend'))
bpy.ops.render.render(write_still=True)
