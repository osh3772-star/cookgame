from pathlib import Path
import bpy,math,json
from mathutils import Vector
D=Path(__file__).resolve().parent
bpy.ops.wm.read_factory_settings(use_empty=True)
def material(name,hex_,rough=.56):
 m=bpy.data.materials.new(name);m.use_nodes=True
 c=tuple(((int(hex_[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4))
 m.diffuse_color=(*c,1);p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*c,1);p.inputs['Roughness'].default_value=rough
 return m
mat={k:material(k,x) for k,x in [('lime skin','82AE37'),('purple skin','A13891'),('lime top','70AA31'),('purple top','7C369C'),('white piping','DECAB1'),('dark eye','262338'),('green mouth/ear interior','56741F'),('purple mouth/ear interior','642250'),('frame','D6C9B6'),('seat','343778'),('legs','8F8274')]}
def coll(sc,n):
 x=bpy.data.collections.new(n);sc.collection.children.link(x);return x
def put(o,n,c,m=None):
 o.name=n;c.objects.link(o)
 for v in list(o.users_collection):
  if v!=c:v.objects.unlink(o)
 if m:
  o.data.materials.append(mat[m]);o.data.name=n
  for f in o.data.polygons:f.use_smooth=True
 return o
def ball(n,p,s,m,c,rot=(0,0,0)):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=p)
 o=bpy.context.object;o.scale=s;o.rotation_euler=rot
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 return put(o,n,c,m)
def box(n,p,s,m,c,r=.03):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p)
 o=bpy.context.object;o.scale=s;bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 mod=o.modifiers.new('Soft edge','BEVEL');mod.width=r;mod.segments=3;bpy.ops.object.modifier_apply(modifier=mod.name)
 return put(o,n,c,m)
def tapered(n,a,b,r1,r2,m,c):
 a,b=Vector(a),Vector(b)
 bpy.ops.mesh.primitive_cone_add(vertices=16,radius1=r1,radius2=r2,depth=(b-a).length,location=(a+b)/2)
 o=bpy.context.object;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 return put(o,n,c,m)
def skin(o,a,b):
 g=o.vertex_groups.new(name=b);g.add(list(range(len(o.data.vertices))),1,'REPLACE')
 v=o.modifiers.new('Rigid segment skin','ARMATURE');v.object=a;o.parent=a
def fixture(sc,name,tone):
 c=coll(sc,'DINER_'+name); chair=coll(sc,'CHAIR_'+name)
 skinname='lime' if tone=='green' else 'purple';top='purple' if tone=='green' else 'lime';S=skinname+' skin';T=top+' top';M=('green' if tone=='green' else 'purple')+' mouth/ear interior'
 rigdata=bpy.data.armatures.new(name+'_FK');a=put(bpy.data.objects.new(name,rigdata),name,c);a.show_in_front=True
 bpy.ops.object.select_all(action='DESELECT');a.select_set(True);bpy.context.view_layer.objects.active=a
 bpy.ops.object.mode_set(mode='EDIT')
 for n,h,t,p in [('root',(0,0,0),(0,0,.19),None),('body',(0,0,.25),(0,0,.50),'root'),('head',(0,.005,.50),(0,.005,.76),'body'),('wrist_L',(.175,-.123,.40),(.21,-.22,.42),'body'),('wrist_R',(-.175,-.123,.40),(-.21,-.22,.42),'body')]:
  b=rigdata.edit_bones.new(n);b.head=h;b.tail=t
  if p:b.parent=rigdata.edit_bones[p]
  else:b.use_deform=False
 bpy.ops.object.mode_set(mode='OBJECT')
 o=[]
 def B(b,n,p,s,m,r=(0,0,0)):o.append(ball(n,p,s,m,c,r));skin(o[-1],a,b)
 def X(b,n,pa,pb,r1,r2,m):o.append(tapered(n,pa,pb,r1,r2,m,c));skin(o[-1],a,b)
 B('body','Compact round tunic',(0,.025,.379),(.197,.133,.174),T)
 B('body','Ivory narrow hem',(0,.025,.290),(.184,.128,.033),'white piping')
 B('head','Spherical head',(0,-.025,.675),(.235,.195,.219),S)
 B('head','Subtle mouth inset',(0,-.213,.626),(.074,.015,.033),M)
 B('head','Small soft nose',(0,-.211,.665),(.048,.032,.024),S)
 for sg,suf in [(1,'L'),(-1,'R')]:
  B('head','Eye '+suf,(sg*.079,-.207,.701),(.020,.016,.025),'dark eye')
  X('head','Vented ear shell '+suf,(sg*.19,-.010,.694),(sg*.318,-.024,.722),.068,.008,S)
  B('head','Inset ear shade '+suf,(sg*.229,-.059,.702),(.048,.024,.031),M,(0,sg*.20,0))
  X('head','Short crown stalk '+suf,(sg*.119,.001,.838),(sg*.148,.004,.927 if sg>0 else .891),.021,.016,S)
  B('head','Crown tip '+suf,(sg*.148,.004,.932 if sg>0 else .895),(.025,.025,.025),S)
  B('body','Small upper arm '+suf,(sg*.155,-.082,.414),(.061,.061,.069),T,(.10,sg*.4,0))
  B('wrist_'+suf,'Small hand '+suf,(sg*.192,-.155,.411),(.061,.044,.052),S)
  X('wrist_'+suf,'Rounded hand contour inner '+suf,(sg*.182,-.167,.429),(sg*.182,-.236,.446),.028,.018,S)
  X('wrist_'+suf,'Rounded hand contour outer '+suf,(sg*.217,-.169,.416),(sg*.231,-.222,.420),.025,.015,S)
 # Chair is explicitly separate from skin; no legs or feet are invented on the diner.
 seatparts=[box('Seat pad',(0,.033,.239),(.46,.38,.097),'seat',chair,.053), box('Ivory underside',(0,.035,.184),(.48,.39,.052),'frame',chair,.060),ball('Oval back frame',(0,.212,.39),(.238,.041,.220),'frame',chair),ball('Navy upholstery',(0,.195,.389),(.209,.047,.191),'seat',chair)]
 for x in [-.18,.18]:
  for y in [-.11,.178]:
   seatparts.append(box('Short chair leg',(x,y,.086),(.059,.059,.171),'legs',chair,.013))
 a['scope']='Observed alien diner approximation; digit count/ear/hidden lower body not authenticated.'
 a['tone']=tone
 return a,o,seatparts
def setup(sc,n,focus,ortho,straight=False):
 x=bpy.data.cameras.new(n);c=bpy.data.objects.new(n,x);sc.collection.objects.link(c)
 c.data.type='ORTHO';c.data.ortho_scale=ortho;focus=Vector(focus)
 c.location=focus+Vector((0,0,8) if straight else (2.25,-4.7,3.2))
 c.rotation_euler=(focus-c.location).to_track_quat('-Z','Y').to_euler();sc.camera=c
 sc.render.engine='BLENDER_WORKBENCH';sh=sc.display.shading;sh.light='STUDIO';sh.studio_light='paint.sl';sh.color_type='MATERIAL';sh.show_shadows=False;sh.show_object_outline=False;sh.show_cavity=True
 sc.world=bpy.data.worlds.new(n+' world');sc.world.color=(.40,.43,.47);sh.background_type='WORLD';sc.view_settings.view_transform='Standard'
 sc.render.resolution_x=1052;sc.render.resolution_y=616;sc.render.resolution_percentage=100
 sc.render.fps=24;sc.frame_start=1;sc.frame_end=49
def qa(a):
 head=a.pose.bones['head'];head.rotation_mode='XYZ'
 for f,v in [(1,0),(13,.088),(25,0),(37,-.075),(49,0)]:
  head.rotation_euler=(0,0,v);head.keyframe_insert('rotation_euler',frame=f,group='head')
  for sig,k in [(1,'L'),(-1,'R')]:
   w=a.pose.bones['wrist_'+k];w.rotation_mode='XYZ';w.rotation_euler=(v*sig*.62,0,v*.35)
   w.keyframe_insert('rotation_euler',frame=f,group=w.name)
 a.animation_data.action.name=a.name+'__QA_idle_49f'
 for fc in a.animation_data.action.fcurves:fc.modifiers.new('CYCLES')
scene=bpy.context.scene;scene.name='Diner materials and profile';scene.render.fps=24
profiles=[]
for i,t in enumerate(['green','purple']):
 a,verts,ch=fixture(scene,'Alien_diner_'+t,t)
 bpy.ops.object.select_all(action='DESELECT')
 for o in [a,*verts]:o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(D/f'alien-diner-{t}-v33.glb'),use_selection=True,export_animations=False,export_format='GLB',export_def_bones=False)
 if i==0:
  bpy.ops.object.select_all(action='DESELECT')
  for o in ch:o.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(D/'alien-chair-approx-v33.glb'),use_selection=True,export_animations=False,export_format='GLB')
 a.location.x=(-.52 if i==0 else .52)
 for o in ch:o.location.x=a.location.x
 qa(a)
setup(scene,'PROFILE_CAMERA',(.0,0,.48),2.28)
for name,spots in json.loads((D/'seats.json').read_text())['maps'].items():
 s=bpy.data.scenes.new(name);bpy.context.window.scene=s
 img=bpy.data.images.load(str(D/'evidence'/f'{name}.png'));img.pack();w,h=img.size
 g=coll(s,'PACKED_REFERENCE')
 ob=put(bpy.data.objects.new(name+' source frame',None),name+' source frame',g)
 ob.empty_display_type='IMAGE';ob.data=img;ob.empty_display_size=w/100;ob.location.z=-.01;ob.color[3]=.72
 ob.hide_render=True
 marks=coll(s,'V30_PRESERVED_SEAT_ANCHORS')
 for i,(x,y,t) in enumerate(spots,1):
  marker=put(bpy.data.objects.new(f'{name}_ref_seat_{i:02d}',None),f'{name}_ref_seat_{i:02d}',marks)
  marker.location=((x-w/2)/100,(h/2-y)/100,0);marker.empty_display_size=.04
  marker['evidence_pixel_xy']=[x,y];marker['observed_head_tone']=t
  a,meshes,ch=fixture(s,f'{name}_{i:02d}_{t}',t);a.parent=marker
  angle=math.radians(90 if i%2 else -90)
  a.scale=(.23,)*3;a.rotation_euler.z=angle
  # Chairs scaled and rotated as one piece per marker.
  cr=put(bpy.data.objects.new(f'{name}_chair_{i:02d}',None),f'{name}_chair_{i:02d}',marks)
  cr.parent=marker;cr.scale=(.23,)*3;cr.rotation_euler.z=angle
  for o in ch:o.parent=cr
  marker['yaw_approx_only']=True
  qa(a)
 setup(s,name+'_V30_REFERENCE_CAMERA',(0,0,0),w/100,True)
 s['scope']='v30 2D source-camera anchors only; not reconstructed stage geometry.'
bpy.context.window.scene=scene
for s in bpy.data.scenes:s.frame_set(1)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(D/'Overcooked2_Alien_Diner_Approximation_v33.blend'),compress=True)
scene.frame_set(13);scene.render.filepath=str(D/'previews/Blender-variants.png')
bpy.ops.render.render(write_still=True)
