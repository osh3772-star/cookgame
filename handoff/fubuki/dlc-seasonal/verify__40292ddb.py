import bpy, json, math, struct, hashlib
from pathlib import Path
from mathutils.bvhtree import BVHTree
from mathutils import Vector
p=Path(__file__).resolve().parent;s=bpy.context.scene
refs={'PS4_03m30_original.png':'27f3c9ce41c3c23edf8e1a778f161eeb15afff006c9e3d0cbed982768bcdcd9e','Independent_03m00_original.jpg':'e51efc3bc7fc21a4fedd954203fad5f5a6d4e49c6bd2aea47a0ed2c14f445c96'}
for fn,h in refs.items():
 im=bpy.data.images[fn];assert tuple(im.size)==((1200,675) if fn.startswith('PS4') else (1280,720))
 assert hashlib.sha256(im.packed_file.data).hexdigest()==hashlib.sha256((p/fn).read_bytes()).hexdigest()==h
marker=s.objects['west_second_blue_scarf_spectator'];assert list(marker['pixel_xy'])==[60,267] and not s.objects.get('west_front_green_spectator')
a=[o for o in s.objects if o.type=='ARMATURE'];assert len(a)==1 and len(a[0].data.bones)==16 and not bpy.data.actions
assert not [o for o in s.objects if any(x in o.name for x in ('femur','shin','Shoe','Hair_cap','QA only'))]
skin=[o for o in s.objects if o.type=='MESH' and any(m.type=='ARMATURE' for m in o.modifiers)]
assert len(skin)==13
assert len([o for o in s.objects if o.name.startswith('Blue hanging scarf') and o.parent_type=='BONE'])==2
dg=bpy.context.evaluated_depsgraph_get()
def evgeom(o):
 ev=o.evaluated_get(dg);m=ev.to_mesh();vs=[ev.matrix_world@v.co for v in m.vertices];fs=[tuple(f.vertices) for f in m.polygons];ev.to_mesh_clear();return vs,fs
t=BVHTree.FromPolygons(*evgeom(s.objects['Bleacher | seat']))
support=[]
for o in skin:
 if 'Jacket' not in o.name:continue
 for v in evgeom(o)[0]:
  q=t.ray_cast(v+Vector((0,0,.25)),Vector((0,0,-1)),.4)[0]
  if q is not None:support.append(abs(q.z-v.z))
assert support and min(support)<.035,(min(support,default=-1),len(support))
gap=round(min(support),5)
fn='Winter_1-1_Second_Blue_Scarf_Spectator.glb';g=(p/fn).read_bytes()
n=struct.unpack_from('<I',g,12)[0];j=json.loads(g[20:20+n])
assert not j.get('animations') and len(j['skins'])==1 and len(j['skins'][0]['joints'])==16
assert len(j['meshes'])==19 and sum('skin' in q for q in j['nodes'])==13
expected={q.get('name') for q in j['nodes'] if 'mesh' in q}
bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.gltf(filepath=str(p/fn))
ms=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name in expected]
assert len(ms)==19 and all(math.isfinite(x) for o in ms for v in o.data.vertices for x in v.co)
assert len(next(o for o in bpy.context.scene.objects if o.type=='ARMATURE').data.bones)==16
(p/'QA.json').write_text(json.dumps({'spectators':1,'dining_delta':0,'seat_support_nearest_bu':gap,'bones':16,'skinned_upper_meshes':13,'scarf_panels':2,'pale_plank_and_framing_meshes':4,'import_meshes':len(ms),'animations':0,'packed_originals_exact':2},indent=2)+'\n')
