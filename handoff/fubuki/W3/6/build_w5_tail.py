import bpy,math
from pathlib import Path
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
work=Path(__file__).resolve().parent;root=work.parent;s=bpy.context.scene
assert s.get('w5_early') and not s.get('w5_tail')
roads=bpy.data.collections['MAP_Roads'];terrain=bpy.data.collections['MAP_Terrain']
geo=bpy.data.collections.new('WORLD 5 · cloud bridge and red landing 5-4 to 5-6');s.collection.children.link(geo)
origin=tuple(s["w5_origin"])
def xy(x,y):return Vector((origin[0]+x,origin[1]+y))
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
def M(n):return bpy.data.materials[n]
import ast
trod=M('W2 ochre motor track');grass=M('W5 grass entrance green');cliff=M('W5 layered gold cliff')
tan=M('W2 tan hex desert shelves');purple=M('W5 purple ramp deck');marks=M('W5 violet ramp arrows')
wood=M('W5 beige plank');wooddark=M('W1 timber');blue=M('W1 cloud plateau light blue')
pale=M('W5 pale cloud path');white=M('W1 billowing pearl mist');green=M('W1 cloud flag green');gold=M('W1 cloud flag brass')
red=mat('W5 red endgame layered ledge',(.49,.035,.071));rededge=mat('W5 fractured dark red cliff',(.236,.027,.032));dark=mat('W5 dark starry void not driveable',(.025,.036,.055))
soil=mat('W5 russet lane on raised grass',(.43,.21,.083));rock=mat('W5 gray standing stone',(.31,.36,.38));rose=mat('W5 rust red balloon panels',(.64,.055,.062));spacegold=mat('W5 reflective golden celestial prop',(.77,.51,.11))
old=[tuple(p) for p in ast.literal_eval(s['w5_early_path_model'])]
x,y=origin
head=(old[-1][0]-x,old[-1][1]-y,old[-1][2])
# Shared partition starts on the checked-in 5-3 plank's upper edge; source join outline, not engine coordinates.
shoulder=[head,(15.00,9.25,.56),(15.20,9.98,.56),(15.16,10.75,.56)]
up=[shoulder[-1],(14.86,12.06,.91)]
greenlane=[up[-1],(14.63,12.57,.91),(14.17,12.96,.91),(13.61,13.08,.91),(12.94,12.86,.91),(12.35,12.78,.91)]
hidden4=[greenlane[-1],(11.86,12.95,.91),(11.57,13.42,.91)]
ridge=[hidden4[-1],(11.45,14.08,.91),(11.30,14.75,.91),(10.91,15.32,.91),(10.31,15.68,.91),(9.65,15.86,.91),(9.00,16.07,.91),(8.26,16.36,.91)]
hidden5=[ridge[-1],(7.83,16.47,.91),(7.34,16.62,.91)]
grassplank=[hidden5[-1],(6.25,17.08,1.16)]
sky=[grassplank[-1],(5.65,17.36,1.16),(4.95,17.67,1.16),(4.26,18.11,1.16),(3.64,18.33,1.16),(3.01,18.31,1.16),(2.44,17.97,1.16),(1.89,17.66,1.16)]
redplank=[sky[-1],(.72,17.07,.86)]
landing=[redplank[-1],(.23,16.94,.86),(-.37,16.88,.86),(-.97,16.92,.86)]
hindered=[landing[-1],(-1.59,17.13,.86),(-2.17,17.35,.86),(-2.78,17.36,.86)]
shoulderpoly=[(13.90,8.54),(15.29,8.48),(16.1,9.06),(16.45,9.89),(16.04,10.62),(15.72,10.80),(14.56,10.79),(13.93,10.48),(13.79,9.72)]
grasspoly=[(14.17,12.00),(15.68,12.03),(16.02,12.99),(15.68,13.89),(14.80,14.62),(14.19,15.28),(13.46,15.61),(12.58,16.22),(11.93,17.02),(10.81,17.81),(9.58,17.80),(8.51,17.63),(7.63,17.25),(7.12,17.08),(7.34,16.16),(7.80,15.58),(8.61,15.52),(9.02,14.99),(9.63,14.68),(10.18,13.96),(10.44,13.03),(11.09,12.57),(12.04,12.16),(13.15,11.94)]
cloudpoly=[(6.63,17.28),(6.56,18.08),(6.12,18.84),(5.39,19.23),(4.89,19.65),(4.1,19.43),(3.35,19.70),(2.61,19.37),(1.67,19.05),(.95,18.44),(1.04,17.66),(1.89,17.31),(2.22,16.90),(3.11,16.58),(3.93,16.94),(4.71,16.74),(5.29,16.58),(5.95,16.69)]
redpoly=[(-4.15,16.41),(-3.51,15.67),(-2.91,15.77),(-2.43,15.40),(-1.66,15.74),(-.83,15.58),(-.23,16.02),(.36,16.15),(.84,16.77),(.72,17.29),(.25,18.02),(-.52,18.65),(-1.21,18.40),(-1.95,19.0),(-2.81,18.96),(-3.25,18.62),(-3.84,18.77),(-4.41,18.07),(-4.63,17.60)]
mass('W5 ochre transition shelf beyond 5-3',shoulderpoly,.537,tan,cliff,.52)
mass('W5 raised hillside terraced grass embracing 5-4 and 5-5',grasspoly,.887,grass,cliff,.56)
mass('W5 pale high cloud plateau between two planks',cloudpoly,1.135,blue,cliff,.57)
mass('W5 red cracked space ledge at 5-6',redpoly,.835,red,rededge,.59)
mass('W5 space pond terrain void blocker',[(-7,15),(-5,14),(-.4,14.25),(1.35,15),(2.28,16.40),(1.6,19.15),(.6,20.32),(-5.21,21.5),(-6.57,20.48)],.21,dark)
def rail(n,p,m,w=.49,un=False):
 o=ribbon(n,p,w,m)
 if un:o['uncertainty']='Inside a selected HUD occlusion; local authored route only, matched endpoints not metric measurements.'
 return o
rail('W5 visible mine shelf towards purple ascent',shoulder,trod)
rail('W5 purple plank rising into 5-4 grass',up,purple,.64)
rail('W5 grass red path at 5-4',greenlane,soil)
rail('W5 PROVISIONAL narrow 5-4 cover behind card',hidden4,soil,un=True)
rail('W5 shared narrow grass ridge to 5-5',ridge,soil)
rail('W5 PROVISIONAL selected 5-5 card occlusion',hidden5,soil,un=True)
rail('W5 matching grass-to-cloud wooden ramp',grassplank,wood,.64)
rail('W5 rainbow cloud road between both wood ramps',sky,pale)
rail('W5 matching cloud-to-red wooden ramp',redplank,wood,.64)
rail('W5 visible reddish ledge approach to 5-6',landing,soil)
rail('W5 PROVISIONAL final 5-6 card occlusion',hindered,soil,un=True)
def decoration(n,p,m,sz,kind='box'):
 return primitive(kind,(*xy(*p[:2]),p[2]),n,m,sz)
for path,tag,col,arrow in [(up,'purple arrow',marks,True),(grassplank,'grass plank seam',wooddark,False),(redplank,'red plank seam',wooddark,False)]:
 a,b=map(Vector,path);u=(b-a).normalized();v=Vector((-u.y,u.x,0)).normalized()
 for ix in range(3 if arrow else 8):
  p=a.lerp(b,(ix+1)/(4 if arrow else 9))+Vector((x,y,.012))
  cuts=[(-.11,-.43),(0,-.43),(.20,0),(0,.43),(-.11,.43),(.08,0)] if arrow else [(-.014,-.61),(.014,-.61),(.014,.61),(-.014,.61)]
  mesh(f'W5 tail {tag} {ix}',[tuple(p+u*t+v*w) for t,w in cuts],[tuple(range(len(cuts)))],geo,col)
for i,(px,py) in enumerate([(12.95,13.89),(11.33,15.94),(10.87,16.13),(8.44,16.93),(9.5,14.67),(13.18,14.97),(15.24,12.83)]):
 decoration(f'W5 ridge evergreen trunk {i}',(px,py,1.10),wooddark,(.11,.11,.36),'pole')
 for j in range(2):decoration(f'W5 ridge evergreen needles {i}.{j}',(px,py,1.21+j*.16),grass,(.29-j*.067,.28-j*.06,.34),'ball')
for i,(px,py) in enumerate([(14.67,12.58),(8.77,16.59)]):
 for j in [-1,1]:decoration(f'W5 stone lintel upright {i}.{j}',(px+j*.21,py,1.13),rock,(.18,.19,.48))
 decoration(f'W5 stone lintel crossbeam {i}',(px,py,1.36),rock,(.62,.24,.17))
decoration('W5 red white balloon basic sphere',(5.97,18.57,2.17),rose,(.54,.54,.64),'ball')
for j,a in enumerate((0,math.pi/2,math.pi,math.pi*1.5)):
 decoration(f'W5 red balloon ivory section {j}',(5.97+.365*math.cos(a),18.57+.365*math.sin(a),2.19),white,(.27,.23,.49),'ball')
decoration('W5 late balloon basket',(5.97,18.57,1.60),wooddark,(.46,.42,.22))
for i,(px,py) in enumerate(cloudpoly[::2]):
 if min((Vector((px,py))-Vector(p[:2])).length for p in sky+grassplank+redplank)<.73:continue
 for j,d in enumerate((-.25,.02,.24)):
  decoration(f'W5 late cloud rim {i}.{j}',(px+d,py+.12*math.sin(j),1.20),white,(.36,.31,.31+.047*j),'ball')
for j,c in enumerate(((.64,.04,.09),(.85,.22,.03),(.85,.68,.07),(.16,.63,.11),(.08,.31,.76))):
 v=[]
 for i in range(17):
  p=i*math.pi/16
  for r in (.58-j*.064,.63-j*.064): v.append((x+4.1+r*math.cos(p),y+19.0,1.35+r*math.sin(p)))
 mesh(f'W5 paired rainbow stripe {j}',v,[(q,q+1,q+3,q+2) for q in range(0,32,2)],geo,mat(f'W5 rainbow strip {j}',c))
for i,(px,py,sz) in enumerate([(-2.48,16.35,.21),(-2.41,18.34,.23),(-1.19,18.38,.19),(-3.8,17.0,.27)]):
 decoration(f'W5 fractured rock scattering {i}',(px,py,.92),rock,(sz,sz,.13),'ball')
for i,(px,py) in enumerate([(-4.92,18.05),(-5.72,16.51),(-1.02,20.26)]):
 decoration(f'W5 floating planet marker {i}',(px,py,.67+i*.22),spacegold if i!=2 else purple,(.45,.45,.45),'ball')
decoration('W5 red white rocket body',(-3.38,18.19,1.30),white,(.28,.28,.95),'pole')
decoration('W5 red white rocket cap',(-3.38,18.19,1.79),rose,(.24,.24,.25),'ball')
for label,p in [('story-5-4',greenlane[-1]),('story-5-5',ridge[-2]),('story-5-6',hindered[-1])]:
 xx,yy=xy(*p[:2]);z=p[2]
 o=bpy.data.objects.new('Stop::'+label,None);geo.objects.link(o);o.location=(xx,yy,z+.008);o['registration']='Source screen matched, wrapped into existing branch-local candidate placement.'
 primitive('pole',(xx+.50,yy+.49,z+.08),label+' flag base',gold,(.17,.17,.15))
 primitive('pole',(xx+.50,yy+.49,z+.53),label+' flag mast',gold,(.033,.033,.91))
 mesh(label+' pennant',[(xx+.50,yy+.49,z+.92),(xx+1.03,yy+.48,z+.82),(xx+.90,yy+.48,z+.69),(xx+1.07,yy+.48,z+.61),(xx+.50,yy+.49,z+.67)],[(0,1,2,3,4)],geo,green)
 f=bpy.data.curves.new(label+' text','FONT');f.body=label[6:];f.align_x='CENTER';f.size=.43;f.materials.append(white)
 o=bpy.data.objects.new(label+' text',f);geo.objects.link(o);o.location=(xx,yy-.65,z+.012)
source=bpy.data.collections['WORLD 1 · evidence and missing seam']
for i in (4,5,6):
 fn=f'story-5-{i}-ps4.png'; im=bpy.data.images.load(str(root/'original'/fn));im.pack()
 o=bpy.data.objects.new('Evidence '+fn,None);source.objects.link(o);o.empty_display_type='IMAGE';o.data=im;o.hide_render=True;o.hide_viewport=True
p=shoulder+up[1:]+greenlane[1:]+hidden4[1:]+ridge[1:]+hidden5[1:]+grassplank[1:]+sky[1:]+redplank[1:]+landing[1:]+hindered[1:]
s['w5_tail']=True
s['w5_tail_path_model']=str([(*xy(*a[:2]),a[2]) for a in p])
s['w5_scope']='Single compiled regional road 5-1 through 5-6, verified originals for visible segments, short card/HUD gaps provisional; F9 only, no Castle entry.'
ob=bpy.data.objects.get('W5 5-3 local wooden uphill plank not yet connected to 5-4')
if ob:ob.name='W5 shared wooden 5-3 to 5-4 approach'; ob['status']='Local mesh preserved. Upper endpoint joined to matching visible 5-4 footway.'
bpy.ops.wm.save_as_mainfile(filepath=str(work/'Stack_W5_Complete_v04_3.blend'))
