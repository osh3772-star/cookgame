import bpy,math
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from pathlib import Path
P=Path(__file__).resolve().parent
assert Path(bpy.data.filepath).name=='Overcooked2_Story_World_Connected_v05_2.blend'
before=bpy.context.scene
truck=bpy.data.objects['vehicle_root'];keep={truck,*truck.children_recursive}
# Preserve only animated model children used on land; no W2 flotation parts in this fixture.
keep-={o for o in keep if 'pontoon' in o.name.lower()}
s=bpy.data.scenes.new('Moon Harvest 1-4 original evidence · local fixture only'); bpy.context.window.scene=s
for c in bpy.data.collections:
 if c.name in {'MAP_Terrain','MAP_Roads'}:c.name='REMOVED_'+c.name
def col(n):
 q=bpy.data.collections.new(n);s.collection.children.link(q);return q
terrain=col('MAP_Terrain');road=col('MAP_Roads');details=col('MOON14 · editable landmarks');cart=col('REUSED · legacy truck original custom asset');evidence=col('EVIDENCE · Packed original only')
for o in keep:
 cart.objects.link(o)
 o.animation_data_clear();o.hide_render=False;o.hide_viewport=False;o.hide_set(False)
for o in list(bpy.data.objects):
 if o not in keep:bpy.data.objects.remove(o,do_unlink=True)
for sc in list(bpy.data.scenes):
 if sc!=s:bpy.data.scenes.remove(sc)
for c in list(bpy.data.collections):
 if c not in {terrain,road,details,cart,evidence}:bpy.data.collections.remove(c)
for t in list(bpy.data.texts):
 if t.name not in {'drive_core.py','pilot_collision.py'}:bpy.data.texts.remove(t)
bpy.data.texts.load(str(P/'START_HERE.py'))
import json, random
from mathutils import Vector
q=math.radians(57); K=64; random.seed(14)
def pt(x,y,z=0):return ((x-760)/K,((445-y)/K-z*math.cos(q))/math.sin(q),z)
def m(n,h):
 a=bpy.data.materials.new(n);a.diffuse_color=(*( ((int(h[i:i+2],16)/255+.055)/1.055)**2.4 for i in (0,2,4)),1);return a
gr=m('Bank green','4e9b62'); dark=m('Far green','387550'); water=m('Pond cobalt','4297bf'); dirt=m('Observed dirt road','a57c4c'); red=m('Bridge vermilion','b44236'); ochre=m('Stop marker amber','e3a548'); ivory=m('Warm off white','f4e8c4'); pink=m('Flower tree','ad365d'); stones=m('Shore cobbles','77857c'); wood=m('Tree wood','794c3f'); lily=m('Lily','98c849'); cyan=m('Dragon green','35a877'); roof=m('Pavilion green','327250')
def mesh(n,v,f,col,mat):
 a=bpy.data.meshes.new(n);a.from_pydata(v,[],f);a.update();a.materials.append(mat);o=bpy.data.objects.new(n,a);col.objects.link(o);return o
def poly(n,xy,z,col,mat):
 v=[Vector(pt(x,y,z)) for x,y in xy]; tris=tessellate_polygon([v]); tri=[tuple(i) if isinstance(i[0],int) else tuple(v.index(j) for j in i) for i in tris]
 tri=[f if (v[f[1]]-v[f[0]]).cross(v[f[2]]-v[f[0]]).z>0 else (f[0],f[2],f[1]) for f in tri]
 return mesh(n,v,tri,col,mat)
def shape(n,x,y,z,scale,mat,kind='cube',rot=0):
 if kind=='sphere':bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=pt(x,y,z))
 else:bpy.ops.mesh.primitive_cube_add(size=1,location=pt(x,y,z))
 o=bpy.context.object
 for group in list(o.users_collection):group.objects.unlink(o)
 details.objects.link(o);o.name=n;o.scale=scale;o.rotation_euler.z=rot;o.data.materials.append(mat);return o
# Both bridge mouths and the northeast bend to 1-4 are visible in the source.
north=[(365,287),(510,281),(629,272),(722,268),(835,300),(870,351),(844,388),(797,419),(721,421),(701,452),(672,461),(645,433),(613,421),(582,433),(549,469),(516,487),(453,475),(389,431),(353,360)]
south=[(536,631),(568,589),(619,578),(677,535),(720,516),(813,524),(848,505),(903,513),(957,548),(983,606),(1016,656),(952,682),(791,675),(719,676)]
pond=[(519,488),(548,462),(569,433),(615,421),(648,434),(676,469),(702,463),(722,417),(793,415),(826,391),(871,353),(902,320),(950,287),(1005,296),(1050,321),(1073,373),(1059,426),(1031,472),(985,506),(929,523),(851,512),(795,528),(724,521),(686,547),(624,589),(563,591),(537,568)]
poly('North visible land crop',north,0,terrain,gr)
poly('South visible land crop',south,0,terrain,gr)
poly('Moon lily pond blocked water',pond,-.08,terrain,water)
anchors=[(825,604),(798,578),(776,552),(772,536),(769,504),(765,468),(758,431),(752,398),(747,362),(731,333),(707,315),(679,304),(645,302),(614,313),(595,323)]
def sample(c,num=8):
 v=[Vector(pt(*a,.023)) for a in c];ans=[]
 for i in range(len(v)-1):
  a,b,c,d=[v[max(0,min(len(v)-1,i+j))] for j in (-1,0,1,2)]
  for j in range(num):
   t=j/num;ans.append(.5*(2*b+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t))
 return ans+[v[-1]]
def strip(n,path,width,mat):
 verts=[]
 for i,p in enumerate(path):
  d=path[min(i+1,len(path)-1)]-path[max(0,i-1)]; dx=Vector((-d.y,d.x,0)).normalized()*width*.5
  verts.extend([p-dx,p+dx])
 return mesh(n,verts,[(2*i,2*(i+1),2*(i+1)+1,2*i+1) for i in range(len(path)-1)],road,mat)
path=sample(anchors)
strip('South visible road endpoint to bridge mouth',path[:26],.53,dirt)
strip('Bridge deck continuous collision surface',path[24:52],1.38,red)
strip('North visible bend to Moon 1-4 stop',path[50:],.51,dirt)
for i in range(10):
 j=25+round(i*25/9);p=path[j];p2=path[min(j+1,len(path)-1)]; d=p2-p
 o=shape(f'Red bridge cross plank {i:02}',760,445,.035,(1.43,.20,.07),red)
 o.location.x=p.x;o.location.y=p.y;o.rotation_euler.z=math.atan2(d.y,d.x)-math.pi/2
for x,y,h,r in [(585,490,.02,.15),(616,464,.02,.28),(944,309,.02,.22),(905,282,.02,.32)]:
 shape('Observed lily pad',x,y,h,(r,r*.82,.034),lily,'sphere')
for x,y in [(563,464),(594,438),(653,451),(678,468),(698,450),(836,388),(859,366),(877,343),(889,321),(924,483),(903,494),(861,498),(625,561),(604,577),(562,557)]:
 shape('Shore pebble rhythm',x,y,.01,(.15,.12,.10),stones,'sphere')
for x,y,r in [(821,366,.44),(796,321,.46),(857,332,.4),(900,580,.47),(424,326,.34)]:
 shape('Tree trunk',x,y,.21,(.15,.15,.42),wood)
 for i in range(4):
  shape('Pink canopy',x+random.uniform(-18,18),y+random.uniform(-13,13),.54,(r,r,.30),pink,'sphere')
for x,y in [(651,552),(868,549),(611,402),(501,464),(914,533),(844,333)]:
 shape('Observed large bank rock',x,y,.12,(.42,.29,.24),stones,'sphere',.3)
for i in range(7):
 t=i/6
 shape('Dragon statue simplified separate non-road landmark',835+157*t,437-91*t,.30+.11*t,(.36,.18,.19),cyan,'sphere',.55)
for x,y in [(473,400),(609,335)]:
 is_stop=x>500
 shape('Small 1-4 stop model' if is_stop else 'Left green pavilion',x,y,.14,(.72,.43,.22),ochre if is_stop else wood,rot=-.22)
 shape('Small building roof',x,y-10,.36,(.81,.49,.15),ivory if is_stop else roof,rot=-.22)
def empty(n,p):
 o=bpy.data.objects.new(n,None);details.objects.link(o);o.location=p;o.empty_display_size=.20;return o
start=empty('Moon Harvest 1-4 fixture start',path[0]);start['yaw']=math.atan2(-float((path[1]-path[0]).x),float((path[1]-path[0]).y))
mark=empty('Stop::moon-harvest-1-4',path[-1]);mark['scope']='Proximity only; no level launch; no road to 1-3/1-5/shared hub.'
truck.name='Moon Harvest 1-4 · reusable orange truck';truck.location=start.location;truck.rotation_euler=(0,0,start['yaw'])
im=bpy.data.images.load(str(P/'원작/MOON_1-4_ACTUAL.png'),check_existing=False);im.pack()
im.use_fake_user=True
target=Vector((0,0,0)); ca=bpy.data.cameras.new('Moon 1-4 evidence view');cam=bpy.data.objects.new(ca.name,ca);s.collection.objects.link(cam);cam.location=(0,-18*math.cos(q),18*math.sin(q));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();ca.type='ORTHO';ca.ortho_scale=12.3;s.camera=cam
for n,label,loc,size,hide in [('MOON 1-4 QA proximity text','1-4',pt(564,345,.52),.46,True),('Evidence scope title','MOON HARVEST 1-4  /  LOCAL VISUAL FIXTURE',(0,3.65,1.1),.27,False)]:
 f=bpy.data.curves.new(n,'FONT');f.body=label;f.align_x='CENTER';f.size=size;f.materials.append(ivory)
 o=bpy.data.objects.new(n,f);details.objects.link(o);o.location=loc;o.rotation_euler=cam.rotation_euler;o.hide_render=hide;o.hide_viewport=hide
s['scope']='Only local visible pond/bridge/road and 1-4 proximity. No 1-3/1-5, no hub or inferred game timing.'
s['path_evidence_px']=str(anchors)
s.render.engine='BLENDER_WORKBENCH';s.render.resolution_x=1120;s.render.resolution_y=760;s.render.resolution_percentage=100
sh=s.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_cavity=True;sh.show_shadows=False;sh.background_type='WORLD'
s.world=bpy.data.worlds.new('Neutral outside verified patch');s.world.color=(.10,.12,.13)
for a in bpy.context.screen.areas:
 if a.type=='VIEW_3D':a.spaces.active.region_3d.view_perspective='CAMERA'
 if a.type=='DOPESHEET_EDITOR':
  a.type='TEXT_EDITOR';a.spaces.active.text=bpy.data.texts['START_HERE.py']
for t in bpy.data.texts:t.use_module=False
s.render.filepath=str(P/'Moon_Harvest_1-4_Preview.png')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Moon_Harvest_1-4_Local_Fixture.blend'),compress=True)
bpy.ops.render.render(write_still=True)
(P/'route_geometry.json').write_text(json.dumps({'source':'원작/MOON_1-4_ACTUAL.png','anchors_px':anchors,'route':[tuple(p) for p in path],'named_stages':['moon-harvest-1-4']},indent=2))
