import bpy,math,json
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from pathlib import Path
p=Path(__file__).resolve().parent;s=bpy.context.scene
assert s.get('surf_local_path') and 'direct world-plane' in s['control_scheme'] and not s.objects.get('Stop::1-4')
roads=s.collection.children['MAP_Roads'];terrain=s.collection.children['MAP_Terrain']
geo=bpy.data.collections.new('SURF 1-3 to 1-4 · lower bay');s.collection.children.link(geo)
stages=s.collection.children['SURF · truck and stage']
base=[Vector(q) for q in json.loads(s['surf_local_path'])]
def xy(x,y):return Vector((x,y))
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
def M(name):return bpy.data.materials[name]
sand=M('Surf sun-yellow sand');side=M('Surf darker sandbank side');aqua=M('Surf 1-2 bright deep turquoise shore')
green=M('Surf palm meadow saturated green');tan=M('Surf honey tan coastline road');ochre=M('Surf ochre shoulder glow')
cliff=M('Surf stepped brown cliffs');dark=M('Surf low dark cliff side');wood=M('Surf wooden threshold honey timber');grain=M('Surf lighter plank edges')
white=M('Surf white stage label');gold=M('Surf gold flag round stand');flag=M('Surf bright green stage canvas')
cyan=M('Surf 1-2 striped turquoise shop wall');roof=M('Surf creamy frame and shop roof metal');gray=M('Surf boulder soft grey')
purple=mat('Surf observed violet edge strip not a switch logic',(.378,.175,.648))
palmwood=M('Surf radial leaf brown stem');leaf=[M(f'Surf palm leaf {i}') for i in range(3)]
offshore=s.objects['Surf 1-2 ocean pond blocked']
for v in offshore.data.vertices:
 if v.co.y<-11:v.co.y=-29.0
 if v.co.x>16:v.co.x+=5.6
offshore.data.update()
mass('Surf 1-4 cyan coastal pond blocked',[(7.3,-6.8),(15.5,-6.1),(21.2,-10.2),(23.8,-15.7),(24.5,-22.8),(22.9,-25.7),(19.6,-26.8),(15.6,-25.1),(9.4,-23.0),(6.4,-20),(6.4,-14.3),(7.9,-11.3)],-.166,aqua)
mass('Surf 1-4 yellow curving lower beach below 1-3',[(11.1,-8.9),(15.3,-8.8),(16.7,-9.6),(17.4,-10.7),(17.9,-12.2),(17.8,-13.1),(17.3,-14.1),(17.6,-14.9),(18.0,-15.8),(18.2,-16.8),(17.9,-17.7),(16.6,-18.4),(15.1,-18.8),(13.3,-18.95),(12.55,-18.4),(11.35,-18.2),(10.6,-17.4),(9.75,-17.2),(9.38,-16.2),(9.35,-15.2),(10.4,-14.5),(10.0,-13.45),(10.35,-12.38),(10.05,-11.55),(10.5,-10.4)],.102,sand,side,.51)
mass('Surf 1-4 green stop cove with second square pool',[(15.91,-18.77),(16.88,-18.72),(17.37,-18.4),(19.20,-18.58),(20.20,-19.18),(21.50,-19.81),(21.39,-20.22),(21.58,-21.41),(20.43,-22.34),(20.11,-23.37),(19.33,-24.10),(18.18,-24.75),(16.83,-24.62),(15.83,-24.15),(14.31,-24.17),(13.78,-23.25),(13.34,-22.32),(13.8,-21.56),(14.37,-20.70),(14.42,-19.65),(15.28,-19.09)],.337,green,dark,.66)
o=mass('Surf 1-4 eastern clay terraces visual only',[(16.22,-7.53),(25.10,-7.84),(26.95,-14.10),(26.10,-25.83),(22.44,-25.12),(21.88,-23.61),(22.25,-22.53),(21.79,-21.21),(22.29,-20.50),(21.7,-19.49),(22.40,-18.50),(21.69,-16.8),(21.22,-15.67),(20.79,-14.61),(19.8,-13.80),(18.98,-12.64),(18.49,-11.74),(17.51,-10.2)],.82,cliff,dark,.68)
terrain.objects.unlink(o);geo.objects.link(o)
upper=[base[-1],Vector((13.33,-8.19,.526)),Vector((13.49,-9.28,.526))]
board=[upper[-1],Vector((13.53,-10.06,.320)),Vector((13.56,-10.94,.121))]
beach=[board[-1],Vector((13.51,-11.81,.121)),Vector((13.35,-12.79,.121)),Vector((13.26,-13.62,.121)),Vector((13.38,-14.44,.121)),Vector((13.68,-15.12,.121)),Vector((14.20,-15.80,.121)),Vector((14.76,-16.44,.121)),Vector((15.09,-17.11,.121)),Vector((15.25,-17.72,.121)),Vector((15.31,-18.35,.121))]
rise=[beach[-1],Vector((15.51,-18.73,.223)),Vector((15.86,-19.11,.353))]
greenlead=[rise[-1],Vector((16.30,-19.57,.353)),Vector((16.76,-19.93,.353)),Vector((17.18,-20.15,.353)),Vector((17.69,-20.24,.353)),Vector((18.19,-20.30,.353)),Vector((18.65,-20.29,.353))]
parts=[('Surf 1-3 exposed downhill plateau exit',upper,.59,tan,ochre),('Surf 1-3 matched south tan descending boardwalk',board,.76,wood,grain),('Surf 1-4 actual visible sandy S approach',beach,.59,tan,ochre),('Surf 1-4 observed violet edge transition physical grade approximate',rise,.69,tan,ochre),('Surf 1-4 tan wedge beneath card provisional centerline',greenlead,.62,tan,ochre)]
new=upper+sum((seg[1:] for _,seg,_,_,_ in parts[1:]),[])
full=[base[-2]]+new;idx=1
for name,seg,w,m,edge in parts:
 v=[];rim=[]
 for j,b in enumerate(seg):
  i=idx+j
  d=(full[min(i+1,len(full)-1)]-full[max(i-1,0)]).normalized()
  if i==1:d=(b-full[0]).normalized()
  n=Vector((-d.y,d.x,0)).normalized();w0=.76 if j in (0,len(seg)-1) else w
  v.extend((tuple(b-n*w0),tuple(b+n*w0)));q=b-Vector((0,0,.009))
  rim.extend((tuple(q-n*(w0+.065)),tuple(q+n*(w0+.065))))
 fs=[(j,j+2,j+3,j+1) for j in range(0,len(v)-2,2)]
 mesh(name,v,fs,roads,m);mesh(name+' trim visual',rim,fs,geo,edge)
 idx+=len(seg)-1
u=(board[-1]-board[0]).normalized()
n=Vector((-u.y,u.x,0)).normalized()
for j in range(1,10):
 q=board[0].lerp(board[-1],j/10)+Vector((0,0,.020))
 mesh('Surf native boardwalk side profile slat '+str(j),[tuple(q+d*u+w*n) for d,w in [(-.025,-.73),(.025,-.73),(.025,.73),(-.025,.73)]],[(0,1,2,3)],geo,grain if j%2 else dark)
q=rise[1]+Vector((0,0,.015));u=(rise[-1]-rise[0]).normalized();n=Vector((-u.y,u.x,0)).normalized()
mesh('Surf observed thin violet cross-edge, no trigger', [tuple(q+d*u+w*n) for d,w in [(-.039,-.69),(.039,-.69),(.039,.69),(-.039,.69)]],[(0,1,2,3)],geo,purple)
for j,(x,y,z,f) in enumerate([(12.34,-10.14,.102,.84),(11.28,-12.96,.102,.95),(11.0,-14.67,.102,.87),(13.15,-18.23,.102,.88),(14.35,-19.76,.338,.96),(19.94,-20.38,.338,1.15)]):
 c=Vector((x+.14*f,y+.09*f,z+.84*f));basev=Vector((x,y,z))
 o=primitive('pole',(c+basev)/2,'Surf same-palm shoreline landmark '+str(j),palmwood,(.060*f,.060*f,(c-basev).length))
 o.rotation_euler=(c-basev).to_track_quat('Z','Y').to_euler()
 for i in range(7):
  angle=i*math.tau/7+.47*j;D=Vector((math.cos(angle),math.sin(angle),0));N=Vector((-D.y,D.x,0))
  P=[c,c+.31*f*D+.15*f*N,c+.54*f*D+.10*f*N-Vector((0,0,.08*f)),c+.75*f*D-Vector((0,0,.24*f)),c+.53*f*D-.10*f*N-Vector((0,0,.08*f)),c+.30*f*D-.15*f*N]
  mesh(f'Surf 1-4 palm crown leaf {j} {i}',list(map(tuple,P)),[(0,1,2,5),(2,3,4,5)],geo,leaf[i%3])
for i,(x,y,z) in enumerate([(12.48,-10.43,.102),(12.21,-10.36,.102),(11.4,-14.82,.102),(14.59,-21.20,.337),(19.32,-20.76,.337)]):
 primitive('ball',(x,y,z+.10),f'Surf 1-4 landmark basal rocks {i}',gray,(.13,.14,.115))
x,y=14.98,-20.59
for i,z in enumerate((.55,.86)):
 o=primitive('box',(x,y,z),f'Surf 1-4 turquoise shop shell {i}',cyan,(1.03,.77,.33));o.rotation_euler.z=.45
 o=primitive('box',(x,y,z+.17),f'Surf 1-4 roof frame {i}',roof,(1.14,.83,.076));o.rotation_euler.z=.45
for i in (-1,1):
 primitive('box',(x+i*.23,y,.108+1.0),f'Surf 1-4 twin roof vents {i}',gray,(.22,.17,.066)).rotation_euler.z=.45
x,y=16.32,-22.53
primitive('box',(x,y,.354),'Surf distinctive 1-4 small pool blue basin',M('Surf 1-3 turquoise pool water'),(1.09,1.18,.020))
tile=M('Surf 1-3 pool slate tiles')
for i in range(5):
 for off in (-.61,.61):
  primitive('box',(x+off,y+(i-2)*.236,.401),f'Surf 1-4 pale pool frame sides {i} {off}',tile,(.156,.223,.101))
  primitive('box',(x+(i-2)*.235,y+off,.401),f'Surf 1-4 pale pool frame ends {i} {off}',tile,(.224,.153,.101))
target=greenlead[-2]
o=bpy.data.objects.new('Stop::1-4',None);stages.objects.link(o);o.location=target+Vector((0,0,.008))
x,y,z=target+Vector((.37,.43,0))
primitive('pole',(x,y,z+.063),'Surf 1-4 brass selected pole base',gold,(.16,.16,.126))
primitive('pole',(x,y,z+.44),'Surf 1-4 pole',gold,(.028,.028,.79))
mesh('Surf 1-4 green flag',[(x,y,z+.83),(x+.65,y,z+.75),(x+.52,y,z+.62),(x+.61,y,z+.485),(x,y,z+.56)],[(0,1,2,3,4)],geo,flag)
f=bpy.data.curves.new('Surf 1-4 large ground number','FONT');f.body='1-4';f.align_x='CENTER';f.size=.54;f.materials.append(white)
t=bpy.data.objects.new(f.name,f);stages.objects.link(t);t.location=target+Vector((0,-.67,.016))
s['surf_13_14_extension_path']=json.dumps([list(v) for v in new])
s['scope']='Standalone Surf n Turf. Visible 1-2→1-3→1-4 local segment with a short under-card spline at 1-4; no other link.'
s['surf_13_14_under_card_provisional']=True
camera=s.camera;camera.location+=Vector((8.2,-7.30,0));camera.data.ortho_scale=46.8
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Surf_1-2_1-3_1-4_Overworld_Direct.blend'))
