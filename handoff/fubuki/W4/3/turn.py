import bpy, json, math
from pathlib import Path
from mathutils import Vector,Matrix
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p.parent/'story43-belt-tile.glb'))
bpy.context.view_layer.update()
src=[(o.name,o.data,o.matrix_world.copy()) for o in bpy.context.scene.objects if o.type=='MESH']
assert len(src)==8
for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)
placements=[(-.7,0,0),(0,0,90),(0,.7,90)]
rows=[]
for j,(x,y,deg) in enumerate(placements):
 mx=Matrix.Translation((x,y,0))@Matrix.Rotation(math.radians(deg),4,'Z')
 obs=[]
 for n,d,pose in src:
  o=bpy.data.objects.new(f'Tile{j+1}_{n}',d);bpy.context.collection.objects.link(o);o.matrix_world=mx@pose;obs.append(o)
 bpy.context.view_layer.update()
 pts=[o.matrix_world@Vector(v) for o in obs for v in o.bound_box]
 rows.append({'cell':[x,y],'angle':deg,'arrow':list(round(v,5) for v in (mx.to_3x3()@Vector((1,0,0)))),'bounds':[[round(f(v[i] for v in pts),5) for i in range(3)] for f in (min,max)]})
assert len({o.data.as_pointer() for o in bpy.context.scene.objects if o.type=='MESH'})==8
gap=[round(rows[1]['bounds'][0][0]-rows[0]['bounds'][1][0],5),round(rows[2]['bounds'][0][1]-rows[1]['bounds'][1][1],5)]
assert gap==[.006,.006] and rows[0]['arrow']==[1,0,0] and rows[1]['arrow']==[0,1,0]
(p/'fixture.json').write_text(json.dumps({'scope':'L-turn Blender fixture, illustrative corner rotation, no game evidence','pitch':.7,'meshes':24,'sharedDatablocks':8,'gaps':gap,'placements':rows},indent=2)+'\n')
s=bpy.context.scene
def aim(o):o.rotation_euler=(Vector((-.2,.24,0))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.25,-1.8,3.5));cam=bpy.context.object;aim(cam);cam.data.type='ORTHO';cam.data.ortho_scale=2.25;s.camera=cam
for loc,pow in [((1,-1,3),220),((-2,2,3),104)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;aim(o);o.data.energy=pow;o.data.size=3.5
s.world=bpy.data.worlds.new('Fixture World');s.world.color=(.15,.15,.15);s.render.engine='CYCLES';s.cycles.samples=16;s.cycles.use_denoising=False;s.render.resolution_x=640;s.render.resolution_y=500;s.render.resolution_percentage=100;s.render.filepath=str(p/'preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story43-turn-qa.blend'))
bpy.ops.render.render(write_still=True)
