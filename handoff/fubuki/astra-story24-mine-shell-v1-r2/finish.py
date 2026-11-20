import bpy, math, random
from mathutils import Vector
random.seed(2402)
scene=bpy.context.scene;root=bpy.data.objects['S24_MineEnvironment']
def mat(name,color,rough=.82,metal=0,emission=0):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF')
 p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if emission:p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=emission
 return m
stone=[mat('MAT_RockFacet_%s'%i,c) for i,c in enumerate([(.34,.17,.055),(.44,.235,.075),(.27,.12,.045),(.50,.29,.10)])]
tile=mat('MAT_InsetStone',(.44,.35,.23));rope=mat('MAT_Hemp',(.57,.40,.20));gold=mat('MAT_GoldOre',(.88,.52,.055),.5,.25);lamp=mat('MAT_LampGlow',(1,.56,.09),.35,0,2.5);cloth=mat('MAT_DiningGreen',(.16,.28,.065));wood=bpy.data.materials['MAT_Timber_Walnut'];iron=bpy.data.materials['MAT_Rail_Iron']
def cube(name,loc,dim,material):
 bpy.ops.mesh.primitive_cube_add(size=1,location=loc);o=bpy.context.object;o.name=name;o.dimensions=dim;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material);o.parent=root;return o
def ico(name,loc,dim,material):
 bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1,radius=1,location=loc);o=bpy.context.object;o.name=name;o.scale=dim;o.data.materials.append(material);o.parent=root;return o
def beam(name,a,b,r,material):
 a,b=Vector(a),Vector(b);mid=(a+b)*.5
 bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=r,depth=(b-a).length,location=mid)
 o=bpy.context.object;o.name=name;o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler();o.data.materials.append(material);o.parent=root;return o
def rope_curve(name,points,thickness=.026):
 cu=bpy.data.curves.new(name,'CURVE');cu.dimensions='3D';cu.bevel_depth=thickness;cu.bevel_resolution=0;cu.resolution_u=1
 sp=cu.splines.new('POLY');sp.points.add(len(points)-1)
 for v,p in zip(sp.points,points):v.co=(*p,1)
 o=bpy.data.objects.new(name,cu);scene.collection.objects.link(o);o.data.materials.append(rope);o.parent=root
 bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.convert(target='MESH');o.select_set(False);return o
# Replace block-shaped cliff faces with downward-tapered faceted rock rims.
for side,x in [('Left',-2.8),('Right',2.8)]:
 old=bpy.data.objects['GEO_'+side+'Cliff'];bpy.data.objects.remove(old,do_unlink=True)
 outline=[]
 for i in range(8):outline.append((-1.75+i*.5,-3.15))
 for i in range(9):outline.append((1.75,-3.15+i*.7))
 for i in range(8):outline.append((1.75-i*.5,3.15))
 for i in range(9):outline.append((-1.75,3.15-i*.7))
 verts=[]
 for layer,z in enumerate([-.18,-.65,-1.55]):
  for px,py in outline:
   spread=0 if layer==0 else random.uniform(-.12,.24)
   verts.append((x+px+math.copysign(spread,px),py+math.copysign(spread,py),z+ (random.uniform(-.18,.16) if layer else 0)))
 n=len(outline);faces=[]
 for layer in range(2):
  for i in range(n):
   a=layer*n+i;b=layer*n+(i+1)%n;c=(layer+1)*n+(i+1)%n;d=(layer+1)*n+i
   faces.extend([(a,b,c),(a,c,d)])
 me=bpy.data.meshes.new('RockRim_'+side);me.from_pydata(verts,[],faces);me.update()
 ob=bpy.data.objects.new('GEO_'+side+'FacetedCliff',me);scene.collection.objects.link(ob);ob.parent=root
 for m in stone:me.materials.append(m)
 for p in me.polygons:p.material_index=random.randrange(4)
# Exterior crags outside the walkable islands and below the top edge.
for side,sgn in [('Left',-1),('Right',1)]:
 for i in range(14):
  y=-3.3+i*.52
  ico('GEO_'+side+'WallRock',(sgn*5.03,y,-.12+random.uniform(-.3,.25)),(.45+random.random()*.15,.5,.65+random.random()*.45),stone[i%4])
 for y in [-2.3,-.1,2.4]:
  ico('GEO_'+side+'GoldOre',(sgn*4.78,y,.12),(.22,.23,.35),gold)
# Quiet worn flagstones along the edges of each island, not clutter in the central aisles.
for side,cx in [('Left',-2.8),('Right',2.8)]:
 for i in range(19):
  ex=-1 if i%2 else 1; x=cx+ex*random.uniform(1.22,1.6);y=random.uniform(-2.9,2.9)
  o=cube('GEO_'+side+'FloorInlay',(x,y,.004),(random.uniform(.16,.28),random.uniform(.2,.34),.008),tile);o.rotation_euler.z=random.uniform(-.08,.08)
# Rope bindings and braced mine timbers, no large foreground beam across the kitchens.
for x in [-5,5]:
 for y in [-1.8,1.5,3.35]:
  for z in [.1,.18,1.4,1.48]:
   rope_curve('GEO_PostBinding',[(x-.14,y-.15,z),(x+.14,y-.15,z),(x+.14,y+.15,z),(x-.14,y+.15,z),(x-.14,y-.15,z)],.025)
  beam('GEO_TimberBrace',(x,y-.42,1.65),(x,y,.98),.055,wood)
# Safety ropes are just outside the inner ledge boundary and do not bridge the chasm.
for x in [-1.0,1.0]:
 for y in [-2.05,-.25,1.55,2.75]:
  beam('GEO_InnerRopePost',(x,y,-.15),(x,y,.33),.055,wood)
 for a,b in [(-2.05,-.25),(-.25,1.55),(1.55,2.75)]:
  pts=[(x,a+(b-a)*t/8,.28-.12*math.sin(math.pi*t/8)) for t in range(9)]
  rope_curve('GEO_InnerRope',pts)
# Lantern housings and broad warm practical lights are separated from the runtime root.
for index,(x,y) in enumerate([(-4.83,-1.8),(-4.83,2.4),(4.83,-.2),(4.83,2.6)]):
 beam('GEO_LampHook',(x,y,1.2),(x-math.copysign(.22,x),y,1.2),.025,iron)
 lx=x-math.copysign(.22,x)
 beam('GEO_LampChain',(lx,y,1.2),(lx,y,.89),.018,iron)
 cube('GEO_LampGlow',(lx,y,.72),(.16,.16,.24),lamp)
 for z in [.57,.87]:cube('GEO_LampCap',(lx,y,z),(.23,.23,.045),iron)
 for dx,dy in [(-.09,-.09),(-.09,.09),(.09,-.09),(.09,.09)]:beam('GEO_LampFrame',(lx+dx,y+dy,.59),(lx+dx,y+dy,.85),.013,iron)
 d=bpy.data.lights.new('LGT_practical_%s'%index,'POINT');o=bpy.data.objects.new(d.name,d);scene.collection.objects.link(o);o.location=(lx,y,.8);d.energy=32;d.color=(1,.48,.12);d.shadow_soft_size=.5
# Small outside dining alcoves echo the original left service side without adding gameplay props.
for y in [-1.7,.2,2.1]:
 cube('GEO_DiningTable',(-5.8,y,.66),(.62,.72,.08),cloth)
 for dx,dy in [(-.2,-.25),(-.2,.25),(.2,-.25),(.2,.25)]:cube('GEO_DiningLeg',(-5.8+dx,y+dy,.4),(.06,.06,.45),wood)
# Broad rear arch supports anchor the railway.
for x in [-3.9,3.9]:
 cube('GEO_RailPylon',(x,3.7,-.32),(.44,.6,1.45),wood)
# Consolidate scenic families while retaining semantic boundaries and material roles.
families={'OuterRocks':['WallRock','GoldOre'],'FloorInlays':['FloorInlay'],'Ropework':['Binding','InnerRope'],'TimberDetails':['TimberBrace','InnerRopePost'],'Lanterns':['LampHook','LampChain','LampGlow','LampCap','LampFrame'],'Dining':['DiningTable','DiningLeg'],'RailTimbers':['RailSleeper','RailMetal','RailPylon'],'Bridge':['BridgePlank','BridgeStringer']}
for label,parts in families.items():
 obs=[o for o in list(bpy.data.objects) if o.type=='MESH' and o.parent==root and any(p in o.name for p in parts)]
 if len(obs)>1:
  bpy.ops.object.select_all(action='DESELECT')
  for o in obs:o.select_set(True)
  bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();bpy.context.object.name='GEO_'+label
scene.render.resolution_x=900;scene.render.resolution_y=720;scene.eevee.taa_render_samples=16
bpy.data.objects['LGT_key'].data.energy=2.6
scene.camera.location=(7,-12,17);scene.camera.rotation_euler=(Vector((-.35,.25,-.2))-scene.camera.location).to_track_quat('-Z','Y').to_euler();scene.camera.data.ortho_scale=14.9
target=artifacts.file(name='mine-final.png',media_type='image/png');scene.render.filepath=str(target.path);bpy.ops.render.render(write_still=True);target.publish()
result={'root':root.name,'meshGroups':len([o for o in bpy.data.objects if o.type=='MESH' and o.parent==root]),'materials':len(bpy.data.materials),'floorTop':0,'conversion':'Blender(x,-worldZ,worldY) -> GLB Y-up once'}

