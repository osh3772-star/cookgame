import bpy,json,struct,hashlib,runpy,math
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
expected=json.loads((p/'lineage_expected.json').read_text());actual=existing()
assert expected==actual,[n for n in expected if expected[n]!=actual.get(n)]
refs={'PS4_03m30_original.png':'27f3c9ce41c3c23edf8e1a778f161eeb15afff006c9e3d0cbed982768bcdcd9e','Independent_03m00_original.jpg':'e51efc3bc7fc21a4fedd954203fad5f5a6d4e49c6bd2aea47a0ed2c14f445c96'}
for fn,h in refs.items():
 im=bpy.data.images[fn];assert hashlib.sha256(im.packed_file.data).hexdigest()==hashlib.sha256((p/fn).read_bytes()).hexdigest()==h
m1=s.objects['west_second_blue_scarf_spectator'];m2=s.objects['west_second_tier_green_spectator']
assert list(m1['pixel_xy'])==[60,267] and list(m2['pixel_xy'])==[39,322] and (m2.location-m1.location).length>.40
rig=[o for o in s.objects if o.type=='ARMATURE'];assert len(rig)==2 and all(len(a.data.bones)==16 for a in rig)
assert len([o for o in s.objects if o.name.startswith('Bleacher | seat')])==1
assert len([o for o in s.objects if o.name.startswith('Bleacher |')])==4
assert not [o for o in s.objects if any(k in o.name for k in ('west_front_green_spectator','femur','shin','Shoe'))]
assert not bpy.data.actions
dg=bpy.context.evaluated_depsgraph_get()
def geom(o):
 e=o.evaluated_get(dg);me=e.to_mesh();v=[e.matrix_world@q.co for q in me.vertices];f=[tuple(q.vertices) for q in me.polygons];e.to_mesh_clear();return v,f
tree=BVHTree.FromPolygons(*geom(s.objects['Bleacher | seat']))
contacts={}
for o in s.objects:
 if o.type!='MESH' or 'Jacket' not in o.name:continue
 ds=[]
 for v in geom(o)[0]:
  q=tree.ray_cast(v+Vector((0,0,.25)),Vector((0,0,-1)),.4)[0]
  if q is not None:ds.append(abs(q.z-v.z))
 assert ds and min(ds)<.035,(o.name,min(ds,default=-1))
 contacts[o.name]=round(min(ds),5)
assert len(contacts)==2
assert sorted(len(o.data.polygons) for o in s.objects if o.name.startswith('Trim |') and o.parent_type=='BONE' and o.parent_bone=='spine')==[64,64,64]
f='Winter_1-1_Second_Tier_Green_Trim.glb';raw=(p/f).read_bytes();n=struct.unpack_from('<I',raw,12)[0];j=json.loads(raw[20:20+n])
assert not j.get('animations') and sorted(len(a['joints']) for a in j['skins'])==[16,16]
assert len(j['meshes'])==36 and sum('skin' in k for k in j['nodes'])==27
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p/f))
names={a.get('name') for a in j['nodes'] if 'mesh' in a}
ms=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name in names]
assert len(ms)==36 and all(math.isfinite(x) for o in ms for v in o.data.vertices for x in v.co)
(p/'QA.json').write_text(json.dumps({'all_unchanged_donor_objects':len(expected),'seat_surfaces':1,'support_meshes':4,'contact_nearest_BU':contacts,'editable_bones':[16,16],'skinned_upper_meshes':27,'GLB_meshes':36,'native_packed_refs':2,'animation_count':0,'dining_delta':0,'added_green_spine_trim_meshes':3},indent=2)+'\n')
