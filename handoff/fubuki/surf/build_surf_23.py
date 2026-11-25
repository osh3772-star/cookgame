import bpy, math, json
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
p=Path(__file__).resolve().parent
s=bpy.context.scene
# Input is a read-only asset donor. Retain only its verified editable vehicle
# and static collision helper; no Story stages, terrain, object IDs or scene links.
truck=bpy.data.objects['vehicle_root']
retained={truck,*truck.children_recursive}
collision=bpy.data.texts['pilot_collision.py'].as_string()
for item in list(bpy.data.objects):
 if item not in retained:bpy.data.objects.remove(item,do_unlink=True)
for t in list(bpy.data.texts):bpy.data.texts.remove(t)
bpy.data.texts.new('pilot_collision.py').write(collision)
bpy.data.texts.new('SURF_START.py').write((p/'surf_start.py').read_text())
for im in list(bpy.data.images):
 if im.source not in {'VIEWER','GENERATED'} and im.users==0:bpy.data.images.remove(im)
geo=bpy.data.collections.new('SURF 2-3 · plants, boats and props');s.collection.children.link(geo)
roads=bpy.data.collections.new('MAP_Roads');s.collection.children.link(roads)
terrain=bpy.data.collections.new('MAP_Terrain');s.collection.children.link(terrain)
rig=bpy.data.collections.new('SURF · truck and stage');s.collection.children.link(rig)
for o in retained:
 for c in list(o.users_collection):c.objects.unlink(o)
 rig.objects.link(o);o.animation_data_clear();o.hide_viewport=False;o.hide_render=False
 if o.name.startswith('W2 truck flotation pontoon'):o.hide_viewport=True;o.hide_render=True
for c in list(bpy.data.collections):
 if c not in [geo,roads,terrain,rig] and c.name!='Master Collection':bpy.data.collections.remove(c)
roads.name="MAP_Roads";terrain.name="MAP_Terrain"
s.name='Surf and Turf | observed 2-3 shore and red ramps'
def xy(x,y):return Vector(((x-595)*.028,(355-y)*.031))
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
dblue=mat('Surf offshore strong blue',(.019,.274,.60))
tblue=mat('Surf aqua shallows',(.024,.66,.66))
navy=mat('Surf lane dark border',(.03,.22,.54))
lane=mat('Surf painted over-water blue course',(.075,.33,.76))
sand=mat('Surf yellow beach',(.92,.719,.267))
sandedge=mat('Surf beach sliced edge',(.61,.381,.126))
pathmat=mat('Surf tan raised footway',(.727,.472,.152))
pathlight=mat('Surf pale rim on ochre road',(.98,.74,.304))
crest=mat('Surf grassy raised coastal terrace',(.270,.55,.104))
cliff=mat('Surf brown upper eroded background',(.35,.225,.128))
cliffedge=mat('Surf ochre brown slice',(.22,.140,.069))
deep=mat('Surf black grey ramp frames',(.226,.223,.217))
coral=mat('Surf red ramp tread',(.586,.063,.096))
coral2=mat('Surf luminous red ramp arrows',(.88,.145,.187))
trunk=mat('Surf palm wood',(.31,.176,.065))
leaf=mat('Surf palm light lime',(.32,.58,.10));leaf2=mat('Surf palm saturated core',(.154,.40,.085))
rock=mat('Surf granite beach prop',(.33,.311,.249))
sunwood=mat('Surf tan canopy struts',(.58,.379,.147))
cot=mat('Surf cyan loungers',(.053,.582,.68))
white=mat('Surf pearl surf line',(.85,.91,.83))
windrow=mat('Surf storefront wall cyan',(.085,.465,.385))
roof=mat('Surf storefront square pale roof',(.793,.666,.433))
mass('Surf large pond offshore blocked',[(-220,-220),(1350,-220),(1440,790),(-250,790)],-.19,dblue)
mass('Surf coastal pond gradient blocked',[(770,127),(828,133),(884,151),(944,189),(1001,238),(1023,322),(1018,389),(1001,492),(996,603),(902,739),(773,765),(677,741),(597,733),(503,751),(391,734),(262,761),(195,735),(126,674),(91,607),(105,538),(139,438),(208,382),(313,289),(419,180),(551,156)],-.177,tblue)
mass('Surf 2-3 sand island with lounger bays',[(382,171),(497,176),(586,188),(662,191),(719,204),(774,214),(784,241),(776,274),(803,291),(822,298),(829,322),(850,325),(861,366),(859,406),(883,428),(892,463),(920,498),(903,521),(878,534),(855,567),(790,584),(758,579),(737,613),(685,641),(630,628),(598,601),(553,600),(530,626),(475,642),(450,617),(430,609),(402,601),(375,608),(365,631),(304,652),(253,642),(233,611),(203,611),(166,580),(166,526),(186,475),(201,448),(233,428),(247,382),(270,361),(295,305),(329,274),(348,220)],.104,sand,sandedge,.51)
mass('Surf 2-3 upper palm shelf',[(297,372),(313,337),(354,305),(388,272),(425,257),(446,246),(499,247),(547,258),(577,259),(613,273),(672,272),(698,292),(717,310),(716,344),(732,364),(741,384),(715,393),(699,422),(677,442),(651,435),(629,437),(614,450),(577,482),(549,468),(522,456),(513,436),(475,442),(455,428),(448,408),(417,414),(388,411),(363,416),(341,435),(324,432),(299,423)],.505,crest,cliffedge,.67)
def cliff_view(name,poly,z,dep):
 o=mass(name,poly,z,cliff,cliffedge,dep)
 terrain.objects.unlink(o);geo.objects.link(o)
cliff_view('Surf visible brown upper rim, not drivable',[(-80,-110),(1372,-115),(1382,92),(1253,127),(1207,173),(1136,216),(1030,209),(971,191),(925,177),(881,185),(849,155),(806,150),(771,116),(689,125),(652,147),(596,151),(553,183),(463,181),(413,213),(325,224),(293,264),(237,292),(202,351),(173,405),(103,433),(77,487),(41,556),(-83,557)],.79,.65)
cliff_view('Surf secondary upper terraced land',[(-130,-144),(1147,-130),(1163,-61),(990,58),(951,137),(824,99),(758,72),(678,62),(574,76),(454,107),(359,139),(316,158),(272,164),(203,201),(178,291),(109,337),(79,395),(-113,484)],1.23,.61)
wet1=[(382,664,-.035),(378,640,-.035),(364,615,-.035),(349,601,-.035)]
low1=[wet1[-1],(334,581,.045),(324,558,.121),(318,531,.121),(319,500,.121),(322,478,.121)]
up=[low1[-1],(325,446,.325),(327,419,.526)]
top=[up[-1],(334,393,.526),(350,374,.526),(374,353,.526),(409,339,.526),(451,324,.526),(488,314,.526),(523,317,.526),(557,330,.526),(599,347,.526),(635,363,.526),(672,382,.526),(709,398,.526)]
down=[top[-1],(739,419,.319),(771,442,.121)]
low2=[down[-1],(808,458,.121),(837,480,.121),(856,502,.121),(866,527,.095),(871,546,-.035)]
wet2=[low2[-1],(874,573,-.035),(878,607,-.035),(881,643,-.035),(885,664,-.035)]
parts=[
 ('Surf west water cruise painted lane',wet1,.56,lane),
 ('Surf west exposed sandy entry',low1,.56,pathmat),
 ('Surf west native red ramp',up,.66,coral),
 ('Surf 2-3 observed hill bend',top,.59,pathmat),
 ('Surf east native red ramp',down,.67,coral),
 ('Surf east exposed sandy entry',low2,.56,pathmat),
 ('Surf east water cruise painted lane',wet2,.56,lane)]
full=wet1+sum((part[1:] for _,part,_,_ in parts[1:]),[])
idx=0
for nam,section,w,mat_ in parts:
 v=[];rim=[]
 for j,(x,y,z) in enumerate(section):
  i=idx+j;D=(xy(*full[min(i+1,len(full)-1)][:2])-xy(*full[max(i-1,0)][:2])).normalized()
  n=Vector((-D.y,D.x));q=xy(x,y);wd=.69 if j in (0,len(section)-1) else w
  v.extend(((*(q-n*wd),z),(*(q+n*wd),z)));rim.extend(((*(q-n*(wd+.084)),z-.009),(*(q+n*(wd+.084)),z-.009)))
 faces=[(i,i+2,i+3,i+1) for i in range(0,len(v)-2,2)]
 mesh(nam,v,faces,roads,mat_)
 mesh(nam+' outer trim scenic',rim,faces,geo,navy if 'water cruise' in nam else deep if 'red ramp' in nam else pathlight)
 idx+=len(section)-1
def ramp_marks(seg,upwards):
 A,B=seg[0],seg[-1];a=xy(*A[:2]);b=xy(*B[:2]);d=(b-a).normalized();n=Vector((-d.y,d.x))
 for j in range(1,5):
  u=j/5;q=a.lerp(b,u);z=(1-u)*A[2]+u*B[2]+.022;sgn=1 if upwards else -1
  mesh(f'Surf engraved crest red arrow {upwards} {j}',[(*(q+d*(dx*sgn)+n*dy),z) for dx,dy in [(-.072,-.25),(.12,0),(-.072,.25),(-.133,.17),(-.025,0),(-.133,-.17)]],[(0,1,2,3,4,5)],geo,coral2)
ramp_marks(up,True);ramp_marks(down,False)
def beam(nm,a,b,r,m):
 a,b=Vector(a),Vector(b);o=primitive('pole',(a+b)/2,nm,m,(r,r,(b-a).length))
 o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();return o
def palm(xx,yy,z,f,i):
 x,y=xy(xx,yy);c=Vector((x+.19*f,y+.12*f,z+.89*f))
 beam(f'Surf palm slim trunk {i}',(x,y,z),c,.061*f,trunk)
 for k in range(7):
  a=k*math.tau/7+i*.61;q=Vector((math.cos(a),math.sin(a),0));n=Vector((-q.y,q.x,0))
  pts=[c,c+q*.27*f+n*.16*f,c+q*.50*f+n*.12*f-Vector((0,0,.09*f)),c+q*.74*f-Vector((0,0,.20*f)),c+q*.52*f-n*.12*f-Vector((0,0,.10*f)),c+q*.27*f-n*.16*f]
  mesh(f'Surf drooping palm leaf {i}-{k}',list(map(tuple,pts)),[(0,1,2,5),(2,3,4,5)],geo,leaf if k%2==0 else leaf2)
for i,(x,y,z,f) in enumerate([(236,405,.104,.84),(323,316,.505,1.05),(387,285,.505,1.07),(809,276,.104,1.17),(825,314,.104,1.04),(466,379,.505,.50),(510,396,.505,.57)]):palm(x,y,z,f,i)
for i,(x,y,a) in enumerate([(247,543,-.09),(449,540,-.48),(501,574,-.04),(567,541,.15),(752,548,.4),(803,526,.49)]):
 xx,yy=xy(x,y)
 for k,z in [(-.17,.183),(.17,.198)]:
  o=primitive('box',(xx+math.sin(a)*k,yy+math.cos(a)*k,z),f'Surf aqua lounger {i}:{k}',cot,(.36,.34,.09));o.rotation_euler=(.13 if k>0 else 0,0,a)
 for k in (-.21,.21):
  o=primitive('box',(xx+math.cos(a)*k,yy-math.sin(a)*k,.159),f'Surf timber lounger footing {i}:{k}',sunwood,(.045,.67,.10));o.rotation_euler.z=a
for i,(x,y,z) in enumerate([(285,371,.505),(280,416,.109),(510,374,.505),(823,337,.104),(856,324,.104),(486,367,.505),(196,477,.104)]):
 xx,yy=xy(x,y)
 primitive('ball',(xx,yy,z+.08),f'Surf tan grey shore rocks {i}',rock,(.15,.112,.136))
for i,(x,y) in enumerate([(209,536),(510,510)]):
 xx,yy=xy(x,y)
 o=primitive('pole',(xx,yy,.31),f'Surf sun parasol shaft {i}',sunwood,(.048,.048,.43))
 o=primitive('ball',(xx,yy,.54),f'Surf folded parasol {i}',coral,(.077,.067,.22))
x,y=xy(400,285)
o=primitive('box',(x,y,.84),'Surf 2-3 pastel shop façade',windrow,(1.08,.75,.65));o.rotation_euler.z=-.30
o=primitive('box',(x,y,1.18),'Surf 2-3 golden storefront roof',roof,(1.21,.86,.12));o.rotation_euler.z=-.30
primitive('box',(x,y,1.255),'Surf square roof vent',deep,(.32,.19,.07))
spawn=Vector((*xy(373,629),-.027))
truck.location=spawn
truck.rotation_euler=(0,0,math.radians(17))
stage=Vector((*xy(601,348),.534))
m=bpy.data.objects.new('Stop::Surf-2-3',None);rig.objects.link(m);m.location=stage
f=bpy.data.curves.new('Surf 2-3 stage glyph','FONT');f.body='2-3';f.align_x='CENTER';f.size=.58;f.materials.append(white)
text=bpy.data.objects.new(f.name,f);rig.objects.link(text);text.location=stage+Vector((0,-1,.015))
steel=mat('Surf flag brass',(.7,.49,.12));green=mat('Surf stage pennant felt',(.183,.68,.32))
x,y,z=stage+Vector((.49,.56,0))
primitive('pole',(x,y,z+.07),'Surf 2-3 pole round base',steel,(.16,.16,.15))
primitive('pole',(x,y,z+.43),'Surf 2-3 pole',steel,(.028,.028,.83))
mesh('Surf 2-3 green pennant',[(x,y,z+.84),(x+.52,y,z+.80),(x+.42,y,z+.65),(x+.55,y,z+.51),(x,y,z+.58)],[(0,1,2,3,4)],geo,green)
refs=bpy.data.collections.new('SURF · packed original source captures');s.collection.children.link(refs)
for i in (2,3,4):
 fn=f'2-{i}.jpg';im=bpy.data.images.load(str(p/'원작'/fn));im.pack()
 o=bpy.data.objects.new('Native Surf selection '+fn,None);refs.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_viewport=True;o.hide_render=True
cp=bpy.data.cameras.new('Surf regional orthographic camera');cam=bpy.data.objects.new(cp.name,cp);s.collection.objects.link(cam)
cam.location=(.9,-18.0,23.0);cam.rotation_euler=(Vector((-.1,-.4,.25))-cam.location).to_track_quat('-Z','Y').to_euler();cp.type='ORTHO';cp.ortho_scale=31.6;s.camera=cam
shade=s.display.shading
shade.light='STUDIO';shade.studiolight_rotate_z=1.3;shade.color_type='MATERIAL';shade.show_shadows=True;shade.show_cavity=True;shade.cavity_type='BOTH';shade.background_type='WORLD'
s.world.color=(.05,.17,.23);s.render.engine='BLENDER_WORKBENCH'
s.render.resolution_x=1360;s.render.resolution_y=765;s.render.resolution_percentage=100
s['scope']='Standalone DLC Surf 2-3 demonstration only; no base Story linkage nor painted route beyond observed cutoffs.'
s['surf_local_path']=json.dumps([(*xy(x,y),z) for x,y,z in full])
s['surf_spawn']=spawn.to_tuple()
s['surf_points']="Left and right painted water lane cutoffs, yellow shore, paired red ramps, upper 2-3; 2-2/2-4 connector unbuilt."
for c in bpy.data.screens:
 for a in c.areas:
  if a.type=='VIEW_3D':a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.show_region_ui=False
bpy.context.view_layer.update()
ns={'__name__':'surf_build_check','__file__':str(p/'surf_start.py')};exec(compile(bpy.data.texts['SURF_START.py'].as_string(),'SURF_START.py','exec'),ns)
ns['Drive'](s).refresh()
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Surf_2-3_Two_Ramp_Overworld_Study.blend'))
