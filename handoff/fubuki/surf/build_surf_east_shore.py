import bpy,math,json
from mathutils import Vector
from mathutils.geometry import tessellate_polygon
from pathlib import Path
p=Path(__file__).resolve().parent;s=bpy.context.scene
assert s.get('surf_local_path') and not s.get('surf_east_native_extension')
roads=s.collection.children['MAP_Roads'];terrain=s.collection.children['MAP_Terrain']
geo=bpy.data.collections.new('SURF 2-3 east to 2-2 near shore · limited extension');s.collection.children.link(geo)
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
def M(n):return bpy.data.materials[n]
sea=M('Surf offshore strong blue');aqua=M('Surf aqua shallows');coast=M('Surf yellow beach');side=M('Surf beach sliced edge')
blue=M('Surf painted over-water blue course');navy=M('Surf lane dark border');tan=M('Surf tan raised footway');rim=M('Surf pale rim on ochre road')
rock=mat('Surf 2-2 east cliff gold',(.63,.449,.173))
rockdark=mat('Surf 2-2 anchored warm low rocks',(.38,.274,.147))
# Registration follows the already-authored two-ramp scene's eastern curve.
# New southern geometry is bounded by where 2-4's image actually crops the 2-2 bend.
offshore=s.objects['Surf large pond offshore blocked']
for v in offshore.data.vertices:
 if v.co.y < -11.:v.co.y=-26.
offshore.data.update()
mass('Surf 2-2 fringe color shallows pond blocked',[(13.75,-14.15),(18.12,-14.5),(19.88,-16.75),(19.50,-20.82),(17.53,-22.15),(14.55,-21.34),(12.94,-20.48),(11.82,-18.37),(12.42,-16.69)],-.177,aqua)
mass('Surf 2-2 north shoreline witness crop only',[(15.18,-16.16),(15.90,-15.99),(16.36,-15.60),(17.13,-15.86),(17.52,-16.64),(17.64,-17.26),(17.35,-18.58),(16.66,-19.69),(15.54,-19.82),(14.73,-19.29),(14.58,-18.80),(14.68,-18.44),(14.52,-17.76),(14.77,-17.31),(14.53,-16.84)],.102,coast,side,.46)
wet=[base[-1],Vector((8.27,-10.58,-.035)),Vector((8.56,-11.70,-.035)),Vector((8.92,-12.87,-.035)),Vector((9.27,-14.00,-.035)),Vector((9.73,-14.98,-.035)),Vector((10.38,-15.72,-.035)),Vector((11.14,-16.24,-.035)),Vector((12.05,-16.73,-.035)),Vector((13.04,-17.10,-.035)),Vector((13.93,-17.47,-.035)),Vector((14.74,-17.81,-.035))]
rise=[wet[-1],Vector((15.11,-17.98,.056)),Vector((15.53,-18.16,.116))]
sand=[rise[-1],Vector((15.97,-18.39,.116)),Vector((16.44,-18.66,.116)),Vector((16.72,-18.87,.116))]
new=wet+rise[1:]+sand[1:]
full=[base[-2]]+new
idx=1
for name,sect,mat_,hmat in [
 ('Surf east water cruise native visible 2-3 to 2-2 approach',wet,blue,navy),
 ('Surf 2-2 north shore visible wet-to-dry cut',rise,tan,rim),
 ('Surf 2-2 visible land crop before obscured continuation',sand,tan,rim)]:
 verts=[];edge=[];faces=[]
 for j,q in enumerate(sect):
  i=idx+j;D=(full[min(i+1,len(full)-1)]-full[max(i-1,0)]).normalized()
  if i==1:D=(q-full[0]).normalized()
  n=Vector((-D.y,D.x,0)).normalized()
  w=.69 if j in (0,len(sect)-1) else .58
  verts.extend((tuple(q-n*w),tuple(q+n*w)))
  a=q-Vector((0,0,.009));edge.extend((tuple(a-n*(w+.084)),tuple(a+n*(w+.084))))
 for j in range(0,len(verts)-2,2):faces.append((j,j+2,j+3,j+1))
 mesh(name,verts,faces,roads,mat_);mesh(name+' trim',edge,faces,geo,hmat)
 idx+=len(sect)-1
# Recognizable angular reef to southwest of photographed lane, never collision terrain.
for i,(x,y,k,z) in enumerate([(12.32,-18.55,.46,-.18),(12.80,-18.81,.55,-.18),(13.20,-19.01,.58,-.18),(13.69,-19.14,.53,-.17),(14.13,-19.01,.43,-.16),(14.49,-18.91,.31,.08),(14.57,-19.31,.32,.06)]):
 o=primitive('ball',(x,y,z+.17),'Surf 2-2 north bay matched angular tan reef '+str(i),rock if i<5 else rockdark,(k,.71*k,.67*k))
 o.rotation_euler.z=.48+i*.53
cut=bpy.data.objects.new('Surf 2-2 near shore observed cutoff (not a stage node)',None);geo.objects.link(cut);cut.location=sand[-1]
cut['scope']='Photographed edge before off-frame path to 2-2 flag. No proximity/card here.'
s['surf_east_native_extension']=True
s['surf_east_extension_path']=json.dumps([list(q) for q in new])
s['surf_scope_extension']='2-3 east-route visible lane to 2-2 north shoreline, not a confirmed connected 2-2 stop.'
s['scope']='Independent Surf 2-3 with evidence-based east lane extension to the photographed 2-2 shore. Gap to actual 2-2 stop remains unbuilt.'
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Surf_2-3_East_Lane_2-2_Shore_Study.blend'))
