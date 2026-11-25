import bpy, json, math, hashlib, struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
src=p/'evidence/6-5-3.png';assert sha(src)=='e44c9ad8cee2f0595948fff79f3aad0eb8617f335cafa33a9f573ed535b91188'
donor=p.parent.parent/'v33/Overcooked2_Alien_Diner_Approximation_v33.blend'
assert sha(donor)=='dde30e818194fb3352f297dbcbb6481fb09c8d4205358d109624372591700c9d'
for f in (p/'reuse').iterdir():assert sha(f)==sha(donor.parent/f.name)
ref=bpy.data.objects['Team17_03m56_Packed_Original'].data
assert ref.packed_file and bytes(ref.packed_file.data)==src.read_bytes()
def get(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh()
 v=[e.matrix_world@q.co for q in m.vertices];f=[tuple(q.vertices) for q in m.polygons];e.to_mesh_clear()
 assert v and f and all(math.isfinite(a) for q in v for a in q)
 return v,f
def run():
 s=bpy.context.scene;key='North_Rear_Purple'
 assert len([o for o in s.objects if o.type=='ARMATURE'])==1
 m=s.objects[key];a=s.objects[key+'__v33_FK'];ch=s.objects[key+'__Chair']
 assert m['nonadditive_local_only'] and list(m['source_chair_xy'])==[1078,83] and list(m['source_head_xy'])==[1067,46] and list(m['support_left_contour_px'])==[1057,86]
 assert a.parent==ch.parent==m and len(a.data.bones)==5 and not a.animation_data
 target=Vector((-11,37,0)).normalized()
 for o in (a,ch):assert (o.matrix_world.to_3x3()@Vector((0,-1,0))).normalized().dot(target)>.999
 ob=[o for o in a.children if o.type=='MESH' and any(md.type=='ARMATURE' and md.object==a for md in o.modifiers)]
 assert len(ob)==15 and len([o for o in ch.children if o.type=='MESH'])==7
 left=[o for o in a.children if 'small hand l' in o.name.lower()]
 assert len(left)==1 and not any('small hand r' in o.name.lower() for o in a.children)
 pad=next(o for o in ch.children if 'seat pad' in o.name.lower());vs,fs=get(pad);tree=BVHTree.FromPolygons(vs,fs)
 rear=s.objects[key+'__Source_visible_navy_rear_insert'];ring=next(o for o in ch.children if 'oval back frame' in o.name.lower());inv=ch.matrix_world.inverted()
 assert max((inv@v).y for v in get(rear)[0])>max((inv@v).y for v in get(ring)[0])+.01
 ds=[]; zmin=100
 for o in ob:
  vv,_=get(o);zmin=min(zmin,min(v.z for v in vv))
  for v in vv:
   hit,n,j,d=tree.ray_cast(v+Vector((0,0,.05)),Vector((0,0,-1)),.13)
   if d is not None and n.z>.95:ds.append(d-.05)
 assert .002<min(ds)<.004 and zmin>max(v.z for v in vs)
 hp,_=get(left[0]);centroid=sum(hp,Vector())/len(hp)
 return dict(bones=5,upper_skinned_meshes=len(ob),seat_meshes=7,gap_BU=round(min(ds),6),rays=len(ds),single_static_hand_center_world=list(centroid))
A=run()
f=p/'Story65_North_Rear_Purple_Alien.glb'
with f.open('rb') as r:
 r.seek(12);size,_=struct.unpack('<II',r.read(8));meta=json.loads(r.read(size))
assert len(meta['skins'])==1 and len(meta['skins'][0]['joints'])==5 and len(meta['meshes'])==22 and not meta.get('animations')
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));B=run()
diff=(Vector(A['single_static_hand_center_world'])-Vector(B['single_static_hand_center_world'])).length
assert diff<.0005,diff
assert not any(o.name.startswith('PREVIEW ONLY') for o in bpy.context.scene.objects)
(p/'QA.json').write_text(json.dumps(dict(Blend=A,GLB=B,static_hand_roundtrip_error_BU=diff,unchanged_v33_sha=sha(donor),unchanged_v33_GLBS=True,native_source_sha=sha(src),packed_source_exact=True,placement_not_applied=True,not_game_total=True,no_motion=True),indent=2)+'\n')
