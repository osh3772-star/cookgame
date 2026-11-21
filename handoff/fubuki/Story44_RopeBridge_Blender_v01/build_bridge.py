import bpy, math
from mathutils import Vector
from pathlib import Path
p=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True;s=m.node_tree.nodes.get('Principled BSDF');s.inputs['Base Color'].default_value=m.diffuse_color;s.inputs['Roughness'].default_value=.86;return m
woods=[mat('S44 timber '+str(i),c) for i,c in enumerate([(.30,.173,.065),(.25,.127,.050),(.34,.209,.094)])]
ends=mat('S44 dry endgrain',(.46,.30,.135));rope=mat('S44 hemp',(.43,.285,.103))
root=bpy.data.objects.new('S44_RopeBridge',None);bpy.context.collection.objects.link(root)
def attach(o,n,m):
 o.name=n;o.parent=root;o.data.materials.append(m);return o
def bevel(o,b):
 z=o.modifiers.new('soft corners','BEVEL');z.width=b;z.segments=2;o.modifiers.new('weighted normals','WEIGHTED_NORMAL')
for i in range(12):
 x=(i-5.5)*.23;l=1.37+(i%3)*.009
 bpy.ops.mesh.primitive_cylinder_add(vertices=14,radius=.116,depth=l,location=(x,0,-.116),rotation=(math.pi/2,0,0))
 o=attach(bpy.context.object,f'S44_Log_{i:02}',woods[(i*7+i//4)%3]);o.data.materials.append(ends)
 for f in o.data.polygons:
  if len(f.vertices)>4:f.material_index=1
  else:f.use_smooth=True
 bevel(o,.015)
def line(n,pts,r):
 c=bpy.data.curves.new(n,'CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=2
 s=c.splines.new('POLY');s.points.add(len(pts)-1)
 for w,xyz in zip(s.points,pts):w.co=(*xyz,1)
 o=bpy.data.objects.new(n,c);bpy.context.collection.objects.link(o);attach(o,n,rope);return o
for side in (-1,1):
 line('S44_Hemp_Spine',[(x,side*.60,z) for x,z in [(-1.382,-.035),(-1.28,-.014),(1.28,-.014),(1.382,-.035)]],.014)
 pts=[]
 for j in range(12*10+1):
  i=j/10;x=-1.38+i*.23;y=side*(.60+.051*math.sin(2*math.pi*i));z=-.038+.011*math.cos(2*math.pi*i);pts.append((x,y,z))
 line('S44_Hemp_Lashing',pts,.018)
bpy.ops.object.select_all(action='DESELECT');root.select_set(True)
for o in root.children:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'story44-rope-bridge.glb'),export_format='GLB',use_selection=True,export_apply=True)
s=bpy.context.scene
def aim(o):o.rotation_euler=(Vector((0,0,-.05))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(1.9,-3.05,3.5));o=bpy.context.object;aim(o);o.data.type='ORTHO';o.data.ortho_scale=3.70;s.camera=o
for loc,e,c in [((.3,-2.8,4),335,(1,.86,.67)),((-2,2,3),185,(.74,.86,1))]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;aim(o);o.data.energy=e;o.data.shape='DISK';o.data.size=3;o.data.color=c
s.world.color=(.13,.13,.13);s.render.engine='CYCLES';s.cycles.samples=32;s.cycles.use_denoising=False;s.render.resolution_x=700;s.render.resolution_y=525;s.render.resolution_percentage=100;s.render.filepath=str(p/'story44-bridge-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'story44-rope-bridge.blend'));bpy.ops.render.render(write_still=True)
