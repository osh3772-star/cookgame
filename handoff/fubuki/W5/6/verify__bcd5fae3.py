import bpy, json, math, hashlib, struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
src=p/'evidence/5-6-3.png'
assert sha(src)=='7b99d0d1532a9a957f34846cace24fde5f03721b1b57fac4c0984f02389d5290'
donor=p.parent.parent/'v33/Overcooked2_Alien_Diner_Approximation_v33.blend'
assert sha(donor)=='dde30e818194fb3352f297dbcbb6481fb09c8d4205358d109624372591700c9d'
for f in (p/'reuse').iterdir():assert sha(f)==sha(donor.parent/f.name)
def get(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh()
 v=[e.matrix_world@q.co for q in m.vertices];f=[tuple(q.vertices) for q in m.polygons];e.to_mesh_clear()
 assert v and f and all(math.isfinite(a) for q in v for a in q)
 return v,f
def verify():
 s=bpy.context.scene;res={}
 assert len([o for o in s.objects if o.type=='ARMATURE'])==2
 for key,px,hx in [('Near_Upper',[1649,115],[1667,86]),('Near_Lower',[1742,177],[1762,147])]:
  mark=s.objects[key];assert list(mark['source_chair_xy'])==px and list(mark['source_head_xy'])==hx
  a=s.objects[key+'__v33_FK'];ch=s.objects[key+'__Chair']
  assert a.parent==ch.parent==mark and len(a.data.bones)==5 and not a.animation_data
  target=Vector((hx[0]-px[0],px[1]-hx[1],0)).normalized()
  along=(ch.matrix_world.to_3x3()@Vector((0,-1,0))).normalized()
  rig_dir=(a.matrix_world.to_3x3()@Vector((0,-1,0))).normalized()
  assert along.dot(target)>.999 and rig_dir.dot(target)>.999,(a,rig_dir,target)
  ob=[o for o in a.children if o.type=='MESH' and any(md.type=='ARMATURE' and md.object==a for md in o.modifiers)]
  assert len(ob)==23 and len([o for o in ch.children if o.type=='MESH'])==9
  rear=s.objects[key+'__Source_visible_navy_rear_insert']
  assert rear.parent==ch and len(rear.data.materials)==1
  ring=next(o for o in ch.children if 'oval back frame' in o.name.lower())
  inv=ch.matrix_world.inverted()
  assert max((inv@v).y for v in get(rear)[0])>max((inv@v).y for v in get(ring)[0])+.01
  pad=next(o for o in ch.children if 'seat pad' in o.name.lower());vs,fs=get(pad)
  tree=BVHTree.FromPolygons(vs,fs)
  ds=[];zmin=100
  for o in ob:
   vv,_=get(o);zmin=min(zmin,min(v.z for v in vv))
   for v in vv:
    hit,normal,_,dis=tree.ray_cast(v+Vector((0,0,.05)),Vector((0,0,-1)),.13)
    if dis is not None and normal.z>.95:ds.append(dis-.05)
  assert round(zmin-max(v.z for v in vs),5)==.003
  assert min(ds)>.002 and min(ds)<.004,(key,min(ds))
  res[key]=dict(v33_FK_bones=5,skinned_meshes=23,chair_meshes=9,visible_rear_insert=True,fixture_contact_min_BU=round(min(ds),6),positive_rays=len(ds),source_heading_dot=round(rig_dir.dot(target),6))
 return res
i=bpy.data.objects['Team17_05m08_Packed_Original'].data
assert i.packed_file and bytes(i.packed_file.data)==src.read_bytes()
b=bpy.context.scene;blend=verify()
g=p/'Story56_Right_Near_Alien_Pair.glb'
with g.open('rb') as f:
 f.seek(12); n,_=struct.unpack('<II',f.read(8));doc=json.loads(f.read(n))
assert len(doc['skins'])==2 and len(doc['meshes'])==64 and all(len(s['joints'])==5 for s in doc['skins']) and not doc.get('animations')
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(g))
glb=verify()
assert not any(o.name.startswith('PREVIEW ONLY') for o in bpy.context.scene.objects)
(p/'QA.json').write_text(json.dumps(dict(blend=blend,GLB=glb,unchanged_v33_source_sha=sha(donor),same_v33_GLBS=True,packed_source_exact=True,source_pixel_anchors_not_game=True,no_animation=True,no_game_mount=True),indent=2)+'\n')
