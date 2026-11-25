import bpy, math, json
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='winter-wonderland-1-2';s.render.fps=24;s.frame_end=49
image=bpy.data.images.load(str(p/'evidence/Winter_1-2_PS4_wave01_original.png')); image.pack()
scale=.012; cx,cy=1123,120
ref=bpy.data.objects.new('PS4_wave01_packed_reference__viewport_only',None); s.collection.objects.link(ref)
ref.empty_display_type='IMAGE';ref.data=image;ref.empty_display_size=1200*scale
ref.location=((600-cx)*scale,(cy-337.5)*scale,-.025);ref.color[3]=.6;ref.hide_render=True
rows=[('round_table_far_green',[1149,97],(.24,.31,.105),(.45,.44,.255),(.61,.42,.20),True),('round_table_near_red',[1096,144],(.55,.079,.039),(.43,.20,.096),(.55,.24,.074),True)]
forward=[Vector((-.75,-.667,0)),Vector((.75,.667,0))]
markers=[]; assets=[]
for idx,(ident,px,coat,collar,hair,bald) in enumerate(rows):
 m=bpy.data.objects.new(ident,None);s.collection.objects.link(m)
 m.location=((px[0]-cx)*scale,(cy-px[1])*scale,0);front=forward[idx];m.rotation_euler.z=math.atan2(front.x,-front.y);m.empty_display_size=.14
 m['pixel_xy']=px;m['evidence']='ornate individual chair near round table; Wave 1/3 PS4';m['coordinates']='approx screen projection, not game coords';markers.append(m)

def export(filename, obs, anim=False):
 bpy.ops.object.select_all(action='DESELECT')
 for o in obs:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(p/filename),export_format='GLB',use_selection=True,export_extras=True,export_animations=anim)

export('winter-wonderland-1-2_seat_markers.glb',markers)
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
 h=next(b for b in a.pose.bones if 'head' in b.name.lower());h.rotation_mode='XYZ'
 factor=-1 if idx else 1
 for f,degrees in [(1,0),(13,5*factor),(25,0),(37,-5*factor),(49,0)]:
  h.rotation_euler=(0,0,math.radians(degrees));h.keyframe_insert('rotation_euler',frame=f,group=h.name)
 for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
 a.animation_data.action.name=ident+'__QA_head_turn_not_source_motion'
 assets.extend(added)
s.frame_set(1);export('winter-wonderland-1-2_two_NE_table_diners.glb',markers+assets,True)

mid=sum((m.location for m in markers),Vector())/2
blue=mat_for('QA slate upholstery',(.10,.13,.28)); frame=mat_for('QA pale ornate frame',(.43,.50,.62)); snow=mat_for('QA snow',(.45,.55,.71)); cloth=mat_for('QA off-white tablecloth',(.60,.57,.62)); antique=mat_for('QA candelabra brass',(.39,.25,.06)); wax=mat_for('QA wax',(.72,.70,.51))
def cylinder(name,loc,r,depth,mat):
 bpy.ops.mesh.primitive_cylinder_add(vertices=36,radius=r,depth=depth,location=loc);o=bpy.context.object;o.name='QA only | '+name;o.data.materials.append(mat)
 mod=o.modifiers.new('round edge','BEVEL');mod.width=.012;mod.segments=3;return o
for m,f in zip(markers,forward):
 f=f.normalized();along=Vector((-f.y,f.x,0));yaw=math.atan2(along.y,along.x)
 start=m.location.copy()
 cylinder('round blue seat pad',start+Vector((0,0,.14)),.188,.059,blue)
 for a in (-.13,.13):
  for z in (-.11,.11):
   cylinder('chair leg',start+along*a+f*z+Vector((0,0,.061)),.031,.12,frame)
 c=start-.145*f+Vector((0,0,.335))
 bpy.ops.mesh.primitive_torus_add(location=c,rotation=(math.pi/2,0,yaw),major_radius=.154,minor_radius=.024,major_segments=36,minor_segments=10)
 o=bpy.context.object;o.name='QA only | ring back';o.data.materials.append(frame)
 for r in (-.080,0,.080):
  sp=c+r*along
  cylinder('ornate vertical back spindle',sp,.012,.224 if r else .271,frame)
cylinder('round white table top',mid+Vector((0,0,.326)),.263,.075,cloth)
cylinder('table foot post',mid+Vector((0,0,.151)),.056,.295,frame)
cylinder('table plinth',mid+Vector((0,0,.032)),.153,.064,frame)
cylinder('brass candle stand base',mid+Vector((0,0,.376)),.074,.014,antique)
cylinder('brass candle stand shaft',mid+Vector((0,0,.43)),.027,.11,antique)
for i in range(3):
 a=2*math.pi*i/3;pt=mid+Vector((.053*math.cos(a),.053*math.sin(a),0))
 cylinder('candle holder',pt+Vector((0,0,.465)),.024,.024,antique);cylinder('short wax candle',pt+Vector((0,0,.501)),.017,.054,wax)
bpy.ops.mesh.primitive_cylinder_add(vertices=52,radius=1.26,depth=.07,location=mid+Vector((0,0,-.065)));o=bpy.context.object;o.name='QA only | snowy bearing';o.data.materials.append(snow)
c=bpy.data.objects.new('Orthographic QA camera',bpy.data.cameras.new('QA ortho'));s.collection.objects.link(c)
target=mid+Vector((0,0,.18));c.location=target+Vector((.19,-2.1,5))
c.rotation_euler=(target-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=2.78;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=860;s.render.resolution_y=560;s.render.resolution_percentage=100
s.render.filepath=str(p/'fixture_preview.png')
path=p/'Overcooked2_Winter_Wonderland_2019_1-2_NE_Table_Diners.blend';bpy.ops.wm.save_as_mainfile(filepath=str(path))
bpy.ops.render.render(write_still=True)
