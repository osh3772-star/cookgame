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
s=bpy.data.scenes.new('Kevin 7 original evidence · local fixture only'); bpy.context.window.scene=s
for c in bpy.data.collections:
 if c.name in {'MAP_Terrain','MAP_Roads'}:c.name='REMOVED_'+c.name
def col(n):
 q=bpy.data.collections.new(n);s.collection.children.link(q);return q
terrain=col('MAP_Terrain');road=col('MAP_Roads');details=col('KEVIN7 · editable landmarks');cart=col('REUSED · legacy truck original custom asset');evidence=col('EVIDENCE · Packed original only')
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
gin=material('K7 stylized low grass',(.37,.047,.081));shelf=material('K7 blue slate shelf',(.50,.053,.10));edge=material('K7 exposed ochre cliff rim',(.49,.29,.082))
rock=material('K7 matte brown cut rock',(.27,.183,.087));blue=material('K7 deep lake blue',(.025,.23,.69));stone=material('K7 rounded stones',(.27,.37,.39));rim=material('K7 pale sideboard',(.69,.65,.52))
deck=material('K7 ramp inactive-state not inferred teal',(.50,.33,.17));arrow=material('K7 mint directional triangles',(.09,.62,.40));switch=material('K7 pale cyan switch face',(.29,.64,.68))
white=material('K7 ivory bone landmark',(.88,.89,.81));flag=material('K7 pennant green',(.43,.66,.088));gold=material('K7 pennant brass',(.64,.42,.11))
tree=material('K7 pines variation',(.085,.23,.133));trees=material('K7 lighter pines',(.13,.31,.155));building=material('K7 adjacent small buildings',(.25,.54,.62))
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
uppercliff=material('K7 ochre striped cliffs',(.56,.36,.111));rededge=material('K7 dark red layered side',(.25,.021,.038));space=material('K7 blue-black void backdrop',(.024,.040,.063))
purple=material('K7 purple rocky pebbles',(.32,.119,.40));metal=material('K7 damaged rocket panels',(.36,.388,.412));joint=material('K7 black struts',(.07,.074,.079));celestial=material('K7 amber floating planet',(.70,.52,.12));plants=material('K7 turquoise desert vegetation',(.043,.42,.316))
mass('K7 visible lower unpainted red rock',[(-3.7,-2.86),(-3.08,-3.72),(-1.75,-3.86),(-1.03,-3.61),(-.35,-3.78),(.71,-3.56),(1.69,-3.26),(2.71,-3.53),(3.64,-2.95),(3.84,-2.08),(3.41,-1.49),(2.62,-1.03),(1.65,-1.08),(.82,-.77),(-.92,-.77),(-1.55,-1.11),(-2.14,-.94),(-2.68,-1.46),(-3.46,-1.85)],0,terrain,gin,rededge)
mass('K7 raised red near-bone shelf',[(-1.78,.92),(-.80,.75),(.84,.75),(1.57,.87),(2.40,1.11),(3.22,1.34),(3.55,2.34),(3.53,3.13),(2.95,3.73),(2.04,3.65),(1.29,3.82),(.50,3.58),(-.37,3.84),(-1.06,3.41),(-1.60,3.00),(-1.51,2.27),(-1.89,1.72)],.343,terrain,shelf,rededge)
mass('K7 cosmic pond is not terrain driving',[(-4.4,-3.86),(-3.72,-4.55),(-2.59,-4.42),(-1.82,-4.73),(.32,-4.55),(1.24,-4.45),(3.91,-4.02),(4.43,-3.15),(4.27,-1.55),(3.78,-1.23),(3.26,-2.15),(3.47,-2.78),(3.19,-3.40),(.14,-3.77),(-2.10,-3.78)],-.24,terrain,space)
# Beige undyed plank spanning step, no road paint is authored above or below.
vx=[(-.77,-.94,.015),(.77,-.94,.015),(.77,.94,.358),(-.77,.94,.358)]
mesh('K7 actual visible wooden plank ramp',vx,[(0,1,2,3)],road,deck)
for i in range(1,8):
 x=-.77+i*.193
 mesh(f'K7 individual timber seam {i}',[(x-.012,-.94,.024),(x+.012,-.94,.024),(x+.012,.94,.367),(x-.012,.94,.367)],[(0,1,2,3)],details,rock)
for i,x in enumerate((-.76,.76)):
 mesh(f'K7 exposed pale wood side {i}',[(x-.04,-.94,.032),(x+.04,-.94,.032),(x+.04,.94,.375),(x-.04,.94,.375)],[(0,1,2,3)],details,rim)
# Scene edges from screenshot are visual-only; no outside join, stage or boost simulation.
for k,(poly,z) in enumerate([([(-3.7,-.87),(-2.65,-1.34),(-1.65,-.74),(-1.35,.16),(-1.85,.88),(-2.51,1.25),(-3.36,1.14),(-4.51,.47),(-4.33,-.40)],.83),([(-2.28,3.65),(-1.47,3.50),(-.80,3.74),(.15,3.53),(.95,4.02),(1.68,3.66),(2.58,3.79),(3.83,3.47),(4.47,3.96),(3.89,4.68),(2.74,5.03),(.42,5.02),(-1.18,5.07),(-2.31,4.57)],1.02),([(3.89,.40),(4.79,.59),(5.07,1.8),(4.64,2.80),(3.78,2.87),(3.58,2.30),(3.69,1.26)],.82)]):
 mass(f'K7 visible ochre bordering cliff {k}',poly,z,details,rock,uppercliff)
for i,(x,y,z,sc) in enumerate([(-2.2,-2.66,0,.21),(2.05,-1.79,0,.25),(2.7,-1.63,0,.12),(2.66,-.95,0,.19),(-.87,2.25,.343,.12),(2.84,2.51,.343,.16),(2.89,2.92,.343,.20),(2.60,2.84,.343,.12)]):
 form(f'K7 origin reference colored rock {i}',(x,y,z+.05),(sc,sc*.64,.095),purple,'ball')
for i,(x,y,z) in enumerate([(-2.31,-2.82,0),(2.38,-1.56,0),(2.23,2.85,.343),(-.9,2.1,.343),(3.39,-1.95,0)]):
 for j in range(4):
  a=j*math.pi*.5+.24; o=form(f'K7 green succulent {i}.{j}',(x+.16*math.cos(a),y+.16*math.sin(a),z+.13),(.26,.10,.12),plants,'ball');o.rotation_euler.z=a
form('K7 yellow small planet reference',(-2.45,-3.18,.31),(.36,.36,.36),celestial,'ball')
form('K7 foreground purple dark shell',(-3.16,-2.72,.31),(.39,.34,.40),purple,'ball')
for i in range(5):
 x=2.53+(i%3)*.29;y=-2.62+(i//3)*.27
 o=form(f'K7 fragmented debris plate {i}',(x,y,.23),(.27,.66,.25),metal if i%2==0 else joint)
 o.rotation_euler=(.33,.15*i,.28*(i-2))
# Only exact local parking marker, no shortcut to the neighboring yellow track.
bx,by=1.44,2.35
form('K7 white bone midpoint',(bx,by,.370),(.71,.25,.044),white)
for i,dx in enumerate((-.39,.39)):
 for j,dy in enumerate((-.102,.102)):
  form(f'K7 white bone end {i}.{j}',(bx+dx,by+dy,.375),(.14,.15,.044),white,'ball')
form('K7 bone flag round plate',(1.77,2.66,.386),(.16,.16,.082),gold,'pole')
form('K7 bone flag upright',(1.77,2.66,.731),(.035,.035,.73),gold,'pole')
mesh('K7 bonus pennant',[(1.77,2.66,1.10),(2.43,2.66,1.09),(2.28,2.66,.94),(2.48,2.66,.84),(1.77,2.66,.90)],[(0,1,2,3,4)],details,flag)

def empty(n,p):
 o=bpy.data.objects.new(n,None);details.objects.link(o);o.location=p;o.empty_display_size=.27;return o
start=empty('Kevin 7 fixture start',(0,-2.57,.008));mark=empty('Stop::kevin-7',(bx,by,.351))
mark['scope']='Proximity QA only. Not original stage-launch logic or unlocking.'
truck.name='Kevin 7 · reusable orange truck';truck.location=start.location;truck.rotation_euler=(0,0,0)
for f in ('story-kevin-7-cou-pc.png','kevin7-local-proof.png'):
 im=bpy.data.images.load(str(P/'원작'/f),check_existing=False);im.pack()
 o=bpy.data.objects.new('Packed original ref '+f,None); evidence.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_viewport=True;o.hide_render=True
s['local_candidate_path']=str([(0.,-2.57,0),(0.,-1.25,0),(0.,-.9,.02),(0.,-.30,.13),(0.,.33,.245),(0.,.88,.35),(.18,1.46,.343),(.56,1.83,.343),(.95,2.13,.343),(1.44,2.35,.343)])
s['scope']='Only already-open local ramp and bonus shelf. No road to 5-6, no switch mechanic or original boost timing.'
p=Vector((.35,.22,.24)); c=bpy.data.cameras.new('K7 fit view');cam=bpy.data.objects.new(c.name,c);s.collection.objects.link(cam);cam.location=p+Vector((-.8,-7.8,15.0));cam.rotation_euler=(p-cam.location).to_track_quat('-Z','Y').to_euler();c.type='ORTHO';c.ortho_scale=11.2;s.camera=cam
f=bpy.data.curves.new('K7 card font','FONT');f.body='KEVIN 7  /  PROXIMITY CHECK';f.align_x='CENTER';f.size=.34;f.materials.append(white)
txt=bpy.data.objects.new('KEVIN 7 QA proximity text',f);details.objects.link(txt);txt.location=(1.44,2.67,1.30);txt.rotation_euler=cam.rotation_euler;txt.hide_render=True;txt.hide_viewport=True
s.render.engine='BLENDER_WORKBENCH';s.render.resolution_x=1280;s.render.resolution_y=900;s.render.resolution_percentage=100;sh=s.display.shading;sh.light='STUDIO';sh.color_type='MATERIAL';sh.show_shadows=True;sh.show_cavity=True;sh.background_type='WORLD'
bpy.ops.outliner.orphans_purge(do_recursive=True)
bpy.ops.wm.save_as_mainfile(filepath=str(P/'Kevin7_Red_Terrace_Plank.blend'))
