import bpy, math, json
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
p=Path(__file__).resolve().parent;s=bpy.context.scene
truck=bpy.data.objects['vehicle_root']
retained={truck,*truck.children_recursive}
collision=bpy.data.texts['pilot_collision.py'].as_string()
for item in list(bpy.data.objects):
 if item not in retained:bpy.data.objects.remove(item,do_unlink=True)
for t in list(bpy.data.texts):bpy.data.texts.remove(t)
bpy.data.texts.new('pilot_collision.py').write(collision)
bpy.data.texts.new('CARNIVAL_START.py').write((p/'carnival_legacy_template.py').read_text())
for im in list(bpy.data.images):
 if im.source not in {'VIEWER','GENERATED'} and im.users==0:bpy.data.images.remove(im)
geo=bpy.data.collections.new('CARNIVAL · tents, props, cloud');s.collection.children.link(geo)
roads=bpy.data.collections.new('MAP_Roads');s.collection.children.link(roads)
terrain=bpy.data.collections.new('MAP_Terrain');s.collection.children.link(terrain)
rig=bpy.data.collections.new('CARNIVAL · vehicle and stop markers');s.collection.children.link(rig)
for o in retained:
 for c in list(o.users_collection):c.objects.unlink(o)
 rig.objects.link(o);o.animation_data_clear();o.hide_viewport=False;o.hide_render=False
 if o.name.startswith('W2 truck flotation pontoon'):o.hide_viewport=True;o.hide_render=True
for c in list(bpy.data.collections):
 if c not in [geo,roads,terrain,rig] and c.name!='Master Collection':bpy.data.collections.remove(c)
roads.name="MAP_Roads";terrain.name="MAP_Terrain"
s.name='Carnival of Chaos | Home to 1-1 and 1-2'
def xy(x,y):return Vector(((x-634)*.025,(358-y)*.030))
def mat(n,c):
 m=bpy.data.materials.new(n); m.diffuse_color=(*c,1);return m
def mesh(name,v,fs,col,m):
 me=bpy.data.meshes.new(name);me.from_pydata(v,[],fs);me.update();me.materials.append(m)
 o=bpy.data.objects.new(name,me);col.objects.link(o);return o
def mass(name,poly,z,m,side=None,depth=.48):
 v=[(*xy(*p),z) for p in poly];coords=[Vector(p) for p in v]
 f=[tuple(ls) if isinstance(ls[0],int) else tuple(coords.index(k) for k in ls) for ls in tessellate_polygon([coords])]
 for i,(a,b,c) in enumerate(f):
  if (coords[b]-coords[a]).cross(coords[c]-coords[a]).z<0:f[i]=(a,c,b)
 n=len(v);top=len(f)
 if side:
  v+= [(x,y,h-depth) for x,y,h in list(v)]
  f+= [(j,(j+1)%n,(j+1)%n+n,j+n) for j in range(n)]
 o=mesh(name,v,f,terrain,m)
 if side:
  o.data.materials.append(side)
  for p in list(o.data.polygons)[top:]:p.material_index=1
 return o
def ribbon(name,ls,w,m,col=roads):
 v=[]
 for i,(x,y,z) in enumerate(ls):
  p=xy(x,y); t=(xy(*ls[min(len(ls)-1,i+1)][:2])-xy(*ls[max(0,i-1)][:2])).normalized()
  n=Vector((-t.y,t.x))*w
  v.extend(((*(p-n),z),(*(p+n),z)))
 return mesh(name,v,[(j,j+2,j+3,j+1) for j in range(0,len(v)-2,2)],col,m)
def primitive(typ,loc,n,m,dimensions,col=geo):
 if typ=='ball':bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=loc)
 elif typ=='pole':bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=1,depth=1,location=loc)
 else:bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
 o=bpy.context.object
 for c in list(o.users_collection):c.objects.unlink(o)
 col.objects.link(o);o.scale=dimensions;o.name=n;o.data.materials.append(m);return o
olive=mat('Carnival west lime olive floor',(.48,.515,.14))
lgreen=mat('Carnival light green high ledge',(.57,.63,.13))
cliff=mat('Carnival golden upper cliff facet',(.733,.425,.115))
base=mat('Carnival distant muted brown earth',(.366,.242,.145))
road=mat('Carnival subtle milk chocolate bend',(.55,.339,.209))
outline=mat('Carnival lighter edge to dirt road',(.66,.449,.292))
breach=mat('Carnival compact brown plaza',(.474,.307,.204))
hay=mat('Carnival straw amber bed',(.88,.59,.141))
sky=mat('Carnival cyan tent top',(.081,.68,.82))
icing=mat('Carnival off-white canvas',(.91,.92,.8))
red=mat('Carnival deep cloth red',(.69,.083,.070))
trunk=mat('Carnival brown timber',(.34,.185,.082))
leaf=mat('Carnival green needles',(.29,.385,.116))
leaf2=mat('Carnival sunlit green needles',(.383,.476,.163))
rock=mat('Carnival cool grey rocks',(.435,.445,.427))
blue=mat('Carnival toy crate blue',(.12,.38,.706))
gold=mat('Carnival gold pedestal',(.69,.547,.242))
melon=mat('Carnival orange house-icon backdrop',(.87,.513,.142))
green=mat('Carnival pale green pennant',(.22,.694,.42))
puff=mat('Carnival soft ivory cloud',(.90,.947,.965))
bounds=[(-54,272),(24,236),(134,239),(234,276),(322,254),(396,277),(489,257),(589,277),(712,253),(839,251),(936,230),(1012,241),(1088,212),(1165,246),(1236,224),(1281,263),(1325,318),(1340,383),(1348,460),(1322,529),(1305,567),(1272,608),(1211,620),(1156,595),(1106,628),(1043,650),(1019,678),(939,656),(883,681),(833,652),(776,666),(722,687),(660,650),(611,637),(535,659),(492,654),(418,631),(347,637),(311,606),(230,630),(164,635),(131,589),(50,598),(-30,559),(-82,509),(-74,445),(-88,359)]
mass('Carnival continuous lower green floor',bounds,.09,olive,cliff,.58)
fill=mass('Carnival scenic lower terrain behind northern edge (not route)',[(-63,144),(941,125),(1098,121),(1205,153),(1259,205),(1283,273),(1263,313),(1111,313),(992,306),(860,321),(740,308),(616,322),(510,313),(399,319),(288,307),(178,304),(63,302),(-72,312)],.075,olive,cliff,.53)
terrain.objects.unlink(fill);geo.objects.link(fill)
mass('Carnival north raised folded lime cliff',[(-50,-66),(812,-75),(928,-30),(971,35),(948,92),(936,151),(883,179),(846,198),(793,177),(740,200),(679,196),(624,205),(580,182),(524,190),(489,151),(428,144),(395,167),(350,164),(297,196),(265,193),(226,174),(162,188),(124,163),(83,176),(31,211),(-50,199)],.608,lgreen,cliff,.63)
# Upper cliff exists in the image but the red plate leads to another
# unreconstructed area; no drive route was authored on it.
mass('Carnival northwest dark lip',[(-137,-175),(1399,-167),(1418,-32),(1203,-26),(974,-35),(812,-6),(677,-23),(509,-36),(342,-11),(188,-46),(-100,-18)],.61,base)
pathy=[
 (-31,368,.108),(35,348,.108),(78,334,.108),(117,332,.108),(166,347,.108),(216,371,.108),(265,387,.108),(308,385,.108),
 (353,374,.108),(388,370,.108),(425,387,.108),(478,388,.108),(525,378,.108),(571,376,.108),(617,386,.108),(659,398,.108),
 (701,404,.108),(739,391,.108),(775,372,.108),(816,347,.108),(858,330,.108),(901,313,.108),(941,318,.108),(976,329,.108),
 (1008,352,.108),(1029,383,.108),(1054,410,.108),(1081,438,.108),(1111,458,.108),(1146,466,.108),(1184,461,.108),
 (1216,446,.108),(1239,425,.108),(1252,400,.108),(1252,375,.108),(1249,353,.108),(1241,335,.108)]
ribbon('Carnival continuous Home 1-1 1-2 dirt route',pathy,.595,road)
ribbon('Carnival softer narrow ochre shoulder',[(x,y,z-.009) for x,y,z in pathy],.678,outline,geo)
def flat_disc(n,x,y,z,m,a,b):
 xx,yy=xy(x,y);return primitive('pole',(xx,yy,z),n,m,(a,b,.017))
for n,x,y,a,b in [('Home',47,347,3.1,1.4),('1-1',525,377,3.7,2.65),('festival props',1020,194,4.3,2.26),('1-2',1260,344,2.1,1.24)]:
 flat_disc('Carnival small earth plaza '+n,x,y,.098,breach,a,b)
def cone(name,r1,r2,d,xyz,mt,scaled=1):
 bpy.ops.mesh.primitive_cone_add(vertices=18,radius1=r1,radius2=r2,depth=d,location=xyz)
 o=bpy.context.object
 for c in list(o.users_collection):c.objects.unlink(o)
 geo.objects.link(o);o.name=name;o.data.materials.append(mt);o.scale=(scaled,scaled,scaled)
 return o
def tent(x,y,i):
 xx,yy=xy(x,y);z=.09
 flat_disc('Carnival dry straw halo '+str(i),x,y,z+.011,hay,1.01,.86)
 primitive('pole',(xx,yy,z+.24),f'Carnival striped circus tent wall {i}',icing,(.58,.54,.47))
 for j in range(8):
  a=j*math.tau/8
  o=primitive('box',(xx+.569*math.cos(a),yy+.532*math.sin(a),z+.20),f'Carnival vertical red canvas {i}-{j}',red,(.026,.17,.36));o.rotation_euler.z=a
 cone(f'Carnival turquoise conical cloth {i}',.72,.04,.37,(xx,yy,z+.62),sky)
 primitive('pole',(xx,yy,z+.84),f'Carnival small mast {i}',trunk,(.036,.036,.32))
 mesh(f'Carnival red flap {i}',[(xx,yy,z+1.),(xx+.43,yy,z+.93),(xx+.5,yy,z+.87),(xx,yy,z+.90)],[(0,1,2,3)],geo,red)
tent(980,377,1);tent(1158,402,2)
def pine(x,y,z,baseScale,i):
 xx,yy=xy(x,y);f=baseScale
 primitive('pole',(xx,yy,z+.12*f),f'Carnival stubby tree trunk {i}',trunk,(.069*f,.069*f,.26*f))
 for j,(dz,r) in enumerate([(.26,.33),(.49,.245),(.65,.16)]):
  cone(f'Carnival tier pine {i}-{j}',r,.022,.40,(xx,yy,z+dz*f),leaf if j%2==0 else leaf2,f)
for i,(x,y,z,f) in enumerate([(251,93,.61,1.14),(276,104,.61,.75),(421,106,.61,1.22),(456,129,.61,1.06),(625,75,.61,.90),(749,57,.61,1.25),(799,76,.61,.84),(52,472,.09,1.13),(221,268,.09,.80),(347,549,.09,1.2),(1167,573,.09,1.16),(1340,512,.09,1.05)]):pine(x,y,z,f,i)
for i,(x,y,z,k) in enumerate([(266,242,.09,.49),(240,252,.09,.34),(351,81,.61,.28),(584,94,.61,.24),(481,527,.09,.24),(1248,542,.09,.31),(1305,527,.09,.37)]):
 xx,yy=xy(x,y);primitive('ball',(xx,yy,z+k*.4),f'Carnival pebble cluster landmark {i}',rock,(k*1.16,k*.75,k))
def chest(x,y,i):
 xx,yy=xy(x,y)
 o=primitive('box',(xx,yy,.23),f'Carnival toy blue chest {i}',blue,(.45,.37,.27));o.rotation_euler.z=.14
 o=primitive('box',(xx,yy+.15,.38),f'Carnival tilted lid {i}',blue,(.47,.30,.072));o.rotation_euler.x=.50
 o=primitive('box',(xx,yy-.09,.366),f'Carnival gold chest trim {i}',hay,(.49,.036,.032));o.rotation_euler.z=.14
chest(905,219,1);chest(627,481,2)
for i,(x,y) in enumerate([(404,379),(914,347),(1100,259)]):
 xx,yy=xy(x,y);o=primitive('box',(xx,yy,.141),f'Carnival red candy marker {i}',red,(.27,.24,.07));o.rotation_euler.z=.71
 primitive('ball',(xx,yy,.184),f'Carnival wrapped candy white {i}',icing,(.083,.073,.036))
for i,(x,y,z,f) in enumerate([(117,595,.45,.93),(522,617,.36,1.11),(624,639,.43,1.44),(711,659,.44,1.13),(926,655,.42,1.38),(1271,600,.53,1.48),(1321,512,.59,1.28),(1312,139,.82,.98)]):
 xx,yy=xy(x,y)
 for j,(ux,uy,uz,sz) in enumerate([(0,0,.16,.75),(-.62,0,0,.58),(.55,0,.05,.68),(.03,0,.52,.51)]):
  primitive('ball',(xx+ux*f,yy+uy*f,z+uz*f),f'Carnival margin cloud {i}-{j}',puff,(sz*f,.52*f,sz*.59*f))
# Scenic, unbuilt link north.
x,y=xy(310,168)
o=primitive('box',(x,y,.48),'Carnival background red ramp not part of demonstrated route',red,(.86,1.05,.14));o.rotation_euler=(.44,0,.23)
def mark(key,cx,cy):
 x,y=xy(cx,cy);z=.116
 st=bpy.data.objects.new('Stop::'+key,None);rig.objects.link(st);st.location=(x,y,z)
 x+=.40;y+=.50
 primitive('pole',(x,y,z+.065),'Carnival brass stage pedestal '+key,gold,(.17,.17,.13))
 primitive('pole',(x,y,z+.51),'Carnival thin stage mast '+key,gold,(.032,.032,.89))
 if key=='Home':
  mesh('Carnival orange Home diamond sign',[(x-.33,y,z+.56),(x+.33,y,z+.56),(x+.38,y,z+1.10),(x-.38,y,z+1.10)],[(0,1,2,3)],geo,melon)
  mesh('Carnival white house pictogram',[(x-.20,y-.007,z+.80),(x,y-.007,z+.99),(x+.20,y-.007,z+.80),(x+.13,y-.007,z+.80),(x+.13,y-.007,z+.665),(x+.05,y-.007,z+.665),(x+.05,y-.007,z+.76),(x-.05,y-.007,z+.76),(x-.05,y-.007,z+.665),(x-.13,y-.007,z+.665),(x-.13,y-.007,z+.80)],[(0,1,2,3,4,5,6,7,8,9,10)],geo,icing)
 else:
  mesh('Carnival green stage pennant '+key,[(x,y,z+.90),(x+.62,y,z+.82),(x+.47,y,z+.68),(x+.63,y,z+.55),(x,y,z+.61)],[(0,1,2,3,4)],geo,green)
  f=bpy.data.curves.new('Carnival white stage label '+key,'FONT');f.body=key;f.align_x='CENTER';f.size=.55;f.materials.append(icing)
  t=bpy.data.objects.new(f.name,f);rig.objects.link(t);t.location=(x-.4,y-.97,z+.013)
mark('Home',35,348);mark('1-1',636,391);mark('1-2',1249,353)
spawn=Vector((*xy(-13,363),.116));truck.location=spawn;truck.rotation_euler=(0,0,-1.15)
refs=bpy.data.collections.new('CARNIVAL · packed original captures');s.collection.children.link(refs)
for i in (1,2,3):
 fn=f'story-1-{i}-1.jpg';im=bpy.data.images.load(str(p/'원작'/fn));im.pack()
 o=bpy.data.objects.new('Native Carnival selection '+fn,None);refs.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_viewport=True;o.hide_render=True
cp=bpy.data.cameras.new('Carnival regional orthographic camera');cam=bpy.data.objects.new(cp.name,cp);s.collection.objects.link(cam)
cam.location=(.2,-20,27.4);cam.rotation_euler=(Vector((.0,-.1,.3))-cam.location).to_track_quat('-Z','Y').to_euler();cp.type='ORTHO';cp.ortho_scale=38.8;s.camera=cam
sh=s.display.shading;sh.light='STUDIO';sh.studiolight_rotate_z=1.3;sh.color_type='MATERIAL';sh.show_shadows=True;sh.show_cavity=True;sh.cavity_type='BOTH';sh.background_type='WORLD'
s.view_settings.view_transform='Standard';s.view_settings.exposure=.28;s.world.color=(.145,.095,.074);s.render.engine='BLENDER_WORKBENCH';s.render.resolution_x=1600;s.render.resolution_y=900;s.render.resolution_percentage=100
s['carnival_path']=json.dumps([(*xy(x,y),z) for x,y,z in pathy]);s['carnival_spawn']=spawn.to_tuple()
s['scope']='Independent standalone DLC Carnival only. Home → 1-1 → 1-2 dirt route; no 1-3, no Story linkage.'
for c in bpy.data.screens:
 for a in c.areas:
  if a.type=='VIEW_3D':a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.show_region_ui=False
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Carnival_Home_1-1_1-2_Overworld_Study.blend'))
