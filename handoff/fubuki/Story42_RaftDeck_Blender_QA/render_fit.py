import bpy, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p.parent.parent/'story35-asset-qa'/'rafts.glb'))
bpy.context.view_layer.update()
names=['S35_FryerRaft','S35_PrepRaft']
src=[]
for name in names:
 root=bpy.data.objects[name]
 ob=next(o for o in root.children_recursive if o.type=='MESH' and 'bamboodeck' in o.name.lower().replace('_',''))
 tf=ob.matrix_world.copy();tf.translation-=root.matrix_world.translation;src.append((ob.data,tf))
for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)
def add(i,n,y):
 m,t=src[i]; ob=bpy.data.objects.new(n,m);bpy.context.collection.objects.link(ob);tf=t.copy();tf.translation.y+=y;ob.matrix_world=tf;return ob
spots={'Docked':[-1.75,1.75],'Separated':[-2.48,2.48]}
obs=[add(i,'Deck_'+str(i+1),y) for i,y in enumerate(spots['Docked'])]
bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,-.16))
plane=bpy.context.object
m=bpy.data.materials.new('Preview water only');m.diffuse_color=(.052,.128,.047,1);m.use_nodes=True;m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=m.diffuse_color;plane.data.materials.append(m)
s=bpy.context.scene
def aim(o):o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(5,-6,14));cam=bpy.context.object;aim(cam);cam.data.type='ORTHO';cam.data.ortho_scale=11.4;s.camera=cam
for loc,pow in [((2,-3,8),1100),((-4,4,7),560)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;aim(o);o.data.energy=pow;o.data.size=7
s.world=bpy.data.worlds.new('Preview World');s.world.color=(.28,.28,.28)
s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False
s.render.resolution_x=680;s.render.resolution_y=540;s.render.resolution_percentage=100
def bounds(o):
 pts=[o.matrix_world@v.co for v in o.data.vertices]
 return [[round(f(v[j] for v in pts),5) for j in range(3)] for f in (min,max)]
data={}
for state,ys in spots.items():
 for i,(o,y) in enumerate(zip(obs,ys)):
  tf=src[i][1].copy();tf.translation.y+=y;o.matrix_world=tf
 bpy.context.view_layer.update()
 b=[bounds(o) for o in obs];gap=round(b[1][0][1]-b[0][1][1],5)
 data[state]={'positionsYBlender':ys,'deckBoundsBlender':b,'gap':gap}
 s.render.filepath=str(p/(state.lower()+'.png'))
 bpy.ops.wm.save_as_mainfile(filepath=str(p/('story42-'+state.lower()+'.blend')))
 bpy.ops.render.render(write_still=True)
assert data['Docked']['gap']==.055
(p/'placement.json').write_text(json.dumps(data,indent=2)+'\n')
