import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='campfire-1-2-ne-west-stump';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/PS4_03m57_original.jpg')); image.pack()
scale=.012; cx,cy=900,106
ref=bpy.data.objects.new('PS4_03m57_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('ne_west_blonde_stump_visitor',[900,106],(.35,.099,.185),(.48,.19,.24),(.74,.48,.15),False)]
forward=[Vector((1,.02,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='visible individual stump pale crescent touches maroon torso at west of NE round lantern table; 03:57 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('campfire-1-2-ne-west-stump_seat_markers.glb',markers)
def mat_for(name,col):
 mat=bpy.data.materials.new(name);mat.diffuse_color=(*col,1);mat.use_nodes=True
 b=mat.node_tree.nodes.get('Principled BSDF');b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=.78
 return mat

for idx,(m,row) in enumerate(zip(markers,rows)):
 ident,px,coat,collar,hair,bald=row
 colors={k:mat_for(ident+'_'+k,v) for k,v in [('coat',coat),('collar',collar),('head_color',hair)]}
 old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel_base.glb'));added=set(bpy.data.objects)-old
 a=next(o for o in added if o.type=='ARMATURE')
 assert len(a.data.bones)==16
 rig_root=a.parent;assert rig_root in added
 for o in list(added):
  q=o
  while q.parent:q=q.parent
  if q!=rig_root or False:
   added.remove(o);bpy.data.objects.remove(o,do_unlink=True)
 rig_root.parent=m;rig_root.scale*=.66
 for o in added:
  oldname=o.name
  o.name=ident+'__'+oldname.split('.')[0]
  if o.type=='MESH' and o.data.materials:
   k=None
   if any(x in oldname for x in ('sleeve','Jacket')):k='coat'
   if 'Collar' in oldname:k='collar'
   if 'Hair_cap' in oldname or (bald and 'Head' in oldname):k='head_color'
   if k:o.data.materials[0]=colors[k]
 a.animation_data_clear()
 for act in list(bpy.data.actions):bpy.data.actions.remove(act)
 assets.extend(added)
s.frame_set(1);export('campfire-1-2-ne-west-stump_visitor.glb',markers+assets)
mid=markers[0].location.copy()
bark=mat_for('stump dark russet bark',(.25,.108,.061));cut=mat_for('stump pale wood cut face',(.67,.404,.22));floor=mat_for('QA forest duff',(.14,.234,.155));flame=mat_for('QA lantern face',(.77,.49,.119));rim=mat_for('QA lantern dark metal',(.07,.064,.058))
def disk(name,loc,radius,depth,mat):
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=radius,depth=depth,location=loc)
 o=bpy.context.object;o.name=name;o.data.materials.append(mat)
 m=o.modifiers.new('soft wood edge','BEVEL');m.width=.009;m.segments=3
 return o
stump=[disk('Stump | seat',mid+Vector((0,0,.15)),.192,.027,cut),disk('Stump | bark',mid+Vector((0,0,.067)),.194,.139,bark)]
export('campfire-1-2-ne-west-stump_support.glb',stump)
f=forward[0];t=mid+f*.53
disk('QA only | floor',mid+f*.18+Vector((0,0,-.047)),.88,.045,floor)
disk('QA only | round table bark',t+Vector((0,0,.143)),.284,.30,bark)
disk('QA only | round table cut face',t+Vector((0,0,.30)),.252,.038,cut)
disk('QA only | lantern base',t+Vector((0,0,.328)),.056,.024,rim)
disk('QA only | lantern light',t+Vector((0,0,.38)),.047,.085,flame)
disk('QA only | lantern lid',t+Vector((0,0,.437)),.056,.024,rim)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((.12,0,.18));c.location=target+Vector((1.12,-1.65,2.25))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=1.48;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=950;s.render.resolution_y=650;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Campfire_1-2_NE_West_Stump_Visitor.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
