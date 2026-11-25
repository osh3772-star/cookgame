import bpy, math
from mathutils import Vector
from pathlib import Path
p=Path.cwd(); bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
def material(name,c,rough=.7,emi=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=(*c,1)
 b=m.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*c,1);b.inputs['Roughness'].default_value=rough
 b.inputs['Emission Color'].default_value=(*c,1);b.inputs['Emission Strength'].default_value=emi
 return m
wood=material('S12_RedBrown_Wood',(.19,.053,.025))
cap=material('S12_Darker_Cap',(.085,.022,.013))
glow=material('S12_Warm_Frosted_Panel',(1,.78,.30),.41,1.7)
core=material('S12_Inner_Dark',(.039,.023,.013))
root=bpy.data.objects.new('S12_WatersideLantern',None);s.collection.objects.link(root)
def box(name,xyz,sz,m,bevel):
 bpy.ops.mesh.primitive_cube_add(size=1,location=xyz);o=bpy.context.object;o.name=name;o.dimensions=sz
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 b=o.modifiers.new('Rounded edges','BEVEL');b.width=bevel;b.segments=3
 o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 o.data.materials.append(m);o.parent=root;return o
box('Interior',(0,0,0),(.146,.146,.266),core,.006)
for key,z in [('Foot',-.160),('Top',.160)]:box(key,(0,0,z),(.213,.213,.04),cap,.009)
for x in (-.084,.084):
 for y in (-.084,.084):box('Wood_Post', (x,y,0),(.035,.035,.295),wood,.004)
for sign in (-1,1):
 box('Panel_X',(sign*.0795,0,0),(.008,.145,.256),glow,.006)
 box('Panel_Y',(0,sign*.0795,0),(.145,.008,.256),glow,.006)
for z in (-.134,.134):
 for sign in (-1,1):
  box('Wood_Edge_X',(sign*.086,0,z),(.029,.178,.029),wood,.004)
  box('Wood_Edge_Y',(0,sign*.086,z),(.178,.029,.029),wood,.004)
bpy.ops.object.select_all(action='DESELECT')
for ob in [root,*root.children]:ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'story12-waterside-lantern-v01.glb'),export_format='GLB',use_selection=True,export_apply=True,export_texcoords=False,export_cameras=False,export_lights=False)
def aim(o,pt):o.rotation_euler=(Vector(pt)-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(.8,-1.25,.83));c=bpy.context.object;aim(c,(0,0,0));c.data.type='ORTHO';c.data.ortho_scale=.54;s.camera=c
for pt,e,co in [((-.5,-.5,.5),34,(1,.67,.39)),((.5,.45,.6),40,(.47,.65,1))]:
 bpy.ops.object.light_add(type='AREA',location=pt);o=bpy.context.object;o.data.energy=e;o.data.size=.65;o.data.color=co;aim(o,(0,0,0))
s.world=bpy.data.worlds.new('Preview');s.world.color=(.07,.08,.12)
s.render.engine='CYCLES';s.cycles.samples=24;s.cycles.use_denoising=False
s.render.resolution_x=500;s.render.resolution_y=500;s.render.resolution_percentage=100
s.render.filepath=str(p/'lantern-render.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story12-waterside-lantern-v01.blend'))
bpy.ops.render.render(write_still=True)
