import bpy,json,hashlib,math,struct
from pathlib import Path
from mathutils import Vector
from mathutils.bvhtree import BVHTree
p=Path(__file__).resolve().parent
h=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
source=p/'evidence/Publisher_03m57_Original.png'
assert h(source)=='ab2e10eb7d66f2ab3f6fbf291a6bed5e5f6930ab505c23f30c79d393db2a1eb5'
base=[p.parent.parent/'v20/Overcooked2_Story64_Seated_Customer_Zones_v20.blend',p.parent/'story64_ne_rear_seats/artifact/Overcooked2_Story_6-4_NE_Rear_Visitors.blend']
assert [h(x) for x in base]==['a86065dd8d4d65999852f00baa20370e411ebd63ea84529e0ff79b0617c4068b','7902f58a23f56e5fc32a7df74715ad5bfc08dc71afdf5d78c072a7231bae39f0']
i=bpy.data.objects['Publisher_03m57_Packed_Viewport_Only'].data
assert tuple(i.size)==(1920,1080) and i.packed_file and bytes(i.packed_file.data)==source.read_bytes()
def geom(o):
 e=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m=e.to_mesh()
 v=[e.matrix_world@w.co for w in m.vertices];f=[tuple(x.vertices) for x in m.polygons];e.to_mesh_clear()
 assert v and f and all(math.isfinite(x) for q in v for x in q)
 return v,f
def run():
 s=bpy.context.scene;g=s.objects['Center_Small_Gondola_Local']
 a=[o for o in s.objects if o.type=='ARMATURE'];assert len(a)==2 and len(g.children)==2
 out={}
 for ident,px,side in [('Left_Tan_Bald_Blue',[900,154],1),('Right_Light_Hair_Navy',[1024,160],-1)]:
  m=s.objects[ident];assert m.parent==g and list(m['observed_seat_px'])==px
  rig=s.objects[ident+'__Seated16'];chair=s.objects[ident+'__Seat_Support'];assert rig.parent.parent==chair.parent==m
  assert len(rig.data.bones)==16 and not rig.animation_data and len(chair.children)==3
  obs=[o for o in m.children_recursive if o.type=='MESH' and any(x.type=='ARMATURE' for x in o.modifiers)]
  assert len(obs)>=6 and all(not any(ss in o.name for ss in ('_Eye','_Nose','_Mouth','forearm','shin','Shoe','femur')) for o in obs)
  assert (m.matrix_world.to_3x3()@Vector((0,-1,0))).normalized().dot(Vector((side,0,0)))>.999
  assert any('Hair_cap' in o.name for o in obs)==(side==-1)
  pad=s.objects[ident+'__Red_Cushion'];v,f=geom(pad);bv=BVHTree.FromPolygons(v,f)
  j=next(o for o in obs if o.name.endswith('_Jacket'))
  gv,_=geom(j);z=min(q.z for q in gv)
  hits=[]
  for q in gv:
   pp,n,ii,dd=bv.ray_cast(q+Vector((0,0,.05)),Vector((0,0,-1)),.21)
   if dd is not None and n.z>.95:hits.append(dd-.05)
  assert .002<min(hits)<.004 and z>max(q.z for q in v)
  out[ident]=dict(bones=16,upper_skinned_meshes=len(obs),observed_support_parts=3,cushion_gap_BU=round(min(hits),6),contact_rays=len(hits))
 return out
a=run()
f=p/'Story64_Center_Rear_Gondola_Seats.glb'
with f.open('rb') as ff:
 ff.seek(12);n,_=struct.unpack('<II',ff.read(8));doc=json.loads(ff.read(n))
assert len(doc['skins'])==2 and {len(s['joints']) for s in doc['skins']}=={16} and not doc.get('animations')
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(f));b=run()
assert not any(o.name.startswith('PREVIEW ONLY') for o in bpy.context.scene.objects)
(p/'QA.json').write_text(json.dumps(dict(blend=a,GLB=b,glb_meshes=len(doc['meshes']),original_sh=h(source),v20_and_NE_archived_SHA=[h(x) for x in base],packed_original_exact=True,not_game_world_coordinates=True,no_motion=True),indent=2)+'\n')
