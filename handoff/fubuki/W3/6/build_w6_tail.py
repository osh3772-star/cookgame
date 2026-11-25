import bpy,json,os
from pathlib import Path
from mathutils import Vector
P=Path(__file__).resolve().parent;s=bpy.context.scene
assert s.get('w6_core') and not s.get('w6_tail')
roads=bpy.data.collections['MAP_Roads']; g=bpy.data.collections.new('WORLD 6 · continuation across cloud and red plateau');s.collection.children.link(g)
ox,oy=s['w6_origin']
def pt(x,y,z):return Vector((ox+1.75*x,oy+1.75*y,z))
def m(n):return bpy.data.materials['W6 '+n]
def mesh(n,v,f,mt,c=g):
 a=bpy.data.meshes.new(n);a.from_pydata(v,[],f);a.update();a.materials.append(mt)
 ob=bpy.data.objects.new(n,a);c.objects.link(ob);return ob
def piece(n,poly,z,mt,depth=.50):
 if sum(x*y2-y*x2 for (x,y),(x2,y2) in zip(poly,poly[1:]+poly[:1]))<0:poly=poly[::-1]
 N=len(poly);ob=mesh(n,[pt(x,y,z) for x,y in poly]+[pt(x,y,z-depth) for x,y in poly],[tuple(range(N))]+[(i,i+N,(i+1)%N+N,(i+1)%N) for i in range(N)],mt)
 ob.data.materials.append(m('cloud deck ochre band'))
 for f in list(ob.data.polygons)[1:]:f.material_index=1
 return ob
def ico(n,x,y,z,k,mt):
 bpy.ops.mesh.primitive_ico_sphere_add(radius=1,subdivisions=2,location=pt(x,y,z));o=bpy.context.object
 for c in list(o.users_collection):c.objects.unlink(o)
 g.objects.link(o);o.name=n;o.scale=k;o.data.materials.append(mt)
def column(n,x,y,z,r,h,mt):
 bpy.ops.mesh.primitive_cylinder_add(vertices=14,radius=r,depth=h,location=pt(x,y,z))
 o=bpy.context.object
 for c in list(o.users_collection):c.objects.unlink(o)
 g.objects.link(o);o.name=n;o.data.materials.append(mt)
# Distinct visible cloud dip and return onto black region/raised red level.
piece('W6 6-4 pale cloud inlet with golden strata',[(1.8,6.4),(4.6,6.2),(5.5,6.5),(6.0,7),(5.9,7.8),(5.2,8.6),(4.0,8.9),(3,8.7),(2.3,8.0),(1.6,7.2)],.43,m('cloud shelf cloudy cyan'))
piece('W6 black lower shelf left of 6-4',[(.6,8.7),(1.8,8.6),(2.8,8.8),(3.4,9.3),(3.5,10.0),(4.8,10.4),(6.1,11.6),(5.4,12.3),(4.4,12.7),(3,12.4),(2,11.9),(.9,11.9),(.4,10.3)],.79,m('starfield basalt'))
piece('W6 6-5 to 6-6 red plateau and broken edges',[(4.9,12),(6,11.3),(7,11.3),(8.2,11.7),(9.5,12.5),(11.3,12.7),(12.6,13.4),(14.1,13.7),(14.4,14.7),(13.5,15.9),(12.2,16.3),(10.6,16.8),(9.1,16.4),(7.9,16.6),(6.9,15.8),(5.7,15.4),(4.8,14.5)],1.08,m('distant dark red high ground'),.66)
road=[
 ('short golden exit 6-3',[(7.73,7.86,.83),(7.19,7.49,.83),(6.65,7.15,.83)],'gold space trail'),
 ('red ramp 6-3 to clouds',[(6.65,7.15,.83),(6.35,6.98,.66),(6.04,6.816,.47)],'red direction marker'),
 ('6-4 pale U bend',[(6.04,6.816,.47),(5.52,6.58,.47),(4.98,6.48,.47),(4.43,6.51,.47),(3.90,6.69,.47),(3.44,7.01,.47),(3.11,7.48,.47),(2.98,7.95,.47),(2.99,8.4,.47)],'cloud lane'),
 ('6-4 opposite red ramp',[(2.99,8.4,.47),(3.05,8.77,.63),(3.15,9.14,.83)],'red direction marker'),
 ('6-5 golden approach on black ground',[(3.15,9.14,.83),(3.33,9.60,.83),(3.65,10.03,.83),(4.12,10.45,.83),(4.72,10.83,.83),(5.32,11.20,.83),(5.87,11.56,.83)],'gold space trail'),
 ('6-5 red plateau entry ramp',[(5.87,11.56,.83),(6.23,11.78,.99),(6.57,12.0,1.12)],'red direction marker'),
 ('6-5 red plateau local golden lane',[(6.57,12.0,1.12),(7.10,12.29,1.12),(7.65,12.52,1.12),(8.16,12.71,1.12),(8.58,12.88,1.12)],'gold space trail'),
 ('PROVISIONAL short 6-5 card occlusion',[(8.58,12.88,1.12),(8.96,13.17,1.12),(9.17,13.50,1.12)],'gold space trail'),
 ('6-6 golden plateau elbow',[(9.17,13.50,1.12),(9.29,13.94,1.12),(9.35,14.41,1.12),(9.53,14.85,1.12),(9.79,15.21,1.12),(10.16,15.48,1.12),(10.58,15.57,1.12),(11.02,15.49,1.12),(11.51,15.29,1.12),(11.97,15.01,1.12),(12.46,14.72,1.12),(13.0,14.43,1.12)],'gold space trail')]
core=json.loads(s['w6_path']); assert (pt(*road[0][1][0])-Vector(core[-1])).length<.0001
prior=(8.29,8.26,.83)
full=[prior]+road[0][1]+sum((p[1:] for _,p,_ in road[1:]),[])
off=1
for n,path,mt in road:
 v=[]
 for j,p in enumerate(path):
  idx=off+j
  u=(Vector(full[min(len(full)-1,idx+1)][:2])-Vector(full[idx-1][:2])).normalized()
  w=Vector((-u.y,u.x))
  v.extend([pt(p[0]+w.x*f,p[1]+w.y*f,p[2]) for f in (-.57,.57)])
 mesh('W6 tail '+n,v,[(i,i+2,i+3,i+1) for i in range(0,len(v)-2,2)],m(mt),roads)
 if 'ramp' in n:
  a,b=map(Vector,[path[0],path[-1]]);u=(b-a).to_2d().normalized();nn=Vector((-u.y,u.x))
  for j in (1,2,3):
   q=a.lerp(b,j/4); points=[]
   for f,k in [(-.075,-.34),(.092,0),(-.075,.34),(-.143,.29),(-.016,0),(-.143,-.29)]:
    points.append(pt(q.x+u.x*f+nn.x*k,q.y+u.y*f+nn.y*k,q.z+.014))
   mesh(f'W6 tail red chevron {n} {j}',points,[(0,1,2,3,4,5)],m('red chevron'))
 off+=len(path)-1
for n,p in [('6-4',road[2][1][4]),('6-5',road[6][1][2]),('6-6',road[-1][1][-3])]:
 x,y,z=p;ob=bpy.data.objects.new('Stop::story-'+n,None);g.objects.link(ob);ob.location=pt(x,y,z+.008)
 ob['scope']='Original PS4 screen anchor, not game geometry coordinates'
 xx=x-.24;yy=y+.51
 column('W6 tail flag disc '+n,xx,yy,z+.07,.18,.14,m('flag brass'))
 column('W6 tail mast '+n,xx,yy,z+.47,.027,.84,m('flag brass'))
 mesh('W6 tail green flag '+n,[pt(xx,yy,z+.91),pt(xx+.44,yy,z+.83),pt(xx+.36,yy,z+.65),pt(xx+.46,yy,z+.58),pt(xx,yy,z+.68)],[(0,1,2,3,4)],m('stop pennant green'))
 td=bpy.data.curves.new('W6 tail stage glyph '+n,'FONT');td.body=n;td.size=.53;td.align_x='CENTER';td.materials.append(m('cloud puffs'))
 o=bpy.data.objects.new(td.name,td);g.objects.link(o);o.location=pt(x,y-.56,z+.021)
for i,(x,y,r) in enumerate([(2.2,6.8,.52),(3.4,6.35,.42),(4.9,6.2,.42),(5.7,8.1,.38),(4.4,8.9,.35),(2.1,7.8,.38)]):
 for j in (-1,0,1):ico(f'W6 tail cloud {i}:{j}',x+j*.18,y+abs(j)*.14,.49,(r,r*.68,r*.60),m('cloud puffs'))
for i,(x,y,z,r) in enumerate([(1.6,10.25,1.35,.49),(4.05,11.8,1.11,.39),(6.0,13.8,1.36,.43),(7.4,14.8,1.42,.62),(11.45,13.85,1.43,.48),(13.2,15.5,1.38,.59)]):
 ico(f'W6 tail purple outercrop {i}',x,y,z,(r,r*.69,r*.87),m('purple entrance board'))
 ico(f'W6 tail green tufts {i}',x+.25,y-.2,z-.15,(r*.51,r*.32,r*.45),m('bright lunar green'))
for i in range(4,7):
 f=P/'원작'/f'6-{i}.png';im=bpy.data.images.load(str(f));im.name=f'story-6-{i}-ps4-packed';im.pack()
 ob=bpy.data.objects.new('Evidence '+im.name,None);bpy.data.collections['WORLD 1 · evidence and missing seam'].objects.link(ob);ob.empty_display_type='IMAGE';ob.data=im;ob.hide_render=True;ob.hide_viewport=True
s['w6_tail']=True;s['w6_tail_path']=json.dumps([tuple(pt(*w)) for w in full[1:]])
s['w6_tail_scope']='Visible core-to-tail transitions, hand fit and short provisional HUD seam; no added float, flight, new control, W5/Castle link or original unlock claim.'
bpy.ops.wm.save_as_mainfile(filepath=os.environ.get('W6_TAIL_OUTPUT',str(P/'Story_W6_Tail_Fixture.blend')))
