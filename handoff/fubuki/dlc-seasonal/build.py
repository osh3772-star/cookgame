import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='carnival-2-1-ne-tiers';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/PS4_02m30_original.jpg')); image.pack()
scale=.012; cx,cy=925,53
ref=bpy.data.objects.new('PS4_02m30_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('ne_upper_dark_haired_spectator',[928,18],(.10,.223,.105),(.076,.134,.32),(.044,.035,.028),False),
      ('ne_lower_bald_spectator',[923,56],(.10,.223,.105),(.28,.29,.27),(.57,.39,.322),True)]
forward=[Vector((-.38,-.925,0)).normalized() for _ in rows]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,(.22 if idx==0 else 0));front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='visible green torso base at a separate NE wooden bleacher level; PS4 02:30';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('carnival-2-1-ne-tiers_seat_markers.glb',markers)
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
  if q!=rig_root or (bald and 'Hair_cap' in o.name):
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
 assets.extend(added)
s.frame_set(1);export('carnival-2-1-ne-tiers_two_spectators.glb',markers+assets)
tan=mat_for('wood planks warm tone',(.46,.218,.110));edge=mat_for('dark supporting trestle',(.28,.116,.047));floor=mat_for('arena straw',(.54,.398,.20))
def box(name,loc,dims,material,rot=(0,0,0)):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot);o=bpy.context.object;o.name=name;o.dimensions=dims
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 mod=o.modifiers.new('beveled edges','BEVEL');mod.width=.014;mod.segments=3;o.data.materials.append(material);return o
bench=[];f=forward[0];cross=Vector((-f.y,f.x,0));yaw=math.atan2(f.y,f.x);rot=(0,0,yaw)
for idx,m in enumerate(markers):
 loc=m.location.copy();label=('upper' if idx==0 else 'lower')
 bench.append(box('Bleacher | '+label+' seat plank',loc+Vector((0,0,.134)),(.34,.88,.061),tan,rot))
 bench.append(box('Bleacher | '+label+' timber fascia',loc+f*.10+Vector((0,0,.057)),(.085,.88,.101),edge,rot))
 for w in (-.34,.34):
  h=.14+loc.z;bench.append(box('Bleacher | '+label+' trestle',Vector((loc.x,loc.y,h*.5))+cross*w,(.21,.07,h),edge,rot))
export('carnival-2-1-ne-tiers_bleacher_support.glb',bench)
mid=(markers[0].location+markers[1].location)*.5
box('QA floor',Vector((mid.x,mid.y,-.046)),(1.55,1.32,.075),floor,rot)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.23));c.location=target+Vector((1.38,-2.2,3.1))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=1.65;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=990;s.render.resolution_y=680;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Overcooked2_Carnival_2-1_NE_Tier_Spectators.blend'))
bpy.ops.render.render(write_still=True)
