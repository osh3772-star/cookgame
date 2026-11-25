import bpy,math
from pathlib import Path
from mathutils import Vector
p=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;s.name='Story 6-4 | center gondola rear table two static visitors';s.frame_start=s.frame_end=1
def empty(n,parent=None):
 o=bpy.data.objects.new(n,None);s.collection.objects.link(o);o.parent=parent;return o
def mat(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
 inp=m.node_tree.nodes.get('Principled BSDF').inputs
 inp['Base Color'].default_value=m.diffuse_color;inp['Roughness'].default_value=.80
 return m
def box(n,loc,d,mat_,bev=.02,parent=None):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
 o=bpy.context.object;o.name=n;o.dimensions=d
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 o.parent=parent;o.location=loc;o.data.materials.append(mat_)
 if bev:
  x=o.modifiers.new('Soft visible boundary','BEVEL');x.width=bev;x.segments=3
 return o
def verts(o):
 q=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=q.to_mesh()
 v=[q.matrix_world@w.co for w in m.vertices];q.to_mesh_clear();return v
def root(o):
 while o.parent:o=o.parent
 return o
img=bpy.data.images.load(str(p/'evidence/Publisher_03m57_Original.png'));img.pack();assert tuple(img.size)==(1920,1080)
im=empty('Publisher_03m57_Packed_Viewport_Only');im.empty_display_type='IMAGE';im.data=img;im.empty_display_size=1920*.012
im.location=((-962+960)*.012,(156-540)*.012,-.04);im.hide_render=True;im.hide_viewport=True
g=empty('Center_Small_Gondola_Local');g['status']='local static parent only; no boat or world coordinates'
red=mat('Warm red cushion as source',(.72,.12,.061));wood=mat('Honey wood narrow perimeter',(.36,.17,.061));wood2=mat('Warm medium wood chair back',(.39,.155,.048))
for name,xy,coat,collar,hair,bald,side in [
 ('Left_Tan_Bald_Blue',(900,154),(.073,.235,.49),(.51,.70,.78),(.36,.29,.17),True,1),
 ('Right_Light_Hair_Navy',(1024,160),(.047,.079,.23),(.24,.35,.54),(.59,.45,.24),False,-1)]:
 m=empty(name,g);m.location=((xy[0]-962)*.012,(156-xy[1])*.012,0);m.rotation_euler.z=side*math.pi/2
 m['observed_seat_px']=xy;m['not_game_coordinates']=True
 current=set(bpy.data.objects)
 bpy.ops.import_scene.gltf(filepath=str(p/'seated_caramel_base.glb'))
 a=set(bpy.data.objects)-current;rig=next(o for o in a if o.type=='ARMATURE')
 assert len(rig.data.bones)==16
 rig.animation_data_clear()
 h=rig.parent
 assert h in a
 colors={'coat':mat(name+' | coat',coat),'collar':mat(name+' | collar',collar),'hair':mat(name+' | approximate light hair silhouette',hair)}
 discard=('femur','shin','Shoe','forearm','_Eye','_Mouth','_Nose')+(('Hair_cap',) if bald else ())
 for ob in list(a):
  if root(ob)!=h or any(k in ob.name for k in discard):
   a.remove(ob);bpy.data.objects.remove(ob,do_unlink=True)
 h.parent=m;h.scale*=.68
 h.name=name+'__Seat_Rig_Root';rig.name=name+'__Seated16'
 for ob in a:
  if ob in (h,rig):continue
  n=ob.name;ob.name=name+'__'+n
  if ob.type!='MESH':continue
  palette='coat' if any(x in n for x in ('Jacket','sleeve')) else 'collar' if 'Collar' in n else 'hair' if 'Hair_cap' in n else None
  if palette:ob.data.materials[0]=colors[palette]
 support=empty(name+'__Seat_Support',m)
 pad=box(name+'__Red_Cushion',(0,.025,.127),(.38,.34,.074),red,.031,support)
 box(name+'__Visible_Honey_Seat_Rim',(0,.026,.081),(.414,.366,.049),wood,.014,support)
 box(name+'__Observed_Wood_Chair_Back',(0,.155,.204),(.375,.054,.302),wood2,.018,support)
 # Source-visible shelf/rim and upright only; no inferred under-seat feet.
 bpy.context.view_layer.update()
 jacket=next(o for o in a if o.name.endswith('_Jacket'))
 top=max(v.z for v in verts(pad));low=min(v.z for v in verts(jacket))
 h.location.z+=top-low+.003
bpy.context.view_layer.update()
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if root(o)==g:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Story64_Center_Rear_Gondola_Seats.glb'),export_format='GLB',use_selection=True,export_animations=False,export_extras=True)
tan=mat('Preview only | wicker floor tone',(.39,.25,.121))
box('PREVIEW ONLY | platform ground',(0,0,-.068),(100,100,.060),tan,0)
pink=mat('Preview only | pink checks',(.57,.19,.18));cream=mat('Preview only | cream checks',(.74,.59,.51))
cloth=box('PREVIEW ONLY | table marker',(0,0,.30),(.55,.58,.06),pink,.025)
for row in range(8):
 for col in range(8):
  if (row+col)%2==0:box('PREVIEW ONLY | checks',((col-3.5)*.064,(row-3.5)*.068,.332),(.064,.068,.006),cream,0)
cv=bpy.data.cameras.new('Rear gondola ortho');c=bpy.data.objects.new(cv.name,cv);s.collection.objects.link(c)
tar=Vector((0,0,.30));c.location=tar+Vector((.05,-2.65,5.0));c.rotation_euler=(tar-c.location).to_track_quat('-Z','Y').to_euler();cv.type='ORTHO';cv.ortho_scale=2.30;s.camera=c
s.render.engine='BLENDER_WORKBENCH';s.display.shading.color_type='MATERIAL';s.display.shading.light='STUDIO';s.display.shading.show_cavity=True
s.render.resolution_x=900;s.render.resolution_y=640;s.render.resolution_percentage=100
s.render.filepath=str(p/'Preview.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Story64_Center_Rear_Gondola_Seats.blend'),compress=True);bpy.ops.render.render(write_still=True)
