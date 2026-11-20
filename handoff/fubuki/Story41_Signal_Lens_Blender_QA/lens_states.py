import bpy, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(p.parent/'story41-traffic-signal.glb'))
bpy.context.view_layer.update()
source=[(o.name,o.data,o.matrix_world.copy()) for o in bpy.context.scene.objects if o.type=='MESH']
assert len(source)==18
for o in list(bpy.context.scene.objects):bpy.data.objects.remove(o,do_unlink=True)
report={}
for state,x in [('red',-.44),('green',.44)]:
 vals={}
 for n,data,pose in source:
  o=bpy.data.objects.new(state+'_'+n,data);bpy.context.collection.objects.link(o);m=pose.copy();m.translation.x+=x;o.matrix_world=m
  bits=[c for c in ('red','amber','green') if 'lens_'+c in n.lower()]
  if not bits:continue
  color=bits[0]
  o.material_slots[0].link='OBJECT';mat=data.materials[0].copy();mat.name=state+'_independent_'+color;o.material_slots[0].material=mat
  sh=mat.node_tree.nodes.get('Principled BSDF')
  sh.inputs['Emission Color'].default_value=sh.inputs['Base Color'].default_value
  sh.inputs['Emission Strength'].default_value=(2.4 if color==state else 0.0)
  if color!=state:
   arr=list(sh.inputs['Base Color'].default_value);sh.inputs['Base Color'].default_value=(*(q*.15 for q in arr[:3]),1)
  vals[color]=[mat.name,sh.inputs['Emission Strength'].default_value]
 assert len(vals)==3
 report[state]=vals
assert report['red']['green'][1]==0 and report['green']['red'][1]==0
assert len({x[0] for state in report.values() for x in state.values()})==6
s=bpy.context.scene
def aim(o):o.rotation_euler=(Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1,-4.8,2.15));cam=bpy.context.object;aim(cam);cam.data.type='ORTHO';cam.data.ortho_scale=2.23;s.camera=cam
for loc,power in [((.1,-2.2,3.6),140),((2,1.2,3),65)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;aim(o);o.data.energy=power;o.data.size=2.5
s.world=bpy.data.worlds.new('Preview World');s.world.color=(.10,.10,.10)
s.render.engine='CYCLES';s.cycles.samples=16;s.cycles.use_denoising=False
s.render.resolution_x=620;s.render.resolution_y=680;s.render.resolution_percentage=100;s.render.filepath=str(p/'lens-state-preview.png')
(p/'lens_states.json').write_text(json.dumps(report,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story41-lens-state-qa.blend'))
bpy.ops.render.render(write_still=True)
