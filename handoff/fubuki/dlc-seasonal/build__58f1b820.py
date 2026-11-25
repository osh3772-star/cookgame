import bpy,json,math,hashlib,runpy
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent;s=bpy.context.scene
lin=runpy.run_path(str(p/'lineage.py'))
def existing():
 out={};snap=lin['snapshot']();out.update(snap)
 for o in s.objects:
  if not o.name.startswith(('second_tier_green__','west_second_tier_green_spectator')):continue
  data={'transform':[[round(float(k),7) for k in row] for row in o.matrix_world]}
  if o.type=='MESH':data.update(v=[tuple(q.co) for q in o.data.vertices],f=[tuple(q.vertices) for q in o.data.polygons],m=[(a.name,tuple(a.diffuse_color)) for a in o.data.materials])
  if o.type=='ARMATURE':data['pose']={b.name:[[round(float(k),7) for k in row] for row in b.matrix_basis] for b in o.pose.bones}
  out[o.name]=hashlib.sha256(json.dumps(data,sort_keys=True).encode()).hexdigest()
 return out
before=existing()
marker=s.objects['west_second_tier_green_spectator'];rig=next(o for o in s.objects if o.type=='ARMATURE' and o.name.startswith('second_tier_green__'))
coat=next(o for o in s.objects if o.name.startswith('second_tier_green__') and 'Jacket' in o.name)
dg=bpy.context.evaluated_depsgraph_get();e=coat.evaluated_get(dg);m=e.to_mesh();coords=[e.matrix_world@v.co for v in m.vertices];tree=BVHTree.FromPolygons(coords,[tuple(f.vertices) for f in m.polygons]);e.to_mesh_clear()
q=marker.matrix_world.to_quaternion();f=(q@Vector((0,-1,0))).normalized();r=(q@Vector((1,0,0))).normalized()
center=sum(coords,Vector())/len(coords);vb=[(v-center).dot(r) for v in coords]; z0=min(v.z for v in coords);z1=max(v.z for v in coords);width=(max(vb)-min(vb))/2
def material(n,c):
 m=bpy.data.materials.new(n);m.diffuse_color=(*c,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*c,1);bs.inputs['Roughness'].default_value=.88
 return m
indigo=material('Observed dark blue textile inset',(.043,.045,.110))
green=material('Observed olive green neckline textile',(.17,.285,.095))
def surface(n,wfun,zf0,zf1,lift,mat):
 vs=[];fs=[];rows=9;cols=9
 for j in range(rows):
  t=j/(rows-1);z=z0+(zf0+(zf1-zf0)*t)*(z1-z0)
  a,b=wfun(t)
  for i in range(cols):
   u=a+(b-a)*i/(cols-1)
   start=center+r*width*u+f*.60;start.z=z
   hit,no,idx,d=tree.ray_cast(start,-f,1.2)
   assert hit is not None,(n,u,t)
   vs.append(hit+f*lift)
 for j in range(rows-1):
  for k in range(cols-1):
   a=j*cols+k;fs.append((a,a+1,a+1+cols,a+cols))
 me=bpy.data.meshes.new(n);me.from_pydata(vs,[],fs);me.update()
 if me.polygons[0].normal.dot(f)<0:me.flip_normals()
 for poly in me.polygons:poly.use_smooth=True
 o=bpy.data.objects.new(n,me);rig.users_collection[0].objects.link(o);o.data.materials.append(mat)
 bpy.context.view_layer.update();mw=o.matrix_world.copy();o.parent=rig;o.parent_type='BONE';o.parent_bone='spine';bpy.context.view_layer.update();o.matrix_world=mw
 o['photo_scope']='Coarse visible textile region only; no exact garment seam, motif, or behavior.'
 solids=o.modifiers.new('Cloth depth','SOLIDIFY');solids.thickness=.004
 return o
surface('Trim | curved lower indigo face',lambda t:(-.61-.10*math.sin(t*math.pi),.61+.10*math.sin(t*math.pi)),.20,.61,.005,indigo)
surface('Trim | left olive neckline fall',lambda t:(-.33-.09*t,-.11-.1*t),.47,.87,.010,green)
surface('Trim | right olive neckline fall',lambda t:(.015+.09*t,.27+.12*t),.46,.85,.011,green)
bpy.context.view_layer.update();assert existing()==before
# Camera and all existing actor/bench transforms remain exactly as before.
s.name='Winter 1-1 | second tier green textile refinement'
s['trim_scope']='Only three additive garment layers on green spectator. Warm specks excluded because independent view does not identify them.'
s.render.filepath=str(p/'After.png')
bpy.ops.object.select_all(action='DESELECT')
for o in s.objects:
 if o.type in ('MESH','ARMATURE') or (o.type=='EMPTY' and o.empty_display_type!='IMAGE'):o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(p/'Winter_1-1_Second_Tier_Green_Trim.glb'),export_format='GLB',use_selection=True,export_animations=False,export_extras=True)
(p/'lineage_expected.json').write_text(json.dumps(before,indent=2)+'\n')
bpy.ops.wm.save_as_mainfile(filepath=str(p/'Winter_1-1_Second_Tier_Green_Trim.blend'))
bpy.ops.render.render(write_still=True)
