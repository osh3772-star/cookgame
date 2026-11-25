import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='winter-1-1-front-green';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/PS4_03m30_original.png')); image.pack()
scale=.012; cx,cy=87,394
ref=bpy.data.objects.new('PS4_03m30_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('west_front_green_spectator',[87,394],(.135,.249,.103),(.225,.325,.142),(.046,.043,.055),False)]
forward=[Vector((.91,.41,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='visible lower torso reaches distinct pale front bleacher plank, below popcorn and north of balloons; 03:30 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('winter-1-1-front-green_seat_markers.glb',markers)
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
s.frame_set(1);export('winter-1-1-front-green_visitor.glb',markers+assets)
mid=markers[0].location.copy()
plank=mat_for('Pale snow-tinted wooden bleacher',(.50,.50,.65));frame=mat_for('Warm brown viewing terrace frame',(.36,.189,.13));floor=mat_for('QA bluish snow substrate',(.55,.59,.73))
def box(name,loc,dims,rot,mat,width=.022):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('rounded edge','BEVEL');mod.width=width;mod.segments=4;o.data.materials.append(mat)
 return o
f=forward[0].normalized();yaw=math.atan2(f.y,f.x);cross=Vector((-f.y,f.x,0))
rot=(0,0,yaw)
def v(d,w,z): return mid+f*d+cross*w+Vector((0,0,z))
bench=[box('Bleacher | seat',v(0,0,.135),(.35,1.03,.062),rot,plank),box('Bleacher | dark fascia',v(.12,0,.06),(.087,1.03,.10),rot,frame)]
for w in (-.38,.38):bench.append(box('Bleacher | frame foot',v(-.04,w,.065),(.27,.08,.13),rot,frame))
export('winter-1-1-front-green_support.glb',bench)
box('QA only | snow floor',v(.12,0,-.06),(1.56,1.33,.075),rot,floor)
box('QA only | low snow covered front rail',v(.45,0,.13),(.075,1.08,.16),rot,frame)
box('QA only | front rail snow cap',v(.45,0,.216),(.09,1.09,.043),rot,plank)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((.12,0,.18));c.location=target+Vector((1.12,-1.65,2.25))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=1.63;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=950;s.render.resolution_y=650;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Winter_1-1_Front_Green_Spectator.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
