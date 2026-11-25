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
s=bpy.data.scenes.new('Kevin 1 original evidence · local fixture only'); bpy.context.window.scene=s
for c in bpy.data.collections:
 if c.name in {'MAP_Terrain','MAP_Roads'}:c.name='REMOVED_'+c.name
def col(n):
 q=bpy.data.collections.new(n);s.collection.children.link(q);return q
terrain=col('MAP_Terrain');road=col('MAP_Roads');details=col('KEVIN1 · editable landmarks');cart=col('REUSED · legacy truck original custom asset');evidence=col('EVIDENCE · Packed original only')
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
def material(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);return m
gin=material('K1 stylized low grass',(.216,.37,.095));shelf=material('K1 blue slate shelf',(.15,.235,.225));edge=material('K1 exposed ochre cliff rim',(.49,.29,.082))
rock=material('K1 matte brown cut rock',(.27,.183,.087));blue=material('K1 deep lake blue',(.025,.23,.69));stone=material('K1 rounded stones',(.27,.37,.39));rim=material('K1 pale sideboard',(.69,.65,.52))
deck=material('K1 ramp inactive-state not inferred teal',(.052,.32,.28));arrow=material('K1 mint directional triangles',(.09,.62,.40));switch=material('K1 pale cyan switch face',(.29,.64,.68))
white=material('K1 ivory bone landmark',(.88,.89,.81));flag=material('K1 pennant green',(.43,.66,.088));gold=material('K1 pennant brass',(.64,.42,.11))
tree=material('K1 pines variation',(.085,.23,.133));trees=material('K1 lighter pines',(.13,.31,.155));building=material('K1 adjacent small buildings',(.25,.54,.62))
def mesh(n,verts,fs,cc,m):
 me=bpy.data.meshes.new(n);me.from_pydata(verts,[],fs);me.update();me.materials.append(m)
 o=bpy.data.objects.new(n,me);cc.objects.link(o);return o
def mass(n,p,z,cc,m,sides=None):
 v=[(x,y,z) for x,y in p]; ps=[Vector(x) for x in v]
 f=[tuple(q) if isinstance(q[0],int) else tuple(ps.index(i) for i in q) for q in tessellate_polygon([ps])]
 for i,(a,b,c) in enumerate(f):
  if (ps[b]-ps[a]).cross(ps[c]-ps[a]).z<0:f[i]=(a,c,b)
 top=len(f);N=len(v)
 if sides:
  v += [(x,y,z-.53) for x,y in p];f += [(j,(j+1)%N,(j+1)%N+N,j+N) for j in range(N)]
 o=mesh(n,v,f,cc,m)
 if sides:
  o.data.materials.append(sides)
  for q in list(o.data.polygons)[top:]:q.material_index=1
 return o
def form(n,loc,sz,m,kind='cube'):
 if kind=='ball':bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1,location=loc)
 elif kind=='cone':bpy.ops.mesh.primitive_cone_add(vertices=12,radius1=1,radius2=.12,depth=1,location=loc)
 elif kind=='pole':bpy.ops.mesh.primitive_cylinder_add(vertices=18,radius=1,depth=1,location=loc)
 else:bpy.ops.mesh.primitive_cube_add(size=1,location=loc)
 o=bpy.context.object
 for c in list(o.users_collection):c.objects.unlink(o)
 details.objects.link(o);o.name=n;o.scale=sz;o.data.materials.append(m);return o
mass('K1 screen-visible low green grass only',[(-4.3,-2),(-4,-3.22),(-2.92,-3.65),(-1.51,-3.6),(-.48,-3.68),(1.11,-3.35),(1.64,-2.62),(1.17,-1.73),(.87,-.77),(-.96,-.77),(-1.5,-1.13),(-2.3,-.91),(-3.4,-1.1)],0,terrain,gin,edge)
mass('K1 blue-gray near-bone shelf',[(-1.63,.79),(-.78,.75),(.83,.75),(1.55,.65),(2.44,.89),(3.09,1.08),(4.35,1.02),(5.48,1.2),(6.03,1.78),(6.66,2.03),(6.73,3.02),(6.20,3.59),(5.33,3.93),(4.56,3.77),(4.20,3.4),(4.27,2.98),(3.70,2.55),(2.92,2.65),(2.55,3.19),(2.63,4.02),(1.47,4.09),(.67,4.51),(-.53,4.58),(-1.41,4.15),(-1.55,3.56),(-2.08,3.01),(-1.88,2.55),(-2.18,1.83),(-1.94,1.28)],.343,terrain,shelf,edge)
mass('K1 pond blocked regardless of painted or procedural semantics',[(2.13,3.41),(1.92,4.17),(2.36,4.82),(3.18,5.17),(4.67,5.36),(5.38,4.75),(4.80,4.27),(4.30,3.61),(4.33,3.07),(3.77,2.50),(2.88,2.56),(2.40,2.98)],.065,terrain,blue)
# Rendered rim left/right stayed separate; no painted/west through-road is fabricated.
def ramp(n,x1,x2,z_extra,m,collection):
 return mesh(n,[(x1,-.93,.015+z_extra),(x2,-.93,.015+z_extra),(x2,.93,.358+z_extra),(x1,.93,.358+z_extra)],[(0,1,2,3)],collection,m)
ramp('K1 visible teal arrowed ramp from grass to shelf',-.76,.76,0,deck,road)
ramp('K1 left pale edge',-.78,-.66,.025,rim,details);ramp('K1 right pale edge',.66,.78,.025,rim,details)
for i,y in enumerate((-.59,-.17,.25,.63)):
 f=[(-.45,y-.10),(.45,y-.10),(.45,y),(.0,y+.22),(-.45,y)]
 mesh(f'K1 visible arrow {i}',[(x,y,.030+(.343*(y+.93)/1.86)) for x,y in f],[(0,1,2,3,4)],details,arrow)
# Raised grass switch is a static evidence landmark, without interaction wiring.
q=form('K1 pale cyan switch surrounding casing',(-2.47,-1.08,.037),(.69,.62,.07),rim)
form('K1 pale cyan switch TOP static only',(-2.47,-1.08,.080),(.57,.50,.044),switch)
mesh('K1 pale arrow switch icon',[(-2.69,-1.19,.106),(-2.25,-1.19,.106),(-2.47,-.96,.106)],[(0,1,2)],details,white)
for i,(x,y,z) in enumerate([(-1.77,1.5,.343),(-1.46,2.25,.343),(-.94,2.45,.343),(1.4,3.48,.343),(5.9,2.61,.343),(6.05,3.24,.343),(-3.1,-1.56,0),(-2.86,-1.38,0)]):
 form('K1 tree trunk '+str(i),(x,y,z+.15),(.08,.08,.29),rock,'pole')
 for j in range(3):form(f'K1 conifer foliage {i}.{j}',(x,y,z+.30+j*.14),(.29-.067*j,.28-.065*j,.30),tree if i%2 else trees,'cone')
for i,(x,y,z,r) in enumerate([(2.63,2.72,.343,.15),(2.93,2.63,.343,.13),(3.21,2.62,.343,.18),(3.58,2.57,.343,.12),(4.2,2.81,.343,.16),(4.17,3.23,.343,.16),(-.8,1.69,.343,.14),(-.5,1.55,.343,.08),(-3.27,-1.89,0,.15),(5.08,2.13,.343,.13),(5.32,2.06,.343,.09)]):
 form('K1 shore/shelf scattered round pebble '+str(i),(x,y,z+r*.45),(r,r*.73,r*.51),stone,'ball')
for i,(x,y,z) in enumerate([(1.63,4.03,.343),(5.2,3.10,.343)]):
 t=form('K1 observed side building '+str(i),(x,y,z+.375),(1.04,.74,.74),building);t.rotation_euler.z=.14
 form('K1 slate building roof '+str(i),(x,y,z+.78),(1.12,.82,.12),stone)
 for j in [-1,1]:form('K1 roof box %d.%d'%(i,j),(x+j*.22,y,z+.874),(.32,.23,.12),rim)
# White bone silhouette is free-standing as shown; no forced arrow route or stage unlock trigger.
bx,by=4.85,1.73
form('K1 original-style bone bridge',(bx,by,.371),(.73,.25,.04),white)
for i,dx in enumerate((-.39,.39)):
 for j,dy in enumerate((-.102,.102)):
  form(f'K1 white bone end {i}.{j}',(bx+dx,by+dy,.375),(.14,.15,.044),white,'ball')
form('K1 bone flag round plate',(5.12,2.08,.386),(.16,.16,.082),gold,'pole')
form('K1 bone flag upright',(5.12,2.08,.731),(.035,.035,.73),gold,'pole')
mesh('K1 W1 bonus pennant',[(5.12,2.08,1.10),(5.78,2.08,1.09),(5.62,2.08,.94),(5.83,2.08,.84),(5.12,2.08,.90)],[(0,1,2,3,4)],details,flag)
def empty(n,p):
 o=bpy.data.objects.new(n,None);details.objects.link(o);o.location=p;o.empty_display_size=.27;return o
start=empty('Kevin 1 fixture start',(0,-2.57,.008));mark=empty('Stop::kevin-1',(bx,by,.351))
mark['scope']='Proximity QA only. Not original stage-launch logic or unlocking.'
truck.name='Kevin 1 · reusable orange truck';truck.location=start.location;truck.rotation_euler=(0,0,0)
for f in ('story-kevin-1-cou-pc.png','kevin1-local-proof.png'):
 im=bpy.data.images.load(str(P/'원작'/f),check_existing=False);im.pack()
 o=bpy.data.objects.new('Packed original ref '+f,None); evidence.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_viewport=True;o.hide_render=True
s['local_candidate_path']=str([(0.,-2.57,0),(0.,-1.25,0),(0.,-.9,.02),(0.,-.30,.13),(0.,.33,.245),(0.,.88,.35),(.18,1.51,.343),(.81,1.73,.343),(1.60,1.72,.343),(2.44,1.69,.343),(3.45,1.73,.343),(4.13,1.73,.343),(4.86,1.74,.343)])
s['scope']='Only already-open local ramp and bonus shelf. No road to W1, no switch mechanic or original drive timing.'
p=Vector((.95,.80,.25)); c=bpy.data.cameras.new('K1 fit view');cam=bpy.data.objects.new(c.name,c);s.collection.objects.link(cam);cam.location=p+Vector((-.8,-7.8,15.0));cam.rotation_euler=(p-cam.location).to_track_quat('-Z','Y').to_euler();c.type='ORTHO';c.ortho_scale=14.0;s.camera=cam
f=bpy.data.curves.new('K1 card font','FONT');f.body='KEVIN 1  /  PROXIMITY CHECK';f.align_x='CENTER';f.size=.34;f.materials.append(white)
txt=bpy.data.objects.new('KEVIN 1 QA proximity text',f);details.objects.link(txt);txt.location=(4.92,2.31,1.37);txt.rotation_euler=cam.rotation_euler;txt.hide_render=True;txt.hide_viewport=True
s.render.engine='BLENDER_WORKBENCH';s.render.resolution_x=1280;s.render.resolution_y=900;s.render.resolution_percentage=100;sh=s.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_shadows=True;sh.show_cavity=True;sh.background_type='WORLD'
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Kevin1_Local_Ramp_Shelf.blend'))
