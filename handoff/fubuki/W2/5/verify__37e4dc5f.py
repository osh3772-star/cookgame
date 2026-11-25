import bpy,json,hashlib,math,struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent
src=p.parent/'story25_north_mining_table/artifact/Overcooked2_Story_2-5_North_Mining_Table.blend'
old=hashlib.sha256(src.read_bytes()).hexdigest()
assert old=='d7d471e586a4e4cbe1df96bfb1f1656f3e31516017b518bccc88daf28907c66b'
raw=(p/'evidence/Independent_01m28_variant_original.jpg').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='835d4e168c281f70bad2df841017f94ff6d030359cdeb6540cbb9c3a36d6c85e'
def geom(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); m=e.to_mesh()
 v=[e.matrix_world@v.co for v in m.vertices];f=[tuple(x.vertices) for x in m.polygons];e.to_mesh_clear()
 assert v and f and all(math.isfinite(c) for vec in v for c in vec)
 return v,f
def run():
 s=bpy.context.scene
 arm=[o for o in s.objects if o.type=='ARMATURE']
 assert len(arm)==1 and len(arm[0].data.bones)==16 and not arm[0].animation_data
 assert not any('far_red' in o.name or 'red chair' in o.name or 'QA only' in o.name for o in s.objects)
 m=bpy.data.objects['Variant_Near_Green_Miner_Only'];assert m['nonadditive'] and list(m['pixel_xy'])==[745,116]
 bench=bpy.data.objects['Variant_Wood_Bench_visible_slab'];v,f=geom(bench);tree=BVHTree.FromPolygons(v,f)
 j=next(o for o in s.objects if o.name.endswith('_Jacket'));gv,_=geom(j)
 res=[tree.ray_cast(x+Vector((0,0,.2)),Vector((0,0,-1)),.5) for x in gv]
 ds=[(d-.2,n.z) for pt,n,i,d in res if d is not None and n.z>.9]
 closest=min(d for d,n in ds)
 assert .001<closest<.010,(closest,len(ds))
 assert max(vv.z for vv in v)<min(x.z for x in gv), 'seat intersects evidence jacket shell'
 mesh=[o for o in s.objects if o.type=='MESH' and any(mm.type=='ARMATURE' for mm in o.modifiers)]
 assert len(mesh)==10,len(mesh)
 for o in mesh:geom(o)
 return dict(bones=16,upper_skinned_meshes=len(mesh),contact_ray_count=len(ds),seat_gap_BU=round(closest,6),slab_faces=len(f))
primary=bpy.data.objects['Original_01m28_Packed_Viewport_Only'].data
assert primary.packed_file and tuple(primary.size)==(1280,720) and bytes(primary.packed_file.data)==raw
blend=run()
bpy.ops.wm.read_factory_settings(use_empty=True);g=p/'Story25_Green_Miner_Wood_Bench.glb'
with g.open('rb') as ff:
 ff.seek(12); sz,_=struct.unpack('<II',ff.read(8));meta=json.loads(ff.read(sz))
assert len(meta['skins'])==1 and len(meta['skins'][0]['joints'])==16 and not meta.get('animations')
bpy.ops.import_scene.gltf(filepath=str(g));glb=run();assert len(meta['meshes'])==11 and not any('PREVIEW ONLY' in o.name for o in bpy.context.scene.objects)
(p/'QA.json').write_text(json.dumps(dict(blend=blend,GLB=glb,archived_donor_unchanged=old,packed_bytes_exact=True,nonadditive=True,no_game_mount=True,no_motion=True),indent=2)+'\n')
