import bpy,json,math
from pathlib import Path
from mathutils import Vector,Matrix
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p.parent/'story43-belt-tile.glb'))
bpy.context.view_layer.update()
src=[(o.name,o.data,o.matrix_world.copy()) for o in bpy.context.scene.objects if o.type=='MESH'];assert len(src)==8
for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)
segments=[('North',16,0,[(-5.6+.7*(i+.5),2.45) for i in range(16)]),('East',6,-90,[(5.95,2.1-.7*(i+.5)) for i in range(6)]),('South',16,180,[(5.6-.7*(i+.5),-2.45) for i in range(16)]),('West',6,90,[(-5.95,-2.1+.7*(i+.5)) for i in range(6)])]
result=[]
for name,count,deg,coords in segments:
 root=bpy.data.objects.new(name+'_DEV',None);bpy.context.collection.objects.link(root)
 assert len(coords)==count
 for i,(x,y) in enumerate(coords):
  T=Matrix.Translation((x,y,0))@Matrix.Rotation(math.radians(deg),4,'Z')
  for n,mesh,pose in src:
   o=bpy.data.objects.new(f'{name}_{i+1:02}_{n}',mesh);bpy.context.collection.objects.link(o);o.parent=root;o.matrix_world=T@pose
 result.append({'segment':name,'count':count,'rotationZBlender':deg,'centersGameXZ':[[round(x,4),round(-y,4)] for x,y in coords]})
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
assert len(objs)==352 and len({o.data.as_pointer() for o in objs})==8
(p/'layout.json').write_text(json.dumps({'segments':result,'objects':352,'sharedMeshData':8,'totalTiles':44,'cornerCaps':0,'scope':'offline DEV placement, not gameplay'},indent=2)+'\n')
s=bpy.context.scene
bpy.ops.object.camera_add(location=(0,-10,17));o=bpy.context.object;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler();o.data.type='ORTHO';o.data.ortho_scale=14.2;s.camera=o
for loc,power in [((2,-4,8),730),((-3,4,8),570)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler();o.data.energy=power;o.data.size=6
s.world=bpy.data.worlds.new('Fixture World');s.world.color=(.17,.17,.17);s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False
s.render.resolution_x=850;s.render.resolution_y=510;s.render.resolution_percentage=100;s.render.filepath=str(p/'preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story43-four-runs-fit.blend'))
bpy.ops.render.render(write_still=True)
